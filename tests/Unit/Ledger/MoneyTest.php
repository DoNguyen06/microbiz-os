<?php

use App\Modules\Ledger\Domain\Currency;
use App\Modules\Ledger\Domain\DateRange;
use App\Modules\Ledger\Domain\Money;
use App\Modules\Ledger\Domain\MoneyParser;

// Same cases as prototype/src/domain/finance.test.ts — both implementations must agree.

it('parses VND input without floats', function (string $input, int $expected) {
    expect(MoneyParser::parse($input, Currency::VND))->toBe($expected);
})->with([
    ['1.250.000', 1_250_000],
    ['1,250,000', 1_250_000],
    ['1250000', 1_250_000],
    ['150k', 150_000],
    ['1,5tr', 1_500_000],
    ['2.25tr', 2_250_000],
    ['1 tỷ', 1_000_000_000],
    ['45.000 ₫', 45_000],
]);

it('parses USD input into cents', function (string $input, int $expected) {
    expect(MoneyParser::parse($input, Currency::USD))->toBe($expected);
})->with([
    ['1,250.50', 125_050],
    ['12.5', 1_250],
    ['0.1', 10],
    ['1,250', 125_000],
]);

it('rejects invalid VND input', function (string $input) {
    expect(MoneyParser::parse($input, Currency::VND))->toBeNull();
})->with(['', '0', '-500', 'abc', '1.5', '12.3456', '1.2345tr5', '999999999999999999']);

it('adds cents exactly (no 0.1 + 0.2 problem)', function () {
    $a = Money::of(MoneyParser::parse('0.1', Currency::USD), Currency::USD);
    $b = Money::of(MoneyParser::parse('0.2', Currency::USD), Currency::USD);
    expect($a->plus($b)->minor)->toBe(30)
        ->and($a->plus($b)->toDecimalString())->toBe('0.30');
});

it('refuses to mix currencies', function () {
    Money::of(100, Currency::VND)->plus(Money::of(100, Currency::USD));
})->throws(InvalidArgumentException::class);

it('detects integer overflow instead of silently becoming a float', function () {
    Money::add(PHP_INT_MAX, 1);
})->throws(OverflowException::class);

it('normalises database aggregates', function () {
    expect(Money::fromDb('123456789'))->toBe(123_456_789)
        ->and(Money::fromDb(null))->toBe(0)
        ->and(fn () => Money::fromDb('12.5'))->toThrow(InvalidArgumentException::class);
});

it('builds weeks starting on Monday and handles leap years', function () {
    expect(DateRange::week('2026-11-30'))->toEqual(new DateRange('2026-11-30', '2026-12-06'))
        ->and(DateRange::week('2026-11-29'))->toEqual(new DateRange('2026-11-23', '2026-11-29'))
        ->and(DateRange::month('2028-02'))->toEqual(new DateRange('2028-02-01', '2028-02-29'));
});

it('rejects impossible dates', function () {
    DateRange::day('2026-02-30');
})->throws(InvalidArgumentException::class);
