<?php

use App\Models\User;
use App\Modules\Audit\AuditLog;
use App\Modules\Ledger\Actions\RecordTransaction;
use App\Modules\Ledger\Domain\PaymentStatus;
use App\Modules\Ledger\Models\Transaction;
use App\Modules\Reporting\Csv;
use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\WorkspaceRole;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->travelTo(new DateTimeImmutable('2026-11-30 10:00:00', new DateTimeZone('Asia/Ho_Chi_Minh')));
    $this->l = ledgerWorkspace('Mộc Coffee');
    $this->ws = ['workspace' => $this->l->workspace->slug];
    $this->actingAs($this->l->user);
});

function csvUpload(string $content, string $name = 'so-thu-chi.csv'): UploadedFile
{
    return UploadedFile::fake()->createWithContent($name, $content);
}

function txs(object $l): mixed
{
    return app(CurrentWorkspace::class)->runAs($l->workspace, fn () => Transaction::query()->orderBy('transaction_date')->get());
}

describe('export', function () {
    it('exports the period as UTF-8 CSV that Excel reads, safe against formula injection', function () {
        app(RecordTransaction::class)->handle(['kind' => 'income', 'amount_minor' => 1_500_000, 'transaction_date' => '2026-11-05',
            'category_id' => $this->l->income->id, 'settled' => true, 'account_id' => $this->l->cash->id, 'description' => 'Bán hàng ca sáng']);
        app(RecordTransaction::class)->handle(['kind' => 'expense', 'amount_minor' => 200_000, 'transaction_date' => '2026-11-06',
            'category_id' => $this->l->expense->id, 'settled' => false, 'description' => '=HYPERLINK("http://evil")']);
        app(RecordTransaction::class)->handle(['kind' => 'income', 'amount_minor' => 9_000, 'transaction_date' => '2026-10-31',
            'category_id' => $this->l->income->id, 'settled' => true, 'account_id' => $this->l->cash->id, 'description' => 'tháng trước']);
        $other = ledgerWorkspace('Khác');
        app(RecordTransaction::class)->handle(['kind' => 'income', 'amount_minor' => 7_000, 'transaction_date' => '2026-11-07',
            'category_id' => $other->income->id, 'settled' => false, 'description' => 'của doanh nghiệp khác']);
        $this->actingAs($this->l->user);

        $response = $this->get(route('workspace.exports.transactions', $this->ws + ['from' => '2026-11-01', 'to' => '2026-11-30']));
        $response->assertOk()->assertDownload("{$this->l->workspace->slug}_2026-11-01_2026-11-30.csv");
        $body = $response->streamedContent();

        expect($body)->toStartWith(Csv::BOM.'date,type,category')
            ->toContain('2026-11-05,income,Phí dự án,Bán hàng ca sáng,,,1500000,1500000,0,paid,,VND')
            ->toContain("\"'=HYPERLINK(\"\"http://evil\"\")\"")
            ->not->toContain('tháng trước')
            ->not->toContain('của doanh nghiệp khác');
    });
});

