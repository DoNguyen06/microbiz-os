<?php

use App\Models\User;
use App\Modules\Contacts\Models\Contact;
use App\Modules\Ledger\Actions\RecordPayment;
use App\Modules\Ledger\Actions\RecordTransaction;
use App\Modules\Projects\Models\Project;
use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\WorkspaceRole;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->travelTo(new DateTimeImmutable('2026-11-30 10:00:00', new DateTimeZone('Asia/Ho_Chi_Minh')));
    $this->l = ledgerWorkspace('Linh Studio');
    $this->ws = ['workspace' => $this->l->workspace->slug];
    $this->actingAs($this->l->user);
});

function inWs(object $l, Closure $fn): mixed
{
    return app(CurrentWorkspace::class)->runAs($l->workspace, $fn);
}

it('creates, edits and archives clients', function () {
    $this->post(route('workspace.contacts.store', $this->ws), ['kind' => 'client', 'name' => '  Trà Lá Xanh ', 'email' => 'hi@laxanh.vn'])
        ->assertSessionHasNoErrors();
    $contact = inWs($this->l, fn () => Contact::sole());
    expect($contact->name)->toBe('Trà Lá Xanh');

    $this->put(route('workspace.contacts.update', $this->ws + ['contact' => $contact->id]), ['kind' => 'both', 'name' => 'Lá Xanh', 'archived' => true])
        ->assertSessionHasNoErrors();
    inWs($this->l, fn () => expect($contact->fresh()->kind)->toBe('both')
        ->and($contact->fresh()->getAttribute('archived_at'))->not->toBeNull());

    // archived clients are hidden unless asked for
    $this->get(route('workspace.contacts.index', $this->ws))->assertInertia(fn (Assert $p) => $p->has('contacts', 0));
    $this->get(route('workspace.contacts.index', $this->ws + ['archived' => 1]))->assertInertia(fn (Assert $p) => $p->has('contacts', 1));

    $this->post(route('workspace.contacts.store', $this->ws), ['kind' => 'client', 'name' => '', 'email' => 'not-an-email'])
        ->assertSessionHasErrors(['name', 'email']);
});

it('shows what each client owes and what is overdue', function () {
    $client = inWs($this->l, fn () => Contact::create(['kind' => 'client', 'name' => 'FinNow']));
    $tx = app(RecordTransaction::class)->handle(['kind' => 'income', 'amount_minor' => 24_000_000, 'transaction_date' => '2026-11-01',
        'category_id' => $this->l->income->id, 'settled' => false, 'contact_id' => $client->id, 'due_date' => '2026-11-15']);
    app(RecordPayment::class)->handle($tx->id, 10_000_000, $this->l->bank->id, '2026-11-20');

    $this->get(route('workspace.contacts.index', $this->ws))
        ->assertOk()
        ->assertInertia(fn (Assert $p) => $p->component('contacts/index')
            ->where('contacts.0.billed_minor', 24_000_000)
            ->where('contacts.0.owed_to_us_minor', 14_000_000)
            ->where('contacts.0.overdue_minor', 14_000_000)
            ->where('contacts.0.transactions', 1));
});

it('creates projects with a typed budget and reports their profitability', function () {
    $client = inWs($this->l, fn () => Contact::create(['kind' => 'client', 'name' => 'Lá Xanh']));
    $this->post(route('workspace.projects.store', $this->ws), [
        'name' => 'Bộ nhận diện', 'contact_id' => $client->id, 'status' => 'active', 'budget' => '45tr',
        'starts_on' => '2026-11-01', 'ends_on' => '2026-12-31',
    ])->assertSessionHasNoErrors();
    $project = inWs($this->l, fn () => Project::sole());
    expect($project->budget_minor)->toBe(45_000_000);

    app(RecordTransaction::class)->handle(['kind' => 'income', 'amount_minor' => 22_500_000, 'transaction_date' => '2026-11-03',
        'category_id' => $this->l->income->id, 'settled' => true, 'account_id' => $this->l->bank->id, 'project_id' => $project->id]);
    app(RecordTransaction::class)->handle(['kind' => 'expense', 'amount_minor' => 1_350_000, 'transaction_date' => '2026-11-12',
        'category_id' => $this->l->expense->id, 'settled' => true, 'account_id' => $this->l->bank->id, 'project_id' => $project->id]);

    $this->get(route('workspace.projects.index', $this->ws))
        ->assertInertia(fn (Assert $p) => $p->component('projects/index')
            ->where('projects.0.client', 'Lá Xanh')
            ->where('projects.0.revenue', 22_500_000)
            ->where('projects.0.estimated_profit', 21_150_000)
            ->where('projects.0.margin_bps', 9_400)
            ->has('clients', 1));

    $this->put(route('workspace.projects.update', $this->ws + ['project' => $project->id]), ['name' => 'Bộ nhận diện', 'status' => 'completed', 'budget' => ''])
        ->assertSessionHasNoErrors();
    inWs($this->l, fn () => expect($project->fresh()->status)->toBe('completed')->and($project->fresh()->budget_minor)->toBeNull());

    $this->post(route('workspace.projects.store', $this->ws), ['name' => 'X', 'status' => 'active', 'budget' => 'nhiều', 'starts_on' => '2026-12-01', 'ends_on' => '2026-11-01'])
        ->assertSessionHasErrors(['budget', 'ends_on']);
});

it('keeps clients and projects inside their own business', function () {
    $other = ledgerWorkspace('Đối thủ');
    $theirs = inWs($other, fn () => Contact::create(['kind' => 'client', 'name' => 'Bí mật']));
    $theirProject = inWs($other, fn () => Project::create(['name' => 'Bí mật', 'currency' => 'VND', 'status' => 'active']));
    $this->actingAs($this->l->user);

    $this->put(route('workspace.contacts.update', $this->ws + ['contact' => $theirs->id]), ['kind' => 'client', 'name' => 'hacked'])->assertNotFound();
    $this->put(route('workspace.projects.update', $this->ws + ['project' => $theirProject->id]), ['name' => 'hacked', 'status' => 'active'])->assertNotFound();
    $this->post(route('workspace.projects.store', $this->ws), ['name' => 'Mine', 'status' => 'active', 'contact_id' => $theirs->id])->assertSessionHasErrors('contact_id');

    inWs($other, fn () => expect($theirs->fresh()->name)->toBe('Bí mật'));
});

it('lets viewers read but not change clients or projects', function () {
    $viewer = User::factory()->create();
    $this->l->workspace->members()->attach($viewer->id, ['role' => WorkspaceRole::Viewer->value]);
    $this->actingAs($viewer);

    $this->get(route('workspace.contacts.index', $this->ws))->assertOk();
    $this->get(route('workspace.projects.index', $this->ws))->assertOk();
    $this->post(route('workspace.contacts.store', $this->ws), ['kind' => 'client', 'name' => 'x'])->assertForbidden();
    $this->post(route('workspace.projects.store', $this->ws), ['name' => 'x', 'status' => 'active'])->assertForbidden();
});
