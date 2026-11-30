<?php

namespace App\Modules\Ledger\Models;

use App\Modules\Ledger\Domain\Currency;
use App\Modules\Ledger\Domain\MovementDirection;
use App\Modules\Ledger\Domain\MovementKind;
use App\Modules\Workspace\BelongsToWorkspace;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Real money moving in or out of an account. Drives cash flow and balances.
 *
 * @property string $id
 * @property string $account_id
 * @property MovementDirection $direction
 * @property MovementKind $kind
 * @property int $amount_minor
 * @property Currency $currency
 * @property string $occurred_on
 * @property string|null $transaction_id
 * @property string|null $transfer_id
 */
class CashMovement extends Model
{
    use BelongsToWorkspace, HasUlids;

    protected $fillable = [
        'account_id', 'direction', 'kind', 'amount_minor', 'currency', 'occurred_on',
        'transaction_id', 'transfer_id', 'description', 'created_by',
    ];

    protected function casts(): array
    {
        return [
            'direction' => MovementDirection::class,
            'kind' => MovementKind::class,
            'amount_minor' => 'integer',
            'currency' => Currency::class,
            'voided_at' => 'datetime',
        ];
    }

    /** @param  Builder<self>  $query */
    public function scopeLive(Builder $query): void
    {
        $query->whereNull($query->qualifyColumn('voided_at'));
    }

    /** @return BelongsTo<Account, $this> */
    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }

    /** @return BelongsTo<Transaction, $this> */
    public function transaction(): BelongsTo
    {
        return $this->belongsTo(Transaction::class);
    }
}
