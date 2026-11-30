<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * Guards /admin. Everyone who is not a platform admin gets a 404, so the area is not advertised.
 * Platform admins without two-factor authentication are sent to set it up first.
 */
class EnsurePlatformAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        abort_unless($user instanceof User && $user->is_platform_admin && ! $user->isSuspended(), 404);

        if (! $user->canOpenAdminArea()) {
            Inertia::flash('toast', ['type' => 'warning', 'message' => __('admin.require_2fa')]);

            return to_route('security.edit');
        }

        return $next($request);
    }
}
