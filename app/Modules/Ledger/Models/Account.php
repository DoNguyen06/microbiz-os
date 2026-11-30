<?php

namespace App\Modules\Ledger\Models;

use App\Modules\Ledger\Domain\AccountType;
use App\Modules\Ledger\Domain\Currency;
use App\Modules\Workspace\BelongsToWorkspace;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Where money is held: cash drawer, bank account, e-wallet.
 *
 * @property string $id
 * @property string $name
 * @property AccountType $type
 * @property Currency $currency
 * @property int $opening_balance_minor
 * @property string $opening_balance_date
 */
class Account extends Model
{
    use BelongsToWorkspace, HasUlids;

    protected $fillable = ['name', 'type', 'currency', 'opening_balance_minor', 'opening_balance_date', 'archived_at'];

    protected function casts(): array
    {
        return [
            'type' => AccountType::class,
            'currency' => Currency::class,
            'opening_balance_minor' => 'integer',
            'archived_at' => 'datetime',
        ];
    }

    /** @return HasMany<CashMovement, $this> */
    public function movements(): HasMany
    {
        return $this->hasMany(CashMovement::class);
    }
}
