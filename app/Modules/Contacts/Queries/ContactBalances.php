<?php

namespace App\Modules\Contacts\Queries;

use App\Modules\Ledger\Domain\Money;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Queries\LedgerQueries;

/**
 * Who owes the business money, whom the business owes, and what is overdue.
 */
final class ContactBalances
{
    public function __construct(private LedgerQueries $ledger) {}

    /** @return array<string, array{owed_to_us: int, we_owe: int, overdue: int}> keyed by contact id */
    public function asOf(string $today): array
    {
        $out = [];
        foreach ([TransactionKind::Income, TransactionKind::Expense] as $kind) {
            foreach ($this->ledger->openTransactions($kind, $today) as $tx) {
                if (! $tx->contact_id) {
                    continue;
                }
                $open = max(0, $tx->amount_minor - Money::fromDb($tx->paid_minor));
                $row = $out[$tx->contact_id] ?? ['owed_to_us' => 0, 'we_owe' => 0, 'overdue' => 0];
                if ($kind === TransactionKind::Income) {
                    $row['owed_to_us'] = Money::add($row['owed_to_us'], $open);
                    if ($tx->due_date && $tx->due_date < $today) {
                        $row['overdue'] = Money::add($row['overdue'], $open);
                    }
                } else {
                    $row['we_owe'] = Money::add($row['we_owe'], $open);
                }
                $out[$tx->contact_id] = $row;
            }
        }

        return $out;
    }
}
