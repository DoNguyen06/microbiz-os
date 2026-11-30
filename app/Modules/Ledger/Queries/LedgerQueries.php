<?php

namespace App\Modules\Ledger\Queries;

use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Ledger\Domain\Money;
use App\Modules\Ledger\Domain\MovementDirection;
use App\Modules\Ledger\Domain\MovementKind;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Models\Account;
use App\Modules\Ledger\Models\CashMovement;
use App\Modules\Ledger\Models\Transaction;
use Illuminate\Support\Collection;

/**
 * Deterministic financial read model for the CURRENT workspace (all queries are tenant-scoped).
 *
 *  • Revenue / expenses / estimated profit  ← transactions, by transaction_date
 *  • Cash flow / balances                    ← cash_movements, by occurred_on
 *  • Transfers and owner contributions/withdrawals never affect profit
 *
 * Reference implementation & shared test scenarios: prototype/src/domain/finance.ts
 */
final class LedgerQueries
{
    public function summary(DateRange $range, string $asOf): FinancialSummary
    {
        $revenue = $this->totalTransactions(TransactionKind::Income, $range);
        $expenses = $this->totalTransactions(TransactionKind::Expense, $range);

        return new FinancialSummary(
            revenue: $revenue,
            expenses: $expenses,
            estimatedProfit: Money::add($revenue, -$expenses),
            cashBalance: $this->cashBalance($asOf),
            receivables: $this->outstanding(TransactionKind::Income, $asOf),
            payables: $this->outstanding(TransactionKind::Expense, $asOf),
            cashFlow: $this->cashFlow($range),
        );
    }

    public function totalTransactions(TransactionKind $kind, DateRange $range): int
    {
        return Money::fromDb(
            Transaction::query()->live()
                ->where('kind', $kind)
                ->whereBetween('transaction_date', [$range->from, $range->to])
                ->sum('amount_minor')
        );
    }

    /** Sum of unpaid amounts (as of a date) of live transactions of one kind. */
    public function outstanding(TransactionKind $kind, string $asOf): int
    {
        $total = 0;
        foreach ($this->openTransactions($kind, $asOf) as $row) {
            $total = Money::add($total, max(0, $row->amount_minor - Money::fromDb($row->paid_minor)));
        }

        return $total;
    }

    /**
     * Live transactions that were not fully paid as of `$asOf`, with `paid_minor` attached.
     *
     * @return Collection<int, Transaction>
     */
    public function openTransactions(TransactionKind $kind, string $asOf): Collection
    {
        // Payments made up to $asOf for each transaction (tenant scope applied explicitly).
        $paid = fn () => CashMovement::query()->live()
            ->selectRaw('coalesce(sum(cash_movements.amount_minor), 0)')
            ->whereColumn('cash_movements.transaction_id', 'transactions.id')
            ->where('cash_movements.occurred_on', '<=', $asOf)
            ->applyScopes()
            ->getQuery();

        return Transaction::query()->live()
            ->where('kind', $kind)
            ->where('transaction_date', '<=', $asOf)
            ->select('transactions.*')
            ->selectSub($paid(), 'paid_minor')
            ->where('transactions.amount_minor', '>', $paid())
            ->orderBy('due_date')
            ->get();
    }

    public function accountBalance(Account $account, ?string $asOf = null): int
    {
        $base = CashMovement::query()->live()->where('account_id', $account->id)
            ->when($asOf, fn ($q) => $q->where('occurred_on', '<=', $asOf));
        $in = Money::fromDb((clone $base)->where('direction', MovementDirection::In)->sum('amount_minor'));
        $out = Money::fromDb((clone $base)->where('direction', MovementDirection::Out)->sum('amount_minor'));

        return Money::add(Money::add($account->opening_balance_minor, $in), -$out);
    }

    public function cashBalance(?string $asOf = null): int
    {
        $total = 0;
        foreach (Account::query()->whereNull('archived_at')->get() as $account) {
            $total = Money::add($total, $this->accountBalance($account, $asOf));
        }

        return $total;
    }

    public function cashFlow(DateRange $range): CashFlow
    {
        /** @var array<string, int> $sums  "direction:kind" => total */
        $sums = CashMovement::query()->live()
            ->whereBetween('occurred_on', [$range->from, $range->to])
            ->groupBy('direction', 'kind')
            ->selectRaw('direction, kind, sum(amount_minor) as total')
            ->toBase()
            ->get()
            ->mapWithKeys(fn ($r) => ["{$r->direction}:{$r->kind}" => Money::fromDb($r->total)])
            ->all();

        $pick = fn (MovementDirection $d, MovementKind $k) => $sums["{$d->value}:{$k->value}"] ?? 0;
        $sumDirection = function (MovementDirection $d) use ($sums) {
            $total = 0;
            foreach ($sums as $key => $value) {
                [$dir, $kind] = explode(':', $key);
                if ($dir === $d->value && $kind !== MovementKind::Transfer->value) {
                    $total = Money::add($total, $value);
                }
            }

            return $total;
        };

        $inflow = $sumDirection(MovementDirection::In);
        $outflow = $sumDirection(MovementDirection::Out);

        return new CashFlow(
            inflow: $inflow,
            outflow: $outflow,
            net: Money::add($inflow, -$outflow),
            fromCustomers: $pick(MovementDirection::In, MovementKind::TransactionPayment),
            toSuppliers: $pick(MovementDirection::Out, MovementKind::TransactionPayment),
            ownerContributions: $pick(MovementDirection::In, MovementKind::OwnerContribution),
            ownerWithdrawals: $pick(MovementDirection::Out, MovementKind::OwnerWithdrawal),
            transfers: $pick(MovementDirection::Out, MovementKind::Transfer),
        );
    }

    /**
     * @param  list<string>  $months  'Y-m'
     * @return list<array{month: string, revenue: int, expenses: int, profit: int, inflow: int, outflow: int}>
     */
    public function monthlySeries(array $months): array
    {
        return array_map(function (string $month) {
            $range = DateRange::month($month);
            $revenue = $this->totalTransactions(TransactionKind::Income, $range);
            $expenses = $this->totalTransactions(TransactionKind::Expense, $range);
            $cf = $this->cashFlow($range);

            return ['month' => $month, 'revenue' => $revenue, 'expenses' => $expenses, 'profit' => Money::add($revenue, -$expenses), 'inflow' => $cf->inflow, 'outflow' => $cf->outflow];
        }, $months);
    }

    /** @return list<array{category_id: string, total: int, count: int}> */
    public function categoryBreakdown(TransactionKind $kind, DateRange $range): array
    {
        return array_values(Transaction::query()->live()
            ->where('kind', $kind)
            ->whereBetween('transaction_date', [$range->from, $range->to])
            ->groupBy('category_id')
            ->selectRaw('category_id, sum(amount_minor) as total, count(*) as tx_count')
            ->orderByDesc('total')
            ->toBase()
            ->get()
            ->map(fn ($r) => ['category_id' => (string) $r->category_id, 'total' => Money::fromDb($r->total), 'count' => (int) $r->tx_count])
            ->all());
    }
}
