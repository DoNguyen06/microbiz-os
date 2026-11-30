<?php

namespace App\Http\Controllers\Workspace;

use App\Modules\Ledger\Domain\LedgerException;
use Illuminate\Validation\ValidationException;

/**
 * Turns business-rule violations from ledger actions into form errors on the right field
 * (or a 404 when the target record does not exist in this workspace).
 */
trait RunsLedgerActions
{
    /** reason => form field */
    private const ERROR_FIELDS = [
        'invalid_amount' => 'amount',
        'overpayment' => 'amount',
        'invalid_date' => 'date',
        'invalid_category' => 'category_id',
        'unknown_account' => 'account_id',
        'currency_mismatch' => 'account_id',
        'same_account' => 'to_account_id',
        'unknown_contact' => 'contact_id',
        'unknown_project' => 'project_id',
    ];

    /**
     * @template T
     *
     * @param  callable(): T  $action
     * @return T
     */
    protected function runLedger(callable $action): mixed
    {
        try {
            return $action();
        } catch (LedgerException $e) {
            abort_if($e->reason === 'unknown_transaction', 404);

            throw ValidationException::withMessages([
                self::ERROR_FIELDS[$e->reason] ?? 'amount' => __('ledger.errors.'.$e->reason),
            ]);
        }
    }
}
