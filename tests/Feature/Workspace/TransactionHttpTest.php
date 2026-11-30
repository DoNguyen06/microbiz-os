<?php

use App\Models\User;
use App\Modules\Ledger\Actions\RecordTransaction;
use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Ledger\Domain\PaymentStatus;
use App\Modules\Ledger\Models\Transaction;
use App\Modules\Ledger\Queries\LedgerQueries;
use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\WorkspaceRole;
use Inertia\Testing\AssertableInertia as Assert;

// HTTP layer: validation, money parsing, authorization and tenant isolation per route.

beforeEach(function () {
    $this->l = ledgerWorkspace('Linh Studio');
    $this->ws = ['workspace' => $this->l->workspace->slug];
    $this->actingAs($this->l->user);
});

function inWorkspace(object $l, Closure $fn): mixed
{
    return app(CurrentWorkspace::class)->runAs($l->workspace, $fn);
}

it('lists the month\'s transactions with options for the forms', function () {
    $this->post(route('workspace.transactions.store', $this->ws), [
        'kind' => 'income', 'amount' => '2tr', 'date' => $this->l->workspace->today(),
        'category_id' => $this->l->income->id, 'settled' => true, 'account_id' => $this->l->bank->id,
    ])->assertSessionHasNoErrors();

    $this->get(route('workspace.transactions.index', $this->ws))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('transactions/index')
            ->has('transactions', 1)
            ->where('transactions.0.amount_minor', 2_000_000)
            ->where('totals.income', 2_000_000)
            ->has('options.accounts', 2)
            ->where('workspace.slug', $this->l->workspace->slug)
            ->where('workspace.canWrite', true));
});

it('parses typed amounts and records unpaid income as a receivable', function () {
    $this->post(route('workspace.transactions.store', $this->ws), [
        'kind' => 'income', 'amount' => '1,5tr', 'date' => '2026-11-20', 'due_date' => '2026-12-05',
        'category_id' => $this->l->income->id, 'settled' => false, 'description' => 'Cọc logo',
    ])->assertSessionHasNoErrors()->assertRedirect();

    inWorkspace($this->l, function () {
        $tx = Transaction::sole();
        expect($tx->amount_minor)->toBe(1_500_000)
            ->and($tx->payment_status)->toBe(PaymentStatus::Unpaid)
            ->and($tx->due_date)->toBe('2026-12-05')
            ->and(app(LedgerQueries::class)->cashBalance())->toBe(11_000_000);
    });
});

it('returns field errors for bad input', function (array $patch, string $field) {
    $this->post(route('workspace.transactions.store', $this->ws), array_merge([
        'kind' => 'expense', 'amount' => '100k', 'date' => '2026-11-20',
        'category_id' => $this->l->expense->id, 'settled' => true, 'account_id' => $this->l->cash->id,
    ], $patch))->assertSessionHasErrors($field);
})->with([
    'unreadable amount' => [['amount' => 'abc'], 'amount'],
    'zero amount' => [['amount' => '0'], 'amount'],
    'bad date' => [['date' => '20/11/2026'], 'date'],
    'income category on expense' => [fn () => ['category_id' => test()->l->income->id], 'category_id'],
    'settled without account' => [['account_id' => null], 'account_id'],
    'due before date' => [['settled' => false, 'due_date' => '2026-11-01'], 'due_date'],
]);

it('records partial and full payments and refuses overpayment', function () {
    $tx = inWorkspace($this->l, fn () => app(RecordTransaction::class)->handle([
        'kind' => 'income', 'amount_minor' => 10_000_000, 'transaction_date' => '2026-11-01',
        'category_id' => $this->l->income->id, 'settled' => false,
    ]));
    $url = route('workspace.transactions.payments.store', $this->ws + ['transaction' => $tx->id]);

    $this->post($url, ['amount' => '4tr', 'account_id' => $this->l->bank->id, 'paid_on' => '2026-11-05'])->assertSessionHasNoErrors();
    $this->post($url, ['amount' => '7tr', 'account_id' => $this->l->bank->id, 'paid_on' => '2026-11-06'])->assertSessionHasErrors('amount');
    $this->post($url, ['amount' => '6.000.000', 'account_id' => $this->l->cash->id, 'paid_on' => '2026-11-07'])->assertSessionHasNoErrors();

    inWorkspace($this->l, fn () => expect($tx->fresh()->payment_status)->toBe(PaymentStatus::Paid));
});

