<?php

namespace App\Modules\Ledger\Domain;

/**
 * Parses what a user types into integer minor units, using string arithmetic only.
 *
 *   VND: "1.250.000" | "1,250,000" | "1250000" | "150k" | "1,5tr" | "2.5m" | "1 tỷ"
 *   USD: "1,250.50" | "12.5" | "1,250"
 *
 * Returns null for invalid, zero, negative or sub-minor-unit input.
 * Mirrors prototype/src/domain/money.ts (parseAmount) — keep both in sync.
 */
final class MoneyParser
{
    /** suffix => power of ten */
    private const SUFFIX = [
        'k' => 3, 'n' => 3, 'nghin' => 3, 'nghìn' => 3,
        'tr' => 6, 'm' => 6, 'trieu' => 6, 'triệu' => 6,
        'ty' => 9, 'tỷ' => 9, 'b' => 9,
    ];

    public static function parse(string $input, Currency $currency): ?int
    {
        $exp = $currency->exponent();
        $raw = mb_strtolower(trim($input));
        $raw = (string) preg_replace('/[\s\x{00A0}₫$đ]/u', '', $raw);
        $raw = str_replace(['vnd', 'usd'], '', $raw);
        if ($raw === '') {
            return null;
        }

        if (! preg_match('/^(\d[\d.,]*)(\p{L}*)$/u', $raw, $m)) {
            return null;
        }
        $numPart = $m[1];
        $suffix = $m[2];

        $scale = 0;
        if ($suffix !== '') {
            if (! array_key_exists($suffix, self::SUFFIX)) {
                return null;
            }
            $scale = self::SUFFIX[$suffix];
        }

        $fracDigits = '';
        $lastDot = strrpos($numPart, '.');
        $lastComma = strrpos($numPart, ',');
        $lastSep = max($lastDot === false ? -1 : $lastDot, $lastComma === false ? -1 : $lastComma);

        if ($lastSep === -1) {
            $intDigits = $numPart;
        } else {
            $tail = substr($numPart, $lastSep + 1);
            $sepChar = $numPart[$lastSep];
            $sepCount = substr_count($numPart, $sepChar);
            $otherSepPresent = str_contains($numPart, $sepChar === '.' ? ',' : '.');
            $isDecimal = $scale > 0
                ? true // "1,5tr": with a suffix the separator is always decimal
                : ($exp > 0 && strlen($tail) > 0 && strlen($tail) <= $exp && ($sepCount === 1 || $otherSepPresent));

            if ($isDecimal) {
                $intDigits = str_replace(['.', ','], '', substr($numPart, 0, $lastSep));
                $fracDigits = $tail;
            } else {
                // grouping separators: every group after the first must have exactly 3 digits
                $groups = preg_split('/[.,]/', $numPart) ?: [];
                foreach (array_slice($groups, 1) as $group) {
                    if (strlen($group) !== 3) {
                        return null;
                    }
                }
                $intDigits = implode('', $groups);
            }
        }

        if (! ctype_digit($intDigits) || ($fracDigits !== '' && ! ctype_digit($fracDigits))) {
            return null;
        }

        $shift = $scale + $exp;
        if (strlen($fracDigits) > $shift) {
            if (preg_match('/[1-9]/', substr($fracDigits, $shift))) {
                return null; // would need sub-minor precision
            }
            $fracDigits = substr($fracDigits, 0, $shift);
        }

        $digits = ltrim($intDigits.str_pad($fracDigits, $shift, '0'), '0');
        if ($digits === '' || strlen($digits) > 15) {
            return null;
        }
        $value = (int) $digits;

        return ($value > 0 && $value <= Money::MAX_AMOUNT) ? $value : null;
    }
}
