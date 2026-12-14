import React, { useState } from 'react';
import { Save } from 'lucide-react';
import type { AccountingLedgerState, KhumsSettings } from '../types/accounting';
import { calculateKhums, computeNetWorthOverview } from '../utils/finance';
import {
  formatJalaliDisplay,
  formatNumberFa,
  formatToman,
  toEnglishDigits,
} from '../utils/jalali';
import { JalaliDateInput } from './JalaliDateInput';

interface KhumsViewProps {
  state: AccountingLedgerState;
  liveGoldPrice: number;
  todayJalali: string;
  onSaveKhumsSettings: (settings: KhumsSettings) => Promise<void>;
}

export const KhumsView: React.FC<KhumsViewProps> = ({
  state,
  liveGoldPrice,
  todayJalali,
  onSaveKhumsSettings,
}) => {
  const [form, setForm] = useState<KhumsSettings>(state.khumsSettings);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const overview = computeNetWorthOverview(state, liveGoldPrice, todayJalali);
  const result = calculateKhums({
    bankCashTotal: overview.totalBankCash,
    onlineGoldValue: overview.gold.onlineValue,
    physicalGoldValue: overview.gold.physicalValue,
    collectibleReceivables: overview.receivables.totalOutstanding,
    liveGoldPricePerGram: liveGoldPrice,
    settings: form,
    todayJalali,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveKhumsSettings(form);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  const updateNum = (field: keyof KhumsSettings, raw: string) => {
    const cleaned = Number(toEnglishDigits(raw).replace(/,/g, ''));
    setForm((prev) => ({
      ...prev,
      [field]: Number.isFinite(cleaned) && cleaned >= 0 ? Math.round(cleaned) : 0,
    }));
  };

  return (
    <div className="space-y-6">
      {/* Khums Result Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">مبلغ کل خمس قابل پرداخت (۲۰٪)</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {formatToman(result.khumsPayable)}
          </div>
          <div className="text-xs text-amber-700 mt-1.5 tabular-nums">
            معادل {formatNumberFa(result.khumsInGoldGrams, 3)} گرم طلای ۱۸ عیار
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">سهم امام (۱۰٪ — نصف خمس)</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-2 tabular-nums">
            {formatToman(result.sahmImam)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5">قابل پرداخت با اجازه مرجع تقلید</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">سهم سادات (۱۰٪ — نصف خمس)</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-2 tabular-nums">
            {formatToman(result.sahmSadat)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5">ویژه سادات نیازمند</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">سررسید سال خمسی</div>
          <div className="text-xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {formatJalaliDisplay(form.khumsDateJalali, true)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 tabular-nums">
            {result.daysUntilKhumsDate >= 0
              ? `${formatNumberFa(result.daysUntilKhumsDate, 0)} روز مانده تا سال خمسی`
              : `${formatNumberFa(Math.abs(result.daysUntilKhumsDate), 0)} روز از سال خمسی گذشته`}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Settings Form */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">تنظیمات و کسورات سال خمسی</h2>
            <p className="text-xs text-slate-500 mt-1">
              مقادیر زیر را تنظیم کنید تا مبلغ دقیق خمس به صورت زنده محاسبه شود
            </p>
          </div>

          <JalaliDateInput
            id="khums-date"
            label="تاریخ سررسید سال خمسی (شمسی)"
            value={form.khumsDateJalali}
            onChange={(next) => setForm((p) => ({ ...p, khumsDateJalali: next }))}
          />

          <div className="space-y-1.5">
            <label htmlFor="khums-prev" className="block text-xs font-medium text-slate-700">
              سرمایه مخمس سال قبل (تومان)
            </label>
            <input
              id="khums-prev"
              type="number"
              min="0"
              dir="ltr"
              value={form.previousKhumsedCapital}
              onChange={(e) => updateNum('previousKhumsedCapital', e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="khums-debts" className="block text-xs font-medium text-slate-700">
              بدهی‌های مؤونه سال جاری قابل کسر (تومان)
            </label>
            <input
              id="khums-debts"
              type="number"
              min="0"
              dir="ltr"
              value={form.deductibleLivingDebts}
              onChange={(e) => updateNum('deductibleLivingDebts', e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="khums-exempt" className="block text-xs font-medium text-slate-700">
              اموال غیرمشمول خمس (ارث، مهریه، هدیه) (تومان)
            </label>
            <input
              id="khums-exempt"
              type="number"
              min="0"
              dir="ltr"
              value={form.exemptAssetsAmount}
              onChange={(e) => updateNum('exemptAssetsAmount', e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <fieldset className="pt-2 space-y-2.5 border-t border-slate-100">
            <legend className="text-xs font-semibold text-slate-700 mb-1">
              اقلام مشمول در محاسبه خودکار
            </legend>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.includeOnlineGold}
                onChange={(e) => setForm((p) => ({ ...p, includeOnlineGold: e.target.checked }))}
                className="w-4 h-4 accent-slate-900"
              />
              <span>لحاظ کردن ارزش روز طلای آنلاین</span>
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.includePhysicalGold}
                onChange={(e) => setForm((p) => ({ ...p, includePhysicalGold: e.target.checked }))}
                className="w-4 h-4 accent-slate-900"
              />
              <span>لحاظ کردن ارزش روز طلای فیزیکی</span>
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.includeReceivables}
                onChange={(e) => setForm((p) => ({ ...p, includeReceivables: e.target.checked }))}
                className="w-4 h-4 accent-slate-900"
              />
              <span>لحاظ کردن مطالبات قابل وصول</span>
            </label>
          </fieldset>

          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات خمس'}
            </button>
            {savedNotice && (
              <span className="text-xs font-medium text-emerald-700">تنظیمات ذخیره شد.</span>
            )}
          </div>
        </form>

        {/* Detailed Breakdown Sheet */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="text-base font-bold text-slate-900 pb-4 border-b border-slate-100">
            صورت‌حساب تفصیلی محاسبه خمس مال
          </h2>

          <div className="divide-y divide-slate-100 text-sm">
            <div className="py-3.5 flex items-center justify-between">
              <span className="text-slate-600">موجودی نقد حساب‌های بانکی</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatToman(result.bankCashTotal)}
              </span>
            </div>
            <div className="py-3.5 flex items-center justify-between">
              <span className="text-slate-600">ارزش روز طلای آنلاین</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatToman(result.onlineGoldValue)}
              </span>
            </div>
            <div className="py-3.5 flex items-center justify-between">
              <span className="text-slate-600">ارزش روز طلای فیزیکی</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatToman(result.physicalGoldValue)}
              </span>
            </div>
            <div className="py-3.5 flex items-center justify-between">
              <span className="text-slate-600">مطالبات نقدشونده (طلب‌کاری‌ها)</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatToman(result.collectibleReceivables)}
              </span>
            </div>
            <div className="py-3.5 flex items-center justify-between bg-slate-50/70 px-3 -mx-3">
              <span className="font-bold text-slate-900">جمع کل دارایی‌های پایان سال خمسی</span>
              <span className="font-extrabold text-slate-900 tabular-nums">
                {formatToman(result.grossEligibleAssets)}
              </span>
            </div>
            <div className="py-3.5 flex items-center justify-between text-rose-700">
              <span>کسر سرمایه مخمس سال قبل، بدهی‌های مؤونه و اموال غیرمشمول</span>
              <span className="font-semibold tabular-nums">
                −{formatToman(result.totalDeductions)}
              </span>
            </div>
            <div className="py-4 flex items-center justify-between">
              <span className="font-bold text-slate-900">مازاد بر مؤونه (مبلغ مشمول خمس)</span>
              <span className="text-base font-extrabold text-slate-900 tabular-nums">
                {formatToman(result.netKhumsableAmount)}
              </span>
            </div>
            <div className="py-4 flex items-center justify-between bg-amber-50/70 px-4 -mx-4 rounded-lg">
              <div>
                <div className="font-extrabold text-slate-900">مبلغ نهایی خمس (یک‌پنجم = ۲۰٪)</div>
                <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                  سهم امام: {formatToman(result.sahmImam)} · سهم سادات: {formatToman(result.sahmSadat)}
                </div>
              </div>
              <div className="text-xl font-extrabold text-amber-800 tabular-nums">
                {formatToman(result.khumsPayable)}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
