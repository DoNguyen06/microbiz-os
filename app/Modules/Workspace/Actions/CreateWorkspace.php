<?php

namespace App\Modules\Workspace\Actions;

use App\Models\User;
use App\Modules\Audit\AuditLog;
use App\Modules\Ledger\Domain\AccountType;
use App\Modules\Ledger\Domain\Currency;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Models\Account;
use App\Modules\Ledger\Models\Category;
use App\Modules\Workspace\BusinessProfile;
use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\Models\Workspace;
use App\Modules\Workspace\WorkspaceRole;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Onboarding: create a business, make the user its owner, and seed default categories
 * (by business profile) and money accounts with their opening balances.
 */
final class CreateWorkspace
{
    /**
     * @param  array<int, array{name: string, type: AccountType, opening_balance_minor: int}>|null  $accounts
     */
    public function handle(
        User $owner,
        string $name,
        BusinessProfile $profile,
        Currency $currency = Currency::VND,
        string $timezone = 'Asia/Ho_Chi_Minh',
        string $locale = 'vi',
        ?array $accounts = null,
    ): Workspace {
        return DB::transaction(function () use ($owner, $name, $profile, $currency, $timezone, $locale, $accounts) {
            $workspace = Workspace::create([
                'slug' => $this->uniqueSlug($name),
                'name' => trim($name),
                'business_profile' => $profile,
                'base_currency' => $currency,
                'timezone' => $timezone,
                'locale' => $locale,
                'owner_id' => $owner->id,
            ]);
            $workspace->members()->attach($owner->id, ['role' => WorkspaceRole::Owner->value]);

            $today = CarbonImmutable::now($timezone)->toDateString();
            $vi = $locale === 'vi';
            $accounts ??= [
                ['name' => $vi ? 'Tiền mặt' : 'Cash', 'type' => AccountType::Cash, 'opening_balance_minor' => 0],
                ['name' => $vi ? 'Ngân hàng' : 'Bank', 'type' => AccountType::Bank, 'opening_balance_minor' => 0],
            ];

            app(CurrentWorkspace::class)->runAs($workspace, function () use ($profile, $vi, $accounts, $currency, $today, $workspace) {
                foreach ([[TransactionKind::Income, $profile->defaultIncomeCategories()], [TransactionKind::Expense, BusinessProfile::defaultExpenseCategories()]] as [$kind, $list]) {
                    foreach ($list as [$code, $nameVi, $nameEn]) {
                        Category::create(['kind' => $kind, 'code' => $code, 'name' => $vi ? $nameVi : $nameEn, 'is_system' => true]);
                    }
                }
                foreach ($accounts as $a) {
                    Account::create([
                        'name' => $a['name'],
                        'type' => $a['type'],
                        'currency' => $currency,
                        'opening_balance_minor' => $a['opening_balance_minor'],
                        'opening_balance_date' => $today,
                    ]);
                }
                AuditLog::record('created', $workspace, null, ['name' => $workspace->name, 'profile' => $profile->value]);
            });

            return $workspace;
        });
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'business';
        $base = substr($base, 0, 50);
        $slug = $base;
        while (Workspace::withTrashed()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.Str::lower(Str::random(5));
        }

        return $slug;
    }
}
