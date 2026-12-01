<?php

use App\Models\User;
use App\Modules\Admin\SupportAccessGrant;
use App\Modules\Ledger\Actions\RecordTransaction;
use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\Models\Workspace;
use App\Modules\Workspace\WorkspaceRole;
use Illuminate\Support\Facades\DB;

// Deleting an account must not fail on the businesses (and financial data) it owns.

it('deletes a sole owner together with their business and its financial data', function () {
    $l = ledgerWorkspace('Một mình');
    app(RecordTransaction::class)->handle(['kind' => 'income', 'amount_minor' => 1_000, 'transaction_date' => '2026-11-01',
        'category_id' => $l->income->id, 'settled' => true, 'account_id' => $l->cash->id]);
    app(CurrentWorkspace::class)->clear();

    $this->actingAs($l->user)
        ->delete(route('profile.destroy'), ['password' => 'password'])
        ->assertRedirect('/');

    $this->assertGuest();
    expect(User::find($l->user->id))->toBeNull()
        ->and(Workspace::withTrashed()->find($l->workspace->id))->toBeNull()
        ->and(DB::table('transactions')->where('workspace_id', $l->workspace->id)->count())->toBe(0)
        ->and(DB::table('cash_movements')->where('workspace_id', $l->workspace->id)->count())->toBe(0);
});

it('refuses while the user owns a business that other people use', function () {
    $l = ledgerWorkspace('Có nhân viên');
    $staff = User::factory()->create();
    $l->workspace->members()->attach($staff->id, ['role' => WorkspaceRole::Member->value]);
    app(CurrentWorkspace::class)->clear();

    $this->actingAs($l->user)
        ->delete(route('profile.destroy'), ['password' => 'password'])
        ->assertSessionHasErrors('password');

    expect(User::find($l->user->id))->not->toBeNull()
        ->and(Workspace::find($l->workspace->id))->not->toBeNull();
});

it('deletes a member who once granted support access to someone else\'s business', function () {
    $l = ledgerWorkspace('Của người khác');
    $admin = User::factory()->create();
    $l->workspace->members()->attach($admin->id, ['role' => WorkspaceRole::Admin->value]);
    SupportAccessGrant::create(['workspace_id' => $l->workspace->id, 'granted_by' => $admin->id, 'expires_at' => now()->addDay()]);
    app(CurrentWorkspace::class)->clear();

    $this->actingAs($admin)
        ->delete(route('profile.destroy'), ['password' => 'password'])
        ->assertRedirect('/');

    expect(User::find($admin->id))->toBeNull()
        ->and(SupportAccessGrant::sole()->granted_by)->toBeNull()
        ->and(Workspace::find($l->workspace->id))->not->toBeNull();
});
