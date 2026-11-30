<?php

namespace App\Http\Controllers\Workspace;

use App\Http\Controllers\Controller;
use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Ledger\Models\CashMovement;
use App\Modules\Ledger\Queries\LedgerQueries;
use App\Modules\Workspace\CurrentWorkspace;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Money in, money out, current cash position — by the date money actually moved. */
class CashFlowController extends Controller
{
    use InteractsWithLedger;

    public function __invoke(Request $request, CurrentWorkspace $current, LedgerQueries $ledger): Response
    {
        $today = $current->get()->today();
        $month = $this->requestedMonth($request, $today);
        $range = DateRange::month($month);
        $asOf = $this->asOf($month, $today);
        $cf = $ledger->cashFlow($range);

        $movements = CashMovement::query()->live()
            ->with(['account:id,name', 'transaction' => fn ($q) => $q->with('category:id,name')])
            ->whereBetween('occurred_on', [$range->from, $range->to])
            ->orderByDesc('occurred_on')->orderByDesc('created_at')
            ->limit(50)
            ->get()
            ->map(fn (CashMovement $m) => [
                'id' => $m->id,
                'date' => $m->occurred_on,
                'direction' => $m->direction->value,
                'kind' => $m->kind->value,
                'amount_minor' => $m->amount_minor,
                'account' => $m->account?->name,
                'label' => $m->transaction?->description ?: ($m->transaction->category->name ?? $m->description),
            ])->values();

        return Inertia::render('cash-flow/index', [
            'month' => $month,
            'asOf' => $asOf,
            'opening' => $ledger->cashBalance(DateRange::addDays($range->from, -1)),
            'closing' => $ledger->cashBalance($asOf),
            'cashFlow' => [
                'inflow' => $cf->inflow,
                'outflow' => $cf->outflow,
                'net' => $cf->net,
                'from_customers' => $cf->fromCustomers,
                'to_suppliers' => $cf->toSuppliers,
                'owner_contributions' => $cf->ownerContributions,
                'owner_withdrawals' => $cf->ownerWithdrawals,
                'transfers' => $cf->transfers,
            ],
            'series' => array_map(fn (array $p) => ['month' => $p['month'], 'a' => $p['inflow'], 'b' => $p['outflow']], $ledger->monthlySeries($this->lastMonths($month))),
            'accounts' => $this->accountBalances($asOf),
            'movements' => $movements,
        ]);
    }
}
