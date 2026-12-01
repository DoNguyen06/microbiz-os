<?php

namespace App\Http\Controllers\Workspace;

use App\Http\Controllers\Controller;
use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Reporting\Csv;
use App\Modules\Reporting\TransactionCsvExporter;
use App\Modules\Reporting\TransactionCsvImporter;
use App\Modules\Workspace\CurrentWorkspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** CSV export of transactions, and a two-step CSV import (preview → confirm). */
class CsvController extends Controller
{
    public function export(Request $request, CurrentWorkspace $current, TransactionCsvExporter $exporter): StreamedResponse
    {
        $today = $current->get()->today();
        try {
            $range = new DateRange((string) $request->query('from', substr($today, 0, 7).'-01'), (string) $request->query('to', $today));
        } catch (InvalidArgumentException) {
            $range = DateRange::month(substr($today, 0, 7));
        }

        return $exporter->download($range);
    }

    public function template(): HttpResponse
    {
        $body = Csv::BOM
            .Csv::line(['Ngày', 'Loại', 'Số tiền', 'Danh mục', 'Mô tả', 'Trạng thái', 'Tài khoản', 'Hạn thanh toán', 'Khách hàng', 'Dự án'])
            .Csv::line(['25/11/2026', 'thu', '1.500.000', 'Bán hàng', 'Doanh thu ca sáng', 'đã nhận', 'Tiền mặt', '', '', ''])
            .Csv::line(['26/11/2026', 'chi', '350k', 'Nguyên vật liệu', 'Mua sữa tươi', 'đã trả', 'Tiền mặt', '', '', ''])
            .Csv::line(['27/11/2026', 'thu', '5tr', 'Dịch vụ', 'Đặt tiệc công ty', 'chưa nhận', '', '10/12/2026', '', '']);

        return response($body, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="microbiz-mau-nhap.csv"',
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('imports/create', ['maxRows' => TransactionCsvImporter::MAX_ROWS]);
    }

    public function analyse(Request $request, CurrentWorkspace $current, TransactionCsvImporter $importer): RedirectResponse
    {
        Gate::authorize('write-ledger');
        $request->validate(['file' => ['required', 'file', 'max:2048', 'mimetypes:text/csv,text/plain,application/csv,application/vnd.ms-excel']]);

        $result = $importer->analyse((string) file_get_contents($request->file('file')->getRealPath()));
        $token = Str::lower(Str::random(24));
        Cache::put($this->key($current, $request, $token), [
            'filename' => mb_substr($request->file('file')->getClientOriginalName(), 0, 120),
            ...$result,
        ], now()->addMinutes(30));

        return to_route('workspace.imports.show', ['token' => $token]);
    }

    public function show(Request $request, string $token, CurrentWorkspace $current): Response
    {
        $import = Cache::get($this->key($current, $request, $token));
        abort_if($import === null, 404);

        $rows = is_array($import['rows'] ?? null) ? array_values(array_filter($import['rows'], 'is_array')) : [];
        $counts = ['ok' => 0, 'duplicate' => 0, 'error' => 0];
        foreach ($rows as $r) {
            $counts[$r['status']]++;
        }

        return Inertia::render('imports/show', [
            'token' => $token,
            'filename' => $import['filename'],
            'missing' => $import['missing'],
            'columns' => $import['columns'],
            'counts' => $counts,
            'rows' => array_map(fn (array $r) => [
                'line' => $r['line'],
                'status' => $r['status'],
                'errors' => $r['errors'],
                'warnings' => $r['warnings'],
                'raw' => $r['raw'],
                'amount_minor' => $r['data']['amount_minor'] ?? null,
                'kind' => $r['data']['kind'] ?? null,
                'date' => $r['data']['transaction_date'] ?? null,
            ], array_slice($rows, 0, 500)),
        ]);
    }

    public function store(Request $request, string $token, CurrentWorkspace $current, TransactionCsvImporter $importer): RedirectResponse
    {
        Gate::authorize('write-ledger');
        $key = $this->key($current, $request, $token);
        $import = Cache::pull($key);
        abort_if($import === null, 404);

        $count = $importer->import($import['rows'], $request->boolean('include_duplicates'));
        Inertia::flash('toast', ['type' => 'success', 'message' => trans_choice('import.done', $count, ['count' => $count])]);

        return to_route('workspace.transactions.index', ['filter' => null]);
    }

    /** Import previews belong to one user in one workspace. */
    private function key(CurrentWorkspace $current, Request $request, string $token): string
    {
        abort_unless(preg_match('/^[a-z0-9]{24}$/', $token) === 1, 404);

        return "csv-import:{$current->id()}:{$request->user()?->getKey()}:{$token}";
    }
}
