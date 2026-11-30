<?php

namespace App\Modules\Ledger\Actions;

use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Ledger\Domain\LedgerException;
use App\Modules\Ledger\Domain\Money;
use App\Modules\Ledger\Models\Account;
use App\Modules\Workspace\CurrentWorkspace;
use InvalidArgumentException;

/**
 * Shared guards for ledger actions. Lookups go through tenant-scoped models,
 * so an id belonging to another workspace is simply "not found".
 */
final class Support
{
    /** Id of the acting user (users have integer keys), or null for console/system actions. */
    public static function actorId(): ?int
    {
        $id = auth()->id();

        return $id === null ? null : (int) $id;
    }

    public static function requireAmount(int $amount): void
    {
        if ($amount <= 0 || $amount > Money::MAX_AMOUNT) {
            throw new LedgerException('invalid_amount');
        }
    }

    public static function requireDate(?string $date): string
    {
        try {
            DateRange::assertDate((string) $date);
        } catch (InvalidArgumentException) {
            throw new LedgerException('invalid_date');
        }

        return (string) $date;
    }

    /** Account must exist in this workspace and hold the workspace's base currency (MVP rule). */
    public static function requireAccount(?string $id): Account
    {
        $account = $id ? Account::query()->whereNull('archived_at')->find($id) : null;
        if (! $account) {
            throw new LedgerException('unknown_account');
        }
        if ($account->currency !== app(CurrentWorkspace::class)->get()->base_currency) {
            throw new LedgerException('currency_mismatch');
        }

        return $account;
    }
}
