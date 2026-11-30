import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    BarChart3,
    HandCoins,
    PiggyBank,
    ShieldCheck,
    Smartphone,
    Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/lib/i18n';
import { dashboard, login, register } from '@/routes';

const copy = {
    vi: {
        tagline: 'Biết rõ tiền của bạn. Hiểu doanh nghiệp của bạn.',
        lead: 'Quản lý thu chi, công nợ và dòng tiền cho quán nhỏ, freelancer và người kinh doanh một mình — không cần biết kế toán.',
        start: 'Bắt đầu miễn phí',
        login: 'Đăng nhập',
        open: 'Vào ứng dụng',
        features: [
            [
                'Doanh thu ≠ Lợi nhuận ≠ Tiền mặt',
                'Ba con số được tách rõ, mỗi con số có giải thích bằng lời thường.',
            ],
            [
                'Ai đang nợ bạn',
                'Theo dõi khoản chưa thu, khách trả nhiều lần, cảnh báo quá hạn.',
            ],
            [
                'Dòng tiền thật',
                'Tiền vào/ra theo từng tài khoản: két, ngân hàng, ví điện tử.',
            ],
            [
                'Nhập trong 10 giây',
                'Gõ 150k hay 1,5tr là đủ. Dùng tốt trên điện thoại.',
            ],
            [
                'Dữ liệu là của bạn',
                'Mỗi doanh nghiệp chỉ thấy dữ liệu của mình. Đội hỗ trợ chỉ xem khi bạn cho phép.',
            ],
            [
                'Báo cáo dễ hiểu',
                'Ngày, tuần, tháng; cơ cấu thu chi; lợi nhuận theo dự án.',
            ],
        ],
        note: 'Phục vụ quản trị nội bộ — không thay thế sổ sách kế toán hay kê khai thuế.',
    },
    en: {
        tagline: 'Know your money. Understand your business.',
        lead: 'Income, expenses, receivables and cash flow for small shops, freelancers and solo entrepreneurs — no accounting degree needed.',
        start: 'Get started free',
        login: 'Log in',
        open: 'Open the app',
        features: [
            [
                'Revenue ≠ Profit ≠ Cash',
                'Three separate numbers, each explained in plain words.',
            ],
            [
                'Who owes you',
                'Track unpaid income, partial payments and overdue invoices.',
            ],
            [
                'Real cash flow',
                'Money in and out per account: drawer, bank, e-wallet.',
            ],
            [
                'Record in 10 seconds',
                'Type 150k or 1.5m. Works great on your phone.',
            ],
            [
                'Your data stays yours',
                'Each business sees only its own data. Support looks only when you allow it.',
            ],
            [
                'Reports that make sense',
                'Day, week, month; breakdowns; profit per project.',
            ],
        ],
        note: 'For internal management — not a replacement for statutory accounting or tax filings.',
    },
};

const ICONS = [
    PiggyBank,
    HandCoins,
    Wallet,
    Smartphone,
    ShieldCheck,
    BarChart3,
];

export default function Welcome() {
    const { auth } = usePage().props;
    const c = copy[useLocale()];

    return (
        <>
            <Head title={c.tagline} />
            <div className="min-h-screen bg-background text-foreground">
                <header className="mx-auto flex max-w-6xl items-center justify-between p-4 md:p-6">
                    <div className="flex items-center gap-2 font-semibold">
                        <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
                            <BarChart3 className="size-4" />
                        </span>
                        MicroBiz OS
                    </div>
                    <nav className="flex items-center gap-2">
                        {auth.user ? (
                            <Button asChild>
                                <Link href={dashboard()}>{c.open}</Link>
                            </Button>
                        ) : (
                            <>
                                <Button variant="ghost" asChild>
                                    <Link href={login()}>{c.login}</Link>
                                </Button>
                                <Button asChild>
                                    <Link href={register()}>{c.start}</Link>
                                </Button>
                            </>
                        )}
                    </nav>
                </header>

                <main className="mx-auto max-w-6xl px-4 pb-16 md:px-6">
                    <section className="py-12 text-center md:py-20">
                        <h1 className="mx-auto max-w-3xl text-3xl font-semibold tracking-tight md:text-5xl">
                            {c.tagline}
                        </h1>
                        <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground md:text-lg">
                            {c.lead}
                        </p>
                        <div className="mt-8 flex justify-center gap-3">
                            <Button size="lg" asChild>
                                <Link
                                    href={auth.user ? dashboard() : register()}
                                >
                                    {auth.user ? c.open : c.start}
                                    <ArrowRight />
                                </Link>
                            </Button>
                            {!auth.user && (
                                <Button size="lg" variant="outline" asChild>
                                    <Link href={login()}>{c.login}</Link>
                                </Button>
                            )}
                        </div>
                    </section>

                    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {c.features.map(([title, body], i) => {
                            const Icon = ICONS[i];
                            return (
                                <div
                                    key={title}
                                    className="rounded-xl border p-5"
                                >
                                    <Icon className="mb-3 size-5 text-income" />
                                    <h2 className="font-medium">{title}</h2>
                                    <p className="mt-1 text-sm text-muted-foreground">
                                        {body}
                                    </p>
                                </div>
                            );
                        })}
                    </section>

                    <p className="mt-10 text-center text-xs text-muted-foreground">
                        {c.note}
                    </p>
                </main>
            </div>
        </>
    );
}
