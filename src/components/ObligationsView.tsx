import React, { useState } from 'react';
import { CheckCircle2, Clock, AlertCircle, Plus, Trash2 } from 'lucide-react';
import type {
  BankAccount,
  DebtRecord,
  ObligationStatus,
  ReceivableRecord,
} from '../types/accounting';
import {
  classifyObligationStatus,
  summarizeDebts,
  summarizeReceivables,
} from '../utils/finance';
import {
  formatJalaliDisplay,
  formatNumberFa,
  formatToman,
  getTodayJalali,
  toEnglishDigits,
} from '../utils/jalali';
import { JalaliDateInput } from './JalaliDateInput';

interface ObligationsViewProps {
  debts: DebtRecord[];
  receivables: ReceivableRecord[];
  accounts: BankAccount[];
  todayJalali: string;
  onAddDebt: (payload: Omit<DebtRecord, 'id'>) => Promise<void>;
  onPayDebt: (id: string, amount: number, dateJalali: string, accountId?: string) => Promise<void>;
  onDeleteDebt: (id: string) => Promise<void>;
  onAddReceivable: (payload: Omit<ReceivableRecord, 'id'>) => Promise<void>;
  onCollectReceivable: (
    id: string,
    amount: number,
    dateJalali: string,
    accountId?: string,
  ) => Promise<void>;
  onDeleteReceivable: (id: string) => Promise<void>;
}

