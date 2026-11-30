<?php

use App\Models\User;
use App\Modules\Ledger\Domain\AccountType;
use App\Modules\Ledger\Models\Account;
use App\Modules\Ledger\Models\Category;
use App\Modules\Workspace\Actions\CreateWorkspace;
use App\Modules\Workspace\BusinessProfile;
use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\Models\Workspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "pest()" function to bind different classes or traits.
|
*/

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

/*
|--------------------------------------------------------------------------
| Expectations
|--------------------------------------------------------------------------
|
| When you're writing tests, you often need to check that values meet certain conditions. The
| "expect()" function gives you access to a set of "expectations" methods that you can use
| to assert different things. Of course, you may extend the Expectation API at any time.
|
*/

expect()->extend('toBeOne', function () {
    return $this->toBe(1);
});

/*
|--------------------------------------------------------------------------
| Functions
|--------------------------------------------------------------------------
|
| While Pest is very powerful out-of-the-box, you may have some testing code specific to your
| project that you don't want to repeat in every file. Here you can also expose helpers as
| global functions to help you to reduce the number of lines of code in your test files.
|
*/

/**
 * A freelancer workspace acting as the current tenant, with two accounts:
 * cash (opening 1,000,000 ₫) and bank (opening 10,000,000 ₫).
 *
 * @return object{workspace: Workspace, user: User, cash: Account, bank: Account, income: Category, expense: Category}
 */
function ledgerWorkspace(string $name = 'Linh Studio'): object
{
    $user = User::factory()->create();
    $workspace = app(CreateWorkspace::class)->handle(
        owner: $user,
        name: $name,
        profile: BusinessProfile::Freelancer,
        accounts: [
            ['name' => 'Tiền mặt', 'type' => AccountType::Cash, 'opening_balance_minor' => 1_000_000],
            ['name' => 'Ngân hàng', 'type' => AccountType::Bank, 'opening_balance_minor' => 10_000_000],
        ],
    );
    app(CurrentWorkspace::class)->set($workspace);

    return (object) [
        'workspace' => $workspace,
        'user' => $user,
        'cash' => Account::where('type', 'cash')->firstOrFail(),
        'bank' => Account::where('type', 'bank')->firstOrFail(),
        'income' => Category::where('code', 'project_fee')->firstOrFail(),
        'expense' => Category::where('code', 'software')->firstOrFail(),
    ];
}