it('voids a transaction with a reason', function () {
    $tx = inWorkspace($this->l, fn () => app(RecordTransaction::class)->handle([
        'kind' => 'expense', 'amount_minor' => 300_000, 'transaction_date' => '2026-11-01',
        'category_id' => $this->l->expense->id, 'settled' => true, 'account_id' => $this->l->cash->id,
    ]));

    $this->post(route('workspace.transactions.void', $this->ws + ['transaction' => $tx->id]), ['reason' => 'Nhập nhầm'])
        ->assertSessionHasNoErrors();

    inWorkspace($this->l, fn () => expect($tx->fresh()->void_reason)->toBe('Nhập nhầm')
        ->and(app(LedgerQueries::class)->cashBalance())->toBe(11_000_000));
});

it('records transfers and owner withdrawals without touching profit', function () {
    $this->post(route('workspace.transfers.store', $this->ws), [
        'amount' => '500k', 'date' => '2026-11-10', 'account_id' => $this->l->cash->id, 'to_account_id' => $this->l->bank->id,
    ])->assertSessionHasNoErrors();
    $this->post(route('workspace.owner-movements.store', $this->ws), [
        'amount' => '2tr', 'date' => '2026-11-10', 'account_id' => $this->l->bank->id, 'direction' => 'out',
    ])->assertSessionHasNoErrors();
    $this->post(route('workspace.transfers.store', $this->ws), [
        'amount' => '1k', 'date' => '2026-11-10', 'account_id' => $this->l->cash->id, 'to_account_id' => $this->l->cash->id,
    ])->assertSessionHasErrors('to_account_id');

    inWorkspace($this->l, function () {
        $q = app(LedgerQueries::class);
        expect($q->accountBalance($this->l->cash))->toBe(500_000)
            ->and($q->accountBalance($this->l->bank))->toBe(8_500_000)
            ->and($q->summary(DateRange::month('2026-11'), '2026-11-30')->estimatedProfit)->toBe(0);
    });
});

describe('tenant isolation over HTTP', function () {
    beforeEach(function () {
        $this->other = ledgerWorkspace('Đối thủ'); // another business, another owner
        $this->otherTx = app(RecordTransaction::class)->handle([
            'kind' => 'income', 'amount_minor' => 9_000_000, 'transaction_date' => '2026-11-01',
            'category_id' => $this->other->income->id, 'settled' => false,
        ]);
        $this->actingAs($this->l->user);
    });

    it('returns 404 for a workspace the user does not belong to', function () {
        $otherWs = ['workspace' => $this->other->workspace->slug];
        $this->get(route('workspace.transactions.index', $otherWs))->assertNotFound();
        $this->post(route('workspace.transactions.store', $otherWs), ['kind' => 'income', 'amount' => '1k'])->assertNotFound();
    });

    it('returns 404 when paying or voiding another business\'s transaction from my workspace', function () {
        $args = $this->ws + ['transaction' => $this->otherTx->id];
        $this->post(route('workspace.transactions.payments.store', $args), ['amount' => '1k', 'account_id' => $this->l->bank->id, 'paid_on' => '2026-11-05'])
            ->assertNotFound();
        $this->post(route('workspace.transactions.void', $args), ['reason' => 'x'])->assertNotFound();

        inWorkspace($this->other, fn () => expect($this->otherTx->fresh()->voided_at)->toBeNull());
    });

    it('rejects another business\'s account or category ids', function () {
        $this->post(route('workspace.transactions.store', $this->ws), [
            'kind' => 'income', 'amount' => '1tr', 'date' => '2026-11-20', 'category_id' => $this->l->income->id,
            'settled' => true, 'account_id' => $this->other->bank->id,
        ])->assertSessionHasErrors('account_id');

        $this->post(route('workspace.transactions.store', $this->ws), [
            'kind' => 'income', 'amount' => '1tr', 'date' => '2026-11-20', 'category_id' => $this->other->income->id,
            'settled' => false,
        ])->assertSessionHasErrors('category_id');
    });

    it('never lists another business\'s transactions', function () {
        $this->get(route('workspace.transactions.index', $this->ws + ['filter' => 'open']))
            ->assertInertia(fn (Assert $page) => $page->has('transactions', 0)
                ->has('workspaces', 1)
                ->where('workspaces.0.slug', $this->l->workspace->slug));
    });
});

it('lets viewers read but not write', function () {
    $viewer = User::factory()->create();
    $this->l->workspace->members()->attach($viewer->id, ['role' => WorkspaceRole::Viewer->value]);

    $this->actingAs($viewer)
        ->get(route('workspace.transactions.index', $this->ws))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('workspace.canWrite', false));

    $this->post(route('workspace.transactions.store', $this->ws), [
        'kind' => 'income', 'amount' => '1tr', 'date' => '2026-11-20', 'category_id' => $this->l->income->id, 'settled' => false,
    ])->assertForbidden();
    $this->post(route('workspace.owner-movements.store', $this->ws), [
        'amount' => '1tr', 'date' => '2026-11-20', 'account_id' => $this->l->bank->id, 'direction' => 'out',
    ])->assertForbidden();
});
