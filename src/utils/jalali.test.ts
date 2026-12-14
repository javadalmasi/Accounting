import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compareJalaliDates,
  diffDaysJalali,
  formatCardNumber,
  formatJalaliDisplay,
  formatJalaliISO,
  formatToman,
  gregorianToJalali,
  isJalaliLeapYear,
  jalaliToGregorian,
  parseJalaliISO,
  toEnglishDigits,
  toPersianDigits,
} from './jalali';

test('gregorianToJalali converts exact known dates accurately', () => {
  assert.deepEqual(gregorianToJalali(2026, 12, 14), { jy: 1405, jm: 9, jd: 23 });
  assert.deepEqual(gregorianToJalali(2026, 3, 21), { jy: 1405, jm: 1, jd: 1 });
  assert.deepEqual(gregorianToJalali(2025, 3, 20), { jy: 1403, jm: 12, jd: 30 });
  assert.deepEqual(gregorianToJalali(2025, 3, 21), { jy: 1404, jm: 1, jd: 1 });
});

test('jalaliToGregorian round-trips accurately including leap year 1403', () => {
  assert.equal(isJalaliLeapYear(1403), true);
  assert.equal(isJalaliLeapYear(1404), false);
  assert.equal(isJalaliLeapYear(1405), false);
  assert.deepEqual(jalaliToGregorian(1405, 9, 23), { gy: 2026, gm: 12, gd: 14 });
  assert.deepEqual(jalaliToGregorian(1403, 12, 30), { gy: 2025, gm: 3, gd: 20 });
});

test('parseJalaliISO validates month lengths and leap day', () => {
  assert.deepEqual(parseJalaliISO('1405/09/23'), { jy: 1405, jm: 9, jd: 23 });
  assert.deepEqual(parseJalaliISO('۱۴۰۳/۱۲/۳۰'), { jy: 1403, jm: 12, jd: 30 });
  assert.equal(parseJalaliISO('1405/12/30'), null); // 1405 is not leap
  assert.equal(parseJalaliISO('1405/07/31'), null); // Mehr has 30 days
  assert.equal(parseJalaliISO('invalid'), null);
});

test('date comparisons and day differences work cleanly', () => {
  assert.equal(diffDaysJalali('1405/09/10', '1405/09/23'), 13);
  assert.equal(diffDaysJalali('1405/09/23', '1405/09/10'), -13);
  assert.ok(compareJalaliDates('1405/09/05', '1405/09/23') < 0);
  assert.ok(compareJalaliDates('1405/10/15', '1405/09/23') > 0);
});

test('Persian digit, currency, card and display formatting work as expected', () => {
  assert.equal(toPersianDigits('1405/09/23'), '۱۴۰۵/۰۹/۲۳');
  assert.equal(toEnglishDigits('۱۴۰۵/۰۹/۲۳'), '1405/09/23');
  assert.equal(formatJalaliISO({ jy: 1405, jm: 9, jd: 5 }), '1405/09/05');
  assert.equal(formatJalaliDisplay('1405/09/23', true), '۲۳ آذر ۱۴۰۵');
  assert.equal(formatToman(24734000), '۲۴٬۷۳۴٬۰۰۰ تومان');
  assert.equal(formatCardNumber('6104337819204815'), '6104-3378-1920-4815');
});
