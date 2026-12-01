<?php

namespace App\Console\Commands;

use App\Modules\Admin\DatabaseBackup;
use Illuminate\Console\Command;
use Throwable;

/**
 *   php artisan microbiz:backup            # dump + prune old dumps
 *   php artisan microbiz:backup --prune    # only prune
 *
 * Scheduled nightly in routes/console.php.
 */
class BackupDatabase extends Command
{
    protected $signature = 'microbiz:backup {--prune : Only delete old backups}';

    protected $description = 'Back up the PostgreSQL database and delete backups past the retention window';

    public function handle(DatabaseBackup $backup): int
    {
        if (! $this->option('prune')) {
            try {
                $file = $backup->run();
                $this->info('Backup written: '.basename($file).' ('.number_format((int) filesize($file) / 1024, 0).' KB)');
            } catch (Throwable $e) {
                // Fail loudly: the scheduler/monitoring must notice a missing backup.
                report($e);
                $this->error($e->getMessage());

                return self::FAILURE;
            }
        }

        $deleted = $backup->prune();
        $this->line('Pruned '.count($deleted).' old backup(s).');

        return self::SUCCESS;
    }
}
