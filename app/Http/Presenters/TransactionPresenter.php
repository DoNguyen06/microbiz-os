<?php

namespace App\Http\Presenters;

use App\Modules\Ledger\Domain\Money;
use App\Modules\Ledger\Models\CashMovement;
use App\Modules\Ledger\Models\Transaction;
use Illuminate\Database\Eloquent\Builder;

/** Shapes a Transaction for the UI (see resources/js/types/ledger.ts → LedgerTransaction). */
final class TransactionPresenter
{
    /**
     * Relations needed by present().
     *
     * @return array<int|string, mixed>
     */
    public static function with(): array
    {
        return [
            'category:id,name',
            'contact:id,name',
            'project:id,name',
            'payments' => fn ($q) => $q->with('account:id,name')->orderBy('occurred_on'),
        ];
    }

    /**
     * @param  Builder<Transaction>  $query
     * @return Builder<Transaction>
     */
    public static function query(Builder $query): Builder
    {
        return $query->with(self::with());
    }

    /** @return array<string, mixed> */
    public static function present(Transaction $t): array
    {
        $paid = self::sum($t->payments->pluck('amount_minor')->all());

        return [
            'id' => $t->id,
            'kind' => $t->kind->value,
            'amount_minor' => $t->amount_minor,
            'paid_minor' => $paid,
            'outstanding_minor' => $t->isVoided() ? 0 : max(0, $t->amount_minor - $paid),
            'payment_status' => $t->payment_status->value,
            'date' => $t->transaction_date,
            'due_date' => $t->due_date,
            'description' => $t->description,
            'category' => $t->category?->name,
            'contact' => $t->contact?->name,
            'project' => $t->project?->name,
            'voided_at' => $t->voided_at?->toIso8601String(),
            'void_reason' => $t->void_reason,
            'payments' => $t->payments->map(fn (CashMovement $m) => [
                'id' => $m->id,
                'amount_minor' => $m->amount_minor,
                'date' => $m->occurred_on,
                'account' => $m->account?->name,
            ])->values(),
        ];
    }

    /** @param  array<int, mixed>  $values */
    public static function sum(array $values): int
    {
        $total = 0;
        foreach ($values as $v) {
            $total = Money::add($total, (int) $v);
        }

        return $total;
    }
}
