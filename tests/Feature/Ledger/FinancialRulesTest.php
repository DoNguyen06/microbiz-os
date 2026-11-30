<?php

use App\Modules\Audit\AuditLog;
use App\Modules\Contacts\Models\Contact;
use App\Modules\Contacts\Queries\ContactBalances;
use App\Modules\Ledger\Actions\RecordOwnerMovement;
use App\Modules\Ledger\Actions\RecordPayment;
use App\Modules\Ledger\Actions\RecordTransaction;
use App\Modules\Ledger\Actions\RecordTransfer;
use App\Modules\Ledger\Actions\VoidTransaction;
use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Ledger\Domain\LedgerException;
use App\Modules\Ledger\Domain\MovementDirection;
use App\Modules\Ledger\Domain\PaymentStatus;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Queries\LedgerQueries;
use App\Modules\Projects\Models\Project;
use App\Modules\Projects\Queries\ProjectProfitability;

// Mirrors prototype/src/domain/finance.test.ts: revenue ≠ estimated profit ≠ cash.

beforeEach(function () {
    $this->l = ledgerWorkspace();
    $this->q = app(LedgerQueries::class);
    $this->nov = DateRange::month('2026-11');
});

function record(array $input)
{
    return app(RecordTransaction::class)->handle($input + ['settled' => false]);
}

it('counts unpaid income as revenue and receivable, not cash', function () {
    record(['kind' => 'income', 'amount_minor' => 20_000_000, 'transaction_date' => '2026-11-10', 'category_id' => $this->l->income->id]);

    $s = $this->q->summary($this->nov, '2026-11-30');
    expect($s->revenue)->toBe(20_000_000)
        ->and($s->estimatedProfit)->toBe(20_000_000)
        ->and($s->cashBalance)->toBe(11_000_000)
        ->and($s->receivables)->toBe(20_000_000);
});

it('handles partial payments and point-in-time receivables', function () {
    $tx = record(['kind' => 'income', 'amount_minor' => 20_000_000, 'transaction_date' => '2026-11-10', 'category_id' => $this->l->income->id]);

    app(RecordPayment::class)->handle($tx->id, 10_000_000, $this->l->bank->id, '2026-11-12');
    expect($tx->fresh()->payment_status)->toBe(PaymentStatus::Partial);
    $s = $this->q->summary($this->nov, '2026-11-30');
    expect([$s->revenue, $s->receivables, $s->cashBalance])->toBe([20_000_000, 10_000_000, 21_000_000]);

    app(RecordPayment::class)->handle($tx->id, 10_000_000, $this->l->cash->id, '2026-12-02');
    expect($tx->fresh()->payment_status)->toBe(PaymentStatus::Paid)
        ->and($this->q->summary($this->nov, '2026-11-30')->receivables)->toBe(10_000_000) // December payment not yet made
        ->and($this->q->outstanding(TransactionKind::Income, '2026-12-31'))->toBe(0);
});

it('rejects overpayment', function () {
    $tx = record(['kind' => 'income', 'amount_minor' => 1_000, 'transaction_date' => '2026-11-10', 'category_id' => $this->l->income->id]);
    app(RecordPayment::class)->handle($tx->id, 1_001, $this->l->bank->id, '2026-11-11');
})->throws(LedgerException::class, 'overpayment');

it('treats owner withdrawals as cash out, never as an expense', function () {
    app(RecordOwnerMovement::class)->handle(MovementDirection::Out, $this->l->bank->id, 5_000_000, '2026-11-15');

    $s = $this->q->summary($this->nov, '2026-11-30');
    expect($s->expenses)->toBe(0)
        ->and($s->estimatedProfit)->toBe(0)
        ->and($s->cashBalance)->toBe(6_000_000)
        ->and($s->cashFlow->ownerWithdrawals)->toBe(5_000_000);
});

it('moves money between accounts without changing totals, cash flow or profit', function () {
    app(RecordTransfer::class)->handle($this->l->cash->id, $this->l->bank->id, 800_000, '2026-11-20');

    expect($this->q->accountBalance($this->l->cash))->toBe(200_000)
        ->and($this->q->accountBalance($this->l->bank))->toBe(10_800_000)
        ->and($this->q->cashBalance())->toBe(11_000_000);
    $s = $this->q->summary($this->nov, '2026-11-30');
    expect([$s->cashFlow->inflow, $s->cashFlow->outflow, $s->estimatedProfit, $s->cashFlow->transfers])->toBe([0, 0, 0, 800_000]);
});

it('rejects a transfer to the same account', function () {
    app(RecordTransfer::class)->handle($this->l->cash->id, $this->l->cash->id, 1_000, '2026-11-20');
})->throws(LedgerException::class, 'same_account');

