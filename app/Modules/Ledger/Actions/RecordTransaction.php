<?php

namespace App\Modules\Ledger\Actions;

use App\Modules\Audit\AuditLog;
use App\Modules\Contacts\Models\Contact;
use App\Modules\Ledger\Domain\LedgerException;
use App\Modules\Ledger\Domain\MovementKind;
use App\Modules\Ledger\Domain\PaymentStatus;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Models\CashMovement;
use App\Modules\Ledger\Models\Category;
use App\Modules\Ledger\Models\Transaction;
use App\Modules\Projects\Models\Project;
use App\Modules\Workspace\CurrentWorkspace;
use Illuminate\Support\Facades\DB;

/**
 * Record income or an expense. When `settled` is true the money moved at the same time,
 * so a cash movement is created on `account_id` (dated `paid_on`, default = transaction date).
 */
final class RecordTransaction
{
    /**
     * @param  array{
     *     kind: TransactionKind|string, amount_minor: int, transaction_date: string, category_id: string,
     *     description?: string|null, contact_id?: string|null, project_id?: string|null, reference?: string|null,
     *     settled: bool, account_id?: string|null, paid_on?: string|null, due_date?: string|null
     * }  $input
     */
    public function handle(array $input): Transaction
    {
        $workspace = app(CurrentWorkspace::class)->get();
        $kind = $input['kind'] instanceof TransactionKind ? $input['kind'] : TransactionKind::from($input['kind']);

        Support::requireAmount($input['amount_minor']);
        $date = Support::requireDate($input['transaction_date']);

        $category = Category::query()->find($input['category_id']);
        if (! $category || $category->kind !== $kind) {
            throw new LedgerException('invalid_category');
        }
        if (! empty($input['contact_id']) && ! Contact::query()->whereKey($input['contact_id'])->exists()) {
            throw new LedgerException('unknown_contact');
        }
        if (! empty($input['project_id']) && ! Project::query()->whereKey($input['project_id'])->exists()) {
            throw new LedgerException('unknown_project');
        }

        $settled = (bool) $input['settled'];
        $dueDate = ! $settled && ! empty($input['due_date']) ? Support::requireDate($input['due_date']) : null;
        $account = $settled ? Support::requireAccount($input['account_id'] ?? null) : null;
        $paidOn = $settled ? Support::requireDate($input['paid_on'] ?? $date) : null;

        return DB::transaction(function () use ($input, $workspace, $kind, $date, $category, $settled, $dueDate, $account, $paidOn) {
            $tx = Transaction::create([
                'kind' => $kind,
                'amount_minor' => $input['amount_minor'],
                'currency' => $workspace->base_currency,
                'transaction_date' => $date,
                'due_date' => $dueDate,
                'payment_status' => $settled ? PaymentStatus::Paid : PaymentStatus::Unpaid,
                'category_id' => $category->id,
                'contact_id' => $input['contact_id'] ?? null ?: null,
                'project_id' => $input['project_id'] ?? null ?: null,
                'description' => isset($input['description']) ? mb_substr(trim($input['description']), 0, 255) : null,
                'reference' => $input['reference'] ?? null,
                'created_by' => Support::actorId(),
            ]);

            if ($settled) {
                CashMovement::create([
                    'account_id' => $account->id,
                    'direction' => $kind->settlementDirection(),
                    'kind' => MovementKind::TransactionPayment,
                    'amount_minor' => $tx->amount_minor,
                    'currency' => $tx->currency,
                    'occurred_on' => $paidOn,
                    'transaction_id' => $tx->id,
                    'created_by' => Support::actorId(),
                ]);
            }

            AuditLog::record('created', $tx, null, $tx->only(['kind', 'amount_minor', 'currency', 'transaction_date', 'category_id', 'description']));

            return $tx;
        });
    }
}
