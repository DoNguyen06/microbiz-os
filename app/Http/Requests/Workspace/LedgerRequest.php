<?php

namespace App\Http\Requests\Workspace;

use App\Modules\Ledger\Domain\MoneyParser;
use App\Modules\Workspace\CurrentWorkspace;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Validator;

/**
 * Base for requests that write money: requires write access to the current workspace
 * and parses the human-typed `amount` ("1,5tr", "150k", "1.250.000") into minor units.
 */
abstract class LedgerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('write-ledger');
    }

    /** @return array<int, callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator) {
            if (! $validator->errors()->has('amount') && $this->amountMinor() === null) {
                $validator->errors()->add('amount', __('ledger.errors.invalid_amount'));
            }
        }];
    }

    public function amountMinor(): ?int
    {
        return MoneyParser::parse((string) $this->input('amount'), app(CurrentWorkspace::class)->get()->base_currency);
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return collect(['amount', 'date', 'paid_on', 'due_date', 'category_id', 'account_id', 'to_account_id', 'description', 'reason'])
            ->mapWithKeys(fn (string $f) => [$f => __('ledger.attributes.'.$f)])
            ->all();
    }
}
