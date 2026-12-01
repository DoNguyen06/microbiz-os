<?php

use App\Modules\Admin\DatabaseBackup;
use Carbon\CarbonImmutable;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\File;

beforeEach(function () {
    $this->dir = storage_path('framework/testing/backups');
    File::deleteDirectory($this->dir);
    File::ensureDirectoryExists($this->dir);
    config(['microbiz.backup.path' => $this->dir, 'microbiz.backup.keep_days' => 14]);
});

afterEach(fn () => File::deleteDirectory($this->dir));

it('prunes only its own backups older than the retention window', function () {
    $old = $this->dir.'/microbiz-20261001-023000.dump';
    $recent = $this->dir.'/microbiz-20261125-023000.dump';
    $foreign = $this->dir.'/do-not-touch.txt';
    foreach ([$old, $recent, $foreign] as $f) {
        File::put($f, 'x');
    }
    touch($old, strtotime('2026-10-01'));
    touch($recent, strtotime('2026-11-25'));
    touch($foreign, strtotime('2026-01-01'));

    $deleted = app(DatabaseBackup::class)->prune(now: CarbonImmutable::parse('2026-12-01'));

    expect($deleted)->toBe(['microbiz-20261001-023000.dump'])
        ->and(File::exists($recent))->toBeTrue()
        ->and(File::exists($foreign))->toBeTrue();
});

it('refuses to back up anything but PostgreSQL and reports failure', function () {
    config(['microbiz.backup.connection' => 'sqlite']);

    $this->artisan('microbiz:backup')->assertFailed();
});

it('reports failure and leaves no empty file when pg_dump fails', function () {
    config([
        'microbiz.backup.connection' => 'pgsql',
        'microbiz.backup.pg_dump' => base_path('does-not-exist/pg_dump'),
    ]);

    $this->artisan('microbiz:backup')->assertFailed();
    expect(File::files($this->dir))->toBe([]);
});

it('is scheduled every night', function () {
    $events = collect(app(Schedule::class)->events())->map(fn ($e) => $e->command.' @ '.$e->expression);

    expect($events->first(fn ($e) => str_contains($e, 'microbiz:backup')))->toEndWith('@ 30 2 * * *');
});
