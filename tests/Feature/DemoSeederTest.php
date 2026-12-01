<?php

use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Models\Account;
use App\Modules\Ledger\Models\Transaction;
use App\Modules\Ledger\Queries\LedgerQueries;
use App\Modules\Projects\Models\Project;
use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\Models\Workspace;
use Database\Seeders\DemoSeeder;

it('seeds two realistic demo businesses with sane balances', function () {
    $this->travelTo(new DateTimeImmutable('2026-11-30 10:00:00', new DateTimeZone('Asia/Ho_Chi_Minh')));
    $this->seed(DemoSeeder::class);

    $workspaces = Workspace::query()->orderBy('name')->get();
    expect($workspaces->pluck('name')->all())->toBe(['Linh Studio (demo)', 'Mộc Coffee (demo)']);

    foreach ($workspaces as $ws) {
        app(CurrentWorkspace::class)->runAs($ws, function () use ($ws) {
            $queries = app(LedgerQueries::class);
            expect(Transaction::count())->toBeGreaterThan(40);
            foreach (Account::all() as $account) {
                expect($queries->accountBalance($account))->toBeGreaterThanOrEqual(0, "{$ws->name} / {$account->name}");
            }
            expect($queries->outstanding(TransactionKind::Income, $ws->today()))->toBeGreaterThan(0);
        });
    }

    app(CurrentWorkspace::class)->runAs($workspaces->first(), fn () => expect(Project::count())->toBe(5));
});
