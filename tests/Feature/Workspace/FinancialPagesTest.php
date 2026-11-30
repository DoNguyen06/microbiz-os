<?php

use App\Models\User;
use App\Modules\Ledger\Actions\RecordOwnerMovement;
use App\Modules\Ledger\Actions\RecordTransaction;
use App\Modules\Ledger\Actions\RecordTransfer;
use App\Modules\Ledger\Domain\MovementDirection;
use App\Modules\Workspace\WorkspaceRole;
use Inertia\Testing\AssertableInertia as Assert;

// Dashboard, cash flow and reports: the numbers the owner sees, and who may see them.
// Fixture (freelancer; opening cash 1tr + bank 10tr):
//   Oct 05  income  10tr  received in bank on Oct 05
//   Nov 01  income  20tr  unpaid, due Nov 15  (→ overdue on Nov 30)
//   Nov 10  expense  5tr  paid from bank
//   Nov 20  owner withdrawal 3tr from bank
//   Nov 25  transfer 500k cash → bank

beforeEach(function () {
    $this->travelTo(new DateTimeImmutable('2026-11-30 10:00:00', new DateTimeZone('Asia/Ho_Chi_Minh')));
    $this->l = ledgerWorkspace('Linh Studio');
    $this->ws = ['workspace' => $this->l->workspace->slug];
    $record = app(RecordTransaction::class);

    $record->handle(['kind' => 'income', 'amount_minor' => 10_000_000, 'transaction_date' => '2026-10-05', 'category_id' => $this->l->income->id,
        'settled' => true, 'account_id' => $this->l->bank->id, 'description' => 'Website']);
    $record->handle(['kind' => 'income', 'amount_minor' => 20_000_000, 'transaction_date' => '2026-11-01', 'category_id' => $this->l->income->id,
        'settled' => false, 'due_date' => '2026-11-15', 'description' => 'Branding']);
    $record->handle(['kind' => 'expense', 'amount_minor' => 5_000_000, 'transaction_date' => '2026-11-10', 'category_id' => $this->l->expense->id,
        'settled' => true, 'account_id' => $this->l->bank->id, 'description' => 'Adobe']);
    app(RecordOwnerMovement::class)->handle(MovementDirection::Out, $this->l->bank->id, 3_000_000, '2026-11-20');
    app(RecordTransfer::class)->handle($this->l->cash->id, $this->l->bank->id, 500_000, '2026-11-25');

    $this->actingAs($this->l->user);
});

it('lands on the dashboard after login', function () {
    $this->get(route('dashboard'))->assertRedirect(route('workspace.dashboard', $this->ws));
    $this->get(route('workspace.home', $this->ws))->assertRedirect(route('workspace.dashboard', $this->ws));
});

it('keeps revenue, profit and cash separate on the dashboard', function () {
    $this->get(route('workspace.dashboard', $this->ws))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/index')
            ->where('month', '2026-11')
            ->where('asOf', '2026-11-30')
            ->where('summary', [
                'revenue' => 20_000_000,          // includes unpaid income
                'expenses' => 5_000_000,          // owner withdrawal is NOT an expense
                'estimated_profit' => 15_000_000,
                'cash_balance' => 13_000_000,     // 11tr + 10tr − 5tr − 3tr
                'receivables' => 20_000_000,
                'payables' => 0,
            ])
            ->where('previous.revenue', 10_000_000)
            ->where('overdueTotal', 20_000_000)
            ->has('series', 6)
            ->where('series.5', ['month' => '2026-11', 'a' => 20_000_000, 'b' => 5_000_000])
            ->where('series.4', ['month' => '2026-10', 'a' => 10_000_000, 'b' => 0])
            ->has('recent', 3)
            ->has('openItems', 1)
            ->where('openItems.0.description', 'Branding')
            ->has('accounts', 2)
            ->where('projects', []));
});

it('shows a past month with balances at month end, and never a future month', function () {
    $this->get(route('workspace.dashboard', $this->ws + ['month' => '2026-10']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('asOf', '2026-10-31')
            ->where('summary.revenue', 10_000_000)
            ->where('summary.cash_balance', 21_000_000));

    $this->get(route('workspace.dashboard', $this->ws + ['month' => '2027-03']))
        ->assertInertia(fn (Assert $page) => $page->where('month', '2026-11'));
});

it('reports cash flow by the date money moved, excluding internal transfers', function () {
    $this->get(route('workspace.cash-flow', $this->ws))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('cash-flow/index')
            ->where('opening', 21_000_000)
            ->where('closing', 13_000_000)
            ->where('cashFlow', [
                'inflow' => 0,
                'outflow' => 8_000_000,
                'net' => -8_000_000,
                'from_customers' => 0,
                'to_suppliers' => 5_000_000,
                'owner_contributions' => 0,
                'owner_withdrawals' => 3_000_000,
                'transfers' => 500_000,
            ])
            ->where('series.4', ['month' => '2026-10', 'a' => 10_000_000, 'b' => 0])
            ->has('movements', 4)
            ->where('accounts.0.balance_minor', 500_000)
            ->where('accounts.1.balance_minor', 12_500_000));
});

it('summarises a month, week and day with category breakdowns', function () {
    $this->get(route('workspace.reports', $this->ws))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('reports/index')
            ->where('period', 'month')
            ->where('range', ['from' => '2026-11-01', 'to' => '2026-11-30'])
            ->where('hasNext', false)
            ->where('summary.revenue', 20_000_000)
            ->where('summary.estimated_profit', 15_000_000)
            ->where('income', [['category' => 'Phí dự án', 'total' => 20_000_000, 'count' => 1]])
            ->where('expense', [['category' => 'Phần mềm', 'total' => 5_000_000, 'count' => 1]]));

    $this->get(route('workspace.reports', $this->ws + ['period' => 'week', 'date' => '2026-11-11']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('range', ['from' => '2026-11-09', 'to' => '2026-11-15'])
            ->where('hasNext', true)
            ->where('summary.expenses', 5_000_000)
            ->where('summary.revenue', 0));

    $this->get(route('workspace.reports', $this->ws + ['period' => 'day', 'date' => '2026-10-05']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('summary.revenue', 10_000_000)
            ->where('summary.inflow', 10_000_000));

    // garbage and future dates fall back safely
    $this->get(route('workspace.reports', $this->ws + ['period' => 'year', 'date' => '2099-01-01']))
        ->assertInertia(fn (Assert $page) => $page->where('period', 'month')->where('date', '2026-11-30'));
});

it('lets viewers read the financial pages', function () {
    $viewer = User::factory()->create();
    $this->l->workspace->members()->attach($viewer->id, ['role' => WorkspaceRole::Viewer->value]);
    $this->actingAs($viewer);

    foreach (['workspace.dashboard', 'workspace.cash-flow', 'workspace.reports'] as $route) {
        $this->get(route($route, $this->ws))->assertOk();
    }
});

it('hides the financial pages from other businesses', function () {
    $this->actingAs(User::factory()->create());

    foreach (['workspace.dashboard', 'workspace.cash-flow', 'workspace.reports'] as $route) {
        $this->get(route($route, $this->ws))->assertNotFound();
    }
});
