import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  GoldAsset,
  GoldAssetKind,
  GoldChartRange,
  GoldChartResponse,
} from '../types/accounting';
import { computeGoldPortfolio } from '../utils/finance';
import {
  formatJalaliDisplay,
  formatNumberFa,
  formatToman,
  getTodayJalali,
  toEnglishDigits,
} from '../utils/jalali';
import { JalaliDateInput } from './JalaliDateInput';
import { DigikalaGoldChartCard } from './DigikalaGoldChartCard';

interface GoldAssetsViewProps {
  goldAssets: GoldAsset[];
  liveGoldPrice: number;
  isManualOverride: boolean;
  goldChart: GoldChartResponse | null;
  goldRange: GoldChartRange;
  goldLoading: boolean;
  onGoldRangeChange: (r: GoldChartRange) => void;
  onRefreshGold: () => void;
  onAddGold: (payload: Omit<GoldAsset, 'id'>) => Promise<void>;
  onDeleteGold: (id: string) => Promise<void>;
}

export const GoldAssetsView: React.FC<GoldAssetsViewProps> = ({
  goldAssets,
  liveGoldPrice,
  isManualOverride,
  goldChart,
  goldRange,
  goldLoading,
  onGoldRangeChange,
  onRefreshGold,
  onAddGold,
  onDeleteGold,
}) => {
  const [kind, setKind] = useState<GoldAssetKind>('online');
  const [title, setTitle] = useState('');
  const [platformOrSource, setPlatformOrSource] = useState('');
  const [weightGrams, setWeightGrams] = useState('');
  const [purchasePricePerGram, setPurchasePricePerGram] = useState(String(liveGoldPrice));
  const [feeAmount, setFeeAmount] = useState('0');
  const [purchaseDateJalali, setPurchaseDateJalali] = useState(getTodayJalali());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [filterKind, setFilterKind] = useState<'all' | GoldAssetKind>('all');

  const summary = computeGoldPortfolio(goldAssets, liveGoldPrice);
  const visibleItems = summary.items.filter(
    (item) => filterKind === 'all' || item.kind === filterKind,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const w = Number(toEnglishDigits(weightGrams).replace(/,/g, ''));
    const p = Number(toEnglishDigits(purchasePricePerGram).replace(/,/g, ''));
    const fee = Number(toEnglishDigits(feeAmount || '0').replace(/,/g, ''));

    if (!title.trim()) {
      setError('لطفاً عنوان دارایی طلا را وارد کنید.');
      return;
    }
    if (!Number.isFinite(w) || w < 0.001) {
      setError('وزن طلا باید حداقل ۰٫۰۰۱ گرم (۱ سوت) باشد.');
      return;
    }
    if (!Number.isFinite(p) || p <= 0) {
      setError('قیمت خرید هر گرم در روز خرید باید معتبر باشد.');
      return;
    }
    if (!Number.isFinite(fee) || fee < 0) {
      setError('اجرت یا کارمزد نمی‌تواند منفی باشد.');
      return;
    }

    setSubmitting(true);
    try {
      await onAddGold({
        kind,
        title: title.trim(),
        platformOrSource:
          platformOrSource.trim() || (kind === 'online' ? 'پلتفرم آنلاین' : 'بازار فیزیکی'),
        weightGrams: Number(w.toFixed(3)),
        purchasePricePerGram: Math.round(p),
        feeAmount: Math.round(fee),
        purchaseDateJalali,
        note: note.trim() || undefined,
      });
      setTitle('');
      setPlatformOrSource('');
      setWeightGrams('');
      setFeeAmount('0');
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ثبت دارایی طلا');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">ارزش روز کل دارایی طلا</div>
          <div className="text-xl font-extrabold text-amber-700 mt-2 tabular-nums">
            {formatToman(summary.totalCurrentValue)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            وزن کل: {formatNumberFa(summary.totalGrams, 3)} گرم
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">طلای آنلاین (دیجیتال)</div>
          <div className="text-xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {formatToman(summary.onlineValue)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {formatNumberFa(summary.onlineGrams, 3)} گرم
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">طلای فیزیکی (آب‌شده / سکه / شمش)</div>
          <div className="text-xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {formatToman(summary.physicalValue)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {formatNumberFa(summary.physicalGrams, 3)} گرم
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">سود / زیان کل نسبت به روز خرید</div>
          <div
            className={`text-xl font-extrabold mt-2 tabular-nums ${
              summary.totalProfitLoss >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            <span dir="ltr" className="inline-block">
              {summary.totalProfitLoss >= 0 ? '+' : ''}
              {formatToman(summary.totalProfitLoss, false)}
            </span>{' '}
            تومان
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            بهای تمام‌شده: {formatToman(summary.totalPurchaseCost)} (
            <span dir="ltr" className="inline-block">
              {summary.totalProfitLoss >= 0 ? '+' : ''}
              {formatNumberFa(summary.totalProfitLossPercent, 1)}٪
            </span>
            )
          </div>
        </div>
      </section>

      {/* Live Digikala Gold 18K Chart */}
      <DigikalaGoldChartCard
        chartData={goldChart}
        range={goldRange}
        loading={goldLoading}
        onRangeChange={onGoldRangeChange}
        onRefresh={onRefreshGold}
        effectiveGoldPricePerGram={liveGoldPrice}
        isManualOverride={isManualOverride}
      />

      {/* Form + Portfolio Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">ثبت خرید طلا (آنلاین / فیزیکی)</h2>
            <p className="text-xs text-slate-500 mt-1">
              قیمت خرید هر گرم در روز خرید ثبت و با نرخ لحظه‌ای مقایسه می‌شود
            </p>
          </div>

          {error && (
            <div role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2.5">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setKind('online')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                kind === 'online'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              طلای آنلاین
            </button>
            <button
              type="button"
              onClick={() => setKind('physical')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                kind === 'physical'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              طلای فیزیکی
            </button>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="gold-title" className="block text-xs font-medium text-slate-700">
              عنوان دارایی
            </label>
            <input
              id="gold-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === 'online'
                  ? 'مثلاً طلای ۱۸ عیار دیجی‌کالا / میلی'
                  : 'مثلاً طلای آب‌شده / شمش پارسیان / زنجیر'
              }
              required
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="gold-source" className="block text-xs font-medium text-slate-700">
              پلتفرم یا محل خرید
            </label>
            <input
              id="gold-source"
              value={platformOrSource}
              onChange={(e) => setPlatformOrSource(e.target.value)}
              placeholder={kind === 'online' ? 'دیجی‌کالا ثروت / میلی / طلاین' : 'طلافروشی / بازار زرگرها'}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="gold-weight" className="block text-xs font-medium text-slate-700">
                وزن (گرم)
              </label>
              <input
                id="gold-weight"
                type="number"
                step="0.001"
                min="0.001"
                dir="ltr"
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                placeholder="1.500"
                required
                className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="gold-fee" className="block text-xs font-medium text-slate-700">
                اجرت / کارمزد (تومان)
              </label>
              <input
                id="gold-fee"
                type="number"
                min="0"
                dir="ltr"
                value={feeAmount}
                onChange={(e) => setFeeAmount(e.target.value)}
                placeholder="0"
                className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="gold-buy-price" className="block text-xs font-medium text-slate-700">
                قیمت هر گرم در روز خرید (تومان)
              </label>
              <button
                type="button"
                onClick={() => setPurchasePricePerGram(String(liveGoldPrice))}
                className="text-xs text-amber-700 hover:text-amber-800 font-medium cursor-pointer"
              >
                استفاده از نرخ روز
              </button>
            </div>
            <input
              id="gold-buy-price"
              type="number"
              min="1"
              dir="ltr"
              value={purchasePricePerGram}
              onChange={(e) => setPurchasePricePerGram(e.target.value)}
              required
              className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <JalaliDateInput
            id="gold-date"
            label="تاریخ خرید (شمسی)"
            value={purchaseDateJalali}
            onChange={setPurchaseDateJalali}
          />

          <div className="space-y-1.5">
            <label htmlFor="gold-note" className="block text-xs font-medium text-slate-700">
              یادداشت یا شماره فاکتور (اختیاری)
            </label>
            <input
              id="gold-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="کد ری‌گیری / توضیح نگهداری"
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg bg-amber-700 text-white text-sm font-semibold hover:bg-amber-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {submitting ? 'در حال ثبت...' : 'افزودن دارایی طلا'}
          </button>
        </form>

        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">فهرست دارایی‌های طلا</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                ارزش‌گذاری لحظه‌ای بر مبنای {formatToman(liveGoldPrice)} به ازای هر گرم
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { k: 'all', label: 'همه' },
                  { k: 'online', label: 'طلای آنلاین' },
                  { k: 'physical', label: 'طلای فیزیکی' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.k}
                  type="button"
                  onClick={() => setFilterKind(tab.k)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filterKind === tab.k
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5 font-medium">دارایی و نوع</th>
                  <th className="py-3 px-4 font-medium">وزن</th>
                  <th className="py-3 px-4 font-medium">قیمت روز خرید</th>
                  <th className="py-3 px-4 font-medium">ارزش فعلی</th>
                  <th className="py-3 px-4 font-medium text-left">سود / زیان</th>
                  <th className="py-3 px-4 font-medium w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500 text-sm">
                      هنوز دارایی طلایی در این دسته ثبت نشده است.
                    </td>
                  </tr>
                ) : (
                  visibleItems.map((item) => {
                    const isProfit = item.profitLossToman >= 0;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="font-semibold text-slate-900">{item.title}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            <span>{item.kind === 'online' ? 'طلای آنلاین' : 'طلای فیزیکی'}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{item.platformOrSource}</span>
                            <span aria-hidden="true"> · </span>
                            <span>خرید: {formatJalaliDisplay(item.purchaseDateJalali)}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 tabular-nums font-medium text-slate-800">
                          {formatNumberFa(item.weightGrams, 3)} گرم
                        </td>
                        <td className="py-3.5 px-4 tabular-nums text-xs text-slate-600">
                          <div>{formatToman(item.purchasePricePerGram)} / گرم</div>
                          <div className="text-slate-400 mt-0.5">
                            کل خرید: {formatToman(item.purchaseTotalCost)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 tabular-nums font-bold text-slate-900">
                          {formatToman(item.currentMarketValue)}
                        </td>
                        <td className="py-3.5 px-4 text-left tabular-nums">
                          <div
                            className={`font-bold ${
                              isProfit ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {isProfit ? '+' : ''}
                            {formatToman(item.profitLossToman)}
                          </div>
                          <div
                            className={`text-xs ${
                              isProfit ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {isProfit ? '+' : ''}
                            {formatNumberFa(item.profitLossPercent, 1)}٪
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-left">
                          <button
                            type="button"
                            onClick={() => onDeleteGold(item.id)}
                            aria-label={`حذف دارایی طلا ${item.title}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
