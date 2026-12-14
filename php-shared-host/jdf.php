<?php
/**
 * Pure PHP Jalali (Shamsi) Calendar Converter & Persian Digit Utilities
 */

declare(strict_types=1);

function jalali_div(int $a, int $b): int {
    return intdiv($a, $b);
}

function gregorian_to_jalali(int $g_y, int $g_m, int $g_d): array {
    $g_days_in_month = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    $j_days_in_month = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, 30, 29];

    $gy = $g_y - 1600;
    $gm = $g_m - 1;
    $gd = $g_d - 1;

    $g_day_no = 365 * $gy + jalali_div($gy + 3, 4) - jalali_div($gy + 99, 100) + jalali_div($gy + 399, 400);
    for ($i = 0; $i < $gm; ++$i) {
        $g_day_no += $g_days_in_month[$i];
    }
    if ($gm > 1 && (($gy % 4 === 0 && $gy % 100 !== 0) || ($gy % 400 === 0))) {
        $g_day_no++;
    }
    $g_day_no += $gd;

    $j_day_no = $g_day_no - 79;
    $j_np = jalali_div($j_day_no, 12053);
    $j_day_no %= 12053;

    $jy = 979 + 33 * $j_np + 4 * jalali_div($j_day_no, 1461);
    $j_day_no %= 1461;

    if ($j_day_no >= 366) {
        $jy += jalali_div($j_day_no - 1, 365);
        $j_day_no = ($j_day_no - 1) % 365;
    }

    for ($i = 0; $i < 11 && $j_day_no >= $j_days_in_month[$i]; ++$i) {
        $j_day_no -= $j_days_in_month[$i];
    }
    $jm = $i + 1;
    $jd = $j_day_no + 1;

    return [$jy, $jm, $jd];
}

function today_jalali(): string {
    [$jy, $jm, $jd] = gregorian_to_jalali((int)date('Y'), (int)date('m'), (int)date('d'));
    return sprintf('%04d/%02d/%02d', $jy, $jm, $jd);
}

function format_iso_to_jalali(string $iso, bool $withTime = true): string {
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/', $iso, $m)) {
        return $iso;
    }
    [$jy, $jm, $jd] = gregorian_to_jalali((int)$m[1], (int)$m[2], (int)$m[3]);
    $months = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
    $label = $jd . ' ' . $months[$jm - 1];
    if ($withTime && isset($m[4], $m[5])) {
        return $label . ' ' . $m[4] . ':' . $m[5];
    }
    return $label . ' ' . $jy;
}

function is_valid_jalali_date(string $str): bool {
    return (bool)preg_match('/^1[34]\d{2}\/(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])$/', trim($str));
}
