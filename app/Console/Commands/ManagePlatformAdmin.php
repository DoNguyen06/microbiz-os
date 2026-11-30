<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Modules\Admin\PlatformAuditLog;
use Illuminate\Console\Command;

/**
 * The only way to make someone a platform admin: run it on the server.
 *
 *   php artisan microbiz:admin you@example.com
 *   php artisan microbiz:admin you@example.com --revoke
 */
class ManagePlatformAdmin extends Command
{
    protected $signature = 'microbiz:admin {email : Email of an existing user} {--revoke : Remove platform admin rights}';

    protected $description = 'Grant or revoke platform admin rights (access to /admin)';

    public function handle(): int
    {
        $user = User::query()->whereRaw('lower(email) = ?', [mb_strtolower((string) $this->argument('email'))])->first();
        if (! $user) {
            $this->error('No user with that email.');

            return self::FAILURE;
        }

        $grant = ! $this->option('revoke');
        $user->forceFill(['is_platform_admin' => $grant])->save();
        PlatformAuditLog::record($grant ? 'admin_granted' : 'admin_revoked', $user, ['via' => 'artisan']);

        $this->info(($grant ? 'Granted' : 'Revoked')." platform admin for {$user->email}.");
        if ($grant && config('microbiz.admin.require_two_factor') && $user->two_factor_confirmed_at === null) {
            $this->warn('This user must enable two-factor authentication (Settings → Security) before /admin opens.');
        }

        return self::SUCCESS;
    }
}
