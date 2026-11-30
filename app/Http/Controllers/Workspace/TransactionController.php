<?php

namespace App\Http\Controllers\Workspace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Workspace\StoreTransactionRequest;
use App\Modules\Contacts\Models\Contact;
use App\Modules\Ledger\Actions\RecordTransaction;
use App\Modules\Ledger\Actions\VoidTransaction;
use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Ledger\Domain\Money;
use App\Modules\Ledger\Domain\PaymentStatus;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Models\Account;
use App\Modules\Ledger\Models\CashMovement;
use App\Modules\Ledger\Models\Category;
use App\Modules\Ledger\Models\Transaction;
use App\Modules\Ledger\Queries\LedgerQueries;
use App\Modules\Projects\Models\Project;
use App\Modules\Workspace\CurrentWorkspace;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class TransactionController extends Controller
{
    use RunsLedgerActions;

    public function index(Request $request, CurrentWorkspace $current): Response
    {
        $workspace = $current->get();
        $today = $workspace->today();
        $month = preg_match('/^\d{4}-\d{2}$/', (string) $request->query('month')) ? (string) $request->query('month') : substr($today, 0, 7);
        $filter = in_array($request->query('filter'), ['income', 'expense', 'open'], true) ? (string) $request->query('filter') : 'all';
        $search = trim((string) $request->query('q'));
        $showVoided = $request->boolean('voided');
        $range = DateRange::month($month);

        $query = Transaction::query()
            ->with(['category:id,name', 'contact:id,name', 'project:id,name', 'payments' => fn ($q) => $q->with('account:id,name')->orderBy('occurred_on')])
            ->when(! $showVoided, fn (Builder $q) => $q->live())
            ->when($filter === 'open',
                fn (Builder $q) => $q->live()->where('payment_status', '!=', PaymentStatus::Paid),
                fn (Builder $q) => $q->whereBetween('transaction_date', [$range->from, $range->to]))
            ->when(in_array($filter, ['income', 'expense'], true), fn (Builder $q) => $q->where('kind', $filter))
            ->when($search !== '', function (Builder $q) use ($search) {
                $like = '%'.mb_strtolower($search).'%';
                $q->where(fn (Builder $w) => $w
                    ->whereRaw('lower(description) like ?', [$like])
                    ->orWhereHas('contact', fn (Builder $c) => $c->whereRaw('lower(name) like ?', [$like]))
                    ->orWhereHas('project', fn (Builder $p) => $p->whereRaw('lower(name) like ?', [$like]))
                    ->orWhereHas('category', fn (Builder $c) => $c->whereRaw('lower(name) like ?', [$like])));
            })
            ->orderByDesc('transaction_date')
            ->orderByDesc('created_at')
            ->limit(500);

        $transactions = $query->get()->map(fn (Transaction $t) => $this->present($t));

        $live = $transactions->whereNull('voided_at');

        return Inertia::render('transactions/index', [
            'transactions' => $transactions->values(),
            'totals' => [
                'income' => $this->sum($live->where('kind', 'income')->pluck('amount_minor')->all()),
                'expense' => $this->sum($live->where('kind', 'expense')->pluck('amount_minor')->all()),
            ],
            'filters' => ['month' => $month, 'filter' => $filter, 'q' => $search, 'voided' => $showVoided],
            'options' => [
                'categories' => Category::query()->whereNull('archived_at')->orderBy('created_at')->get(['id', 'kind', 'name']),
                'accounts' => Account::query()->whereNull('archived_at')->orderBy('created_at')->get()
                    ->map(fn (Account $a) => ['id' => $a->id, 'name' => $a->name, 'type' => $a->type->value, 'balance_minor' => app(LedgerQueries::class)->accountBalance($a, $today)]),
                'contacts' => Contact::query()->whereNull('archived_at')->orderBy('name')->get(['id', 'name', 'kind']),
                'projects' => Project::query()->whereIn('status', ['planned', 'active'])->orderBy('name')->get(['id', 'name', 'contact_id']),
            ],
        ]);
    }

    public function store(StoreTransactionRequest $request, RecordTransaction $record): RedirectResponse
    {
        $amount = (int) $request->amountMinor();
        $this->runLedger(fn () => $record->handle([
            'kind' => TransactionKind::from($request->string('kind')->toString()),
            'amount_minor' => $amount,
            'transaction_date' => $request->string('date')->toString(),
            'category_id' => $request->string('category_id')->toString(),
            'description' => $request->input('description'),
            'contact_id' => $request->input('contact_id'),
            'project_id' => $request->input('project_id'),
            'settled' => $request->boolean('settled'),
            'account_id' => $request->input('account_id'),
            'paid_on' => $request->input('paid_on') ?: null,
            'due_date' => $request->input('due_date') ?: null,
        ]));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('ledger.toasts.saved')]);

        return back();
    }

    public function void(Request $request, string $transaction, VoidTransaction $void): RedirectResponse
    {
        Gate::authorize('write-ledger');
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:255']]);
        $this->runLedger(fn () => $void->handle($transaction, (string) ($data['reason'] ?? '')));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('ledger.toasts.voided')]);

        return back();
    }

    /** @return array<string, mixed> */
    private function present(Transaction $t): array
    {
        $paid = $this->sum($t->payments->pluck('amount_minor')->all());

        return [
            'id' => $t->id,
            'kind' => $t->kind->value,
            'amount_minor' => $t->amount_minor,
            'paid_minor' => $paid,
            'outstanding_minor' => $t->isVoided() ? 0 : max(0, $t->amount_minor - $paid),
            'payment_status' => $t->payment_status->value,
            'date' => $t->transaction_date,
            'due_date' => $t->due_date,
            'description' => $t->description,
            'category' => $t->category?->name,
            'contact' => $t->contact?->name,
            'project' => $t->project?->name,
            'voided_at' => $t->voided_at?->toIso8601String(),
            'void_reason' => $t->void_reason,
            'payments' => $t->payments->map(fn (CashMovement $m) => [
                'id' => $m->id,
                'amount_minor' => $m->amount_minor,
                'date' => $m->occurred_on,
                'account' => $m->account?->name,
            ])->values(),
        ];
    }

    /** @param  array<int, mixed>  $values */
    private function sum(array $values): int
    {
        $total = 0;
        foreach ($values as $v) {
            $total = Money::add($total, (int) $v);
        }

        return $total;
    }
}
