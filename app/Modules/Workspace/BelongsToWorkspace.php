<?php

namespace App\Modules\Workspace;

use App\Modules\Workspace\Models\Workspace;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

/**
 * For every tenant-owned model:
 *  - queries are always filtered to the current workspace (and fail when there is none);
 *  - new rows get the current workspace_id automatically;
 *  - a row can never be saved into a different workspace than the current one.
 *
 * @property string $workspace_id
 */
trait BelongsToWorkspace
{
    public static function bootBelongsToWorkspace(): void
    {
        static::addGlobalScope('workspace', function (Builder $builder) {
            $builder->where($builder->qualifyColumn('workspace_id'), app(CurrentWorkspace::class)->id());
        });

        static::creating(function ($model) {
            $current = app(CurrentWorkspace::class)->id();
            $model->workspace_id ??= $current;
            if ($model->workspace_id !== $current) {
                throw new LogicException('Refusing to create a record in another workspace.');
            }
        });

        static::updating(function ($model) {
            if ($model->isDirty('workspace_id')) {
                throw new LogicException('workspace_id is immutable.');
            }
        });
    }

    /** @return BelongsTo<Workspace, $this> */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }
}
