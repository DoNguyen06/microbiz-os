<?php

namespace App\Modules\Ledger\Models;

use App\Modules\Contacts\Models\Contact;
use App\Modules\Ledger\Domain\Currency;
use App\Modules\Ledger\Domain\Money;
use App\Modules\Ledger\Domain\PaymentStatus;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Projects\Models\Project;
use App\Modules\Workspace\BelongsToWorkspace;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * An economic event: income earned or expense incurred. Drives revenue & estimated profit.
 * Whether money actually moved is recorded separately in CashMovement.
 *
 * @property string $id
 * @property TransactionKind $kind
 * @property int $amount_minor
 * @property Currency $currency
 * @property string $transaction_date
 * @property string|null $due_date
 * @property PaymentStatus $payment_status derived from live payments — kept for fast filtering
 * @property string $category_id
 * @property string|null $contact_id
 * @property string|null $project_id
 * @property string|null $description
 * @property CarbonImmutable|null $voided_at (the app uses immutable dates — see AppServiceProvider)
 * @property string|null $void_reason
 * @property int|null $created_by
 * @property int|null $updated_by
 * @property int|string|null $paid_minor only on rows from LedgerQueries::openTransactions()
 */
class Transaction extends Model
{
    use BelongsToWorkspace, HasUlids;

    protected $fillable = [
        'kind', 'amount_minor', 'currency', 'transaction_date', 'due_date', 'payment_status',
        'category_id', 'contact_id', 'project_id', 'description', 'reference', 'created_by', 'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'kind' => TransactionKind::class,
            'amount_minor' => 'integer',
            'currency' => Currency::class,
            'payment_status' => PaymentStatus::class,
            'voided_at' => 'datetime',
        ];
    }

    public function amount(): Money
    {
        return Money::of($this->amount_minor, $this->currency);
    }

    /** @param  Builder<self>  $query */
    public function scopeLive(Builder $query): void
    {
        $query->whereNull($query->qualifyColumn('voided_at'));
    }

    /** @return HasMany<CashMovement, $this> */
    public function payments(): HasMany
    {
        return $this->hasMany(CashMovement::class)->whereNull('voided_at');
    }

    /** @return BelongsTo<Category, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /** @return BelongsTo<Contact, $this> */
    public function contact(): BelongsTo
    {
        return $this->belongsTo(Contact::class);
    }

    /** @return BelongsTo<Project, $this> */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function isVoided(): bool
    {
        return $this->voided_at !== null;
    }
}
