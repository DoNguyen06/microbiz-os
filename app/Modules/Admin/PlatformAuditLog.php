<?php

namespace App\Modules\Admin;

use Illuminate\Database\Eloquent\Model;
use LogicException;

/**
 * Append-only record of what platform staff did.
 *
 * @property int $id
 * @property int|null $admin_id
 * @property string $action
 * @property string $subject_type
 * @property string $subject_id
 * @property array<string, mixed>|null $meta
 */
class PlatformAuditLog extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['admin_id', 'action', 'subject_type', 'subject_id', 'meta', 'ip_address'];

    protected function casts(): array
    {
        return ['meta' => 'array'];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Platform audit logs are append-only.'));
        static::deleting(fn () => throw new LogicException('Platform audit logs are append-only.'));
    }

    /** @param  array<string, mixed>  $meta */
    public static function record(string $action, Model $subject, array $meta = []): self
    {
        $request = app()->runningInConsole() ? null : request();

        return self::create([
            'admin_id' => auth()->id(),
            'action' => $action,
            'subject_type' => class_basename($subject),
            'subject_id' => (string) $subject->getKey(),
            'meta' => $meta ?: null,
            'ip_address' => $request?->ip(),
        ]);
    }
}
