<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Contacts\Actions\SaveContact;
use App\Modules\Ledger\Actions\RecordOwnerMovement;
use App\Modules\Ledger\Actions\RecordPayment;
use App\Modules\Ledger\Actions\RecordTransaction;
use App\Modules\Ledger\Actions\RecordTransfer;
use App\Modules\Ledger\Domain\AccountType;
use App\Modules\Ledger\Domain\MovementDirection;
use App\Modules\Ledger\Models\Account;
use App\Modules\Ledger\Models\Category;
use App\Modules\Ledger\Queries\LedgerQueries;
use App\Modules\Projects\Actions\SaveProject;
use App\Modules\Workspace\Actions\CreateWorkspace;
use App\Modules\Workspace\BusinessProfile;
use App\Modules\Workspace\CurrentWorkspace;
use App\Modules\Workspace\Models\Workspace;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

/**
 * Six months of realistic sample data for two businesses, owned by test@example.com:
 *   - "Mộc Coffee (demo)": a small coffee shop — daily sales over cash/bank/e-wallet,
 *     rent, salaries, supplies, weekly cash deposits, an unpaid catering order.
 *   - "Linh Studio (demo)": a freelance designer — projects with deposits, an overdue
 *     milestone, a monthly retainer, software subscriptions, owner withdrawals.
 *
 *   php artisan db:seed --class=DemoSeeder
 *
 * Deterministic (fixed random seed) and recorded through the real ledger actions.
 */
class DemoSeeder extends Seeder
{
    private CurrentWorkspace $current;

    public function run(): void
    {
        mt_srand(42);
        $this->current = app(CurrentWorkspace::class);
        $owner = User::query()->where('email', 'test@example.com')->first()
            ?? User::factory()->create(['name' => 'Test User', 'email' => 'test@example.com']);

        $this->coffeeShop($owner);
        $this->freelancer($owner);

        $this->current->clear();
        $this->command?->info('Demo businesses created for test@example.com.');
    }

