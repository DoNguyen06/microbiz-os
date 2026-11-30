<?php

namespace App\Modules\Ledger\Domain;

/** ISO 4217 currencies supported in the MVP. */
enum Currency: string
{
    case VND = 'VND';
    case USD = 'USD';

    /** Number of minor-unit digits (VND has none, USD has cents). */
    public function exponent(): int
    {
        return match ($this) {
            self::VND => 0,
            self::USD => 2,
        };
    }
}
