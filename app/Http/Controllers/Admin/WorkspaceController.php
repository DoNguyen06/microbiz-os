<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Modules\Admin\PlatformAuditLog;
use App\Modules\Admin\SupportAccessGrant;
use App\Modules\Audit\AuditLog;
use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Ledger\Queries\LedgerQueries;
use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Businesses on the platform. Metadata and counts only — figures appear on the detail page
 * ONLY while the business owner has granted support access, and every such view is logged
 * in both the platform audit log and the business's own audit log.
 */
class WorkspaceController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('q'));

        $workspaces = Workspace::query()
            ->join('users as owners', 'owners.id', '=', 'workspaces.owner_id')
            ->when($search !== '', function ($q) use ($search) {
                $like = '%'.mb_strtolower($search).'%';
                $q->where(fn ($w) => $w->whereRaw('lower(workspaces.name) like ?', [$like])
                    ->orWhereRaw('lower(workspaces.slug) like ?', [$like])
                    ->orWhereRaw('lower(owners.email) like ?', [$like]));
            })
            ->select('workspaces.*', 'owners.email as owner_email')
            ->addSelect([
                'members_count' => DB::table('workspace_members')->selectRaw('count(*)')->whereColumn('workspace_members.workspace_id', 'workspaces.id'),
                'transactions_count' => DB::table('transactions')->selectRaw('count(*)')->whereColumn('transactions.workspace_id', 'workspaces.id'),
                'last_activity_at' => DB::table('transactions')->selectRaw('max(created_at)')->whereColumn('transactions.workspace_id', 'workspaces.id'),
                'support_until' => DB::table('support_access_grants')->selectRaw('max(expires_at)')
                    ->whereColumn('support_access_grants.workspace_id', 'workspaces.id')
                    ->whereNull('revoked_at')->where('expires_at', '>', now()),
            ])
            ->orderByDesc('workspaces.created_at')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (Workspace $w) => $this->summary($w));

        return Inertia::render('admin/workspaces/index', ['workspaces' => $workspaces, 'filters' => ['q' => $search]]);
    }

    public function show(Workspace $workspace, LedgerQueries $ledger, CurrentWorkspace $current): Response
    {
        $members = DB::table('workspace_members')
            ->join('users', 'users.id', '=', 'workspace_members.user_id')
            ->where('workspace_members.workspace_id', $workspace->id)
            ->orderBy('workspace_members.joined_at')
            ->get(['users.id', 'users.name', 'users.email', 'workspace_members.role', 'workspace_members.joined_at']);

        $grant = SupportAccessGrant::activeFor($workspace);
        $finances = null;

        if ($grant) {
            $finances = $current->runAs($workspace, function () use ($workspace, $ledger, $grant) {
                $today = $workspace->today();
                $s = $ledger->summary(DateRange::month(substr($today, 0, 7)), $today);
                // The business sees this in its own audit trail.
                AuditLog::record('support_viewed', $workspace, null, ['grant_id' => $grant->id]);

                return [
                    'month' => substr($today, 0, 7),
                    'revenue' => $s->revenue,
                    'expenses' => $s->expenses,
                    'estimated_profit' => $s->estimatedProfit,
                    'cash_balance' => $s->cashBalance,
                    'receivables' => $s->receivables,
                    'payables' => $s->payables,
                ];
            });
            PlatformAuditLog::record('support_viewed', $workspace, ['grant_id' => $grant->id]);
        }

        return Inertia::render('admin/workspaces/show', [
            'workspace' => [
                ...$this->summary($workspace->newQuery()
                    ->join('users as owners', 'owners.id', '=', 'workspaces.owner_id')
                    ->select('workspaces.*', 'owners.email as owner_email')
                    ->addSelect([
                        'members_count' => DB::table('workspace_members')->selectRaw('count(*)')->whereColumn('workspace_members.workspace_id', 'workspaces.id'),
                        'transactions_count' => DB::table('transactions')->selectRaw('count(*)')->whereColumn('transactions.workspace_id', 'workspaces.id'),
                        'last_activity_at' => DB::table('transactions')->selectRaw('max(created_at)')->whereColumn('transactions.workspace_id', 'workspaces.id'),
                    ])
                    ->whereKey($workspace->id)->firstOrFail()),
                'timezone' => $workspace->timezone,
            ],
            'members' => $members,
            'support' => $grant ? [
                'expires_at' => $grant->expires_at->toIso8601String(),
                'granted_by' => $grant->grantor?->email,
            ] : null,
            'finances' => $finances,
        ]);
    }

    /** @return array<string, mixed> */
    private function summary(Workspace $w): array
    {
        $supportUntil = $w->getAttribute('support_until');

        return [
            'id' => $w->id,
            'slug' => $w->slug,
            'name' => $w->name,
            'profile' => $w->business_profile->value,
            'currency' => $w->base_currency->value,
            'owner_email' => $w->getAttribute('owner_email'),
            'members_count' => (int) $w->getAttribute('members_count'),
            'transactions_count' => (int) $w->getAttribute('transactions_count'),
            'last_activity_at' => $w->getAttribute('last_activity_at'),
            'support_active' => $supportUntil !== null,
            'created_at' => $w->created_at?->toIso8601String(),
        ];
    }
}
