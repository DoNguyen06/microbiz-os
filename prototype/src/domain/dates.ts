import type { DateRange, LocalDate } from './types';

// Business dates are plain 'YYYY-MM-DD' strings in the workspace timezone.
// All arithmetic is done in UTC on those calendar dates, so DST/offsets can never shift a day.

const pad = (n: number) => String(n).padStart(2, '0');

export function toLocalDate(d: Date): LocalDate {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function parse(date: LocalDate): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** "Today" as seen by the business, in its own timezone. */
export function todayIn(timezone: string, now: Date = new Date()): LocalDate {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return parts; // en-CA formats as YYYY-MM-DD
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const d = parse(date);
  d.setUTCDate(d.getUTCDate() + days);
  return toLocalDate(d);
}

export function monthKey(date: LocalDate): string {
  return date.slice(0, 7);
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

export function monthRange(month: string): DateRange {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${pad(last)}` };
}

/** weekStartsOn: 0 = Sunday, 1 = Monday (default for VN) */
export function weekRange(date: LocalDate, weekStartsOn = 1): DateRange {
  const d = parse(date);
  const diff = (d.getUTCDay() - weekStartsOn + 7) % 7;
  const from = addDays(date, -diff);
  return { from, to: addDays(from, 6) };
}

export function dayRange(date: LocalDate): DateRange {
  return { from: date, to: date };
}

export function inRange(date: LocalDate, r: DateRange): boolean {
  return date >= r.from && date <= r.to;
}

export function lastMonths(endMonth: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(endMonth, i - count + 1));
}

export function dayOfWeek(date: LocalDate): number {
  return parse(date).getUTCDay();
}

export function daysBetween(a: LocalDate, b: LocalDate): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000);
}
