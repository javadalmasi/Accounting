/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Coins,
  FileCode2,
  Landmark,
  LayoutDashboard,
  Menu,
  Plus,
  ReceiptText,
  Scale,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  AccountingLedgerState,
  BankAccount,
  DebtRecord,
  GoldAsset,
  GoldChartRange,
  GoldChartResponse,
  InflationSettings,
  KhumsSettings,
  NavigationTab,
  ReceivableRecord,
  Transaction,
} from './types/accounting';
import { formatJalaliDisplay, getTodayJalali } from './utils/jalali';
import { DashboardView } from './components/DashboardView';
import { BankAccountsView } from './components/BankAccountsView';
import { TransactionsView } from './components/TransactionsView';
import { GoldAssetsView } from './components/GoldAssetsView';
import { ObligationsView } from './components/ObligationsView';
import { OutlookView } from './components/OutlookView';
import { KhumsView } from './components/KhumsView';
import { InflationPreservationView } from './components/InflationPreservationView';
import { PhpExportView } from './components/PhpExportView';

interface NavItem {
  id: NavigationTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'پیشخوان مالی',
    subtitle: 'نمای کلی دارایی‌ها و نمودار لحظه‌ای طلا',
    icon: LayoutDashboard,
  },
  {
    id: 'accounts',
    label: 'حساب‌های بانکی',
    subtitle: 'شماره حساب، شماره کارت و موجودی اولیه',
    icon: Landmark,
  },
  {
    id: 'transactions',
    label: 'واریز و برداشت',
    subtitle: 'دفتر ثبت تراکنش‌های بانکی با تاریخ شمسی',
    icon: ArrowLeftRight,
  },
  {
    id: 'gold',
    label: 'دارایی طلا',
    subtitle: 'طلای آنلاین و فیزیکی با قیمت روز خرید و نمودار دیجی‌کالا',
    icon: Coins,
  },
  {
    id: 'obligations',
    label: 'بدهکاری و طلب‌کاری',
    subtitle: 'مدیریت بدهی‌ها، طلب‌های پیش‌رو، گذشته و معوقات',
    icon: ReceiptText,
  },
  {
    id: 'outlook',
    label: 'چشم‌انداز ماهیانه و سالیانه',
    subtitle: 'نمودار جریان نقدی و برآورد پس‌انداز سال شمسی',
    icon: BarChart3,
  },
  {
    id: 'khums',
    label: 'محاسبه خمس مال',
    subtitle: 'محاسبه دقیق ۲۰٪ مازاد سال خمسی، سهم امام و سهم سادات',
    icon: Scale,
  },
  {
    id: 'inflation',
    label: 'تورم و حفظ ارزش سرمایه',
    subtitle: 'سنجش تورم بر مبنای طلا و دلار و نمودار جلوگیری از افت ارزش',
    icon: TrendingUp,
  },
  {
    id: 'php-export',
    label: 'نسخه PHP هاست اشتراکی',
    subtitle: 'دریافت فایل‌های آماده نصب روی cPanel و DirectAdmin',
    icon: FileCode2,
  },
];