export const ObligationsView: React.FC<ObligationsViewProps> = ({
  debts,
  receivables,
  accounts,
  todayJalali,
  onAddDebt,
  onPayDebt,
  onDeleteDebt,
  onAddReceivable,
  onCollectReceivable,
  onDeleteReceivable,
}) => {
  const [section, setSection] = useState<'debts' | 'receivables'>('debts');
  const [statusFilter, setStatusFilter] = useState<'all' | ObligationStatus>('all');

  // Form state
  const [counterparty, setCounterparty] = useState('');
  const [title, setTitle] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [initialSettled, setInitialSettled] = useState('0');
  const [dueDateJalali, setDueDateJalali] = useState(getTodayJalali());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inline settlement state
  const [settlingId, setSettlingId] = useState<string | null>(null);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleAccountId, setSettleAccountId] = useState(accounts[0]?.id ?? '');

  const debtSummary = summarizeDebts(debts, todayJalali);
  const recSummary = summarizeReceivables(receivables, todayJalali);
  const activeSummary = section === 'debts' ? debtSummary : recSummary;

  const activeRows = (section === 'debts' ? debts : receivables).map((item) => {
    const settled =
      'paidAmount' in item ? item.paidAmount : item.receivedAmount;
    const meta = classifyObligationStatus(
      item.totalAmount,
      settled,
      item.dueDateJalali,
      todayJalali,
    );
    return {
      id: item.id,
      counterparty: item.counterparty,
      title: item.title,
      totalAmount: item.totalAmount,
      settledAmount: settled,
      dueDateJalali: item.dueDateJalali,
      note: item.note,
      ...meta,
    };
  });

  const filteredRows = activeRows.filter(
    (r) => statusFilter === 'all' || r.status === statusFilter,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const total = Number(toEnglishDigits(totalAmount).replace(/,/g, ''));
    const paid = Number(toEnglishDigits(initialSettled || '0').replace(/,/g, ''));

    if (!counterparty.trim() || !title.trim()) {
      setError('نام طرف حساب و عنوان الزامی است.');
      return;
    }
    if (!Number.isFinite(total) || total <= 0) {
      setError('مبلغ کل باید بزرگ‌تر از صفر باشد.');
      return;
    }
    if (!Number.isFinite(paid) || paid < 0 || paid > total) {
      setError('مبلغ پرداخت/دریافت اولیه معتبر نیست.');
      return;
    }

    setSubmitting(true);
    try {
      if (section === 'debts') {
        await onAddDebt({
          counterparty: counterparty.trim(),
          title: title.trim(),
          totalAmount: Math.round(total),
          paidAmount: Math.round(paid),
          dueDateJalali,
          createdDateJalali: todayJalali,
          note: note.trim() || undefined,
        });
      } else {
        await onAddReceivable({
          counterparty: counterparty.trim(),
          title: title.trim(),
          totalAmount: Math.round(total),
          receivedAmount: Math.round(paid),
          dueDateJalali,
          createdDateJalali: todayJalali,
          note: note.trim() || undefined,
        });
      }
      setCounterparty('');
      setTitle('');
      setTotalAmount('');
      setInitialSettled('0');
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ثبت رکورد');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmSettle = async (id: string) => {
    const amt = Number(toEnglishDigits(settleAmount).replace(/,/g, ''));
    if (!Number.isFinite(amt) || amt <= 0) return;
    if (section === 'debts') {
      await onPayDebt(id, Math.round(amt), todayJalali, settleAccountId || undefined);
    } else {
      await onCollectReceivable(id, Math.round(amt), todayJalali, settleAccountId || undefined);
    }
    setSettlingId(null);
    setSettleAmount('');
  };

  return (
    <div className="space-y-6">
      {/* Top Switcher + Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="بخش بدهکاری‌ها و طلب‌کاری‌ها"
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === 'debts'}
            onClick={() => {
              setSection('debts');
              setSettlingId(null);
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              section === 'debts'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            بدهکاری‌ها و معوقات ({formatNumberFa(debtSummary.overdueCount + debtSummary.upcomingCount, 0)})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'receivables'}
            onClick={() => {
              setSection('receivables');
              setSettlingId(null);
            }}
            className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              section === 'receivables'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            طلب‌کاری‌ها و معوقات ({formatNumberFa(recSummary.overdueCount + recSummary.upcomingCount, 0)})
          </button>
        </div>

        <div className="text-xs text-slate-500">
          مبنای تشخیص معوقه: تاریخ امروز ({formatJalaliDisplay(todayJalali, true)})
        </div>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">
            {section === 'debts' ? 'مجموع بدهی باقیمانده' : 'مجموع طلب در انتظار وصول'}
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {formatToman(activeSummary.totalOutstanding)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">معوقات (سررسید گذشته)</div>
          <div className="text-xl font-extrabold text-rose-700 mt-2 tabular-nums">
            {formatToman(activeSummary.overdueAmount)}
          </div>
          <div className="text-xs text-rose-600 mt-1">
            {formatNumberFa(activeSummary.overdueCount, 0)} مورد معوقه
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">پیش‌رو (سررسید آینده)</div>
          <div className="text-xl font-extrabold text-amber-700 mt-2 tabular-nums">
            {formatToman(activeSummary.upcomingAmount)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {formatNumberFa(activeSummary.upcomingCount, 0)} مورد در جریان
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">
            {section === 'debts' ? 'پرداخت‌شده / تسویه‌شده' : 'وصول‌شده تا امروز'}
          </div>
          <div className="text-xl font-extrabold text-emerald-700 mt-2 tabular-nums">
            {formatToman(activeSummary.settledAmount)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {formatNumberFa(activeSummary.settledCount, 0)} پرونده مختومه
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Debt / Receivable Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              {section === 'debts' ? 'ثبت بدهی یا تعهد جدید' : 'ثبت طلب جدید'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {section === 'debts'
                ? 'چک، قسط وام یا قرض با تاریخ سررسید شمسی'
                : 'فاکتور، قرارداد یا قرض داده‌شده به دیگران'}
            </p>
          </div>

          {error && (
            <div role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2.5">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="ob-cp" className="block text-xs font-medium text-slate-700">
              {section === 'debts' ? 'نام طلبکار / بانک / شخص' : 'نام بدهکار / کارفرما / شخص'}
            </label>
            <input
              id="ob-cp"
              value={counterparty}
              onChange={(e) => setCounterparty(e.target.value)}
              placeholder={section === 'debts' ? 'مثلاً بانک رسالت / شرکت پارس' : 'مثلاً شرکت آریا / مهندس کریمی'}
              required
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ob-title" className="block text-xs font-medium text-slate-700">
              عنوان تعهد
            </label>
            <input
              id="ob-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={section === 'debts' ? 'مثلاً چک صیادی دی‌ماه' : 'مثلاً قسط دوم قرارداد طراحی'}
              required
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="ob-total" className="block text-xs font-medium text-slate-700">
                مبلغ کل (تومان)
              </label>
              <input
                id="ob-total"
                type="number"
                min="1"
                dir="ltr"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                required
                className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="ob-paid" className="block text-xs font-medium text-slate-700">
                {section === 'debts' ? 'پرداخت‌شده تا الان' : 'وصول‌شده تا الان'}
              </label>
              <input
                id="ob-paid"
                type="number"
                min="0"
                dir="ltr"
                value={initialSettled}
                onChange={(e) => setInitialSettled(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <JalaliDateInput
            id="ob-due"
            label="تاریخ سررسید (شمسی)"
            value={dueDateJalali}
            onChange={setDueDateJalali}
          />

          <div className="space-y-1.5">
            <label htmlFor="ob-note" className="block text-xs font-medium text-slate-700">
              توضیحات (اختیاری)
            </label>
            <input
              id="ob-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="شماره چک، شماره تماس یا یادآوری"
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {submitting
              ? 'در حال ثبت...'
              : section === 'debts'
                ? 'ثبت بدهی'
                : 'ثبت طلب'}
          </button>
        </form>

        {/* Obligations List */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-base font-bold text-slate-900">
              {section === 'debts'
                ? 'دفتر بدهکاری‌های پیش‌رو، معوقه و گذشته'
                : 'دفتر طلب‌کاری‌های پیش‌رو، معوقه و وصول‌شده'}
            </h2>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { k: 'all', label: 'همه' },
                  { k: 'overdue', label: 'معوقات' },
                  { k: 'upcoming', label: 'پیش‌رو' },
                  { k: 'settled', label: 'تسویه‌شده' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.k}
                  type="button"
                  onClick={() => setStatusFilter(tab.k)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === tab.k
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredRows.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-sm">
                موردی در این وضعیت ثبت نشده است.
              </div>
            ) : (
              filteredRows.map((row) => {
                const progress =
                  row.totalAmount > 0
                    ? Math.min(100, Math.round((row.settledAmount / row.totalAmount) * 100))
                    : 0;
                const isSettling = settlingId === row.id;

                return (
                  <div key={row.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-slate-900 text-sm">{row.title}</h3>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-xs text-slate-600">{row.counterparty}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                          {row.status === 'overdue' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                              <AlertCircle className="w-3.5 h-3.5" />
                              معوقه ({formatNumberFa(Math.abs(row.daysUntilDue), 0)} روز گذشته)
                            </span>
                          )}
                          {row.status === 'upcoming' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                              <Clock className="w-3.5 h-3.5" />
                              پیش‌رو ({formatNumberFa(row.daysUntilDue, 0)} روز مانده)
                            </span>
                          )}
                          {row.status === 'settled' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {section === 'debts' ? 'تسویه‌شده' : 'وصول‌شده'}
                            </span>
                          )}
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-slate-500 tabular-nums">
                            سررسید: {formatJalaliDisplay(row.dueDateJalali, true)}
                          </span>
                          {row.note && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="text-slate-500">{row.note}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-left">
                          <div className="text-xs text-slate-500">باقیمانده</div>
                          <div className="text-base font-extrabold text-slate-900 tabular-nums">
                            {formatToman(row.remainingAmount)}
                          </div>
                        </div>

                        {row.remainingAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSettlingId(isSettling ? null : row.id);
                              setSettleAmount(String(row.remainingAmount));
                            }}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {section === 'debts' ? 'ثبت پرداخت' : 'ثبت وصول'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            section === 'debts'
                              ? onDeleteDebt(row.id)
                              : onDeleteReceivable(row.id)
                          }
                          aria-label={`حذف ${row.title}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          style={{ width: `${progress}%` }}
                          className={`h-full ${
                            row.status === 'settled'
                              ? 'bg-emerald-600'
                              : row.status === 'overdue'
                                ? 'bg-rose-600'
                                : 'bg-amber-600'
                          }`}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                        <span>
                          {section === 'debts' ? 'پرداخت‌شده' : 'وصول‌شده'}:{' '}
                          {formatToman(row.settledAmount)} ({formatNumberFa(progress, 0)}٪)
                        </span>
                        <span>مبلغ کل: {formatToman(row.totalAmount)}</span>
                      </div>
                    </div>

                    {/* Inline Settlement Controls */}
                    {isSettling && (
                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-end gap-3">
                        <div className="flex-1 min-w-[140px]">
                          <label className="block text-xs text-slate-600 mb-1">
                            مبلغ {section === 'debts' ? 'پرداختی' : 'وصولی'} (تومان)
                          </label>
                          <input
                            type="number"
                            min="1"
                            max={row.remainingAmount}
                            dir="ltr"
                            value={settleAmount}
                            onChange={(e) => setSettleAmount(e.target.value)}
                            className="w-full h-9 px-3 text-xs font-mono-num text-left bg-slate-50 border border-slate-200 rounded-lg"
                          />
                        </div>
                        <div className="flex-1 min-w-[180px]">
                          <label className="block text-xs text-slate-600 mb-1">
                            ثبت خودکار در حساب بانکی
                          </label>
                          <select
                            value={settleAccountId}
                            onChange={(e) => setSettleAccountId(e.target.value)}
                            className="w-full h-9 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                          >
                            <option value="">بدون ثبت تراکنش بانکی</option>
                            {accounts.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.bankName} — {a.accountTitle}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleConfirmSettle(row.id)}
                          className="h-9 px-4 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          تایید و ثبت
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
