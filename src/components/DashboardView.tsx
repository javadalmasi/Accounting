import React from 'react';
import { ArrowLeft, AlertTriangle, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import type {
  AccountingLedgerState,
  GoldChartRange,
  GoldChartResponse,
  NavigationTab,
} from '../types/accounting';
import {
  computeInflationAndPreservation,
  computeNetWorthOverview,
} from '../utils/finance';
import { formatJalaliDisplay, formatNumberFa, formatToman } from '../utils/jalali';
import { DigikalaGoldChartCard } from './DigikalaGoldChartCard';

interface DashboardViewProps {
  state: AccountingLedgerState;
  todayJalali: string;
  goldChart: GoldChartResponse | null;
  goldRange: GoldChartRange;
  goldLoading: boolean;
  effectiveGoldPrice: number;
  onGoldRangeChange: (r: GoldChartRange) => void;
  onRefreshGold: () => void;
  onNavigate: (tab: NavigationTab) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  todayJalali,
  goldChart,
  goldRange,
  goldLoading,
  effectiveGoldPrice,
  onGoldRangeChange,
  onRefreshGold,
  onNavigate,
}) => {
  const overview = computeNetWorthOverview(state, effectiveGoldPrice, todayJalali);
  const inflation = computeInflationAndPreservation({
    cashTotal: overview.totalBankCash,
    goldSummary: overview.gold,
    liveGoldPricePerGram: effectiveGoldPrice,
    inflationSettings: state.inflationSettings,
    marketHistory: state.marketHistory,
  });

  const accountMap = new Map(state.accounts.map((a) => [a.id, a]));
  const recentTransactions = state.transactions.slice(0, 6);

  const allocationTotal = Math.max(
    1,
    overview.totalBankCash + overview.gold.onlineValue + overview.gold.physicalValue,
  );
  const cashPct = Math.round((overview.totalBankCash / allocationTotal) * 100);
  const onlineGoldPct = Math.round((overview.gold.onlineValue / allocationTotal) * 100);
  const physicalGoldPct = Math.max(0, 100 - cashPct - onlineGoldPct);

  return (
    <div className="space-y-6">
      {/* KPI Strip — 4-column full-width strip */}
      <section
        aria-label="شاخص‌های کلیدی مالی"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">خالص ارزش دارایی (Net Worth)</div>
          <div className="text-xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {formatToman(overview.netWorth)}
          </div>
          <div className="text-xs text-slate-500 mt-2 tabular-nums">
            معادل {formatNumberFa(inflation.portfolioValueInUsd, 0)} دلار آمریکا
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">موجودی کل حساب‌های بانکی</div>
          <div className="text-xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {formatToman(overview.totalBankCash)}
          </div>
          <div className="text-xs text-slate-500 mt-2">
            {formatNumberFa(state.accounts.length, 0)} حساب بانکی فعال
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">ارزش روز دارایی طلا (آنلاین و فیزیکی)</div>
          <div className="text-xl font-extrabold text-amber-700 mt-2 tabular-nums">
            {formatToman(overview.gold.totalCurrentValue)}
          </div>
          <div className="text-xs text-slate-500 mt-2 tabular-nums">
            {formatNumberFa(overview.gold.totalGrams, 3)} گرم · سود کل:{' '}
            <span
              dir="ltr"
              className={`inline-block ${
                overview.gold.totalProfitLoss >= 0
                  ? 'text-emerald-700 font-semibold'
                  : 'text-rose-700 font-semibold'
              }`}
            >
              {overview.gold.totalProfitLoss >= 0 ? '+' : ''}
              {formatNumberFa(overview.gold.totalProfitLossPercent, 1)}٪
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">جلوگیری از افت ارزش سرمایه</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-2 tabular-nums">
            <span dir="ltr" className="inline-block">
              {inflation.wealthPreservedToman >= 0 ? '+' : ''}
              {formatToman(inflation.wealthPreservedToman, false)}
            </span>{' '}
            تومان
          </div>
          <div className="text-xs text-slate-500 mt-2 tabular-nums">
            سپر طلایی: {formatNumberFa(inflation.preservationShieldRatioPercent, 1)}٪ کل سبد
          </div>
        </div>
      </section>

      {/* Main Focal Section: Digikala Live Gold Chart + Allocation & Obligations */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-8">
          <DigikalaGoldChartCard
            chartData={goldChart}
            range={goldRange}
            loading={goldLoading}
            onRangeChange={onGoldRangeChange}
            onRefresh={onRefreshGold}
            effectiveGoldPricePerGram={effectiveGoldPrice}
            isManualOverride={state.inflationSettings.manualGold18Price !== null && state.inflationSettings.manualGold18Price !== undefined}
          />
        </div>

        <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">ترکیب دارایی‌ها و سپر تورمی</h2>
            <p className="text-xs text-slate-500 mt-1">
              نسبت نقدینگی به طلای آنلاین و فیزیکی در تاریخ {formatJalaliDisplay(todayJalali, true)}
            </p>

            {/* Stacked progress bar */}
            <div className="h-3 w-full rounded-full overflow-hidden bg-slate-100 flex mt-5">
              <div
                style={{ width: `${cashPct}%` }}
                className="bg-slate-800 h-full"
                title={`نقدینگی بانکی: ${cashPct}%`}
              />
              <div
                style={{ width: `${onlineGoldPct}%` }}
                className="bg-amber-500 h-full"
                title={`طلای آنلاین: ${onlineGoldPct}%`}
              />
              <div
                style={{ width: `${physicalGoldPct}%` }}
                className="bg-amber-700 h-full"
                title={`طلای فیزیکی: ${physicalGoldPct}%`}
              />
            </div>

            <div className="divide-y divide-slate-100 mt-4 text-sm">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-600">نقدینگی بانکی ({formatNumberFa(cashPct, 0)}٪)</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatToman(overview.totalBankCash)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-600">
                  طلای آنلاین ({formatNumberFa(overview.gold.onlineGrams, 3)} گرم)
                </span>
                <span className="font-semibold text-amber-700 tabular-nums">
                  {formatToman(overview.gold.onlineValue)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-slate-600">
                  طلای فیزیکی ({formatNumberFa(overview.gold.physicalGrams, 3)} گرم)
                </span>
                <span className="font-semibold text-amber-800 tabular-nums">
                  {formatToman(overview.gold.physicalValue)}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">وضعیت بدهکاری و طلب‌کاری</h3>
              <button
                type="button"
                onClick={() => onNavigate('obligations')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                مدیریت کامل
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-600">بدهی‌های معوقه ({formatNumberFa(overview.debts.overdueCount, 0)} مورد)</span>
                <span className="font-bold text-rose-700 tabular-nums">
                  {formatToman(overview.debts.overdueAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-600">بدهی‌های پیش‌رو ({formatNumberFa(overview.debts.upcomingCount, 0)} مورد)</span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {formatToman(overview.debts.upcomingAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-600">مطالبات معوقه ({formatNumberFa(overview.receivables.overdueCount, 0)} مورد)</span>
                <span className="font-bold text-amber-700 tabular-nums">
                  {formatToman(overview.receivables.overdueAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-600">کل طلب در انتظار وصول</span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  {formatToman(overview.receivables.totalOutstanding)}
                </span>
              </div>
            </div>

            {(overview.debts.overdueCount > 0 || overview.receivables.overdueCount > 0) && (
              <div className="flex items-start gap-2 pt-2 text-xs text-rose-700">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {formatNumberFa(overview.debts.overdueCount, 0)} بدهی معوقه و{' '}
                  {formatNumberFa(overview.receivables.overdueCount, 0)} طلب معوقه نیازمند پیگیری است.
                </span>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Recent Transactions Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">آخرین تراکنش‌های واریز و برداشت</h2>
            <p className="text-xs text-slate-500 mt-0.5">ثبت‌شده بر اساس تاریخ شمسی</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            مشاهده همه تراکنش‌ها
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70">
                <th className="py-3 px-6 font-medium">شرح و دسته‌بندی</th>
                <th className="py-3 px-4 font-medium">حساب بانکی</th>
                <th className="py-3 px-4 font-medium">تاریخ شمسی</th>
                <th className="py-3 px-4 font-medium">نوع</th>
                <th className="py-3 px-6 font-medium text-left">مبلغ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentTransactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500 text-sm">
                    هنوز تراکنشی ثبت نشده است.
                  </td>
                </tr>
              ) : (
                recentTransactions.map((tx) => {
                  const acc = accountMap.get(tx.accountId);
                  const isDeposit = tx.type === 'deposit';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6">
                        <div className="font-medium text-slate-900">{tx.description}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{tx.category}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 text-xs">
                        {acc ? `${acc.bankName} · ${acc.accountTitle}` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 tabular-nums text-xs">
                        {formatJalaliDisplay(tx.dateJalali)}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            isDeposit ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {isDeposit ? (
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          )}
                          {isDeposit ? 'واریز' : 'برداشت'}
                        </span>
                      </td>
                      <td
                        className={`py-3.5 px-6 text-left font-bold tabular-nums ${
                          isDeposit ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {isDeposit ? '+' : '−'}
                        {formatToman(tx.amount)}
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
  );
};
