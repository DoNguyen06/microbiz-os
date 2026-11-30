<?php

use App\Modules\Ledger\Actions\RecordPayment;
use App\Modules\Ledger\Actions\RecordTransaction;
use App\Modules\Ledger\Domain\LedgerException;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Models\Account;
use App\Modules\Ledger\Models\Transaction;
use App\Modules\Ledger\Queries\LedgerQueries;
use App\Modules\Workspace\CurrentWorkspace;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

// Every business workspace must only access its own data.

beforeEach(function () {
    $this->a = ledgerWorkspace('Mộc Coffee');
    $this->txA = app(RecordTransaction::class)->handle([
        'kind' => 'income', 'amount_minor' => 5_000_000, 'transaction_date' => '2026-11-10',
        'category_id' => $this->a->income->id, 'settled' => false,
    ]);
    $this->b = ledgerWorkspace('Linh Studio'); // now acting as workspace B
});

it('hides other workspaces\' records from queries and totals', function () {
    expect(Transaction::count())->toBe(0)
        ->and(Transaction::find($this->txA->id))->toBeNull()
        ->and(Account::find($this->a->bank->id))->toBeNull()
        ->and(app(LedgerQueries::class)->outstanding(TransactionKind::Income, '2026-12-31'))->toBe(0);
});

it('refuses to pay, void or reference another workspace\'s records', function () {
    expect(fn () => app(RecordPayment::class)->handle($this->txA->id, 1_000, $this->b->bank->id, '2026-11-11'))
        ->toThrow(LedgerException::class, 'unknown_transaction')
        ->and(fn () => app(RecordPayment::class)->handle($this->txA->id, 1_000, $this->a->bank->id, '2026-11-11'))
        ->toThrow(LedgerException::class, 'unknown_account')
        ->and(fn () => app(RecordTransaction::class)->handle([
            'kind' => 'income', 'amount_minor' => 1, 'transaction_date' => '2026-11-01',
            'category_id' => $this->a->income->id, 'settled' => false,
        ]))->toThrow(LedgerException::class, 'invalid_category');
});

it('fails closed when no workspace is selected', function () {
    app(CurrentWorkspace::class)->clear();
    Transaction::count();
})->throws(LogicException::class);

it('blocks cross-tenant links at the database level even if code is bypassed', function () {
    $txB = app(RecordTransaction::class)->handle([
        'kind' => 'income', 'amount_minor' => 5_000, 'transaction_date' => '2026-11-10',
        'category_id' => $this->b->income->id, 'settled' => false,
    ]);
    // Raw inserts that skip every application check.
    $row = fn (string $transactionId) => [
        'id' => (string) Str::ulid(),
        'workspace_id' => $this->b->workspace->id,
        'account_id' => $this->b->bank->id,
        'direction' => 'in', 'kind' => 'transaction_payment', 'amount_minor' => 1_000, 'currency' => 'VND',
        'occurred_on' => '2026-11-11', 'transaction_id' => $transactionId,
        'created_at' => now(), 'updated_at' => now(),
    ];

    // control: B paying B's own transaction is accepted
    expect(DB::table('cash_movements')->insert($row($txB->id)))->toBeTrue();

    // B's movement pointing at A's transaction violates the composite foreign key
    // (SQLite says "FOREIGN KEY", PostgreSQL says "foreign key")
    expect(fn () => DB::table('cash_movements')->insert($row($this->txA->id)))
        ->toThrow(fn (QueryException $e) => expect(strtolower($e->getMessage()))->toContain('foreign key'));
});

it('cannot move a record into another workspace', function () {
    $tx = app(CurrentWorkspace::class)->runAs($this->a->workspace, fn () => Transaction::findOrFail($this->txA->id));
    $tx->workspace_id = $this->b->workspace->id;
    $tx->save();
})->throws(LogicException::class);
