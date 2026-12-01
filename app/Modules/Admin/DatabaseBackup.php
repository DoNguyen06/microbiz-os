<?php

namespace App\Modules\Admin;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Symfony\Component\Process\Process;

/**
 * Nightly PostgreSQL backups: pg_dump custom format (compressed, restorable table by table),
 * local retention, optional off-site copy. Restore steps: docs/05-deployment.md.
 */
final class DatabaseBackup
{
    public const PREFIX = 'microbiz-';

    /** @return string absolute path of the new dump */
    public function run(): string
    {
        $connection = config('microbiz.backup.connection') ?: config('database.default');
        $db = config("database.connections.{$connection}");
        if (($db['driver'] ?? null) !== 'pgsql') {
            throw new RuntimeException("Backups support PostgreSQL only (current driver: {$db['driver']}).");
        }

        $dir = (string) config('microbiz.backup.path');
        File::ensureDirectoryExists($dir);
        $file = $dir.DIRECTORY_SEPARATOR.self::PREFIX.CarbonImmutable::now()->format('Ymd-His').'.dump';

        $process = new Process(
            [config('microbiz.backup.pg_dump'), '--format=custom', '--no-owner', '--no-privileges',
                '--host='.$db['host'], '--port='.$db['port'], '--username='.$db['username'], '--file='.$file, $db['database']],
            null,
            ['PGPASSWORD' => (string) $db['password']], // never on the command line
            null,
            600,
        );
        $process->run();

        if (! $process->isSuccessful() || ! is_file($file) || filesize($file) === 0) {
            @unlink($file);
            throw new RuntimeException('pg_dump failed: '.trim($process->getErrorOutput()));
        }

        if ($disk = config('microbiz.backup.offsite_disk')) {
            $stream = fopen($file, 'r');
            if ($stream === false) {
                throw new RuntimeException("Cannot read backup {$file} for the off-site copy.");
            }
            try {
                // The s3 disk is configured not to throw, so check the result explicitly.
                $stored = Storage::disk($disk)->put('backups/'.basename($file), $stream);
            } finally {
                fclose($stream);
            }
            if ($stored === false) {
                throw new RuntimeException("Off-site copy to disk [{$disk}] failed; the local backup is kept at {$file}.");
            }
        }

        return $file;
    }

    /**
     * Delete local backups older than the retention window.
     *
     * @return list<string> deleted file names
     */
    public function prune(?int $keepDays = null, ?CarbonImmutable $now = null): array
    {
        $dir = (string) config('microbiz.backup.path');
        if (! is_dir($dir)) {
            return [];
        }
        $cutoff = ($now ?? CarbonImmutable::now())->subDays($keepDays ?? (int) config('microbiz.backup.keep_days'))->getTimestamp();

        $deleted = [];
        foreach (File::files($dir) as $f) {
            if (str_starts_with($f->getFilename(), self::PREFIX) && $f->getMTime() < $cutoff) {
                File::delete($f->getPathname());
                $deleted[] = $f->getFilename();
            }
        }

        return $deleted;
    }
}
