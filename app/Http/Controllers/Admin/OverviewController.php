<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Modules\Workspace\BusinessProfile;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Platform-wide aggregates only. Uses the query builder on purpose: these are counts across
 * all tenants, never the content of anyone's books.
 */
class OverviewController extends Controller
{
    public function __invoke(): Response
    {
        $now = CarbonImmutable::now();
        $since = $now->subDays(30);

        $byProfile = DB::table('workspaces')->whereNull('deleted_at')
            ->groupBy('business_profile')->selectRaw('business_profile, count(*) as n')
            ->pluck('n', 'business_profile');

        // Sign-ups per week for the last 8 weeks (week starts Monday, UTC).
        $weekStart = $now->startOfWeek()->subWeeks(7)->startOfDay();
        $signups = DB::table('users')->where('created_at', '>=', $weekStart)->pluck('created_at')
            ->map(fn ($d) => CarbonImmutable::parse($d)->startOfWeek()->toDateString())
            ->countBy();
        $weeks = [];
        for ($i = 0; $i < 8; $i++) {
            $w = $weekStart->addWeeks($i)->toDateString();
            $weeks[] = ['week' => $w, 'users' => (int) ($signups[$w] ?? 0)];
        }

        return Inertia::render('admin/index', [
            'stats' => [
                'users' => DB::table('users')->count(),
                'users_verified' => DB::table('users')->whereNotNull('email_verified_at')->count(),
                'users_new_30d' => DB::table('users')->where('created_at', '>=', $since)->count(),
                'users_suspended' => DB::table('users')->whereNotNull('suspended_at')->count(),
                'workspaces' => DB::table('workspaces')->whereNull('deleted_at')->count(),
                'workspaces_new_30d' => DB::table('workspaces')->whereNull('deleted_at')->where('created_at', '>=', $since)->count(),
                'workspaces_active_30d' => DB::table('transactions')->where('created_at', '>=', $since)->distinct()->count('workspace_id'),
                'transactions' => DB::table('transactions')->count(),
                'support_grants_active' => DB::table('support_access_grants')->whereNull('revoked_at')->where('expires_at', '>', $now)->count(),
            ],
            'profiles' => collect(BusinessProfile::cases())
                ->map(fn (BusinessProfile $p) => ['profile' => $p->value, 'count' => (int) ($byProfile[$p->value] ?? 0)])
                ->values(),
            'signups' => $weeks,
        ]);
    }
}
