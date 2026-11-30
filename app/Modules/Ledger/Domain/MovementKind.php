<?php

namespace App\Modules\Ledger\Domain;

enum MovementKind: string
{
    /** settles an income/expense transaction (customer paid us / we paid a supplier) */
    case TransactionPayment = 'transaction_payment';
    /** between two of the workspace's own accounts — never counted as cash in/out */
    case Transfer = 'transfer';
    /** owner puts money in — not revenue */
    case OwnerContribution = 'owner_contribution';
    /** owner takes money out — not an expense */
    case OwnerWithdrawal = 'owner_withdrawal';
    case Adjustment = 'adjustment';
}
