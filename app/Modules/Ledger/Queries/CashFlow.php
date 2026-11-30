<?php

namespace App\Modules\Ledger\Queries;

/** Money that actually moved during a period. Internal transfers are excluded from in/out. */
final readonly class CashFlow
{
    public function __construct(
        public int $inflow,
        public int $outflow,
        public int $net,
        public int $fromCustomers,
        public int $toSuppliers,
        public int $ownerContributions,
        public int $ownerWithdrawals,
        public int $transfers,
    ) {}
}
