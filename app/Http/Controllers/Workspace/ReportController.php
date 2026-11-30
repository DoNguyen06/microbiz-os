<?php

namespace App\Http\Controllers\Workspace;

use App\Http\Controllers\Controller;
use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Models\Category;
use App\Modules\Ledger\Queries\LedgerQueries;
use App\Modules\Workspace\CurrentWorkspace;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

/** Daily / weekly / monthly summaries with revenue and expense breakdown by category. */
class ReportController extends Controller
{
    use InteractsWithLedger;

    public function __invoke(Request $request, CurrentWorkspace $current, LedgerQueries $ledger): Response
    {
        $workspace = $current->get();
        $today = $workspace->today();
        $period = in_array($request->query('period'), ['day', 'week', 'month'], true) ? (string) $request->query('period') : 'month';

        $date = (string) $request->query('date');
        try {
            DateRange::assertDate($date);
        } catch (InvalidArgumentException) {
            $date = $today;
        }
        $date = min($date, $today);

        $range = match ($period) {
            'day' => DateRange::day($date),
            'week' => DateRange::week($date, $workspace->week_starts_on),
            default => DateRange::month(substr($date, 0, 7)),
        };
        $asOf = $range->contains($today) ? $today : $range->to;
        $summary = $ledger->summary($range, $asOf);

        $names = Category::query()->pluck('name', 'id');
        $breakdown = fn (TransactionKind $kind) => array_map(
            fn (array $row) => ['category' => (string) $names->get($row['category_id'], '—'), 'total' => $row['total'], 'count' => $row['count']],
            $ledger->categoryBreakdown($kind, $range),
        );

        return Inertia::render('reports/index', [
            'period' => $period,
            'date' => $date,
            'range' => ['from' => $range->from, 'to' => $range->to],
            'hasNext' => $range->to < $today,
            'summary' => [
                'revenue' => $summary->revenue,
                'expenses' => $summary->expenses,
                'estimated_profit' => $summary->estimatedProfit,
                'inflow' => $summary->cashFlow->inflow,
                'outflow' => $summary->cashFlow->outflow,
                'net' => $summary->cashFlow->net,
            ],
            'income' => $breakdown(TransactionKind::Income),
            'expense' => $breakdown(TransactionKind::Expense),
        ]);
    }
}