    private function coffeeShop(User $owner): void
    {
        $today = CarbonImmutable::now('Asia/Ho_Chi_Minh')->startOfDay();
        $start = $today->subMonthsNoOverflow(5)->startOfMonth();

        $ws = app(CreateWorkspace::class)->handle($owner, 'Mộc Coffee (demo)', BusinessProfile::SmallBusiness, accounts: [
            ['name' => 'Két tiền mặt', 'type' => AccountType::Cash, 'opening_balance_minor' => 5_000_000],
            ['name' => 'Vietcombank', 'type' => AccountType::Bank, 'opening_balance_minor' => 42_000_000],
            ['name' => 'Ví MoMo', 'type' => AccountType::Ewallet, 'opening_balance_minor' => 1_200_000],
        ]);
        $this->backdate($ws, $start);

        $this->current->runAs($ws, function () use ($start, $today) {
            [$cash, $bank, $momo] = Account::query()->orderBy('created_at')->orderBy('name')->get()->sortBy(fn ($a) => array_search($a->type->value, ['cash', 'bank', 'ewallet'], true))->values()->all();
            $cat = fn (string $code, string $kind) => Category::query()->where('kind', $kind)->where('code', $code)->value('id');
            $record = app(RecordTransaction::class);
            $pay = app(RecordPayment::class);
            $ledger = app(LedgerQueries::class);

            $hatCauDat = app(SaveContact::class)->handle(['kind' => 'supplier', 'name' => 'Cà phê hạt Cầu Đất Farm']);
            $sua = app(SaveContact::class)->handle(['kind' => 'supplier', 'name' => 'Sữa tươi Long Thành']);
            $doiThong = app(SaveContact::class)->handle(['kind' => 'client', 'name' => 'Công ty Du lịch Đồi Thông', 'phone' => '0263 382 1122']);
            $homestay = app(SaveContact::class)->handle(['kind' => 'client', 'name' => 'Homestay Mây Lang Thang']);

            $expense = function (string $date, int $amount, string $code, string $desc, Account $from, ?string $contact = null) use ($record, $cat) {
                $record->handle(['kind' => 'expense', 'amount_minor' => $amount, 'transaction_date' => $date, 'category_id' => $cat($code, 'expense'),
                    'description' => $desc, 'settled' => true, 'account_id' => $from->id, 'contact_id' => $contact]);
            };

            for ($d = $start; $d <= $today; $d = $d->addDay()) {
                $date = $d->toDateString();
                $weekend = $d->isWeekend();
                $sales = $this->between($weekend ? 4_200_000 : 2_600_000, $weekend ? 6_400_000 : 4_100_000, 5_000);
                $cashPart = intdiv($sales * 42, 100000) * 1000;
                $momoPart = intdiv($sales * 18, 100000) * 1000;
                $tx = $record->handle(['kind' => 'income', 'amount_minor' => $sales, 'transaction_date' => $date,
                    'category_id' => $cat('sales', 'income'), 'description' => 'Doanh thu bán hàng trong ngày', 'settled' => false]);
                $pay->handle($tx->id, $cashPart, $cash->id, $date);
                $pay->handle($tx->id, $momoPart, $momo->id, $date);
                $pay->handle($tx->id, $sales - $cashPart - $momoPart, $bank->id, $date);

                if ($d->day === 1) {
                    $expense($date, 18_000_000, 'rent', 'Tiền thuê mặt bằng tháng', $bank);
                } elseif ($d->day === 5) {
                    $expense($date, 7_500_000, 'salary', 'Lương barista — Tuấn', $bank);
                    $expense($date, 6_800_000, 'salary', 'Lương phục vụ — Vy', $bank);
                    $expense($date, 4_200_000, 'salary', 'Lương part-time cuối tuần — Khoa', $bank);
                } elseif ($d->day === 10) {
                    $expense($date, $this->between(2_400_000, 3_300_000), 'utilities', 'Tiền điện, nước, Internet', $bank);
                } elseif ($d->day === 12) {
                    $expense($date, 349_000, 'software', 'Phần mềm order & Canva Pro', $bank);
                } elseif ($d->day === 15) {
                    $expense($date, $this->between(1_000_000, 2_200_000, 100_000), 'marketing', 'Quảng cáo Facebook & Google Maps', $bank);
                }
                if ($d->isTuesday()) {
                    $expense($date, $this->between(5_200_000, 7_800_000), 'supplies', 'Cà phê hạt Arabica Cầu Đất', $bank, $hatCauDat->id);
                }
                if ($d->isThursday()) {
                    $expense($date, $this->between(2_200_000, 3_400_000), 'supplies', 'Sữa tươi, kem, đường', $cash, $sua->id);
                }
                if ($d->isSaturday()) {
                    $expense($date, $this->between(800_000, 1_600_000), 'supplies', 'Bánh ngọt, trái cây, đá viên', $cash);
                }
                if ($d->day === 25) {
                    app(RecordOwnerMovement::class)->handle(MovementDirection::Out, $bank->id, 25_000_000, $date, 'Chủ quán rút tiền chi tiêu cá nhân');
                }
                if ($d->isSunday()) {
                    // deposit the drawer (keep a 3tr float) and sweep MoMo (keep 1tr) into the bank
                    foreach ([[$cash, 3_000_000, 'Nộp tiền két vào ngân hàng'], [$momo, 1_000_000, 'Rút tiền MoMo về ngân hàng']] as [$acc, $keep, $desc]) {
                        $amount = intdiv($ledger->accountBalance($acc, $date) - $keep, 100_000) * 100_000;
                        if ($amount > 0) {
                            app(RecordTransfer::class)->handle($acc->id, $bank->id, $amount, $date, $desc);
                        }
                    }
                }
            }

            // open receivables & payables
            $record->handle(['kind' => 'income', 'amount_minor' => 6_500_000, 'transaction_date' => $today->subDays(9)->toDateString(),
                'due_date' => $today->subDays(2)->toDateString(), 'category_id' => $cat('service', 'income'), 'contact_id' => $doiThong->id,
                'description' => 'Tiệc trà chiều đoàn khách 40 người', 'settled' => false]);
            $order = $record->handle(['kind' => 'income', 'amount_minor' => 3_200_000, 'transaction_date' => $today->subDays(4)->toDateString(),
                'due_date' => $today->addDays(10)->toDateString(), 'category_id' => $cat('service', 'income'), 'contact_id' => $homestay->id,
                'description' => 'Cung cấp cà phê túi lọc cho homestay', 'settled' => false]);
            $pay->handle($order->id, 1_000_000, $bank->id, $today->subDays(3)->toDateString());
            $record->handle(['kind' => 'expense', 'amount_minor' => 4_850_000, 'transaction_date' => $today->subDays(6)->toDateString(),
                'due_date' => $today->addDays(8)->toDateString(), 'category_id' => $cat('supplies', 'expense'), 'contact_id' => $hatCauDat->id,
                'description' => 'Lô hạt Honey process (công nợ 15 ngày)', 'settled' => false]);
        });
    }

