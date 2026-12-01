<?php

namespace App\Modules\Projects\Actions;

use App\Modules\Audit\AuditLog;
use App\Modules\Contacts\Models\Contact;
use App\Modules\Ledger\Domain\LedgerException;
use App\Modules\Ledger\Domain\Money;
use App\Modules\Projects\Models\Project;
use App\Modules\Workspace\CurrentWorkspace;
use Illuminate\Support\Facades\DB;

/** Create or update a project in the current workspace. */
final class SaveProject
{
    /**
     * @param  array{name: string, contact_id?: string|null, status: string, budget_minor?: int|null, starts_on?: string|null, ends_on?: string|null}  $data
     */
    public function handle(array $data, ?Project $project = null): Project
    {
        $contactId = ($data['contact_id'] ?? null) ?: null;
        if ($contactId !== null && ! Contact::query()->whereKey($contactId)->exists()) {
            throw new LedgerException('unknown_contact');
        }
        $budget = $data['budget_minor'] ?? null;
        if ($budget !== null && ($budget <= 0 || $budget > Money::MAX_AMOUNT)) {
            throw new LedgerException('invalid_amount');
        }

        return DB::transaction(function () use ($data, $project, $contactId, $budget) {
            $project ??= new Project(['currency' => app(CurrentWorkspace::class)->get()->base_currency]);
            $before = $project->exists ? $project->only(['name', 'contact_id', 'status', 'budget_minor']) : null;

            $project->fill([
                'name' => trim($data['name']),
                'contact_id' => $contactId,
                'status' => $data['status'],
                'budget_minor' => $budget,
                'starts_on' => ($data['starts_on'] ?? null) ?: null,
                'ends_on' => ($data['ends_on'] ?? null) ?: null,
            ])->save();

            AuditLog::record($before ? 'updated' : 'created', $project, $before, $project->only(['name', 'contact_id', 'status', 'budget_minor']));

            return $project;
        });
    }
}
