<?php

namespace App\Modules\Ledger\Actions;

use App\Modules\Audit\AuditLog;
use App\Modules\Ledger\Domain\MovementDirection;
use App\Modules\Ledger\Domain\MovementKind;
use App\Modules\Ledger\Models\CashMovement;
use Illuminate\Support\Facades\DB;

/**
 * Owner puts money into the business (contribution) or takes it out (withdrawal).
 * Changes cash, never revenue, expenses or profit.
 */
final class RecordOwnerMovement
{
    public function handle(MovementDirection $direction, string $accountId, int $amountMinor, string $date, ?string $description = null): CashMovement
    {
        Support::requireAmount($amountMinor);
        $date = Support::requireDate($date);
        $account = Support::requireAccount($accountId);

        return DB::transaction(function () use ($direction, $account, $amountMinor, $date, $description) {
            $movement = CashMovement::create([
                'account_id' => $account->id,
                'direction' => $direction,
                'kind' => $direction === MovementDirection::In ? MovementKind::OwnerContribution : MovementKind::OwnerWithdrawal,
                'amount_minor' => $amountMinor,
                'currency' => $account->currency,
                'occurred_on' => $date,
                'description' => $description,
                'created_by' => Support::actorId(),
            ]);
            AuditLog::record($movement->kind->value, $movement, null, ['amount_minor' => $amountMinor, 'account_id' => $account->id, 'occurred_on' => $date]);

            return $movement;
        });
    }
}
