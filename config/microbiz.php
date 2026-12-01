<?php

return [
    'admin' => [
        // Platform admins must have two-factor authentication confirmed to open /admin.
        'require_two_factor' => (bool) env('ADMIN_REQUIRE_2FA', true),
    ],

    'backup' => [
        // Database connection to back up (defaults to the app's default connection).
        'connection' => env('BACKUP_CONNECTION'),
        // Where dumps are written first (always local), and how many days to keep them.
        'path' => storage_path('app/backups'),
        'keep_days' => (int) env('BACKUP_KEEP_DAYS', 14),
        // Optional off-site copy: the name of a filesystem disk (e.g. an S3/R2 bucket). Empty = local only.
        'offsite_disk' => env('BACKUP_OFFSITE_DISK'),
        // pg_dump binary; on Windows e.g. "C:\Program Files\PostgreSQL\19\bin\pg_dump.exe".
        'pg_dump' => env('PG_DUMP_PATH', 'pg_dump'),
    ],

    'support_access' => [
        // How long a business owner's "let support look" permission lasts.
        'hours' => (int) env('SUPPORT_ACCESS_HOURS', 24),
    ],
];
