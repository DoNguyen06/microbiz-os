<?php

namespace App\Modules\Workspace\Actions;

use App\Models\User;
use App\Modules\Workspace\Models\Workspace;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Delete a user and everything that belongs only to them.
 *
 * - A business they own alone is permanently deleted with all its data (the user's right to erasure).
 * - A business they own that other people still use blocks the deletion: ownership must be
 *   handed over first, so nobody else loses their books.
 */
final class DeleteUserAccount
{
    /** Call before signing the user out, so a refusal keeps them signed in with a form error. */
    public function assertDeletable(User $user): void
    {
        $shared = Workspace::withTrashed()->where('owner_id', $user->id)->get()
            ->filter(fn (Workspace $w) => DB::table('workspace_members')
                ->where('workspace_id', $w->id)->where('user_id', '!=', $user->id)->exists());

        if ($shared->isNotEmpty()) {
            throw ValidationException::withMessages([
                'password' => __('account.owns_shared_business', ['names' => $shared->pluck('name')->join(', ')]),
            ]);
        }
    }

    /** Call after signing out (logging out re-saves the user's remember token). */
    public function handle(User $user): void
    {
        DB::transaction(function () use ($user) {
            $this->assertDeletable($user);

            // Cascades remove members, ledger, contacts, projects, audit trail and support grants.
            Workspace::withTrashed()->where('owner_id', $user->id)->lockForUpdate()->get()
                ->each(fn (Workspace $w) => $w->forceDelete());
            $user->delete();
        });
    }
}
