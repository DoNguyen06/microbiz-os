<?php

namespace App\Modules\Reporting;

use App\Modules\Audit\AuditLog;
use App\Modules\Contacts\Models\Contact;
use App\Modules\Ledger\Actions\RecordTransaction;
use App\Modules\Ledger\Domain\MoneyParser;
use App\Modules\Ledger\Domain\TransactionKind;
use App\Modules\Ledger\Models\Account;
use App\Modules\Ledger\Models\Category;
use App\Modules\Ledger\Models\Transaction;
use App\Modules\Projects\Models\Project;
use App\Modules\Workspace\CurrentWorkspace;
use Carbon\CarbonImmutable;
use Carbon\Exceptions\InvalidFormatException;
use Illuminate\Support\Facades\DB;

/**
 * Two-step CSV import for the current workspace:
 *   1. analyse(): parse and validate every row, flag duplicates — nothing is written;
 *   2. import(): record the rows the user confirmed, all-or-nothing.
 *
 * Understands Vietnamese and English headers, d/m/Y or Y-m-d dates and amounts like "1,5tr".
 *
 * @phpstan-type ImportData array{kind: string, amount_minor: int, transaction_date: string, category_id: string, description: string, settled: bool, account_id: string|null, due_date: string|null, contact_id: string|null, project_id: string|null, fingerprint: string}
 * @phpstan-type ImportRow array{line: int, status: 'ok'|'duplicate'|'error', errors: list<string>, warnings: list<string>, data: ImportData|null, raw: array<string, string>}
 */
final class TransactionCsvImporter
{
    public const MAX_ROWS = 2000;

    private const FIELDS = ['date', 'type', 'amount', 'category', 'description', 'status', 'account', 'due_date', 'client', 'project'];

    /** normalized header => field */
    private const HEADERS = [
        'date' => 'date', 'ngay' => 'date', 'ngayphatsinh' => 'date', 'transactiondate' => 'date',
        'type' => 'type', 'loai' => 'type', 'kind' => 'type', 'thuchi' => 'type',
        'amount' => 'amount', 'sotien' => 'amount', 'tien' => 'amount',
        'category' => 'category', 'danhmuc' => 'category',
        'description' => 'description', 'mota' => 'description', 'noidung' => 'description', 'diengiai' => 'description',
        'status' => 'status', 'trangthai' => 'status',
        'account' => 'account', 'taikhoan' => 'account',
        'duedate' => 'due_date', 'han' => 'due_date', 'hanthanhtoan' => 'due_date',
        'client' => 'client', 'khachhang' => 'client', 'contact' => 'client', 'doitac' => 'client',
        'project' => 'project', 'duan' => 'project',
    ];

    private const INCOME = ['income', 'thu', 'thunhap', 'in', 'doanhthu'];

    private const EXPENSE = ['expense', 'chi', 'chiphi', 'out'];

    private const UNPAID = ['unpaid', 'pending', 'partial', 'chuatra', 'chuanhan', 'chuathanhtoan', 'no'];

