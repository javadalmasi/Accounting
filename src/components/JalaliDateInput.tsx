import React from 'react';
import {
  formatJalaliISO,
  getTodayJalali,
  JALALI_MONTH_NAMES,
  jalaliMonthLength,
  parseJalaliISO,
  toPersianDigits,
} from '../utils/jalali';

interface JalaliDateInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextJalali: string) => void;
  minYear?: number;
  maxYear?: number;
}

export const JalaliDateInput: React.FC<JalaliDateInputProps> = ({
  id,
  label,
  value,
  onChange,
  minYear = 1398,
  maxYear = 1412,
}) => {
  const parsed = parseJalaliISO(value) ?? parseJalaliISO(getTodayJalali()) ?? { jy: 1405, jm: 9, jd: 23 };
  const maxDay = jalaliMonthLength(parsed.jy, parsed.jm);

  const years: number[] = [];
  for (let y = maxYear; y >= minYear; y -= 1) {
    years.push(y);
  }

  const days: number[] = [];
  for (let d = 1; d <= maxDay; d += 1) {
    days.push(d);
  }

  const handleUpdate = (jy: number, jm: number, jd: number) => {
    const safeDay = Math.min(jd, jalaliMonthLength(jy, jm));
    onChange(formatJalaliISO({ jy, jm, jd: safeDay }));
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={`${id}-day`} className="block text-xs font-medium text-slate-700">
          {label}
        </label>
        <button
          type="button"
          onClick={() => onChange(getTodayJalali())}
          className="text-xs text-amber-700 hover:text-amber-800 font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          امروز
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <select
          id={`${id}-day`}
          aria-label={`${label} — روز`}
          value={Math.min(parsed.jd, maxDay)}
          onChange={(e) => handleUpdate(parsed.jy, parsed.jm, Number(e.target.value))}
          className="w-full h-10 px-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 tabular-nums"
        >
          {days.map((d) => (
            <option key={d} value={d}>
              {toPersianDigits(d)}
            </option>
          ))}
        </select>

        <select
          id={`${id}-month`}
          aria-label={`${label} — ماه`}
          value={parsed.jm}
          onChange={(e) => handleUpdate(parsed.jy, Number(e.target.value), parsed.jd)}
          className="w-full h-10 px-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900"
        >
          {JALALI_MONTH_NAMES.map((name, idx) => (
            <option key={name} value={idx + 1}>
              {name}
            </option>
          ))}
        </select>

        <select
          id={`${id}-year`}
          aria-label={`${label} — سال`}
          value={parsed.jy}
          onChange={(e) => handleUpdate(Number(e.target.value), parsed.jm, parsed.jd)}
          className="w-full h-10 px-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-slate-900 tabular-nums"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {toPersianDigits(y)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
