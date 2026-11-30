import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/lib/i18n';
import { addMonths, monthLabel } from '@/lib/money';

/** ‹ Tháng 11/2026 › — cannot go past the business's current month. */
export function MonthPicker({
    month,
    maxMonth,
    onChange,
}: {
    month: string;
    maxMonth: string;
    onChange: (month: string) => void;
}) {
    const locale = useLocale();

    return (
        <div className="inline-flex items-center rounded-lg border">
            <Button
                variant="ghost"
                size="icon"
                aria-label="Previous month"
                onClick={() => onChange(addMonths(month, -1))}
            >
                <ChevronLeft />
            </Button>
            <span className="min-w-28 text-center text-sm font-medium">
                {monthLabel(month, locale)}
            </span>
            <Button
                variant="ghost"
                size="icon"
                aria-label="Next month"
                disabled={month >= maxMonth}
                onClick={() => onChange(addMonths(month, 1))}
            >
                <ChevronRight />
            </Button>
        </div>
    );
}

export function shortMonth(month: string, locale: 'vi' | 'en'): string {
    const [y, m] = month.split('-').map(Number);
    if (locale === 'vi') return `T${m}`;
    return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, m - 1, 1)));
}
