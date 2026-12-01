<?php

namespace App\Providers;

use App\Models\User;
use App\Modules\Workspace\CurrentWorkspace;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // The tenant the current request/job acts in. `scoped` resets it between requests and queued jobs.
        $this->app->scoped(CurrentWorkspace::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();

        // Viewers can read and export; everyone else in the workspace can record money.
        Gate::define('write-ledger', fn (User $user): bool => app(CurrentWorkspace::class)->role()?->canWriteFinancialData() ?? false);

        // Generous per-user ceiling for the app itself; stops scripted abuse, never a real person.
        RateLimiter::for('app', fn (Request $request) => Limit::perMinute(300)->by((string) ($request->user()?->getKey() ?? $request->ip())));

        // Owners and admins of a business manage its settings (e.g. support access).
        Gate::define('manage-workspace', fn (User $user): bool => app(CurrentWorkspace::class)->role()?->canManageWorkspace() ?? false);
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
