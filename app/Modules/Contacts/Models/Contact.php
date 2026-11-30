<?php

namespace App\Modules\Contacts\Models;

use App\Modules\Workspace\BelongsToWorkspace;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;

/**
 * Client or supplier.
 *
 * @property string $id
 * @property string $kind client|supplier|both
 * @property string $name
 */
class Contact extends Model
{
    use BelongsToWorkspace, HasUlids;

    protected $fillable = ['kind', 'name', 'email', 'phone', 'notes', 'archived_at'];

    protected function casts(): array
    {
        return ['archived_at' => 'datetime'];
    }
}
