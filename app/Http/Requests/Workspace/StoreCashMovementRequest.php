<?php

namespace App\Http\Requests\Workspace;

use Illuminate\Validation\Rule;

/** Transfer between own accounts, or owner contribution/withdrawal. */
class StoreCashMovementRequest extends LedgerRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        $isTransfer = $this->routeIs('workspace.transfers.store');

        return [
            'amount' => ['required', 'string', 'max:30'],
            'date' => ['required', 'date_format:Y-m-d'],
            'account_id' => ['required', 'string', 'max:26'],
            'to_account_id' => $isTransfer ? ['required', 'string', 'max:26', 'different:account_id'] : ['prohibited'],
            'direction' => $isTransfer ? ['prohibited'] : ['required', Rule::in(['in', 'out'])],
            'description' => ['nullable', 'string', 'max:255'],
        ];
    }
}
