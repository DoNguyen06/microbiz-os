<?php

namespace App\Modules\Admin;

use App\Models\User;
use App\Modules\Workspace\Models\Workspace;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Time-limited, read-only permission a business owner gives platform support.
 * Not tenant-scoped on purpose: it is read by the platform admin area.
 *
 * @property string $id
 * @property string $workspace_id
 * @property int $granted_by
 * @property CarbonImmutable $expires_at
 * @property CarbonImmutable|null $revoked_at
 * @property int|null $revoked_by
 * @property CarbonImmutable $created_at
 */
class SupportAccessGrant extends Model
{
    use HasUlids;

    protected $fillable = ['workspace_id', 'granted_by', 'expires_at', 'revoked_at', 'revoked_by'];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'revoked_at' => 'datetime'];
    }

    /** @param  Builder<self>  $query */
    public function scopeActive(Builder $query): void
    {
        $query->whereNull('revoked_at')->where('expires_at', '>', now());
    }

    public static function activeFor(Workspace $workspace): ?self
    {
        return self::query()->active()->where('workspace_id', $workspace->id)->latest('expires_at')->first();
    }

    /** @return BelongsTo<User, $this> */
    public function grantor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'granted_by');
    }
}
