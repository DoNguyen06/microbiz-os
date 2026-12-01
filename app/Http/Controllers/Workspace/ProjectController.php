<?php

namespace App\Http\Controllers\Workspace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Workspace\SaveProjectRequest;
use App\Modules\Contacts\Models\Contact;
use App\Modules\Projects\Actions\SaveProject;
use App\Modules\Projects\Models\Project;
use App\Modules\Projects\Queries\ProjectProfitability;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Projects and their estimated profitability. */
class ProjectController extends Controller
{
    use RunsLedgerActions;

    public function index(Request $request, ProjectProfitability $profitability): Response
    {
        $status = in_array($request->query('status'), ['planned', 'active', 'completed', 'cancelled'], true) ? (string) $request->query('status') : 'all';
        $results = collect($profitability->all())->keyBy('project_id');
        $clients = Contact::query()->pluck('name', 'id');

        $projects = Project::query()
            ->when($status !== 'all', fn ($q) => $q->where('status', $status))
            ->orderByRaw("case status when 'active' then 0 when 'planned' then 1 when 'completed' then 2 else 3 end")
            ->orderBy('name')
            ->get()
            ->map(fn (Project $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'status' => $p->status,
                'contact_id' => $p->contact_id,
                'client' => $p->contact_id ? $clients->get($p->contact_id) : null,
                'budget_minor' => $p->budget_minor,
                'starts_on' => $p->getAttribute('starts_on'),
                'ends_on' => $p->getAttribute('ends_on'),
                ...collect($results->get($p->id, []))->except('project_id')->all(),
            ])
            ->values();

        return Inertia::render('projects/index', [
            'projects' => $projects,
            'clients' => Contact::query()->whereNull('archived_at')->whereIn('kind', ['client', 'both'])->orderBy('name')->get(['id', 'name']),
            'filters' => ['status' => $status],
        ]);
    }

    public function store(SaveProjectRequest $request, SaveProject $save): RedirectResponse
    {
        $this->runLedger(fn () => $save->handle($this->payload($request)));
        Inertia::flash('toast', ['type' => 'success', 'message' => __('ledger.toasts.saved')]);

        return back();
    }

    public function update(SaveProjectRequest $request, string $project, SaveProject $save): RedirectResponse
    {
        $model = Project::query()->findOrFail($project);
        $this->runLedger(fn () => $save->handle($this->payload($request), $model));
        Inertia::flash('toast', ['type' => 'success', 'message' => __('ledger.toasts.saved')]);

        return back();
    }

    /** @return array{name: string, contact_id: string|null, status: string, budget_minor: int|null, starts_on: string|null, ends_on: string|null} */
    private function payload(SaveProjectRequest $request): array
    {
        return [
            'name' => $request->string('name')->toString(),
            'contact_id' => $request->input('contact_id') ?: null,
            'status' => $request->string('status')->toString(),
            'budget_minor' => $request->budgetMinor(),
            'starts_on' => $request->input('starts_on') ?: null,
            'ends_on' => $request->input('ends_on') ?: null,
        ];
    }
}
