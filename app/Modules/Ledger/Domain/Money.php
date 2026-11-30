<?php

namespace App\Modules\Ledger\Domain;

use InvalidArgumentException;
use OverflowException;

/**
 * Immutable money value in integer minor units. Floats are never used.
 */
final readonly class Money
{
    /** Upper bound for a single amount: 10^14 minor units. */
    public const MAX_AMOUNT = 100_000_000_000_000;

    private function __construct(
        public int $minor,
        public Currency $currency,
    ) {}

    public static function of(int $minor, Currency $currency): self
    {
        return new self($minor, $currency);
    }

    public static function zero(Currency $currency): self
    {
        return new self(0, $currency);
    }

    public function plus(self $other): self
    {
        $this->assertSameCurrency($other);

        return new self(self::add($this->minor, $other->minor), $this->currency);
    }

    public function minus(self $other): self
    {
        $this->assertSameCurrency($other);

        return new self(self::add($this->minor, -$other->minor), $this->currency);
    }

    public function isZero(): bool
    {
        return $this->minor === 0;
    }

    public function isPositive(): bool
    {
        return $this->minor > 0;
    }

    public function greaterThan(self $other): bool
    {
        $this->assertSameCurrency($other);

        return $this->minor > $other->minor;
    }

    public function equals(self $other): bool
    {
        return $this->currency === $other->currency && $this->minor === $other->minor;
    }

    /** "1250.50" for USD, "1250000" for VND — exact, no float formatting. */
    public function toDecimalString(): string
    {
        $exp = $this->currency->exponent();
        $digits = str_pad((string) abs($this->minor), $exp + 1, '0', STR_PAD_LEFT);
        $out = $exp === 0 ? $digits : substr($digits, 0, -$exp).'.'.substr($digits, -$exp);

        return ($this->minor < 0 ? '-' : '').$out;
    }

    /**
     * Integer-safe addition: PHP silently turns overflowing ints into floats, so guard it.
     */
    public static function add(int $a, int $b): int
    {
        if (($b > 0 && $a > PHP_INT_MAX - $b) || ($b < 0 && $a < PHP_INT_MIN - $b)) {
            throw new OverflowException('Money overflow');
        }

        return $a + $b;
    }

    /**
     * Normalise an aggregate returned by the database (PostgreSQL SUM(bigint) is NUMERIC → string).
     */
    public static function fromDb(mixed $value): int
    {
        if ($value === null) {
            return 0;
        }
        if (is_int($value)) {
            return $value;
        }
        $string = (string) $value;
        if (! preg_match('/^-?\d{1,18}$/', $string)) {
            throw new InvalidArgumentException("Not an integer money value: {$string}");
        }

        return (int) $string;
    }

    private function assertSameCurrency(self $other): void
    {
        if ($this->currency !== $other->currency) {
            throw new InvalidArgumentException("Currency mismatch: {$this->currency->value} vs {$other->currency->value}");
        }
    }
}
