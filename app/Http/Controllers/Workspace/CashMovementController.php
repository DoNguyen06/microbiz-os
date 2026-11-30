<?php

namespace App\Http\Controllers\Workspace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Workspace\StoreCashMovementRequest;
use App\Modules\Ledger\Actions\RecordOwnerMovement;
use App\Modules\Ledger\Actions\RecordTransfer;
use App\Modules\Ledger\Domain\MovementDirection;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

/** Money moves that are neither income nor expense: transfers and owner contributions/withdrawals. */
class CashMovementController extends Controller
{
    use RunsLedgerActions;

    public function transfer(StoreCashMovementRequest $request, RecordTransfer $transfer): RedirectResponse
    {
        $this->runLedger(fn () => $transfer->handle(
            $request->string('account_id')->toString(),
            $request->string('to_account_id')->toString(),
            (int) $request->amountMinor(),
            $request->string('date')->toString(),
            $request->input('description'),
        ));
        Inertia::flash('toast', ['type' => 'success', 'message' => __('ledger.toasts.saved')]);

        return back();
    }

    public function owner(StoreCashMovementRequest $request, RecordOwnerMovement $owner): RedirectResponse
    {
        $this->runLedger(fn () => $owner->handle(
            MovementDirection::from($request->string('direction')->toString()),
            $request->string('account_id')->toString(),
            (int) $request->amountMinor(),
            $request->string('date')->toString(),
            $request->input('description'),
        ));
        Inertia::flash('toast', ['type' => 'success', 'message' => __('ledger.toasts.saved')]);

        return back();
    }
}