    private function freelancer(User $owner): void
    {
        $today = CarbonImmutable::now('Asia/Ho_Chi_Minh')->startOfDay();
        $m0 = $today->subMonthsNoOverflow(5)->startOfMonth();
        $at = fn (int $month, int $day) => $m0->addMonthsNoOverflow($month)->setDay(min($day, $m0->addMonthsNoOverflow($month)->daysInMonth))->toDateString();
        $clamp = fn (string $date) => min($date, $today->toDateString());

        $ws = app(CreateWorkspace::class)->handle($owner, 'Linh Studio (demo)', BusinessProfile::Freelancer, accounts: [
            ['name' => 'Techcombank', 'type' => AccountType::Bank, 'opening_balance_minor' => 18_000_000],
            ['name' => 'Tiền mặt', 'type' => AccountType::Cash, 'opening_balance_minor' => 1_500_000],
        ]);
        $this->backdate($ws, $m0);

        $this->current->runAs($ws, function () use ($at, $clamp, $today) {
            $bank = Account::query()->where('type', 'bank')->firstOrFail();
            $cash = Account::query()->where('type', 'cash')->firstOrFail();
            $cat = fn (string $code, string $kind) => Category::query()->where('kind', $kind)->where('code', $code)->value('id');
            $record = app(RecordTransaction::class);
            $pay = app(RecordPayment::class);
            $contact = app(SaveContact::class);
            $project = app(SaveProject::class);

            $laXanh = $contact->handle(['kind' => 'client', 'name' => 'Công ty Trà Lá Xanh', 'email' => 'marketing@laxanh.example']);
            $bep = $contact->handle(['kind' => 'client', 'name' => 'Nhà hàng Bếp Nhà Mây', 'email' => 'hello@bepnhamay.example']);
            $finnow = $contact->handle(['kind' => 'client', 'name' => 'FinNow (startup fintech)', 'email' => 'product@finnow.example']);
            $mimosa = $contact->handle(['kind' => 'client', 'name' => 'Tiệm hoa Mimosa']);
            $song = $contact->handle(['kind' => 'client', 'name' => 'Sóng Creative Agency', 'email' => 'ops@song.example']);

            $p1 = $project->handle(['name' => 'Website Bếp Nhà Mây', 'contact_id' => $bep->id, 'status' => 'completed', 'budget_minor' => 32_000_000]);
            $p2 = $project->handle(['name' => 'Bộ nhận diện thương hiệu Lá Xanh', 'contact_id' => $laXanh->id, 'status' => 'active', 'budget_minor' => 45_000_000]);
            $p3 = $project->handle(['name' => 'UI/UX app FinNow v2', 'contact_id' => $finnow->id, 'status' => 'active', 'budget_minor' => 60_000_000]);
            $p4 = $project->handle(['name' => 'Bao bì Tết Mimosa', 'contact_id' => $mimosa->id, 'status' => 'active', 'budget_minor' => 18_000_000]);
            $p5 = $project->handle(['name' => 'Retainer thiết kế Sóng Agency', 'contact_id' => $song->id, 'status' => 'active']);

            $income = function (int $amount, string $date, string $code, string $desc, ?string $contactId, ?string $projectId, array $payments = [], ?string $due = null) use ($record, $pay, $cat, $bank) {
                $tx = $record->handle(['kind' => 'income', 'amount_minor' => $amount, 'transaction_date' => $date, 'category_id' => $cat($code, 'income'),
                    'description' => $desc, 'contact_id' => $contactId, 'project_id' => $projectId, 'settled' => false, 'due_date' => $due]);
                foreach ($payments as [$paidOn, $part, $account]) {
                    $pay->handle($tx->id, $part ?? $amount, ($account ?? $bank)->id, $paidOn);
                }
            };
            $expense = function (int $amount, string $date, string $code, string $desc, Account $from, ?string $projectId = null) use ($record, $cat) {
                $record->handle(['kind' => 'expense', 'amount_minor' => $amount, 'transaction_date' => $date, 'category_id' => $cat($code, 'expense'),
                    'description' => $desc, 'settled' => true, 'account_id' => $from->id, 'project_id' => $projectId]);
            };

            // Website Bếp Nhà Mây — done and fully paid
            $income(16_000_000, $at(0, 8), 'project_fee', 'Cọc 50% website', $bep->id, $p1->id, [[$at(0, 9), null, null]]);
            $income(16_000_000, $at(1, 20), 'project_fee', 'Thanh toán nghiệm thu website', $bep->id, $p1->id, [[$at(1, 27), null, null]]);
            $expense(2_900_000, $at(0, 15), 'software', 'Theme + hosting 1 năm cho khách', $bank, $p1->id);
            // Lá Xanh — deposit received, balance pending
            $income(22_500_000, $at(3, 3), 'project_fee', 'Cọc 50% bộ nhận diện', $laXanh->id, $p2->id, [[$at(3, 5), null, null]]);
            $income(22_500_000, $clamp($at(5, 18)), 'project_fee', 'Thanh toán đợt 2 — bàn giao logo & guideline', $laXanh->id, $p2->id, [],
                CarbonImmutable::parse($clamp($at(5, 18)))->addDays(14)->toDateString());
            $expense(1_350_000, $at(3, 12), 'other', 'Mua ảnh stock & font bản quyền', $bank, $p2->id);
            // FinNow — milestones, one overdue and partly paid
            $income(18_000_000, $at(2, 10), 'project_fee', 'Milestone 1 — research & wireframe', $finnow->id, $p3->id, [[$at(2, 24), null, null]]);
            $income(24_000_000, $at(4, 6), 'project_fee', 'Milestone 2 — UI 40 màn hình', $finnow->id, $p3->id, [[$at(4, 28), 10_000_000, null]], $at(4, 21));
            $expense(8_000_000, $at(3, 25), 'contractor', 'CTV vẽ illustration onboarding', $bank, $p3->id);
            // Mimosa — new
            $income(9_000_000, $clamp($at(5, 4)), 'project_fee', 'Cọc 50% thiết kế bao bì', $mimosa->id, $p4->id, [[$clamp($at(5, 4)), null, $cash]]);
            $expense(2_400_000, $clamp($at(5, 11)), 'supplies', 'In mẫu thử bao bì', $cash, $p4->id);

            for ($i = 0; $i <= 5; $i++) {
                if ($at($i, 1) > $today->toDateString()) {
                    break;
                }
                // monthly retainer, paid a week later — except the current month
                $income(12_000_000, $at($i, 1), 'retainer', 'Retainer thiết kế social hằng tháng', $song->id, $p5->id,
                    $i < 5 ? [[$at($i, 7), null, null]] : [], $at($i, 10));
                $expense(2_500_000, $at($i, 2), 'rent', 'Chỗ ngồi coworking', $bank);
                $expense(1_190_000, $at($i, 3), 'software', 'Adobe Creative Cloud', $bank);
                $expense(380_000, $at($i, 3), 'software', 'Figma Professional', $bank);
                $expense(320_000, $at($i, 9), 'utilities', 'Internet & 4G', $bank);
                foreach ([5, 13, 21] as $day) {
                    if ($at($i, $day) <= $today->toDateString()) {
                        $expense($this->between(60_000, 240_000), $at($i, $day), 'transport', 'Grab gặp khách', $cash);
                    }
                }
                if ($i % 2 === 1) {
                    $expense(1_500_000, $at($i, 14), 'marketing', 'Quảng cáo portfolio Behance/Instagram', $bank);
                }
                if ($at($i, 28) <= $today->toDateString()) {
                    app(RecordOwnerMovement::class)->handle(MovementDirection::Out, $bank->id, 15_000_000, $at($i, 28), 'Rút về tài khoản cá nhân');
                }
                if ($i === 2) {
                    app(RecordTransfer::class)->handle($bank->id, $cash->id, 2_000_000, $at($i, 15), 'Rút tiền mặt tiêu vặt công việc');
                }
            }
            $income(3_500_000, $at(2, 18), 'other', 'Bán template Notion trên Gumroad', null, null, [[$at(2, 21), null, null]]);
        });
    }

    /** Opening balances start on the first day of the sample period. */
    private function backdate(Workspace $workspace, CarbonImmutable $start): void
    {
        $this->current->runAs($workspace, fn () => Account::query()->update(['opening_balance_date' => $start->toDateString()]));
    }

    private function between(int $lo, int $hi, int $step = 1000): int
    {
        return intdiv(mt_rand($lo, $hi), $step) * $step;
    }
}
