<?php

namespace App\Modules\Ledger\Domain;

enum AccountType: string
{
    case Cash = 'cash';
    case Bank = 'bank';
    case Ewallet = 'ewallet';
    case Other = 'other';
}
