<?php

namespace App\Modules\Ledger\Domain;

use DomainException;

/**
 * Business-rule violation. `$reason` is a stable machine code
 * (invalid_amount, overpayment, same_account, ...) that the UI translates.
 */
final class LedgerException extends DomainException
{
    public function __construct(public readonly string $reason)
    {
        parent::__construct($reason);
    }
}
