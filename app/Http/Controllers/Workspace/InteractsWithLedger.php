<?php

namespace App\Http\Controllers\Workspace;

use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Ledger\Models\Account;
use App\Modules\Ledger\Queries\LedgerQueries;
use App\Modules\Workspace\CurrentWorkspace;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;

/** Shared helpers for the read-only financial pages. */
trait InteractsWithLedger
{
    /** Month from ?month=Y-m, never later than the business's current month. */
    protected function requestedMonth(Request $request, string $today): string
    {
        $current = substr($today, 0, 7);
        $month = (string) $request->query('month');

        return preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $month) && $month <= $current ? $month : $current;
    }

    /** Balances are shown "as of" today for the current month, else at the end of the month. */
    protected function asOf(string $month, string $today): string
    {
        $range = DateRange::month($month);

        return $range->contains($today) ? $today : $range->to;
    }

    /** @return list<string> six months ending with $month */
    protected function lastMonths(string $month, int $count = 6): array
    {
        $first = CarbonImmutable::createFromFormat('!Y-m', $month, 'UTC');
        $months = [];
        for ($i = $count - 1; $i >= 0; $i--) {
            $months[] = $first->subMonthsNoOverflow($i)->format('Y-m');
        }

        return $months;
    }

    /** @return list<array{id: string, name: string, type: string, balance_minor: int}> */
    protected function accountBalances(string $asOf): array
    {
        $queries = app(LedgerQueries::class);

        return array_values(Account::query()->whereNull('archived_at')->orderBy('created_at')->get()
            ->map(fn (Account $a) => ['id' => $a->id, 'name' => $a->name, 'type' => $a->type->value, 'balance_minor' => $queries->accountBalance($a, $asOf)])
            ->all());
    }

    protected function today(): string
    {
        return app(CurrentWorkspace::class)->get()->today();
    }
}