async function apiJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : 'خطا در ارتباط با سرور');
  }
  return data as T;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [state, setState] = useState<AccountingLedgerState | null>(null);
  const [loadingState, setLoadingState] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [goldRange, setGoldRange] = useState<GoldChartRange>('daily');
  const [goldChart, setGoldChart] = useState<GoldChartResponse | null>(null);
  const [goldLoading, setGoldLoading] = useState(true);

  const todayJalali = getTodayJalali();

  const fetchState = useCallback(async () => {
    setLoadError('');
    try {
      const data = await apiJson<AccountingLedgerState>('/api/state');
      setState(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'خطا در بارگذاری اطلاعات حسابداری');
    } finally {
      setLoadingState(false);
    }
  }, []);

  const fetchGoldChart = useCallback(async (range: GoldChartRange, refresh = false) => {
    setGoldLoading(true);
    try {
      const url = `/api/gold-chart/${range}${refresh ? '?refresh=1' : ''}`;
      const data = await apiJson<GoldChartResponse>(url);
      setGoldChart(data);
    } catch {
      // Keep last known chart if network hiccups
    } finally {
      setGoldLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  useEffect(() => {
    fetchGoldChart(goldRange, false);
  }, [goldRange, fetchGoldChart]);

  // Effective 18K gold price per gram (manual override > live Digikala > latest history)
  const effectiveGoldPrice =
    state?.inflationSettings.manualGold18Price && state.inflationSettings.manualGold18Price > 0
      ? state.inflationSettings.manualGold18Price
      : goldChart?.currentPricePerGramToman ??
        state?.marketHistory[state.marketHistory.length - 1]?.gold18PerGram ??
        24734000;

  // Mutation handlers
  const handleAddAccount = async (payload: Omit<BankAccount, 'id'>) => {
    const updated = await apiJson<AccountingLedgerState>('/api/accounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setState(updated);
  };

  const handleDeleteAccount = async (id: string) => {
    const updated = await apiJson<AccountingLedgerState>(`/api/accounts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    setState(updated);
  };

  const handleAddTransaction = async (payload: Omit<Transaction, 'id'>) => {
    const updated = await apiJson<AccountingLedgerState>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setState(updated);
  };

  const handleDeleteTransaction = async (id: string) => {
    const updated = await apiJson<AccountingLedgerState>(
      `/api/transactions/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    setState(updated);
  };

  const handleAddGold = async (payload: Omit<GoldAsset, 'id'>) => {
    const updated = await apiJson<AccountingLedgerState>('/api/gold', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setState(updated);
  };

  const handleDeleteGold = async (id: string) => {
    const updated = await apiJson<AccountingLedgerState>(`/api/gold/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    setState(updated);
  };

  const handleAddDebt = async (payload: Omit<DebtRecord, 'id'>) => {
    const updated = await apiJson<AccountingLedgerState>('/api/debts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setState(updated);
  };

  const handlePayDebt = async (
    id: string,
    amount: number,
    dateJalali: string,
    accountId?: string,
  ) => {
    const updated = await apiJson<AccountingLedgerState>(
      `/api/debts/${encodeURIComponent(id)}/pay`,
      {
        method: 'PATCH',
        body: JSON.stringify({ amount, dateJalali, accountId }),
      },
    );
    setState(updated);
  };

  const handleDeleteDebt = async (id: string) => {
    const updated = await apiJson<AccountingLedgerState>(`/api/debts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    setState(updated);
  };

  const handleAddReceivable = async (payload: Omit<ReceivableRecord, 'id'>) => {
    const updated = await apiJson<AccountingLedgerState>('/api/receivables', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setState(updated);
  };

  const handleCollectReceivable = async (
    id: string,
    amount: number,
    dateJalali: string,
    accountId?: string,
  ) => {
    const updated = await apiJson<AccountingLedgerState>(
      `/api/receivables/${encodeURIComponent(id)}/collect`,
      {
        method: 'PATCH',
        body: JSON.stringify({ amount, dateJalali, accountId }),
      },
    );
    setState(updated);
  };

  const handleDeleteReceivable = async (id: string) => {
    const updated = await apiJson<AccountingLedgerState>(
      `/api/receivables/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    setState(updated);
  };

  const handleSaveKhumsSettings = async (settings: KhumsSettings) => {
    const updated = await apiJson<AccountingLedgerState>('/api/settings/khums', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
    setState(updated);
  };

  const handleSaveInflationSettings = async (settings: InflationSettings) => {
    const updated = await apiJson<AccountingLedgerState>('/api/settings/inflation', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
    setState(updated);
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const handleNavigate = (tab: NavigationTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <a
          href="#dashboard"
          onClick={(e) => {
            e.preventDefault();
            handleNavigate('dashboard');
          }}
          className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          زرنگار
        </a>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="بستن منوی ناوبری"
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="منوی اصلی سامانه حسابداری" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-right cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-slate-200 text-xs text-slate-500 space-y-1 shrink-0">
        <div className="font-medium text-slate-700">تقویم رسمی شمسی</div>
        <div className="tabular-nums">{formatJalaliDisplay(todayJalali, true)}</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9FA] text-[#0F172A]">
      {/* Desktop Sidebar (260px fixed) */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-white border-l border-slate-200 sticky top-0 h-screen shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full shadow-xl z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="باز کردن منوی ناوبری"
              className="lg:hidden p-2 -mr-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {activeNavMeta.label}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {activeNavMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('transactions')}
              className="h-9 px-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              ثبت تراکنش جدید
            </button>
          </div>
        </header>

        {/* Viewport Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {loadingState ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
                ))}
              </div>
              <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : loadError || !state ? (
            <div className="bg-white border border-rose-200 rounded-xl p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-rose-700">
                {loadError || 'خطا در بارگذاری دفتر حسابداری'}
              </p>
              <button
                type="button"
                onClick={fetchState}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white cursor-pointer"
              >
                تلاش مجدد
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  state={state}
                  todayJalali={todayJalali}
                  goldChart={goldChart}
                  goldRange={goldRange}
                  goldLoading={goldLoading}
                  effectiveGoldPrice={effectiveGoldPrice}
                  onGoldRangeChange={setGoldRange}
                  onRefreshGold={() => fetchGoldChart(goldRange, true)}
                  onNavigate={handleNavigate}
                />
              )}

              {activeTab === 'accounts' && (
                <BankAccountsView
                  accounts={state.accounts}
                  transactions={state.transactions}
                  onAddAccount={handleAddAccount}
                  onDeleteAccount={handleDeleteAccount}
                />
              )}

              {activeTab === 'transactions' && (
                <TransactionsView
                  accounts={state.accounts}
                  transactions={state.transactions}
                  onAddTransaction={handleAddTransaction}
                  onDeleteTransaction={handleDeleteTransaction}
                />
              )}

              {activeTab === 'gold' && (
                <GoldAssetsView
                  goldAssets={state.goldAssets}
                  liveGoldPrice={effectiveGoldPrice}
                  isManualOverride={
                    state.inflationSettings.manualGold18Price !== null &&
                    state.inflationSettings.manualGold18Price !== undefined
                  }
                  goldChart={goldChart}
                  goldRange={goldRange}
                  goldLoading={goldLoading}
                  onGoldRangeChange={setGoldRange}
                  onRefreshGold={() => fetchGoldChart(goldRange, true)}
                  onAddGold={handleAddGold}
                  onDeleteGold={handleDeleteGold}
                />
              )}

              {activeTab === 'obligations' && (
                <ObligationsView
                  debts={state.debts}
                  receivables={state.receivables}
                  accounts={state.accounts}
                  todayJalali={todayJalali}
                  onAddDebt={handleAddDebt}
                  onPayDebt={handlePayDebt}
                  onDeleteDebt={handleDeleteDebt}
                  onAddReceivable={handleAddReceivable}
                  onCollectReceivable={handleCollectReceivable}
                  onDeleteReceivable={handleDeleteReceivable}
                />
              )}

              {activeTab === 'outlook' && (
                <OutlookView transactions={state.transactions} todayJalali={todayJalali} />
              )}

              {activeTab === 'khums' && (
                <KhumsView
                  state={state}
                  liveGoldPrice={effectiveGoldPrice}
                  todayJalali={todayJalali}
                  onSaveKhumsSettings={handleSaveKhumsSettings}
                />
              )}

              {activeTab === 'inflation' && (
                <InflationPreservationView
                  state={state}
                  liveGoldPrice={effectiveGoldPrice}
                  todayJalali={todayJalali}
                  onSaveInflationSettings={handleSaveInflationSettings}
                />
              )}

              {activeTab === 'php-export' && <PhpExportView />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
