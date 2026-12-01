<?php

namespace App\Http\Controllers\Workspace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Workspace\SaveContactRequest;
use App\Modules\Contacts\Actions\SaveContact;
use App\Modules\Contacts\Models\Contact;
use App\Modules\Contacts\Queries\ContactBalances;
use App\Modules\Ledger\Domain\Money;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Models\Transaction;
use App\Modules\Workspace\CurrentWorkspace;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Clients & suppliers: who owes the business, whom it owes, what is overdue. */
class ContactController extends Controller
{
    public function index(Request $request, CurrentWorkspace $current, ContactBalances $balances): Response
    {
        $today = $current->get()->today();
        $search = trim((string) $request->query('q'));
        $kind = in_array($request->query('kind'), ['client', 'supplier'], true) ? (string) $request->query('kind') : 'all';
        $showArchived = $request->boolean('archived');

        $open = $balances->asOf($today);
        $billed = Transaction::query()->live()->whereNotNull('contact_id')
            ->groupBy('contact_id', 'kind')
            ->selectRaw('contact_id, kind, sum(amount_minor) as total, count(*) as n')
            ->toBase()->get()->groupBy('contact_id');

        $contacts = Contact::query()
            ->when(! $showArchived, fn (Builder $q) => $q->whereNull('archived_at'))
            ->when($kind !== 'all', fn (Builder $q) => $q->whereIn('kind', [$kind, 'both']))
            ->when($search !== '', function (Builder $q) use ($search) {
                $like = '%'.mb_strtolower($search).'%';
                $q->where(fn (Builder $w) => $w->whereRaw('lower(name) like ?', [$like])
                    ->orWhereRaw('lower(coalesce(email, \'\')) like ?', [$like])
                    ->orWhereRaw('lower(coalesce(phone, \'\')) like ?', [$like]));
            })
            ->orderBy('name')
            ->get()
            ->map(function (Contact $c) use ($open, $billed) {
                $rows = $billed->get($c->id, collect());
                $sum = fn (string $k) => Money::fromDb($rows->firstWhere('kind', $k)?->total);

                return [
                    'id' => $c->id,
                    'kind' => $c->kind,
                    'name' => $c->name,
                    'email' => $c->email,
                    'phone' => $c->phone,
                    'notes' => $c->getAttribute('notes'),
                    'archived' => $c->getAttribute('archived_at') !== null,
                    'billed_minor' => $sum(TransactionKind::Income->value),
                    'spent_minor' => $sum(TransactionKind::Expense->value),
                    'transactions' => (int) $rows->sum('n'),
                    'owed_to_us_minor' => $open[$c->id]['owed_to_us'] ?? 0,
                    'we_owe_minor' => $open[$c->id]['we_owe'] ?? 0,
                    'overdue_minor' => $open[$c->id]['overdue'] ?? 0,
                ];
            })
            ->sortByDesc('owed_to_us_minor')
            ->values();

        return Inertia::render('contacts/index', [
            'contacts' => $contacts,
            'filters' => ['q' => $search, 'kind' => $kind, 'archived' => $showArchived],
        ]);
    }

    public function store(SaveContactRequest $request, SaveContact $save): RedirectResponse
    {
        $save->handle($this->payload($request));
        Inertia::flash('toast', ['type' => 'success', 'message' => __('ledger.toasts.saved')]);

        return back();
    }

    public function update(SaveContactRequest $request, string $contact, SaveContact $save): RedirectResponse
    {
        $save->handle($this->payload($request), Contact::query()->findOrFail($contact));
        Inertia::flash('toast', ['type' => 'success', 'message' => __('ledger.toasts.saved')]);

        return back();
    }

    /** @return array{kind: string, name: string, email: string|null, phone: string|null, notes: string|null, archived?: bool} */
    private function payload(SaveContactRequest $request): array
    {
        $data = [
            'kind' => $request->string('kind')->toString(),
            'name' => $request->string('name')->toString(),
            'email' => $request->filled('email') ? $request->string('email')->toString() : null,
            'phone' => $request->filled('phone') ? $request->string('phone')->toString() : null,
            'notes' => $request->filled('notes') ? $request->string('notes')->toString() : null,
        ];
        if ($request->has('archived')) {
            $data['archived'] = $request->boolean('archived');
        }

        return $data;
    }
}
