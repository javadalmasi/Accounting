import React, { useState } from 'react';
import { CreditCard, Plus, Trash2 } from 'lucide-react';
import type { BankAccount, Transaction } from '../types/accounting';
import { computeAccountsWithBalances } from '../utils/finance';
import {
  formatCardNumber,
  formatJalaliDisplay,
  formatToman,
  getTodayJalali,
  toEnglishDigits,
} from '../utils/jalali';
import { JalaliDateInput } from './JalaliDateInput';

interface BankAccountsViewProps {
  accounts: BankAccount[];
  transactions: Transaction[];
  onAddAccount: (payload: Omit<BankAccount, 'id'>) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
}

const POPULAR_BANKS = [
  'بانک ملت',
  'بانک سامان',
  'بانک پاسارگاد',
  'بانک ملی ایران',
  'بانک تجارت',
  'بانک صادرات',
  'بانک سپه',
  'بانک کشاورزی',
  'بلوبانک (سامان)',
  'بانک رسالت',
];

export const BankAccountsView: React.FC<BankAccountsViewProps> = ({
  accounts,
  transactions,
  onAddAccount,
  onDeleteAccount,
}) => {
  const [bankName, setBankName] = useState('بانک ملت');
  const [accountTitle, setAccountTitle] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [iban, setIban] = useState('');
  const [initialBalance, setInitialBalance] = useState('');
  const [createdAtJalali, setCreatedAtJalali] = useState(getTodayJalali());
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const enriched = computeAccountsWithBalances(accounts, transactions);
  const totalBalance = enriched.reduce((sum, a) => sum + a.currentBalance, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const digitsCard = toEnglishDigits(cardNumber).replace(/\D/g, '');
    const numericBalance = Number(toEnglishDigits(initialBalance).replace(/,/g, ''));

    if (!bankName.trim() || !accountTitle.trim() || !accountNumber.trim()) {
      setError('لطفاً نام بانک، عنوان حساب و شماره حساب را کامل وارد کنید.');
      return;
    }
    if (digitsCard.length !== 16) {
      setError('شماره کارت باید دقیقاً ۱۶ رقم باشد.');
      return;
    }
    if (!Number.isFinite(numericBalance) || numericBalance < 0) {
      setError('موجودی اولیه باید عدد معتبر و غیرمنفی (به تومان) باشد.');
      return;
    }

    setSubmitting(true);
    try {
      await onAddAccount({
        bankName: bankName.trim(),
        accountTitle: accountTitle.trim(),
        accountNumber: toEnglishDigits(accountNumber).trim(),
        cardNumber: digitsCard,
        iban: iban.trim() || undefined,
        initialBalance: Math.round(numericBalance),
        createdAtJalali,
      });
      setAccountTitle('');
      setAccountNumber('');
      setCardNumber('');
      setIban('');
      setInitialBalance('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ثبت حساب بانکی');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add Bank Account Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">افزودن حساب بانکی جدید</h2>
            <p className="text-xs text-slate-500 mt-1">
              شماره حساب، شماره کارت ۱۶ رقمی و موجودی اولیه به تومان
            </p>
          </div>

          {error && (
            <div role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2.5">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="acc-bank" className="block text-xs font-medium text-slate-700">
              نام بانک
            </label>
            <input
              id="acc-bank"
              list="popular-banks-list"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="مثلاً بانک ملت"
              required
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
            <datalist id="popular-banks-list">
              {POPULAR_BANKS.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-title" className="block text-xs font-medium text-slate-700">
              عنوان حساب
            </label>
            <input
              id="acc-title"
              value={accountTitle}
              onChange={(e) => setAccountTitle(e.target.value)}
              placeholder="مثلاً حساب حقوق / پس‌انداز"
              required
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-number" className="block text-xs font-medium text-slate-700">
              شماره حساب
            </label>
            <input
              id="acc-number"
              dir="ltr"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="4829104821"
              required
              className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-card" className="block text-xs font-medium text-slate-700">
              شماره کارت (۱۶ رقم)
            </label>
            <input
              id="acc-card"
              dir="ltr"
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value)}
              placeholder="6104-3378-1920-4815"
              maxLength={19}
              required
              className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-iban" className="block text-xs font-medium text-slate-700">
              شماره شبا (اختیاری)
            </label>
            <input
              id="acc-iban"
              dir="ltr"
              value={iban}
              onChange={(e) => setIban(e.target.value)}
              placeholder="IR820120000000004829104821"
              className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="acc-initial" className="block text-xs font-medium text-slate-700">
              موجودی اولیه (تومان)
            </label>
            <input
              id="acc-initial"
              type="number"
              min="0"
              dir="ltr"
              value={initialBalance}
              onChange={(e) => setInitialBalance(e.target.value)}
              placeholder="25000000"
              required
              className="w-full h-10 px-3 text-sm font-mono-num text-left bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <JalaliDateInput
            id="acc-date"
            label="تاریخ افتتاح / ثبت (شمسی)"
            value={createdAtJalali}
            onChange={setCreatedAtJalali}
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {submitting ? 'در حال ثبت...' : 'افزودن حساب بانکی'}
          </button>
        </form>

        {/* Bank Accounts Ledger */}
        <section className="lg:col-span-8 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-slate-500">جمع کل موجودی فعلی حساب‌های بانکی</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
                {formatToman(totalBalance)}
              </div>
            </div>
            <div className="text-xs text-slate-500">
              محاسبه خودکار: موجودی اولیه + واریزها − برداشت‌ها
            </div>
          </div>

          {enriched.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500 text-sm">
              هنوز هیچ حساب بانکی ثبت نشده است. از فرم سمت راست اولین حساب خود را اضافه کنید.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {enriched.map((acc) => (
                <div key={acc.id} className="p-5 flex flex-col gap-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-base">
                          {acc.bankName} — {acc.accountTitle}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
                          <span dir="ltr" className="font-mono-num text-slate-700">
                            {formatCardNumber(acc.cardNumber)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            شماره حساب:{' '}
                            <span dir="ltr" className="font-mono-num text-slate-700">
                              {acc.accountNumber}
                            </span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>ثبت: {formatJalaliDisplay(acc.createdAtJalali)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-left">
                        <div className="text-xs text-slate-500">موجودی فعلی</div>
                        <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                          {formatToman(acc.currentBalance)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteAccount(acc.id)}
                        aria-label={`حذف حساب ${acc.bankName} ${acc.accountTitle}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-500">موجودی اولیه: </span>
                      <span className="font-semibold text-slate-800 tabular-nums">
                        {formatToman(acc.initialBalance)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">مجموع واریزها: </span>
                      <span className="font-semibold text-emerald-700 tabular-nums">
                        +{formatToman(acc.totalDeposits)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">مجموع برداشت‌ها: </span>
                      <span className="font-semibold text-rose-700 tabular-nums">
                        −{formatToman(acc.totalWithdrawals)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
