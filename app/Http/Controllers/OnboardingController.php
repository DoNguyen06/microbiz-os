<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreWorkspaceRequest;
use App\Modules\Ledger\Domain\AccountType;
use App\Modules\Workspace\Actions\CreateWorkspace;
use App\Modules\Workspace\BusinessProfile;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

/** Create a business: name, type, currency, timezone and opening balances. */
class OnboardingController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('onboarding', [
            'profiles' => array_map(fn (BusinessProfile $p) => $p->value, BusinessProfile::cases()),
            'timezones' => ['Asia/Ho_Chi_Minh', 'Asia/Bangkok', 'Asia/Singapore', 'Asia/Tokyo', 'Europe/London', 'America/New_York', 'UTC'],
        ]);
    }

    public function store(StoreWorkspaceRequest $request, CreateWorkspace $createWorkspace): RedirectResponse
    {
        $vi = app()->getLocale() === 'vi';
        $workspace = $createWorkspace->handle(
            owner: $request->user(),
            name: $request->string('name')->toString(),
            profile: BusinessProfile::from($request->string('profile')->toString()),
            currency: $request->currency(),
            timezone: $request->string('timezone')->toString(),
            locale: app()->getLocale(),
            accounts: [
                ['name' => $vi ? 'Tiền mặt' : 'Cash', 'type' => AccountType::Cash, 'opening_balance_minor' => $request->openingBalance('cash_opening')],
                ['name' => $vi ? 'Ngân hàng' : 'Bank', 'type' => AccountType::Bank, 'opening_balance_minor' => $request->openingBalance('bank_opening')],
            ],
        );

        return to_route('workspace.transactions.index', ['workspace' => $workspace->slug]);
    }
}
