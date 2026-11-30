<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Post-login landing: last used workspace → first membership → onboarding. */
class HomeController extends Controller
{
    public function __invoke(Request $request): RedirectResponse
    {
        $slugs = DB::table('workspace_members')
            ->join('workspaces', 'workspaces.id', '=', 'workspace_members.workspace_id')
            ->where('workspace_members.user_id', $request->user()?->getKey())
            ->whereNull('workspaces.deleted_at')
            ->orderBy('workspaces.name')
            ->pluck('workspaces.slug');

        if ($slugs->isEmpty()) {
            return to_route('onboarding.create');
        }

        $remembered = $request->session()->get('current_workspace');
        $slug = $slugs->contains($remembered) ? $remembered : $slugs->first();

        return to_route('workspace.transactions.index', ['workspace' => $slug]);
    }
}
