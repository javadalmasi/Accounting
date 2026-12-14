/**
 * Pure Jalali (Shamsi) <-> Gregorian calendar conversion & Persian formatting utilities.
 * Based on standard Jalaali calendar algorithms (accurate across 1300-1500 SH).
 */

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export interface JalaliDate {
  jy: number;
  jm: number;
  jd: number;
}

export interface GregorianDate {
  gy: number;
  gm: number;
  gd: number;
}

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

export function formatToman(amount: number, showUnit = true): string {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  const persian = toPersianDigits(absFormatted);
  const signed = rounded < 0 ? `−${persian}` : persian;
  return showUnit ? `${signed} تومان` : signed;
}

export function formatNumberFa(value: number, maxDecimals = 2): string {
  const fixed = Number.isInteger(value)
    ? String(value)
    : value.toFixed(maxDecimals).replace(/\.?0+$/, '');
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  return toPersianDigits(decPart ? `${formattedInt}٫${decPart}` : formattedInt);
}

export function formatCardNumber(cardNumber: string): string {
  const digits = toEnglishDigits(cardNumber).replace(/\D/g, '').slice(0, 16);
  const groups = digits.match(/.{1,4}/g) ?? [];
  return groups.join('-');
}

function div(a: number, b: number): number {
  return ~~(a / b);
}

function mod(a: number, b: number): number {
  return a - ~~(a / b) * b;
}

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
    2192, 2262, 2324, 2394, 2456, 3178,
  ];
  const bl = breaks.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jm = 0;
  let jump = 0;

  if (jy < jp || jy >= breaks[bl - 1]) {
    throw new Error(`Invalid Jalali year ${jy}`);
  }

  for (let i = 1; i < bl; i += 1) {
    jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33;
  }
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) {
    leap = 4;
  }

  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): GregorianDate {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number): JalaliDate {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  let jm: number;
  let jd: number;

  if (k >= 0) {
    if (k <= 185) {
      jm = 1 + div(k, 31);
      jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    } else {
      k -= 186;
    }
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  jm = 7 + div(k, 30);
  jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDate {
  return d2j(g2d(gy, gm, gd));
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): GregorianDate {
  return d2g(j2d(jy, jm, jd));
}

export function isJalaliLeapYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

export function formatJalaliISO(d: JalaliDate): string {
  const y = String(d.jy).padStart(4, '0');
  const m = String(d.jm).padStart(2, '0');
  const day = String(d.jd).padStart(2, '0');
  return `${y}/${m}/${day}`;
}

export function parseJalaliISO(str: string): JalaliDate | null {
  const normalized = toEnglishDigits(str).trim().replace(/-/g, '/');
  const match = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(normalized);
  if (!match) return null;
  const jy = Number(match[1]);
  const jm = Number(match[2]);
  const jd = Number(match[3]);
  if (jy < 1300 || jy > 1500 || jm < 1 || jm > 12) return null;
  const maxDay = jalaliMonthLength(jy, jm);
  if (jd < 1 || jd > maxDay) return null;
  return { jy, jm, jd };
}

export function formatJalaliDisplay(isoJalali: string, longMonth = false): string {
  const parsed = parseJalaliISO(isoJalali);
  if (!parsed) return toPersianDigits(isoJalali);
  if (longMonth) {
    const monthName = JALALI_MONTH_NAMES[parsed.jm - 1] ?? '';
    return `${toPersianDigits(parsed.jd)} ${monthName} ${toPersianDigits(parsed.jy)}`;
  }
  return toPersianDigits(formatJalaliISO(parsed));
}

export function getTodayJalali(now: Date = new Date()): string {
  const j = gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
  return formatJalaliISO(j);
}

export function compareJalaliDates(a: string, b: string): number {
  const pa = parseJalaliISO(a);
  const pb = parseJalaliISO(b);
  if (!pa || !pb) return a.localeCompare(b);
  return j2d(pa.jy, pa.jm, pa.jd) - j2d(pb.jy, pb.jm, pb.jd);
}

export function diffDaysJalali(fromJalali: string, toJalali: string): number {
  const pf = parseJalaliISO(fromJalali);
  const pt = parseJalaliISO(toJalali);
  if (!pf || !pt) return 0;
  return j2d(pt.jy, pt.jm, pt.jd) - j2d(pf.jy, pf.jm, pf.jd);
}

export function formatIsoDateTimeToJalali(isoDateTime: string, includeTime = true): string {
  // Parse YYYY-MM-DDTHH:MM:SS cleanly without timezone drift
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(isoDateTime);
  if (!match) return isoDateTime;
  const gy = Number(match[1]);
  const gm = Number(match[2]);
  const gd = Number(match[3]);
  const j = gregorianToJalali(gy, gm, gd);
  const monthShort = JALALI_MONTH_NAMES[j.jm - 1];
  if (includeTime && match[4] && match[5]) {
    return `${toPersianDigits(j.jd)} ${monthShort} · ${toPersianDigits(match[4])}:${toPersianDigits(match[5])}`;
  }
  return `${toPersianDigits(j.jd)} ${monthShort} ${toPersianDigits(j.jy)}`;
}
