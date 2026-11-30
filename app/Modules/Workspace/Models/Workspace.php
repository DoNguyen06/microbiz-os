<?php

namespace App\Modules\Workspace\Models;

use App\Models\User;
use App\Modules\Ledger\Domain\Currency;
use App\Modules\Workspace\BusinessProfile;
use App\Modules\Workspace\WorkspaceRole;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\DB;

/**
 * A business (tenant). Everything financial belongs to exactly one workspace.
 *
 * @property string $id
 * @property string $slug
 * @property string $name
 * @property BusinessProfile $business_profile
 * @property Currency $base_currency
 * @property string $timezone
 * @property string $locale
 * @property int $week_starts_on
 * @property int $owner_id
 */
class Workspace extends Model
{
    use HasUlids, SoftDeletes;

    protected $fillable = ['slug', 'name', 'business_profile', 'base_currency', 'timezone', 'locale', 'week_starts_on', 'owner_id'];

    protected function casts(): array
    {
        return [
            'business_profile' => BusinessProfile::class,
            'base_currency' => Currency::class,
            'week_starts_on' => 'integer',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /** @return BelongsToMany<User, $this> */
    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'workspace_members')->withPivot('role', 'joined_at');
    }

    public function roleOf(User $user): ?WorkspaceRole
    {
        $role = DB::table('workspace_members')
            ->where('workspace_id', $this->id)
            ->where('user_id', $user->getKey())
            ->value('role');

        return is_string($role) ? WorkspaceRole::from($role) : null;
    }

    /** "Today" as the business sees it, in its own timezone. */
    public function today(): string
    {
        return CarbonImmutable::now($this->timezone)->toDateString();
    }
}