    /**
     * @return array{columns: list<string>, rows: list<ImportRow>, missing: list<string>}
     */
    public function analyse(string $csv): array
    {
        $table = Csv::parse($csv);
        if ($table === []) {
            return ['columns' => [], 'rows' => [], 'missing' => ['date', 'type', 'amount']];
        }

        $header = array_shift($table);
        $map = [];
        foreach ($header as $i => $name) {
            $field = self::HEADERS[Csv::normalize($name)] ?? null;
            if ($field !== null && ! in_array($field, $map, true)) {
                $map[$i] = $field;
            }
        }
        $missing = array_values(array_diff(['date', 'type', 'amount'], $map));
        if ($missing !== []) {
            return ['columns' => array_values($map), 'rows' => [], 'missing' => $missing];
        }

        $workspace = app(CurrentWorkspace::class)->get();
        $categories = Category::query()->whereNull('archived_at')->get();
        $accounts = Account::query()->whereNull('archived_at')->orderBy('created_at')->get();
        $contacts = Contact::query()->whereNull('archived_at')->get()->keyBy(fn (Contact $c) => Csv::normalize($c->name));
        $projects = Project::query()->get()->keyBy(fn (Project $p) => Csv::normalize($p->name));
        $seen = [];
        $rows = [];

        foreach (array_slice($table, 0, self::MAX_ROWS) as $n => $cells) {
            $raw = array_fill_keys(self::FIELDS, '');
            foreach ($map as $i => $field) {
                $raw[$field] = $cells[$i] ?? '';
            }
            $errors = [];
            $warnings = [];

            $date = $this->parseDate($raw['date']);
            $date ?? $errors[] = __('import.errors.date', ['value' => $raw['date']]);

            $typeKey = Csv::normalize($raw['type']);
            $kind = in_array($typeKey, self::INCOME, true) ? TransactionKind::Income
                : (in_array($typeKey, self::EXPENSE, true) ? TransactionKind::Expense : null);
            $kind ?? $errors[] = __('import.errors.type', ['value' => $raw['type']]);

            $amount = MoneyParser::parse($raw['amount'], $workspace->base_currency);
            $amount ?? $errors[] = __('import.errors.amount', ['value' => $raw['amount']]);

            $category = null;
            if ($kind) {
                $wanted = Csv::normalize($raw['category']);
                $ofKind = $categories->filter(fn (Category $c) => $c->kind === $kind);
                $category = $wanted !== '' ? $ofKind->first(fn (Category $c) => Csv::normalize($c->name) === $wanted || Csv::normalize((string) $c->code) === $wanted) : null;
                if (! $category) {
                    $category = $ofKind->firstWhere('code', 'other') ?? $ofKind->first();
                    if ($wanted !== '') {
                        $warnings[] = __('import.warnings.category', ['value' => $raw['category'], 'used' => $category?->name]);
                    }
                }
            }

            $settled = ! in_array(Csv::normalize($raw['status']), self::UNPAID, true);
            $account = null;
            if ($settled) {
                $wanted = Csv::normalize($raw['account']);
                $account = ($wanted !== '' ? $accounts->first(fn (Account $a) => Csv::normalize($a->name) === $wanted) : null) ?? $accounts->first();
                if ($wanted !== '' && Csv::normalize($account->name ?? '') !== $wanted) {
                    $warnings[] = __('import.warnings.account', ['value' => $raw['account'], 'used' => $account?->name]);
                }
            }

            $dueDate = null;
            if (! $settled && $raw['due_date'] !== '') {
                $dueDate = $this->parseDate($raw['due_date']);
                $dueDate ?? $warnings[] = __('import.warnings.due_date', ['value' => $raw['due_date']]);
            }

            $contact = $raw['client'] !== '' ? $contacts->get(Csv::normalize($raw['client'])) : null;
            if ($raw['client'] !== '' && ! $contact) {
                $warnings[] = __('import.warnings.client', ['value' => $raw['client']]);
            }
            $project = $raw['project'] !== '' ? $projects->get(Csv::normalize($raw['project'])) : null;
            if ($raw['project'] !== '' && ! $project) {
                $warnings[] = __('import.warnings.project', ['value' => $raw['project']]);
            }

            if ($kind && ! $category) {
                $errors[] = __('import.errors.category');
            }
            if ($settled && ! $account) {
                $errors[] = __('import.errors.account');
            }

            $data = null;
            $status = 'error';
            if ($errors === [] && $date !== null && $kind !== null && $category !== null) {
                $description = mb_substr($raw['description'], 0, 255);
                $fingerprint = $this->fingerprint($date, $kind->value, $amount, $description);
                $data = [
                    'kind' => $kind->value,
                    'amount_minor' => $amount,
                    'transaction_date' => $date,
                    'category_id' => $category->id,
                    'description' => $description,
                    'settled' => $settled,
                    'account_id' => $account?->id,
                    'due_date' => $dueDate,
                    'contact_id' => $contact?->id,
                    'project_id' => $project?->id,
                    'fingerprint' => $fingerprint,
                ];
                $status = isset($seen[$fingerprint]) ? 'duplicate' : 'ok';
                $seen[$fingerprint] = true;
            }

            $rows[] = ['line' => $n + 2, 'status' => $status, 'errors' => $errors, 'warnings' => $warnings, 'data' => $data, 'raw' => $raw];
        }

        $this->flagExistingDuplicates($rows);

        return ['columns' => array_values($map), 'rows' => $rows, 'missing' => []];
    }

    /**
     * Record the analysed rows that are ok (and duplicates only when explicitly included).
     *
     * @param  list<ImportRow>  $rows
     */
    public function import(array $rows, bool $includeDuplicates = false): int
    {
        $record = app(RecordTransaction::class);

        return DB::transaction(function () use ($rows, $includeDuplicates, $record) {
            $count = 0;
            foreach ($rows as $row) {
                $data = $row['data'];
                if ($data === null || $row['status'] === 'error' || ($row['status'] === 'duplicate' && ! $includeDuplicates)) {
                    continue;
                }
                $record->handle([
                    'kind' => $data['kind'],
                    'amount_minor' => $data['amount_minor'],
                    'transaction_date' => $data['transaction_date'],
                    'category_id' => $data['category_id'],
                    'description' => $data['description'],
                    'settled' => $data['settled'],
                    'account_id' => $data['account_id'],
                    'due_date' => $data['due_date'],
                    'contact_id' => $data['contact_id'],
                    'project_id' => $data['project_id'],
                ]);
                $count++;
            }
            AuditLog::record('csv_imported', app(CurrentWorkspace::class)->get(), null, ['rows' => $count]);

            return $count;
        });
    }

    private function parseDate(string $value): ?string
    {
        $value = trim($value);
        foreach (['!Y-m-d', '!d/m/Y', '!d-m-Y', '!d.m.Y', '!j/n/Y'] as $format) {
            try {
                $d = CarbonImmutable::createFromFormat($format, $value, 'UTC');
            } catch (InvalidFormatException) {
                continue;
            }
            // Reject overflowed dates such as 31/11 → 01/12.
            if ($d !== null && $d->format(ltrim($format, '!')) === $value) {
                return $d->toDateString();
            }
        }

        return null;
    }

    private function fingerprint(string $date, string $kind, int $amount, string $description): string
    {
        return sha1(implode('|', [$date, $kind, $amount, Csv::normalize($description)]));
    }

    /** @param  list<ImportRow>  $rows */
    private function flagExistingDuplicates(array &$rows): void
    {
        $dates = collect($rows)->pluck('data.transaction_date')->filter()->unique()->values()->all();
        if ($dates === []) {
            return;
        }
        $existing = Transaction::query()->live()->whereIn('transaction_date', $dates)
            ->get(['transaction_date', 'kind', 'amount_minor', 'description'])
            ->mapWithKeys(fn (Transaction $t) => [$this->fingerprint($t->transaction_date, $t->kind->value, $t->amount_minor, (string) $t->description) => true]);

        foreach ($rows as &$row) {
            if ($row['status'] === 'ok' && $row['data'] !== null && isset($existing[$row['data']['fingerprint']])) {
                $row['status'] = 'duplicate';
            }
        }
    }
}