describe('import', function () {
    it('previews a Vietnamese spreadsheet, then imports only what the user confirms', function () {
        app(RecordTransaction::class)->handle(['kind' => 'expense', 'amount_minor' => 350_000, 'transaction_date' => '2026-11-26',
            'category_id' => $this->l->expense->id, 'settled' => true, 'account_id' => $this->l->cash->id, 'description' => 'Mua sữa tươi']);

        $csv = Csv::BOM.implode("\r\n", [
            'Ngày;Loại;Số tiền;Danh mục;Mô tả;Trạng thái;Tài khoản;Hạn thanh toán',
            '25/11/2026;thu;1,5tr;Phí dự án;Doanh thu ca sáng;đã nhận;Ngân hàng;',
            '26/11/2026;chi;350k;Phần mềm;Mua sữa tươi;đã trả;Tiền mặt;',        // already in the books
            '27/11/2026;Thu;5.000.000;Không có;Đặt tiệc công ty;chưa nhận;;10/12/2026',
            '27/11/2026;Thu;5.000.000;Không có;Đặt tiệc công ty;chưa nhận;;10/12/2026', // repeated in the file
            '31/11/2026;thu;100k;;Ngày sai;;;',
            '28/11/2026;hoàn tiền;100k;;Loại sai;;;',
            '28/11/2026;chi;abc;;Tiền sai;;;',
        ]);

        $response = $this->post(route('workspace.imports.analyse', $this->ws), ['file' => csvUpload($csv)]);
        $response->assertRedirect();
        $previewUrl = $response->headers->get('Location');

        $this->get($previewUrl)->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('imports/show')
            ->where('missing', [])
            ->where('counts', ['ok' => 2, 'duplicate' => 2, 'error' => 3])
            ->where('rows.0.amount_minor', 1_500_000)
            ->where('rows.0.date', '2026-11-25')
            ->where('rows.1.status', 'duplicate')
            ->where('rows.2.warnings.0', 'Không có danh mục "Không có" — dùng "Thu khác"')
            ->where('rows.3.status', 'duplicate'));

        expect(txs($this->l))->toHaveCount(1); // nothing written by the preview

        $token = basename(parse_url($previewUrl, PHP_URL_PATH));
        $this->post(route('workspace.imports.store', $this->ws + ['token' => $token]))->assertRedirect();

        $all = txs($this->l);
        expect($all)->toHaveCount(3);
        $party = $all->firstWhere('description', 'Đặt tiệc công ty');
        expect($party->amount_minor)->toBe(5_000_000)
            ->and($party->payment_status)->toBe(PaymentStatus::Unpaid)
            ->and($party->due_date)->toBe('2026-12-10')
            ->and($all->firstWhere('description', 'Doanh thu ca sáng')->payment_status)->toBe(PaymentStatus::Paid);
        app(CurrentWorkspace::class)->runAs($this->l->workspace, fn () => expect(AuditLog::where('action', 'csv_imported')->sole()->after)->toBe(['rows' => 2]));

        // the preview is single-use
        $this->post(route('workspace.imports.store', $this->ws + ['token' => $token]))->assertNotFound();
    });

    it('re-imports its own export', function () {
        app(RecordTransaction::class)->handle(['kind' => 'income', 'amount_minor' => 2_000_000, 'transaction_date' => '2026-11-05',
            'category_id' => $this->l->income->id, 'settled' => true, 'account_id' => $this->l->bank->id, 'description' => 'Logo']);
        $export = $this->get(route('workspace.exports.transactions', $this->ws + ['from' => '2026-11-01', 'to' => '2026-11-30']))->streamedContent();

        $location = $this->post(route('workspace.imports.analyse', $this->ws), ['file' => csvUpload($export)])->headers->get('Location');
        $this->get($location)->assertInertia(fn (Assert $p) => $p->where('counts', ['ok' => 0, 'duplicate' => 1, 'error' => 0]));
    });

    it('explains which required columns are missing', function () {
        $location = $this->post(route('workspace.imports.analyse', $this->ws), ['file' => csvUpload("Mô tả,Tiền\nabc,100k")])->headers->get('Location');
        $this->get($location)->assertInertia(fn (Assert $p) => $p->where('missing', ['date', 'type']));
    });

    it('keeps a preview private to the user and business that made it, and blocks viewers', function () {
        $location = $this->post(route('workspace.imports.analyse', $this->ws), ['file' => csvUpload("date,type,amount\n2026-11-01,income,1000")])->headers->get('Location');

        $viewer = User::factory()->create();
        $this->l->workspace->members()->attach($viewer->id, ['role' => WorkspaceRole::Viewer->value]);
        $this->actingAs($viewer)->get($location)->assertNotFound();
        $this->post(route('workspace.imports.analyse', $this->ws), ['file' => csvUpload("date,type,amount\n2026-11-01,income,1000")])->assertForbidden();

        $this->get(route('workspace.imports.template', $this->ws))->assertOk()->assertDownload('microbiz-mau-nhap.csv');
    });
});
