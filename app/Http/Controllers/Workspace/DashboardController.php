<?php

namespace App\Http\Controllers\Workspace;

use App\Http\Controllers\Controller;
use App\Http\Presenters\TransactionPresenter;
use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Ledger\Domain\Money;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Models\Transaction;
use App\Modules\Ledger\Queries\FinancialSummary;
use App\Modules\Ledger\Queries\LedgerQueries;
use App\Modules\Projects\Models\Project;
use App\Modules\Projects\Queries\ProjectProfitability;
use App\Modules\Workspace\BusinessProfile;
use App\Modules\Workspace\CurrentWorkspace;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Overview: revenue, expenses, estimated profit and cash balance — four separate concepts —
 * plus what is owed, a 6-month trend and what needs attention.
 */
class DashboardController extends Controller
{
    use InteractsWithLedger;

    public function __invoke(Request $request, CurrentWorkspace $current, LedgerQueries $ledger, ProjectProfitability $projects): Response
    {
        $workspace = $current->get();
        $today = $workspace->today();
        $month = $this->requestedMonth($request, $today);
        $asOf = $this->asOf($month, $today);
        $previousMonth = $this->lastMonths($month, 2)[0];

        $summary = $ledger->summary(DateRange::month($month), $asOf);
        $previous = $ledger->summary(DateRange::month($previousMonth), DateRange::month($previousMonth)->to);

        $open = collect([TransactionKind::Income, TransactionKind::Expense])
            ->flatMap(fn (TransactionKind $k) => $ledger->openTransactions($k, $today));
        $overdue = 0;
        foreach ($open as $tx) {
            if ($tx->kind === TransactionKind::Income && $tx->due_date && $tx->due_date < $today) {
                $overdue = Money::add($overdue, max(0, $tx->amount_minor - Money::fromDb($tx->paid_minor)));
            }
        }
        $openIds = $open->sortBy(fn (Transaction $t) => $t->due_date ?? $t->transaction_date)->take(5)->pluck('id')->all();

        $showProjects = $workspace->business_profile !== BusinessProfile::SmallBusiness;
        $projectRows = [];
        if ($showProjects) {
            $names = Project::query()->pluck('name', 'id');
            foreach ($projects->all() as $row) {
                if ($row['revenue'] > 0) {
                    $projectRows[] = $row + ['name' => (string) $names->get($row['project_id'])];
                }
            }
            usort($projectRows, fn ($a, $b) => $b['estimated_profit'] <=> $a['estimated_profit']);
        }

        return Inertia::render('dashboard/index', [
            'month' => $month,
            'asOf' => $asOf,
            'summary' => $this->summaryArray($summary),
            'previous' => $this->summaryArray($previous),
            'series' => array_map(fn (array $p) => ['month' => $p['month'], 'a' => $p['revenue'], 'b' => $p['expenses']], $ledger->monthlySeries($this->lastMonths($month))),
            'accounts' => $this->accountBalances($asOf),
            'recent' => TransactionPresenter::query(Transaction::query()->live())
                ->orderByDesc('transaction_date')->orderByDesc('created_at')->limit(6)->get()
                ->map(fn (Transaction $t) => TransactionPresenter::present($t))->values(),
            'openItems' => TransactionPresenter::query(Transaction::query()->whereKey($openIds))->get()
                ->sortBy(fn (Transaction $t) => array_search($t->id, $openIds, true))
                ->map(fn (Transaction $t) => TransactionPresenter::present($t))->values(),
            'overdueTotal' => $overdue,
            'projects' => $showProjects ? array_slice($projectRows, 0, 5) : null,
        ]);
    }

    /** @return array<string, int> */
    private function summaryArray(FinancialSummary $s): array
    {
        return [
            'revenue' => $s->revenue,
            'expenses' => $s->expenses,
            'estimated_profit' => $s->estimatedProfit,
            'cash_balance' => $s->cashBalance,
            'receivables' => $s->receivables,
            'payables' => $s->payables,
        ];
    }
}
