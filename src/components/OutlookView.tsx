import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Transaction } from '../types/accounting';
import { computeYearlyOutlook } from '../utils/finance';
import { formatNumberFa, formatToman, parseJalaliISO, toPersianDigits } from '../utils/jalali';

interface OutlookViewProps {
  transactions: Transaction[];
  todayJalali: string;
}

export const OutlookView: React.FC<OutlookViewProps> = ({ transactions, todayJalali }) => {
  const defaultYear = parseJalaliISO(todayJalali)?.jy ?? 1405;
  const [selectedYear, setSelectedYear] = useState(defaultYear);

  const outlook = computeYearlyOutlook(transactions, selectedYear);

  // Build cumulative net savings curve across Jalali months
  let runningNet = 0;
  const cumulativeData = outlook.monthly.map((row) => {
    runningNet += row.netCashflow;
    return {
      ...row,
      cumulativeSavings: runningNet,
    };
  });

  const yearOptions = [defaultYear - 1, defaultYear, defaultYear + 1];

  return (
    <div className="space-y-6">
      {/* Year Selector Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            چشم‌انداز ماهیانه و سالیانه سال {toPersianDigits(selectedYear)} شمسی
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            تحلیل جریان نقدی، نرخ پس‌انداز و پیش‌بینی پس‌انداز پایان سال بر مبنای ماه‌های شمسی
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {yearOptions.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setSelectedYear(yr)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors tabular-nums cursor-pointer ${
                selectedYear === yr
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              سال {toPersianDigits(yr)}
            </button>
          ))}
        </div>
      </div>

      {/* Yearly KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">مجموع واریز سال {toPersianDigits(selectedYear)}</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-2 tabular-nums">
            +{formatToman(outlook.totalDeposits)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            میانگین ماهانه: {formatToman(outlook.averageMonthlyIncome)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">مجموع برداشت سال {toPersianDigits(selectedYear)}</div>
          <div className="text-xl font-extrabold text-rose-700 mt-2 tabular-nums">
            −{formatToman(outlook.totalWithdrawals)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            میانگین ماهانه: {formatToman(outlook.averageMonthlyExpense)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">تراز خالص پس‌انداز سال جاری</div>
          <div className="text-xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {formatToman(outlook.netSavings)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            نرخ پس‌انداز: {formatNumberFa(outlook.savingsRatePercent, 1)}٪ از درآمد
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">چشم‌انداز ۱۲ ماهه (برآورد پایان سال)</div>
          <div className="text-xl font-extrabold text-amber-700 mt-2 tabular-nums">
            {formatToman(outlook.projectedAnnualSavings)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5">
            بر مبنای میانگین عملکرد ماه‌های فعال
          </div>
        </div>
      </section>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-sm font-bold text-slate-900">مقایسه ماهانه واریز و برداشت (شمسی)</h3>
          <p className="text-xs text-slate-500 mt-1">توزیع درآمدها و مخارج از فروردین تا اسفند</p>

          <div className="h-72 w-full mt-5" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={outlook.monthly} margin={{ top: 8, right: 12, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="monthName" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                  tickFormatter={(v: number) => `${toPersianDigits((v / 1_000_000).toFixed(0))}م`}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const row = payload[0].payload as {
                      monthName: string;
                      deposits: number;
                      withdrawals: number;
                      netCashflow: number;
                    };
                    return (
                      <div dir="rtl" className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg text-xs space-y-1">
                        <div className="font-bold text-slate-200">{row.monthName}</div>
                        <div className="text-emerald-400 tabular-nums">واریز: {formatToman(row.deposits)}</div>
                        <div className="text-rose-400 tabular-nums">برداشت: {formatToman(row.withdrawals)}</div>
                        <div className="text-amber-300 tabular-nums">تراز: {formatToman(row.netCashflow)}</div>
                      </div>
                    );
                  }}
                />
                <Legend
                  formatter={(value) => (value === 'deposits' ? 'واریز (درآمد)' : 'برداشت (هزینه)')}
                  wrapperStyle={{ fontSize: '12px' }}
                />
                <Bar dataKey="deposits" fill="#0F766E" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="withdrawals" fill="#DC2626" radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-sm font-bold text-slate-900">روند انباشت پس‌انداز خالص سالیانه</h3>
          <p className="text-xs text-slate-500 mt-1">مسیر تجمعی مازاد درآمد بر هزینه در طول سال شمسی</p>

          <div className="h-72 w-full mt-5" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cumulativeData} margin={{ top: 8, right: 12, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="monthName" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                  tickFormatter={(v: number) => `${toPersianDigits((v / 1_000_000).toFixed(0))}م`}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const row = payload[0].payload as {
                      monthName: string;
                      cumulativeSavings: number;
                      netCashflow: number;
                    };
                    return (
                      <div dir="rtl" className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg text-xs space-y-1">
                        <div className="font-bold text-slate-200">{row.monthName}</div>
                        <div className="tabular-nums">انباشت تا این ماه: {formatToman(row.cumulativeSavings)}</div>
                        <div className="text-slate-300 tabular-nums">تراز همان ماه: {formatToman(row.netCashflow)}</div>
                      </div>
                    );
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="cumulativeSavings"
                  stroke="#B45309"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#B45309' }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 12-Month Breakdown Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">جدول عملکرد ۱۲ ماه سال {toPersianDigits(selectedYear)}</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70">
                <th className="py-3 px-6 font-medium">ماه شمسی</th>
                <th className="py-3 px-4 font-medium">واریزها</th>
                <th className="py-3 px-4 font-medium">برداشت‌ها</th>
                <th className="py-3 px-6 font-medium text-left">تراز ماهانه</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {outlook.monthly.map((row) => (
                <tr key={row.monthKey} className="hover:bg-slate-50/70">
                  <td className="py-3 px-6 font-medium text-slate-900">{row.monthName}</td>
                  <td className="py-3 px-4 tabular-nums text-emerald-700">
                    {row.deposits > 0 ? `+${formatToman(row.deposits)}` : '—'}
                  </td>
                  <td className="py-3 px-4 tabular-nums text-rose-700">
                    {row.withdrawals > 0 ? `−${formatToman(row.withdrawals)}` : '—'}
                  </td>
                  <td
                    className={`py-3 px-6 text-left font-bold tabular-nums ${
                      row.netCashflow > 0
                        ? 'text-emerald-700'
                        : row.netCashflow < 0
                          ? 'text-rose-700'
                          : 'text-slate-400'
                    }`}
                  >
                    {row.netCashflow !== 0 ? formatToman(row.netCashflow) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
