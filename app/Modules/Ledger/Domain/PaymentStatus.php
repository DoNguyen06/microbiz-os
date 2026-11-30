<?php

namespace App\Modules\Ledger\Domain;

enum PaymentStatus: string
{
    case Unpaid = 'unpaid';
    case Partial = 'partial';
    case Paid = 'paid';

    public static function fromAmounts(int $amount, int $paid): self
    {
        return match (true) {
            $paid <= 0 => self::Unpaid,
            $paid >= $amount => self::Paid,
            default => self::Partial,
        };
    }
}
