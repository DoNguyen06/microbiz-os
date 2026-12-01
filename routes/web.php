<?php

use App\Http\Controllers\Admin\OverviewController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\Admin\WorkspaceController as AdminWorkspaceController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\OnboardingController;
use App\Http\Controllers\Workspace\CashFlowController;
use App\Http\Controllers\Workspace\CashMovementController;
use App\Http\Controllers\Workspace\ContactController;
use App\Http\Controllers\Workspace\CsvController;
use App\Http\Controllers\Workspace\DashboardController;
use App\Http\Controllers\Workspace\ProjectController;
use App\Http\Controllers\Workspace\ReportController;
use App\Http\Controllers\Workspace\SupportAccessController;
use App\Http\Controllers\Workspace\TransactionController;
use App\Http\Controllers\Workspace\TransactionPaymentController;
use App\Http\Middleware\EnsurePlatformAdmin;
use App\Http\Middleware\ResolveCurrentWorkspace;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    // Sends the user to their last workspace, or to onboarding when they have none.
    Route::get('dashboard', HomeController::class)->name('dashboard');

    Route::get('onboarding', [OnboardingController::class, 'create'])->name('onboarding.create');
    Route::post('onboarding', [OnboardingController::class, 'store'])->name('onboarding.store');

    // Everything inside a business. ResolveCurrentWorkspace returns 404 for non-members.
    Route::prefix('w/{workspace}')
        ->middleware([ResolveCurrentWorkspace::class, 'throttle:app'])
        ->name('workspace.')
        ->group(function () {
            Route::get('/', fn () => to_route('workspace.dashboard'))->name('home');

            Route::get('dashboard', DashboardController::class)->name('dashboard');
            Route::get('cash-flow', CashFlowController::class)->name('cash-flow');
            Route::get('reports', ReportController::class)->name('reports');

            Route::get('transactions', [TransactionController::class, 'index'])->name('transactions.index');
            Route::post('transactions', [TransactionController::class, 'store'])->name('transactions.store');
            Route::post('transactions/{transaction}/payments', [TransactionPaymentController::class, 'store'])->name('transactions.payments.store');
            Route::post('transactions/{transaction}/void', [TransactionController::class, 'void'])->name('transactions.void');

            Route::post('transfers', [CashMovementController::class, 'transfer'])->name('transfers.store');
            Route::post('owner-movements', [CashMovementController::class, 'owner'])->name('owner-movements.store');

            Route::get('contacts', [ContactController::class, 'index'])->name('contacts.index');
            Route::post('contacts', [ContactController::class, 'store'])->name('contacts.store');
            Route::put('contacts/{contact}', [ContactController::class, 'update'])->name('contacts.update');
            Route::get('projects', [ProjectController::class, 'index'])->name('projects.index');
            Route::post('projects', [ProjectController::class, 'store'])->name('projects.store');
            Route::put('projects/{project}', [ProjectController::class, 'update'])->name('projects.update');

            Route::get('exports/transactions', [CsvController::class, 'export'])->name('exports.transactions');
            Route::get('imports/template', [CsvController::class, 'template'])->name('imports.template');
            Route::get('imports', [CsvController::class, 'create'])->name('imports.create');
            Route::post('imports', [CsvController::class, 'analyse'])->middleware('throttle:20,1')->name('imports.analyse');
            Route::get('imports/{token}', [CsvController::class, 'show'])->name('imports.show');
            Route::post('imports/{token}', [CsvController::class, 'store'])->name('imports.store');

            Route::get('settings/support', [SupportAccessController::class, 'show'])->name('support.show');
            Route::post('settings/support', [SupportAccessController::class, 'store'])->name('support.grant');
            Route::delete('settings/support', [SupportAccessController::class, 'destroy'])->name('support.revoke');
        });
});

// Platform administration (the SaaS operator). 404 for everyone else; 2FA required.
Route::middleware(['auth', 'verified', EnsurePlatformAdmin::class, 'throttle:app'])
    ->prefix('admin')
    ->name('admin.')
    ->group(function () {
        Route::get('/', OverviewController::class)->name('overview');
        Route::get('users', [AdminUserController::class, 'index'])->name('users.index');
        Route::post('users/{user}/suspend', [AdminUserController::class, 'suspend'])->name('users.suspend');
        Route::post('users/{user}/unsuspend', [AdminUserController::class, 'unsuspend'])->name('users.unsuspend');
        Route::post('users/{user}/verification', [AdminUserController::class, 'resendVerification'])->name('users.verification');
        Route::get('workspaces', [AdminWorkspaceController::class, 'index'])->name('workspaces.index');
        Route::get('workspaces/{workspace}', [AdminWorkspaceController::class, 'show'])->name('workspaces.show');
    });

require __DIR__.'/settings.php';
