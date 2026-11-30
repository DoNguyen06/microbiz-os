<?php

namespace App\Http\Controllers\Workspace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Workspace\RecordPaymentRequest;
use App\Modules\Ledger\Actions\RecordPayment;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

/** Customer pays (part of) an invoice, or the business pays (part of) a bill. */
class TransactionPaymentController extends Controller
{
    use RunsLedgerActions;

    public function store(RecordPaymentRequest $request, string $transaction, RecordPayment $record): RedirectResponse
    {
        $this->runLedger(fn () => $record->handle(
            $transaction,
            (int) $request->amountMinor(),
            $request->string('account_id')->toString(),
            $request->string('paid_on')->toString(),
        ));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('ledger.toasts.payment_recorded')]);

        return back();
    }
}
