<?php

namespace App\Http\Requests;

use App\Modules\Ledger\Domain\Currency;
use App\Modules\Ledger\Domain\MoneyParser;
use App\Modules\Workspace\BusinessProfile;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreWorkspaceRequest extends FormRequest
{
    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'profile' => ['required', Rule::enum(BusinessProfile::class)],
            'currency' => ['required', Rule::enum(Currency::class)],
            'timezone' => ['required', 'timezone:all'],
            'cash_opening' => ['nullable', 'string', 'max:30'],
            'bank_opening' => ['nullable', 'string', 'max:30'],
        ];
    }

    /** @return array<int, callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator) {
            foreach (['cash_opening', 'bank_opening'] as $field) {
                $raw = trim((string) $this->input($field));
                if ($raw !== '' && $raw !== '0' && $this->parse($raw) === null) {
                    $validator->errors()->add($field, __('ledger.errors.invalid_amount'));
                }
            }
        }];
    }

    public function currency(): Currency
    {
        return Currency::from($this->string('currency')->toString());
    }

    /** Opening balance in minor units; empty or "0" means zero. */
    public function openingBalance(string $field): int
    {
        $raw = trim((string) $this->input($field));

        return ($raw === '' || $raw === '0') ? 0 : (int) $this->parse($raw);
    }

    private function parse(string $raw): ?int
    {
        return MoneyParser::parse($raw, Currency::tryFrom((string) $this->input('currency')) ?? Currency::VND);
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return [
            'name' => __('ledger.attributes.business_name'),
            'profile' => __('ledger.attributes.profile'),
            'currency' => __('ledger.attributes.currency'),
            'timezone' => __('ledger.attributes.timezone'),
        ];
    }
}
