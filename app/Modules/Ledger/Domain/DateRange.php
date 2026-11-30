<?php

namespace App\Modules\Ledger\Domain;

use Carbon\CarbonImmutable;
use InvalidArgumentException;

/**
 * Inclusive range of business dates ('Y-m-d', already in the workspace's local timezone).
 * Arithmetic happens in UTC on calendar dates, so DST/offsets can never shift a day.
 */
final readonly class DateRange
{
    public function __construct(
        public string $from,
        public string $to,
    ) {
        self::assertDate($from);
        self::assertDate($to);
        if ($from > $to) {
            throw new InvalidArgumentException("Range start {$from} is after end {$to}");
        }
    }

    public static function day(string $date): self
    {
        return new self($date, $date);
    }

    /** @param  string  $month  'Y-m' */
    public static function month(string $month): self
    {
        if (! preg_match('/^\d{4}-\d{2}$/', $month)) {
            throw new InvalidArgumentException("Invalid month: {$month}");
        }
        $first = CarbonImmutable::createFromFormat('!Y-m-d', $month.'-01', 'UTC');

        return new self($first->toDateString(), $first->endOfMonth()->toDateString());
    }

    /** @param  int  $weekStartsOn  0 = Sunday, 1 = Monday */
    public static function week(string $date, int $weekStartsOn = 1): self
    {
        $d = self::parse($date);
        $diff = ($d->dayOfWeek - $weekStartsOn + 7) % 7;
        $from = $d->subDays($diff);

        return new self($from->toDateString(), $from->addDays(6)->toDateString());
    }

    public function contains(string $date): bool
    {
        return $date >= $this->from && $date <= $this->to;
    }

    public static function addDays(string $date, int $days): string
    {
        return self::parse($date)->addDays($days)->toDateString();
    }

    public static function assertDate(string $date): void
    {
        $parsed = CarbonImmutable::createFromFormat('!Y-m-d', $date, 'UTC');
        if (! preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) || $parsed === null || $parsed->toDateString() !== $date) {
            throw new InvalidArgumentException("Invalid date: {$date}");
        }
    }

    private static function parse(string $date): CarbonImmutable
    {
        self::assertDate($date);

        return CarbonImmutable::createFromFormat('!Y-m-d', $date, 'UTC');
    }
}
