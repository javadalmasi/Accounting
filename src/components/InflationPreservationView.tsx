import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Save } from 'lucide-react';
import type { AccountingLedgerState, InflationSettings } from '../types/accounting';
import { computeInflationAndPreservation, computeNetWorthOverview } from '../utils/finance';
import { formatNumberFa, formatToman, toEnglishDigits, toPersianDigits } from '../utils/jalali';

interface InflationPreservationViewProps {
  state: AccountingLedgerState;
  liveGoldPrice: number;
  todayJalali: string;
  onSaveInflationSettings: (settings: InflationSettings) => Promise<void>;
}

export const InflationPreservationView: React.FC<InflationPreservationViewProps> = ({
  state,
  liveGoldPrice,
  todayJalali,
  onSaveInflationSettings,
}) => {
  const [form, setForm] = useState<InflationSettings>(state.inflationSettings);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const effectiveGold =
    form.manualGold18Price && form.manualGold18Price > 0 ? form.manualGold18Price : liveGoldPrice;

  const overview = computeNetWorthOverview(state, effectiveGold, todayJalali);
  const report = computeInflationAndPreservation({
    cashTotal: overview.totalBankCash,
    goldSummary: overview.gold,
    liveGoldPricePerGram: effectiveGold,
    inflationSettings: form,
    marketHistory: state.marketHistory,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveInflationSettings(form);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  const setNum = (field: 'baseGold18Price' | 'baseUsdPrice' | 'currentUsdPrice', raw: string) => {
    const val = Number(toEnglishDigits(raw).replace(/,/g, ''));
    if (Number.isFinite(val) && val >= 0) {
      setForm((prev) => ({ ...prev, [field]: Math.round(val) }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Inflation & Purchasing Power KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">تورم پول بر مبنای طلای ۱۸ عیار</div>
          <div className="text-2xl font-extrabold text-amber-700 mt-2 tabular-nums">
            <span dir="ltr" className="inline-block">
              +{formatNumberFa(report.goldInflationPercent, 1)}٪
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            افت قدرت خرید تومان در برابر طلا: {formatNumberFa(report.tomanPurchasingPowerLossGoldPercent, 1)}٪
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">تورم پول بر مبنای دلار آمریکا (USD)</div>
          <div className="text-2xl font-extrabold text-rose-700 mt-2 tabular-nums">
            <span dir="ltr" className="inline-block">
              +{formatNumberFa(report.usdInflationPercent, 1)}٪
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            افت قدرت خرید تومان در برابر دلار: {formatNumberFa(report.tomanPurchasingPowerLossUsdPercent, 1)}٪
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">میزان جلوگیری از افت ارزش سرمایه</div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-2 tabular-nums">
            <span dir="ltr" className="inline-block">
              {report.wealthPreservedToman >= 0 ? '+' : ''}
              {formatToman(report.wealthPreservedToman, false)}
            </span>{' '}
            تومان
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            سود واقعی حاصل از تبدیل بخشی از نقدینگی به طلا ({formatNumberFa(report.preservationShieldRatioPercent, 1)}٪ سپر)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">ارزش واقعی کل سبد (دلاری و گرمی)</div>
          <div className="text-xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {formatNumberFa(report.portfolioValueInUsd, 0)} دلار
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            معادل {formatNumberFa(report.portfolioValueInGoldGrams, 2)} گرم طلای ۱۸ عیار
          </div>
        </div>
      </section>

      {/* Comparative Capital Preservation Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-bold text-slate-900">
            نمودار مقایسه‌ای جلوگیری از افت ارزش سرمایه (قدرت خرید واقعی)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            مقایسه قدرت خرید تعدیل‌شده سبد فعلی شما (نقد + طلا) در برابر سناریوی نگهداری ۱۰۰٪ نقدی به تومان
          </p>

          <div className="h-80 w-full mt-5" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={report.series} margin={{ top: 10, right: 12, left: 10, bottom: 4 }}>
                <defs>
                  <linearGradient id="actualRealGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F766E" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0F766E" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="cashRealGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#DC2626" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#DC2626" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  width={62}
                  tickFormatter={(v: number) => `${toPersianDigits((v / 1_000_000).toFixed(0))}م`}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const pt = payload[0].payload as {
                      monthLabel: string;
                      realPurchasingPowerActual: number;
                      realPurchasingPowerAllCash: number;
                      preservedWealthToman: number;
                    };
                    return (
                      <div dir="rtl" className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg text-xs space-y-1">
                        <div className="font-bold text-slate-200">{pt.monthLabel}</div>
                        <div className="text-emerald-400 tabular-nums">
                          قدرت خرید واقعی سبد شما: {formatToman(pt.realPurchasingPowerActual)}
                        </div>
                        <div className="text-rose-400 tabular-nums">
                          اگر کل سرمایه نقد می‌ماند: {formatToman(pt.realPurchasingPowerAllCash)}
                        </div>
                        <div className="text-amber-300 tabular-nums">
                          ارزش حفظ‌شده اسمی: +{formatToman(pt.preservedWealthToman)}
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend
                  formatter={(v) =>
                    v === 'realPurchasingPowerActual'
                      ? 'قدرت خرید واقعی سبد شما (با سپر طلا)'
                      : 'قدرت خرید در حالت تمام‌نقد (بدون طلا)'
                  }
                  wrapperStyle={{ fontSize: '12px' }}
                />
                <Area
                  type="monotone"
                  dataKey="realPurchasingPowerActual"
                  stroke="#0F766E"
                  strokeWidth={2.5}
                  fill="url(#actualRealGrad)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="realPurchasingPowerAllCash"
                  stroke="#DC2626"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  fill="url(#cashRealGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-bold text-slate-900">
            مقایسه رشد اسمی سبد شما با شاخص طلای ۱۸ عیار و دلار
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            بررسی عملکرد کل دارایی در مقابل تورم تجمعی طلا و دلار آمریکا از {form.basePeriodLabel}
          </p>

          <div className="h-80 w-full mt-5" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={report.series} margin={{ top: 10, right: 12, left: 10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  width={62}
                  tickFormatter={(v: number) => `${toPersianDigits((v / 1_000_000).toFixed(0))}م`}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const pt = payload[0].payload as {
                      monthLabel: string;
                      actualPortfolioNominal: number;
                      allCashNominal: number;
                      goldIndexBenchmark: number;
                      usdIndexBenchmark: number;
                    };
                    return (
                      <div dir="rtl" className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg text-xs space-y-1">
                        <div className="font-bold text-slate-200">{pt.monthLabel}</div>
                        <div className="text-emerald-400 tabular-nums">
                          سبد فعلی شما: {formatToman(pt.actualPortfolioNominal)}
                        </div>
                        <div className="text-slate-300 tabular-nums">
                          سناریوی تمام‌نقد: {formatToman(pt.allCashNominal)}
                        </div>
                        <div className="text-amber-400 tabular-nums">
                          شاخص ۱۰۰٪ طلا: {formatToman(pt.goldIndexBenchmark)}
                        </div>
                        <div className="text-sky-400 tabular-nums">
                          شاخص ۱۰۰٪ دلار: {formatToman(pt.usdIndexBenchmark)}
                        </div>
                      </div>
                    );
                  }}
                />
                <Legend
                  formatter={(v) => {
                    if (v === 'actualPortfolioNominal') return 'سبد فعلی شما';
                    if (v === 'allCashNominal') return 'حالت تمام‌نقد';
                    if (v === 'goldIndexBenchmark') return 'معیار طلا';
                    return 'معیار دلار';
                  }}
                  wrapperStyle={{ fontSize: '12px' }}
                />
                <Line
                  type="monotone"
                  dataKey="actualPortfolioNominal"
                  stroke="#0F766E"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="allCashNominal"
                  stroke="#94A3B8"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="goldIndexBenchmark"
                  stroke="#B45309"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="usdIndexBenchmark"
                  stroke="#0284C7"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Editable Benchmark Parameters */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="pb-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">تنظیم نرخ‌های مبنا برای محاسبه تورم طلا و دلار</h2>
            <p className="text-xs text-slate-500 mt-1">
              نرخ طلای امروز به طور خودکار از API دیجی‌کالا خوانده می‌شود؛ در صورت نیاز می‌توانید نرخ دلار یا نرخ دستی طلا را ویرایش کنید
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="inf-base-gold" className="block text-xs font-medium text-slate-700">
              طلای ۱۸ عیار در مبدا ({form.basePeriodLabel})
            </label>
            <input
              id="inf-base-gold"
              type="number"
              min="1"
              dir="ltr"
              value={form.baseGold18Price}
              onChange={(e) => setNum('baseGold18Price', e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="inf-base-usd" className="block text-xs font-medium text-slate-700">
              نرخ دلار در مبدا (تومان)
            </label>
            <input
              id="inf-base-usd"
              type="number"
              min="1"
              dir="ltr"
              value={form.baseUsdPrice}
              onChange={(e) => setNum('baseUsdPrice', e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="inf-curr-usd" className="block text-xs font-medium text-slate-700">
              نرخ روز دلار آمریکا (تومان)
            </label>
            <input
              id="inf-curr-usd"
              type="number"
              min="1"
              dir="ltr"
              value={form.currentUsdPrice}
              onChange={(e) => setNum('currentUsdPrice', e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="inf-manual-gold" className="block text-xs font-medium text-slate-700">
              نرخ دستی طلا (خالی = دیجی‌کالا زنده)
            </label>
            <input
              id="inf-manual-gold"
              type="number"
              min="0"
              dir="ltr"
              value={form.manualGold18Price ?? ''}
              placeholder={String(liveGoldPrice)}
              onChange={(e) => {
                const raw = e.target.value.trim();
                setForm((p) => ({
                  ...p,
                  manualGold18Price: raw === '' ? null : Math.round(Number(raw)),
                }));
              }}
              className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'در حال ذخیره...' : 'ذخیره و به‌روزرسانی تحلیل تورم'}
          </button>
          {savedNotice && (
            <span className="text-xs font-medium text-emerald-700">نرخ‌های مبنا ذخیره شد.</span>
          )}
        </div>
      </form>
    </div>
  );
};
