<?php

use App\Models\User;
use App\Modules\Admin\PlatformAuditLog;
use App\Modules\Admin\SupportAccessGrant;
use App\Modules\Audit\AuditLog;
use App\Modules\Ledger\Actions\RecordTransaction;
use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\WorkspaceRole;
use Inertia\Testing\AssertableInertia as Assert;

// The SaaS operator's area: counts and metadata for everyone; a business's figures only
// while its owner allows it — and every look is logged where the owner can see it.

function platformAdmin(bool $twoFactor = true): User
{
    $user = User::factory()->create(['name' => 'Platform Admin']);
    $user->forceFill(['is_platform_admin' => true, 'two_factor_confirmed_at' => $twoFactor ? now() : null])->save();

    return $user;
}

beforeEach(function () {
    $this->shop = ledgerWorkspace('Mộc Coffee');
    app(RecordTransaction::class)->handle([
        'kind' => 'income', 'amount_minor' => 7_777_000, 'transaction_date' => $this->shop->workspace->today(),
        'category_id' => $this->shop->income->id, 'settled' => true, 'account_id' => $this->shop->bank->id,
    ]);
    $this->studio = ledgerWorkspace('Linh Studio');
    app(CurrentWorkspace::class)->clear();
    $this->admin = platformAdmin();
});

describe('access', function () {
    it('is invisible to guests and ordinary users', function () {
        $this->get(route('admin.overview'))->assertRedirect(route('login'));

        $this->actingAs($this->shop->user);
        foreach ([route('admin.overview'), route('admin.users.index'), route('admin.workspaces.index'), route('admin.workspaces.show', $this->shop->workspace)] as $url) {
            $this->get($url)->assertNotFound();
        }
        $this->post(route('admin.users.suspend', $this->studio->user), ['reason' => 'x'])->assertNotFound();
    });

    it('requires two-factor authentication', function () {
        $this->actingAs(platformAdmin(twoFactor: false))
            ->get(route('admin.overview'))
            ->assertRedirect(route('security.edit'));
    });

    it('is granted only from the command line', function () {
        $user = User::factory()->create(['email' => 'ops@microbiz.test']);
        $this->artisan('microbiz:admin', ['email' => 'OPS@microbiz.test'])->assertSuccessful();
        expect($user->fresh()->is_platform_admin)->toBeTrue();

        $this->artisan('microbiz:admin', ['email' => 'ops@microbiz.test', '--revoke' => true])->assertSuccessful();
        expect($user->fresh()->is_platform_admin)->toBeFalse()
            ->and(PlatformAuditLog::where('action', 'admin_revoked')->exists())->toBeTrue();

        // and never through a profile update
        $this->actingAs($user)->patch(route('profile.update'), ['name' => 'x', 'email' => 'ops@microbiz.test', 'is_platform_admin' => true]);
        expect($user->fresh()->is_platform_admin)->toBeFalse();
    });
});

it('shows platform totals without any amounts', function () {
    $response = $this->actingAs($this->admin)->get(route('admin.overview'));

    $response->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/index')
        ->where('stats.users', 3)
        ->where('stats.workspaces', 2)
        ->where('stats.transactions', 1)
        ->where('stats.workspaces_active_30d', 1)
        ->where('profiles.1', ['profile' => 'freelancer', 'count' => 2])
        ->has('signups', 8));
    expect($response->getContent())->not->toContain('7777000');
});

it('lists businesses with counts but hides figures until the owner allows support', function () {
    $this->actingAs($this->admin)
        ->get(route('admin.workspaces.index', ['q' => 'mộc']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/workspaces/index')
            ->has('workspaces.data', 1)
            ->where('workspaces.data.0.transactions_count', 1)
            ->where('workspaces.data.0.owner_email', $this->shop->user->email)
            ->where('workspaces.data.0.support_active', false));

    $response = $this->get(route('admin.workspaces.show', $this->shop->workspace));
    $response->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('admin/workspaces/show')
        ->where('finances', null)
        ->where('support', null)
        ->has('members', 1));
    expect($response->getContent())->not->toContain('7777000')
        ->and(PlatformAuditLog::where('action', 'support_viewed')->exists())->toBeFalse();
});

