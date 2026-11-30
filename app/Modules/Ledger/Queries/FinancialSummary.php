<?php

namespace App\Modules\Ledger\Queries;

/**
 * Dashboard figures for a period. All amounts are integer minor units of the workspace currency.
 * Revenue, estimated profit and cash balance are deliberately separate concepts.
 */
final readonly class FinancialSummary
{
    public function __construct(
        public int $revenue,
        public int $expenses,
        public int $estimatedProfit,
        public int $cashBalance,
        public int $receivables,
        public int $payables,
        public CashFlow $cashFlow,
    ) {}
}
