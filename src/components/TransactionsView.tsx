import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus, Search, Trash2 } from 'lucide-react';
import type { BankAccount, Transaction, TransactionType } from '../types/accounting';
import {
  formatJalaliDisplay,
  formatToman,
  getTodayJalali,
  toEnglishDigits,
} from '../utils/jalali';
import { JalaliDateInput } from './JalaliDateInput';

interface TransactionsViewProps {
  accounts: BankAccount[];
  transactions: Transaction[];
  onAddTransaction: (payload: Omit<Transaction, 'id'>) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
}

const DEPOSIT_CATEGORIES = [
  'حقوق و دستمزد',
  'درآمد پروژه',
  'سود سرمایه‌گذاری',
  'وصول طلب',
  'فروش دارایی',
  'واریز متفرقه',
];

const WITHDRAWAL_CATEGORIES = [
  'خوراک و خرید روزمره',
  'مسکن و اجاره',
  'خرید طلا',
  'حمل‌ونقل و خودرو',
  'تسویه بدهی',
  'درمان و بیمه',
  'آموزش و تجهیزات',
  'هزینه متفرقه',
];

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  accounts,
  transactions,
  onAddTransaction,
  onDeleteTransaction,
}) => {
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [type, setType] = useState<TransactionType>('deposit');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(DEPOSIT_CATEGORIES[0]);
  const [dateJalali, setDateJalali] = useState(getTodayJalali());
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [filterType, setFilterType] = useState<'all' | TransactionType>('all');
  const [filterAccount, setFilterAccount] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setCategory(nextType === 'deposit' ? DEPOSIT_CATEGORIES[0] : WITHDRAWAL_CATEGORIES[0]);
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (filterAccount !== 'all' && tx.accountId !== filterAccount) return false;
      if (q) {
        const hay = `${tx.description} ${tx.category} ${tx.dateJalali}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, filterType, filterAccount, searchQuery]);

  const filteredDeposits = filtered
    .filter((t) => t.type === 'deposit')
    .reduce((s, t) => s + t.amount, 0);
  const filteredWithdrawals = filtered
    .filter((t) => t.type === 'withdrawal')
    .reduce((s, t) => s + t.amount, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const effectiveAccountId = accountId || accounts[0]?.id;
    const numericAmount = Number(toEnglishDigits(amount).replace(/,/g, ''));

    if (!effectiveAccountId) {
      setError('ابتدا باید حداقل یک حساب بانکی تعریف کنید.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('مبلغ تراکنش باید بزرگ‌تر از صفر باشد.');
      return;
    }

    setSubmitting(true);
    try {
      await onAddTransaction({
        accountId: effectiveAccountId,
        type,
        amount: Math.round(numericAmount),
        category,
        dateJalali,
        description: description.trim() || category,
      });
      setAmount('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ثبت تراکنش');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Record Transaction Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="pb-3 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">ثبت رکورد واریز یا برداشت</h2>
          <p className="text-xs text-slate-500 mt-1">
            موجودی حساب بانکی انتخاب‌شده به صورت خودکار به‌روزرسانی می‌شود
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
            onClick={() => handleTypeChange('deposit')}
            className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              type === 'deposit'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            واریز (درآمد)
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange('withdrawal')}
            className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              type === 'withdrawal'
                ? 'bg-white text-rose-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            برداشت (هزینه)
          </button>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="tx-account" className="block text-xs font-medium text-slate-700">
            حساب بانکی
          </label>
          <select
            id="tx-account"
            value={accountId || accounts[0]?.id || ''}
            onChange={(e) => setAccountId(e.target.value)}
            required
            className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.bankName} — {a.accountTitle}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-700">
            مبلغ (تومان)
          </label>
          <input
            id="tx-amount"
            type="number"
            min="1"
            dir="ltr"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="15000000"
            required
            className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="tx-category" className="block text-xs font-medium text-slate-700">
            دسته‌بندی
          </label>
          <select
            id="tx-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
          >
            {(type === 'deposit' ? DEPOSIT_CATEGORIES : WITHDRAWAL_CATEGORIES).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <JalaliDateInput
          id="tx-date"
          label="تاریخ شمسی تراکنش"
          value={dateJalali}
          onChange={setDateJalali}
        />

        <div className="space-y-1.5">
          <label htmlFor="tx-desc" className="block text-xs font-medium text-slate-700">
            شرح تراکنش
          </label>
          <input
            id="tx-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="مثلاً واریز حقوق آذرماه / خرید اقلام منزل"
            className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className={`w-full h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
            type === 'deposit'
              ? 'bg-emerald-700 hover:bg-emerald-800'
              : 'bg-slate-900 hover:bg-slate-800'
          }`}
        >
          <Plus className="w-4 h-4" />
          {submitting ? 'در حال ثبت...' : type === 'deposit' ? 'ثبت واریز' : 'ثبت برداشت'}
        </button>
      </form>

      {/* Transactions List & Filters */}
      <section className="lg:col-span-8 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="text-xs text-slate-500">جمع واریزهای فیلترشده</div>
              <div className="text-base font-extrabold text-emerald-700 mt-1 tabular-nums">
                +{formatToman(filteredDeposits)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">جمع برداشت‌های فیلترشده</div>
              <div className="text-base font-extrabold text-rose-700 mt-1 tabular-nums">
                −{formatToman(filteredWithdrawals)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">تراز خالص این بازه</div>
              <div className="text-base font-extrabold text-slate-900 mt-1 tabular-nums">
                {formatToman(filteredDeposits - filteredWithdrawals)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="جستجو در شرح یا دسته‌بندی تراکنش‌ها"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو در شرح، دسته یا تاریخ شمسی..."
                className="w-full h-9 pr-9 pl-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-slate-900"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { k: 'all', label: 'همه' },
                  { k: 'deposit', label: 'واریزها' },
                  { k: 'withdrawal', label: 'برداشت‌ها' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.k}
                  type="button"
                  onClick={() => setFilterType(tab.k)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filterType === tab.k
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="فیلتر بر اساس حساب بانکی"
              value={filterAccount}
              onChange={(e) => setFilterAccount(e.target.value)}
              className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            >
              <option value="all">همه حساب‌ها</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.bankName} — {a.accountTitle}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5 font-medium">شرح و دسته‌بندی</th>
                  <th className="py-3 px-4 font-medium">حساب بانکی</th>
                  <th className="py-3 px-4 font-medium">تاریخ شمسی</th>
                  <th className="py-3 px-4 font-medium">نوع</th>
                  <th className="py-3 px-4 font-medium text-left">مبلغ</th>
                  <th className="py-3 px-4 font-medium w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500 text-sm">
                      تراکنشی با این فیلتر یافت نشد.
                    </td>
                  </tr>
                ) : (
                  filtered.map((tx) => {
                    const acc = accountMap.get(tx.accountId);
                    const isDeposit = tx.type === 'deposit';
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="font-medium text-slate-900">{tx.description}</div>
                          <div className="text-xs text-slate-500 mt-0.5">{tx.category}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">
                          {acc ? `${acc.bankName} · ${acc.accountTitle}` : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 tabular-nums">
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
                          className={`py-3.5 px-4 text-left font-bold tabular-nums ${
                            isDeposit ? 'text-emerald-700' : 'text-slate-900'
                          }`}
                        >
                          {isDeposit ? '+' : '−'}
                          {formatToman(tx.amount)}
                        </td>
                        <td className="py-3.5 px-4 text-left">
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx.id)}
                            aria-label={`حذف تراکنش ${tx.description}`}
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
        </div>
      </section>
    </div>
  );
};
