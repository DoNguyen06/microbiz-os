<?php

use App\Models\User;
use App\Modules\Ledger\Models\Account;
use App\Modules\Ledger\Models\Category;
use App\Modules\Ledger\Queries\LedgerQueries;
use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\Models\Workspace;
use App\Modules\Workspace\WorkspaceRole;
use Inertia\Testing\AssertableInertia as Assert;

it('shows the onboarding form', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('onboarding.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('onboarding')->has('profiles', 3));
});

it('creates a business with categories, accounts and opening balances', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post(route('onboarding.store'), [
        'name' => 'Mộc Coffee',
        'profile' => 'small_business',
        'currency' => 'VND',
        'timezone' => 'Asia/Ho_Chi_Minh',
        'cash_opening' => '5tr',
        'bank_opening' => '42.000.000',
    ]);

    $workspace = Workspace::firstOrFail();
    $response->assertRedirect(route('workspace.transactions.index', ['workspace' => $workspace->slug]));
    expect($workspace->slug)->toBe('moc-coffee')
        ->and($workspace->roleOf($user))->toBe(WorkspaceRole::Owner);

    app(CurrentWorkspace::class)->runAs($workspace, function () {
        expect(Category::where('kind', 'income')->pluck('code')->all())->toBe(['sales', 'service', 'other'])
            ->and(Account::count())->toBe(2)
            ->and(app(LedgerQueries::class)->cashBalance())->toBe(47_000_000);
    });

    // the dashboard now lands on this business
    $this->get(route('dashboard'))->assertRedirect(route('workspace.transactions.index', ['workspace' => 'moc-coffee']));
});

it('rejects an unreadable opening balance', function () {
    $this->actingAs(User::factory()->create())
        ->post(route('onboarding.store'), [
            'name' => 'Test', 'profile' => 'freelancer', 'currency' => 'VND', 'timezone' => 'Asia/Ho_Chi_Minh',
            'cash_opening' => 'nhiều lắm',
        ])
        ->assertSessionHasErrors('cash_opening');

    expect(Workspace::count())->toBe(0);
});