it('shows figures while support access is granted, logs every view, and stops on revoke or expiry', function () {
    $ws = ['workspace' => $this->shop->workspace->slug];

    // the owner opens access from their own Support page
    $this->actingAs($this->shop->user)->post(route('workspace.support.grant', $ws))->assertRedirect();

    $this->actingAs($this->admin)
        ->get(route('admin.workspaces.show', $this->shop->workspace))
        ->assertInertia(fn (Assert $page) => $page
            ->where('finances.revenue', 7_777_000)
            ->where('support.granted_by', $this->shop->user->email));

    // logged on both sides
    expect(PlatformAuditLog::where('action', 'support_viewed')->where('admin_id', $this->admin->id)->count())->toBe(1);
    app(CurrentWorkspace::class)->runAs($this->shop->workspace, fn () => expect(
        AuditLog::where('action', 'support_viewed')->where('user_id', $this->admin->id)->count()
    )->toBe(1));

    // the owner sees who looked
    $this->actingAs($this->shop->user)
        ->get(route('workspace.support.show', $ws))
        ->assertInertia(fn (Assert $page) => $page
            ->component('workspace-settings/support')
            ->has('grant')
            ->where('views.0.by', $this->admin->email));

    // revoke → hidden again
    $this->delete(route('workspace.support.revoke', $ws))->assertRedirect();
    $this->actingAs($this->admin)->get(route('admin.workspaces.show', $this->shop->workspace))
        ->assertInertia(fn (Assert $page) => $page->where('finances', null));

    // a new grant expires by itself
    $this->actingAs($this->shop->user)->post(route('workspace.support.grant', $ws));
    $this->travel(25)->hours();
    $this->actingAs($this->admin)->get(route('admin.workspaces.show', $this->shop->workspace))
        ->assertInertia(fn (Assert $page) => $page->where('finances', null));
});

it('only lets owners and admins of a business grant support access', function () {
    $member = User::factory()->create();
    $this->shop->workspace->members()->attach($member->id, ['role' => WorkspaceRole::Member->value]);
    $ws = ['workspace' => $this->shop->workspace->slug];

    $this->actingAs($member)->get(route('workspace.support.show', $ws))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('canManage', false));
    $this->post(route('workspace.support.grant', $ws))->assertForbidden();

    expect(SupportAccessGrant::count())->toBe(0);

    // and another business's owner cannot touch it at all
    $this->actingAs($this->studio->user)->post(route('workspace.support.grant', $ws))->assertNotFound();
});

describe('managing accounts', function () {
    it('suspends a user, who is signed out on their next request', function () {
        $this->actingAs($this->admin)
            ->post(route('admin.users.suspend', $this->studio->user), ['reason' => 'Spam'])
            ->assertRedirect();
        expect($this->studio->user->fresh()->suspended_at)->not->toBeNull()
            ->and(PlatformAuditLog::where('action', 'user_suspended')->first()->meta)->toBe(['reason' => 'Spam']);

        $this->actingAs($this->studio->user->fresh())
            ->get(route('dashboard'))
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('email');
        $this->assertGuest();

        $this->actingAs($this->admin)->post(route('admin.users.unsuspend', $this->studio->user))->assertRedirect();
        expect($this->studio->user->fresh()->suspended_at)->toBeNull();
    });

    it('needs a reason and never suspends yourself or another platform admin', function () {
        $this->actingAs($this->admin);
        $this->post(route('admin.users.suspend', $this->studio->user), ['reason' => ''])->assertSessionHasErrors('reason');
        $this->post(route('admin.users.suspend', $this->admin), ['reason' => 'x'])->assertStatus(422);
        $this->post(route('admin.users.suspend', platformAdmin()), ['reason' => 'x'])->assertStatus(422);
    });

    it('lists and searches users', function () {
        $this->actingAs($this->admin)
            ->get(route('admin.users.index', ['q' => $this->shop->user->email]))
            ->assertInertia(fn (Assert $page) => $page
                ->component('admin/users')
                ->has('users.data', 1)
                ->where('users.data.0.workspaces_count', 1)
                ->where('users.data.0.is_platform_admin', false));
    });
});
