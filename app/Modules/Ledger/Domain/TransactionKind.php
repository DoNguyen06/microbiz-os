<?php

namespace App\Modules\Ledger\Domain;

enum TransactionKind: string
{
    case Income = 'income';
    case Expense = 'expense';

    /** Direction of the cash movement that settles this kind of transaction. */
    public function settlementDirection(): MovementDirection
    {
        return $this === self::Income ? MovementDirection::In : MovementDirection::Out;
    }
}
