<?php

namespace App\Http\Controllers\Workspace;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Admin\SupportAccessGrant;
use App\Modules\Audit\AuditLog;
use App\Modules\Workspace\CurrentWorkspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The business owner decides whether platform support may look at their figures,
 * for how long, and can see every time they did.
 */
class SupportAccessController extends Controller
{
    public function show(CurrentWorkspace $current): Response
    {
        $workspace = $current->get();
        $grant = SupportAccessGrant::activeFor($workspace);

        $views = AuditLog::query()
            ->where('action', 'support_viewed')
            ->latest('id')
            ->limit(20)
            ->get(['id', 'user_id', 'created_at']);
        $names = User::query()->whereIn('id', $views->pluck('user_id')->filter())->pluck('email', 'id');

        return Inertia::render('workspace-settings/support', [
            'grant' => $grant ? ['expires_at' => $grant->expires_at->toIso8601String()] : null,
            'hours' => (int) config('microbiz.support_access.hours'),
            'canManage' => Gate::allows('manage-workspace'),
            'views' => $views->map(fn (AuditLog $l) => [
                'id' => $l->id,
                'by' => $names->get($l->user_id) ?? '—',
                'at' => $l->getAttribute('created_at')?->toIso8601String(),
            ])->values(),
        ]);
    }

    public function store(Request $request, CurrentWorkspace $current): RedirectResponse
    {
        Gate::authorize('manage-workspace');
        $workspace = $current->get();

        SupportAccessGrant::query()->active()->where('workspace_id', $workspace->id)
            ->update(['revoked_at' => now(), 'revoked_by' => $request->user()?->getKey()]);
        $grant = SupportAccessGrant::create([
            'workspace_id' => $workspace->id,
            'granted_by' => $request->user()?->getKey(),
            'expires_at' => now()->addHours((int) config('microbiz.support_access.hours')),
        ]);
        AuditLog::record('support_granted', $workspace, null, ['grant_id' => $grant->id, 'expires_at' => $grant->expires_at->toIso8601String()]);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('admin.support_granted')]);

        return back();
    }

    public function destroy(Request $request, CurrentWorkspace $current): RedirectResponse
    {
        Gate::authorize('manage-workspace');
        $workspace = $current->get();

        $revoked = SupportAccessGrant::query()->active()->where('workspace_id', $workspace->id)
            ->update(['revoked_at' => now(), 'revoked_by' => $request->user()?->getKey()]);
        if ($revoked > 0) {
            AuditLog::record('support_revoked', $workspace);
        }
        Inertia::flash('toast', ['type' => 'success', 'message' => __('admin.support_revoked')]);

        return back();
    }
}
