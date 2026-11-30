<?php

namespace App\Modules\Ledger\Actions;

use App\Modules\Audit\AuditLog;
use App\Modules\Ledger\Domain\LedgerException;
use App\Modules\Ledger\Models\CashMovement;
use App\Modules\Ledger\Models\Transaction;
use Illuminate\Support\Facades\DB;

/**
 * Financial records are never hard-deleted. Voiding removes the transaction and every
 * payment attached to it from all figures, and leaves a trail in the audit log.
 */
final class VoidTransaction
{
    public function handle(string $transactionId, string $reason): Transaction
    {
        $reason = mb_substr(trim($reason), 0, 255) ?: '—';

        return DB::transaction(function () use ($transactionId, $reason) {
            $tx = Transaction::query()->live()->lockForUpdate()->find($transactionId)
                ?? throw new LedgerException('unknown_transaction');

            $now = now();
            $voidedPayments = CashMovement::query()->live()->where('transaction_id', $tx->id)->update(['voided_at' => $now, 'updated_at' => $now]);

            $tx->voided_at = $now;
            $tx->void_reason = $reason;
            $tx->updated_by = Support::actorId();
            $tx->save();

            AuditLog::record('voided', $tx, ['amount_minor' => $tx->amount_minor], ['reason' => $reason, 'payments_voided' => $voidedPayments]);

            return $tx;
        });
    }
}
