<?php

namespace App\Http\Requests\Workspace;

use App\Modules\Ledger\Domain\TransactionKind;
use Illuminate\Validation\Rule;

class StoreTransactionRequest extends LedgerRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'kind' => ['required', Rule::enum(TransactionKind::class)],
            'amount' => ['required', 'string', 'max:30'],
            'date' => ['required', 'date_format:Y-m-d'],
            'category_id' => ['required', 'string', 'max:26'],
            'description' => ['nullable', 'string', 'max:255'],
            'settled' => ['required', 'boolean'],
            'account_id' => ['required_if:settled,true,1', 'nullable', 'string', 'max:26'],
            'paid_on' => ['nullable', 'date_format:Y-m-d'],
            'due_date' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date'],
            'contact_id' => ['nullable', 'string', 'max:26'],
            'project_id' => ['nullable', 'string', 'max:26'],
        ];
    }
}
