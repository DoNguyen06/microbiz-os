<?php

namespace App\Http\Middleware;

use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\Models\Workspace;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Symfony\Component\HttpFoundation\Response;

/**
 * Resolves `/w/{workspace}` (slug) to a workspace the signed-in user is a member of.
 * Anything else is a 404, so the existence of other businesses is never revealed.
 */
class ResolveCurrentWorkspace
{
    public function handle(Request $request, Closure $next): Response
    {
        $slug = $request->route('workspace');
        $user = $request->user();
        abort_unless(is_string($slug) && $user, 404);

        $workspace = Workspace::query()->where('slug', $slug)->first();
        $role = $workspace?->roleOf($user);
        if ($workspace === null || $role === null) {
            abort(404);
        }

        app(CurrentWorkspace::class)->set($workspace, $role);

        // Route helpers fill {workspace} automatically; controllers don't receive it as an argument.
        URL::defaults(['workspace' => $workspace->slug]);
        $request->route()?->forgetParameter('workspace');
        $request->session()->put('current_workspace', $workspace->slug);

        return $next($request);
    }
}
