<?php

namespace App\Modules\Audit;

use App\Modules\Workspace\BelongsToWorkspace;
use Illuminate\Database\Eloquent\Model;
use LogicException;

/**
 * Append-only record of important financial changes.
 *
 * @property int $id
 * @property string $action
 * @property string $auditable_type
 * @property string $auditable_id
 * @property array<string, mixed>|null $before
 * @property array<string, mixed>|null $after
 */
class AuditLog extends Model
{
    use BelongsToWorkspace;

    public const UPDATED_AT = null;

    protected $fillable = ['user_id', 'action', 'auditable_type', 'auditable_id', 'before', 'after', 'ip_address', 'user_agent'];

    protected function casts(): array
    {
        return ['before' => 'array', 'after' => 'array'];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Audit logs are append-only.'));
        static::deleting(fn () => throw new LogicException('Audit logs are append-only.'));
    }

    /**
     * @param  array<string, mixed>|null  $before
     * @param  array<string, mixed>|null  $after
     */
    public static function record(string $action, Model $subject, ?array $before = null, ?array $after = null): self
    {
        $request = app()->runningInConsole() ? null : request();

        return self::create([
            'user_id' => auth()->id(),
            'action' => $action,
            'auditable_type' => class_basename($subject),
            'auditable_id' => (string) $subject->getKey(),
            'before' => $before,
            'after' => $after,
            'ip_address' => $request?->ip(),
            'user_agent' => $request ? substr((string) $request->userAgent(), 0, 255) : null,
        ]);
    }
}
