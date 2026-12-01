<?php

use Illuminate\Support\Facades\Schedule;

// Production cron runs `php artisan schedule:run` every minute (see docs/05-deployment.md).

// Nightly database backup at 02:30 server time, then prune backups past the retention window.
Schedule::command('microbiz:backup')
    ->dailyAt('02:30')
    ->withoutOverlapping()
    ->onOneServer();

// Housekeeping.
Schedule::command('auth:clear-resets')->daily();
Schedule::command('model:prune')->daily();
