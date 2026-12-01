<?php

namespace App\Modules\Reporting;

use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Ledger\Domain\Money;
use App\Modules\Ledger\Models\Transaction;
use App\Modules\Workspace\CurrentWorkspace;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Transactions of the current workspace as CSV (UTF-8 with BOM so Excel shows Vietnamese correctly).
 * The column names are the ones the importer understands, so an export can be re-imported.
 */
final class TransactionCsvExporter
{
    public const HEADER = ['date', 'type', 'category', 'description', 'client', 'project', 'amount', 'paid', 'outstanding', 'status', 'due_date', 'currency'];

    public function download(DateRange $range): StreamedResponse
    {
        $workspace = app(CurrentWorkspace::class)->get();
        $filename = "{$workspace->slug}_{$range->from}_{$range->to}.csv";

        return response()->streamDownload(function () use ($range) {
            echo Csv::BOM;
            echo Csv::line(self::HEADER);

            Transaction::query()->live()
                ->with(['category:id,name', 'contact:id,name', 'project:id,name', 'payments'])
                ->whereBetween('transaction_date', [$range->from, $range->to])
                ->orderBy('transaction_date')->orderBy('created_at')
                ->chunk(500, function ($chunk) {
                    foreach ($chunk as $t) {
                        /** @var Transaction $t */
                        $paid = 0;
                        foreach ($t->payments as $p) {
                            $paid = Money::add($paid, $p->amount_minor);
                        }
                        $amount = Money::of($t->amount_minor, $t->currency);
                        echo Csv::line([
                            $t->transaction_date,
                            $t->kind->value,
                            $t->category?->name,
                            $t->description,
                            $t->contact?->name,
                            $t->project?->name,
                            $amount->toDecimalString(),
                            Money::of($paid, $t->currency)->toDecimalString(),
                            Money::of(max(0, $t->amount_minor - $paid), $t->currency)->toDecimalString(),
                            $t->payment_status->value,
                            $t->due_date,
                            $t->currency->value,
                        ]);
                    }
                });
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
