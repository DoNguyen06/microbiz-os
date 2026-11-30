<?php

namespace App\Modules\Ledger\Actions;

use App\Modules\Audit\AuditLog;
use App\Modules\Ledger\Domain\LedgerException;
use App\Modules\Ledger\Domain\Money;
use App\Modules\Ledger\Domain\MovementKind;
use App\Modules\Ledger\Domain\PaymentStatus;
use App\Modules\Ledger\Models\CashMovement;
use App\Modules\Ledger\Models\Transaction;
use Illuminate\Support\Facades\DB;

/**
 * Record a (partial) payment against an income or expense: customer pays us, or we pay a supplier.
 */
final class RecordPayment
{
    public function handle(string $transactionId, int $amountMinor, string $accountId, string $paidOn): CashMovement
    {
        Support::requireAmount($amountMinor);
        $paidOn = Support::requireDate($paidOn);
        $account = Support::requireAccount($accountId);

        return DB::transaction(function () use ($transactionId, $amountMinor, $account, $paidOn) {
            // Lock the transaction row so two concurrent payments cannot overpay it.
            $tx = Transaction::query()->live()->lockForUpdate()->find($transactionId)
                ?? throw new LedgerException('unknown_transaction');

            $paid = Money::fromDb($tx->payments()->sum('amount_minor'));
            if ($amountMinor > $tx->amount_minor - $paid) {
                throw new LedgerException('overpayment');
            }

            $movement = CashMovement::create([
                'account_id' => $account->id,
                'direction' => $tx->kind->settlementDirection(),
                'kind' => MovementKind::TransactionPayment,
                'amount_minor' => $amountMinor,
                'currency' => $tx->currency,
                'occurred_on' => $paidOn,
                'transaction_id' => $tx->id,
                'created_by' => Support::actorId(),
            ]);

            $before = $tx->payment_status->value;
            $tx->payment_status = PaymentStatus::fromAmounts($tx->amount_minor, Money::add($paid, $amountMinor));
            $tx->updated_by = Support::actorId();
            $tx->save();

            AuditLog::record('payment_recorded', $tx, ['payment_status' => $before], [
                'payment_status' => $tx->payment_status->value,
                'amount_minor' => $amountMinor,
                'account_id' => $account->id,
                'occurred_on' => $paidOn,
            ]);

            return $movement;
        });
    }
}
