<?php

use App\Http\Controllers\HomeController;
use App\Http\Controllers\OnboardingController;
use App\Http\Controllers\Workspace\CashFlowController;
use App\Http\Controllers\Workspace\CashMovementController;
use App\Http\Controllers\Workspace\DashboardController;
use App\Http\Controllers\Workspace\ReportController;
use App\Http\Controllers\Workspace\TransactionController;
use App\Http\Controllers\Workspace\TransactionPaymentController;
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
        ->middleware(ResolveCurrentWorkspace::class)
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
        });
});

require __DIR__.'/settings.php';
