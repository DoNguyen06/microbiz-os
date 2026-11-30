<?php

namespace App\Modules\Projects\Models;

use App\Modules\Contacts\Models\Contact;
use App\Modules\Ledger\Domain\Currency;
use App\Modules\Workspace\BelongsToWorkspace;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property string $id
 * @property string|null $contact_id
 * @property string $name
 * @property string $status planned|active|completed|cancelled
 * @property int|null $budget_minor
 * @property Currency $currency
 */
class Project extends Model
{
    use BelongsToWorkspace, HasUlids;

    protected $fillable = ['contact_id', 'name', 'status', 'budget_minor', 'currency', 'starts_on', 'ends_on'];

    protected function casts(): array
    {
        return [
            'budget_minor' => 'integer',
            'currency' => Currency::class,
        ];
    }

    /** @return BelongsTo<Contact, $this> */
    public function contact(): BelongsTo
    {
        return $this->belongsTo(Contact::class);
    }
}
