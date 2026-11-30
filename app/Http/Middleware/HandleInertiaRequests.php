<?php

namespace App\Http\Middleware;

use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\DB;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'locale' => fn () => App::getLocale(),
            // Lazy: resolved at render time, after ResolveCurrentWorkspace has run.
            'workspace' => fn () => $this->currentWorkspace(),
            'workspaces' => fn () => $request->user()
                ? Workspace::query()
                    ->whereIn('id', DB::table('workspace_members')->where('user_id', $request->user()->getKey())->select('workspace_id'))
                    ->orderBy('name')
                    ->get(['slug', 'name', 'business_profile'])
                    ->map(fn (Workspace $w) => ['slug' => $w->slug, 'name' => $w->name, 'profile' => $w->business_profile->value])
                    ->all()
                : [],
        ];
    }

    /** @return array<string, mixed>|null */
    private function currentWorkspace(): ?array
    {
        $current = app(CurrentWorkspace::class);
        if (! $current->has()) {
            return null;
        }
        $w = $current->get();

        return [
            'slug' => $w->slug,
            'name' => $w->name,
            'profile' => $w->business_profile->value,
            'currency' => $w->base_currency->value,
            'timezone' => $w->timezone,
            'today' => $w->today(),
            'role' => $current->role()?->value,
            'canWrite' => $current->role()?->canWriteFinancialData() ?? false,
        ];
    }
}
