<?php

namespace App\Modules\Reporting;

/** Small CSV helpers shared by export and import. */
final class Csv
{
    public const BOM = "\xEF\xBB\xBF";

    /**
     * Neutralise spreadsheet formula injection: a text cell starting with = + - @ tab or CR
     * gets a leading apostrophe so Excel/Sheets shows it as text instead of executing it.
     */
    public static function safe(string|int|null $value): string
    {
        if ($value === null) {
            return '';
        }
        if (is_int($value)) {
            return (string) $value;
        }

        return preg_match('/^[=+\-@\t\r]/', $value) ? "'".$value : $value;
    }

    /** @param  list<string|int|null>  $cells */
    public static function line(array $cells): string
    {
        $out = array_map(function ($cell) {
            $s = self::safe($cell);

            return preg_match('/[",\r\n;]/', $s) ? '"'.str_replace('"', '""', $s).'"' : $s;
        }, $cells);

        return implode(',', $out)."\r\n";
    }

    /**
     * Parse CSV text (UTF-8, optional BOM, comma or semicolon delimited).
     *
     * @return list<list<string>>
     */
    public static function parse(string $text): array
    {
        $text = str_starts_with($text, self::BOM) ? substr($text, 3) : $text;
        if (! mb_check_encoding($text, 'UTF-8')) {
            // Excel on Windows may save as Windows-1258/1252; best effort.
            $text = mb_convert_encoding($text, 'UTF-8', 'Windows-1252');
        }
        $firstLine = strtok($text, "\n") ?: '';
        $delimiter = substr_count($firstLine, ';') > substr_count($firstLine, ',') ? ';' : ',';

        $stream = fopen('php://temp', 'r+');
        if ($stream === false) {
            return [];
        }
        fwrite($stream, $text);
        rewind($stream);
        $rows = [];
        while (($row = fgetcsv($stream, 0, $delimiter, '"', '')) !== false) {
            if ($row === [null]) {
                continue; // blank line
            }
            $rows[] = array_map(fn ($c) => trim((string) $c), $row);
        }
        fclose($stream);

        return $rows;
    }

    /** Lower-case, strip Vietnamese diacritics and non-letters: "Số tiền" → "sotien". */
    public static function normalize(string $s): string
    {
        $s = mb_strtolower(trim($s));
        $s = strtr($s, ['đ' => 'd']);
        $s = (string) preg_replace('/\p{Mn}/u', '', (string) \Normalizer::normalize($s, \Normalizer::FORM_D));

        return (string) preg_replace('/[^a-z0-9]/', '', $s);
    }
}
