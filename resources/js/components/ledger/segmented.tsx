import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Compact segmented control (tabs-style radio group). */
export function Segmented<T extends string>({
    value,
    onChange,
    options,
    className,
    label,
}: {
    value: T;
    onChange: (value: T) => void;
    options: { value: T; label: ReactNode }[];
    className?: string;
    label?: string;
}) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className={cn('inline-flex rounded-lg bg-muted p-1', className)}
        >
            {options.map((o) => (
                <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={value === o.value}
                    onClick={() => onChange(o.value)}
                    className={cn(
                        'flex-1 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                        value === o.value
                            ? 'bg-background text-foreground shadow-sm'
                            : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

export const selectClass =
    'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm dark:bg-input/30';
