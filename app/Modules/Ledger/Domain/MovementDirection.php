<?php

namespace App\Modules\Ledger\Domain;

enum MovementDirection: string
{
    case In = 'in';
    case Out = 'out';
}
