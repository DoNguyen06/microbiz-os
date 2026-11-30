<?php

namespace App\Modules\Ledger\Actions;

use App\Modules\Audit\AuditLog;
use App\Modules\Ledger\Domain\LedgerException;
use App\Modules\Ledger\Domain\MovementDirection;
use App\Modules\Ledger\Domain\MovementKind;
use App\Modules\Ledger\Models\CashMovement;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Move money between two of the workspace's own accounts.
 * Creates exactly two rows (out + in) sharing a transfer_id; totals and profit are unchanged.
 */
final class RecordTransfer
{
    /** @return array{0: CashMovement, 1: CashMovement} */
    public function handle(string $fromAccountId, string $toAccountId, int $amountMinor, string $date, ?string $description = null): array
    {
        Support::requireAmount($amountMinor);
        $date = Support::requireDate($date);
        if ($fromAccountId === $toAccountId) {
            throw new LedgerException('same_account');
        }
        $from = Support::requireAccount($fromAccountId);
        $to = Support::requireAccount($toAccountId);

        return DB::transaction(function () use ($from, $to, $amountMinor, $date, $description) {
            $transferId = (string) Str::ulid();
            $base = [
                'kind' => MovementKind::Transfer,
                'amount_minor' => $amountMinor,
                'currency' => $from->currency,
                'occurred_on' => $date,
                'transfer_id' => $transferId,
                'description' => $description,
                'created_by' => Support::actorId(),
            ];
            $out = CashMovement::create($base + ['account_id' => $from->id, 'direction' => MovementDirection::Out]);
            $in = CashMovement::create($base + ['account_id' => $to->id, 'direction' => MovementDirection::In]);

            AuditLog::record('transfer', $out, null, ['from' => $from->id, 'to' => $to->id, 'amount_minor' => $amountMinor, 'occurred_on' => $date]);

            return [$out, $in];
        });
    }
}
