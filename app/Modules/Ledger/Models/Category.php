<?php

namespace App\Modules\Ledger\Models;

use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Workspace\BelongsToWorkspace;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;

/**
 * @property string $id
 * @property TransactionKind $kind
 * @property string|null $code
 * @property string $name
 */
class Category extends Model
{
    use BelongsToWorkspace, HasUlids;

    protected $fillable = ['kind', 'code', 'name', 'color', 'is_system', 'archived_at'];

    protected function casts(): array
    {
        return [
            'kind' => TransactionKind::class,
            'is_system' => 'boolean',
            'archived_at' => 'datetime',
        ];
    }
}
