<?php

namespace App\Http\Requests\Workspace;

use App\Modules\Ledger\Domain\MoneyParser;
use App\Modules\Workspace\CurrentWorkspace;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SaveProjectRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Gate::allows('write-ledger');
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'contact_id' => ['nullable', 'string', 'max:26'],
            'status' => ['required', Rule::in(['planned', 'active', 'completed', 'cancelled'])],
            'budget' => ['nullable', 'string', 'max:30'],
            'starts_on' => ['nullable', 'date_format:Y-m-d'],
            'ends_on' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:starts_on'],
        ];
    }

    /** @return array<int, callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator) {
            if (trim((string) $this->input('budget')) !== '' && $this->budgetMinor() === null) {
                $validator->errors()->add('budget', __('ledger.errors.invalid_amount'));
            }
        }];
    }

    public function budgetMinor(): ?int
    {
        $raw = trim((string) $this->input('budget'));

        return $raw === '' ? null : MoneyParser::parse($raw, app(CurrentWorkspace::class)->get()->base_currency);
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['name' => __('ledger.attributes.name'), 'budget' => __('ledger.attributes.budget'), 'ends_on' => __('ledger.attributes.ends_on'), 'starts_on' => __('ledger.attributes.starts_on')];
    }
}
