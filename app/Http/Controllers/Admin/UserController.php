<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Admin\PlatformAuditLog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/** Accounts: who signed up, verification, 2FA, suspension. No financial data. */
class UserController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('q'));

        $users = User::query()
            ->when($search !== '', function ($q) use ($search) {
                $like = '%'.mb_strtolower($search).'%';
                $q->where(fn ($w) => $w->whereRaw('lower(name) like ?', [$like])->orWhereRaw('lower(email) like ?', [$like]));
            })
            ->addSelect(['workspaces_count' => DB::table('workspace_members')->selectRaw('count(*)')->whereColumn('workspace_members.user_id', 'users.id')])
            ->orderByDesc('created_at')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'verified' => $u->email_verified_at !== null,
                'two_factor' => $u->two_factor_confirmed_at !== null,
                'is_platform_admin' => $u->is_platform_admin,
                'suspended_at' => $u->suspended_at?->toIso8601String(),
                'suspension_reason' => $u->suspension_reason,
                'workspaces_count' => (int) $u->getAttribute('workspaces_count'),
                'created_at' => $u->created_at?->toIso8601String(),
            ]);

        return Inertia::render('admin/users', ['users' => $users, 'filters' => ['q' => $search]]);
    }

    public function suspend(Request $request, User $user): RedirectResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'max:255']]);
        abort_if($user->is($request->user()) || $user->is_platform_admin, 422, __('admin.cannot_suspend'));

        $user->forceFill(['suspended_at' => now(), 'suspension_reason' => $data['reason']])->save();
        PlatformAuditLog::record('user_suspended', $user, ['reason' => $data['reason']]);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('admin.suspended')]);

        return back();
    }

    public function unsuspend(User $user): RedirectResponse
    {
        $user->forceFill(['suspended_at' => null, 'suspension_reason' => null])->save();
        PlatformAuditLog::record('user_unsuspended', $user);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('admin.unsuspended')]);

        return back();
    }

    public function resendVerification(User $user): RedirectResponse
    {
        abort_if($user->hasVerifiedEmail(), 422);
        $user->sendEmailVerificationNotification();
        PlatformAuditLog::record('verification_resent', $user);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('admin.verification_sent')]);

        return back();
    }
}
