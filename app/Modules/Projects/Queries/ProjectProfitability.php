<?php

namespace App\Modules\Projects\Queries;

use App\Modules\Ledger\Domain\Money;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Models\CashMovement;
use App\Modules\Ledger\Models\Transaction;
use App\Modules\Projects\Models\Project;

/**
 * Estimated profitability per project (current workspace): revenue, expenses, profit,
 * collected vs outstanding, and margin in basis points (1% = 100).
 */
final class ProjectProfitability
{
    /** @return list<array{project_id: string, revenue: int, expenses: int, estimated_profit: int, received: int, outstanding: int, margin_bps: int|null}> */
    public function all(): array
    {
        $totals = Transaction::query()->live()->whereNotNull('project_id')
            ->groupBy('project_id', 'kind')
            ->selectRaw('project_id, kind, sum(amount_minor) as total')
            ->toBase()->get()
            ->groupBy('project_id');

        $received = CashMovement::query()->live()
            ->join('transactions', 'transactions.id', '=', 'cash_movements.transaction_id')
            ->whereNull('transactions.voided_at')
            ->where('transactions.kind', TransactionKind::Income)
            ->whereNotNull('transactions.project_id')
            ->groupBy('transactions.project_id')
            ->selectRaw('transactions.project_id, sum(cash_movements.amount_minor) as total')
            ->toBase()->pluck('total', 'project_id');

        return array_values(Project::query()->orderBy('created_at')->get()->map(function (Project $p) use ($totals, $received) {
            $rows = $totals->get($p->id, collect());
            $revenue = Money::fromDb($rows->firstWhere('kind', TransactionKind::Income->value)?->total);
            $expenses = Money::fromDb($rows->firstWhere('kind', TransactionKind::Expense->value)?->total);
            $got = Money::fromDb($received->get($p->id));
            $profit = Money::add($revenue, -$expenses);

            return [
                'project_id' => $p->id,
                'revenue' => $revenue,
                'expenses' => $expenses,
                'estimated_profit' => $profit,
                'received' => $got,
                'outstanding' => Money::add($revenue, -$got),
                'margin_bps' => $revenue > 0 ? self::roundedDiv($profit * 10_000, $revenue) : null,
            ];
        })->all());
    }

    /** Integer division rounded half away from zero (works for negative profit too). */
    private static function roundedDiv(int $numerator, int $denominator): int
    {
        $quotient = intdiv($numerator, $denominator);
        if (2 * abs($numerator % $denominator) >= $denominator) {
            $quotient += $numerator < 0 ? -1 : 1;
        }

        return $quotient;
    }
}