it('books revenue on the transaction date and cash on the payment date', function () {
    record(['kind' => 'income', 'amount_minor' => 3_000_000, 'transaction_date' => '2026-10-28', 'category_id' => $this->l->income->id,
        'settled' => true, 'account_id' => $this->l->bank->id, 'paid_on' => '2026-11-03']);

    $oct = $this->q->summary(DateRange::month('2026-10'), '2026-10-31');
    $nov = $this->q->summary($this->nov, '2026-11-30');
    expect([$oct->revenue, $oct->cashFlow->inflow, $nov->revenue, $nov->cashFlow->inflow])->toBe([3_000_000, 0, 0, 3_000_000]);
});

it('removes a voided transaction and its payments from every figure and audits it', function () {
    $tx = record(['kind' => 'expense', 'amount_minor' => 500_000, 'transaction_date' => '2026-11-05', 'category_id' => $this->l->expense->id,
        'description' => 'Figma', 'settled' => true, 'account_id' => $this->l->bank->id]);

    app(VoidTransaction::class)->handle($tx->id, 'nhập nhầm');

    $s = $this->q->summary($this->nov, '2026-11-30');
    expect([$s->expenses, $s->cashBalance])->toBe([0, 11_000_000])
        ->and(AuditLog::latest('id')->first()->action)->toBe('voided')
        ->and(fn () => app(VoidTransaction::class)->handle($tx->id, 'again'))->toThrow(LedgerException::class);
});

it('validates category kind, amounts and dates', function () {
    $base = ['kind' => 'income', 'amount_minor' => 1, 'transaction_date' => '2026-11-01', 'category_id' => $this->l->income->id];

    expect(fn () => record(['category_id' => $this->l->expense->id] + $base))->toThrow(LedgerException::class, 'invalid_category')
        ->and(fn () => record(['amount_minor' => 0] + $base))->toThrow(LedgerException::class, 'invalid_amount')
        ->and(fn () => record(['transaction_date' => '2026-13-01'] + $base))->toThrow(LedgerException::class, 'invalid_date')
        ->and(fn () => record(['settled' => true, 'account_id' => null] + $base))->toThrow(LedgerException::class, 'unknown_account');
});

it('computes project profitability and client receivables', function () {
    $client = Contact::create(['kind' => 'client', 'name' => 'Lá Xanh']);
    $project = Project::create(['name' => 'Branding', 'contact_id' => $client->id, 'currency' => 'VND']);

    $tx = record(['kind' => 'income', 'amount_minor' => 40_000_000, 'transaction_date' => '2026-11-01', 'category_id' => $this->l->income->id,
        'contact_id' => $client->id, 'project_id' => $project->id, 'due_date' => '2026-11-15']);
    app(RecordPayment::class)->handle($tx->id, 20_000_000, $this->l->bank->id, '2026-11-02');
    record(['kind' => 'expense', 'amount_minor' => 6_000_000, 'transaction_date' => '2026-11-08', 'category_id' => $this->l->expense->id,
        'project_id' => $project->id, 'settled' => true, 'account_id' => $this->l->bank->id]);

    expect(app(ProjectProfitability::class)->all()[0])->toMatchArray([
        'revenue' => 40_000_000, 'expenses' => 6_000_000, 'estimated_profit' => 34_000_000,
        'received' => 20_000_000, 'outstanding' => 20_000_000, 'margin_bps' => 8_500,
    ]);
    expect(app(ContactBalances::class)->asOf('2026-11-30')[$client->id])->toBe(['owed_to_us' => 20_000_000, 'we_owe' => 0, 'overdue' => 20_000_000]);
});

it('breaks down spending by category and month', function () {
    record(['kind' => 'expense', 'amount_minor' => 300_000, 'transaction_date' => '2026-11-03', 'category_id' => $this->l->expense->id, 'settled' => true, 'account_id' => $this->l->cash->id]);
    record(['kind' => 'expense', 'amount_minor' => 200_000, 'transaction_date' => '2026-11-04', 'category_id' => $this->l->expense->id, 'settled' => true, 'account_id' => $this->l->cash->id]);
    record(['kind' => 'income', 'amount_minor' => 900_000, 'transaction_date' => '2026-10-04', 'category_id' => $this->l->income->id]);

    expect($this->q->categoryBreakdown(TransactionKind::Expense, $this->nov))
        ->toBe([['category_id' => $this->l->expense->id, 'total' => 500_000, 'count' => 2]]);
    expect($this->q->monthlySeries(['2026-10', '2026-11']))->toBe([
        ['month' => '2026-10', 'revenue' => 900_000, 'expenses' => 0, 'profit' => 900_000, 'inflow' => 0, 'outflow' => 0],
        ['month' => '2026-11', 'revenue' => 0, 'expenses' => 500_000, 'profit' => -500_000, 'inflow' => 0, 'outflow' => 500_000],
    ]);
});
