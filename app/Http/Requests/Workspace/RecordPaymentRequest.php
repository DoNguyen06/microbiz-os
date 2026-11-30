<?php

namespace App\Http\Requests\Workspace;

class RecordPaymentRequest extends LedgerRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'amount' => ['required', 'string', 'max:30'],
            'account_id' => ['required', 'string', 'max:26'],
            'paid_on' => ['required', 'date_format:Y-m-d'],
        ];
    }
}
