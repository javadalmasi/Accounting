import type {
  AccountingLedgerState,
  BankAccount,
  DebtRecord,
  GoldAsset,
  InflationSettings,
  KhumsSettings,
  MarketHistoryPoint,
  ObligationStatus,
  ReceivableRecord,
  Transaction,
} from '../types/accounting';
import { compareJalaliDates, diffDaysJalali, JALALI_MONTH_NAMES, parseJalaliISO } from './jalali';

export interface AccountWithBalance extends BankAccount {
  totalDeposits: number;
  totalWithdrawals: number;
  currentBalance: number;
}

export function computeAccountsWithBalances(
  accounts: BankAccount[],
  transactions: Transaction[],
): AccountWithBalance[] {
  return accounts.map((acc) => {
    let totalDeposits = 0;
    let totalWithdrawals = 0;
    for (const tx of transactions) {
      if (tx.accountId !== acc.id) continue;
      if (tx.type === 'deposit') totalDeposits += tx.amount;
      else totalWithdrawals += tx.amount;
    }
    return {
      ...acc,
      totalDeposits,
      totalWithdrawals,
      currentBalance: acc.initialBalance + totalDeposits - totalWithdrawals,
    };
  });
}

export interface GoldAssetValuation extends GoldAsset {
  purchaseTotalCost: number; // weight * purchasePricePerGram + fee
  currentMarketValue: number; // weight * livePricePerGram
  profitLossToman: number;
  profitLossPercent: number;
}

export interface GoldPortfolioSummary {
  items: GoldAssetValuation[];
  onlineGrams: number;
  physicalGrams: number;
  totalGrams: number;
  onlineValue: number;
  physicalValue: number;
  totalCurrentValue: number;
  totalPurchaseCost: number;
  totalProfitLoss: number;
  totalProfitLossPercent: number;
}

export function computeGoldPortfolio(
  assets: GoldAsset[],
  liveGoldPricePerGram: number,
): GoldPortfolioSummary {
  let onlineGrams = 0;
  let physicalGrams = 0;
  let onlineValue = 0;
  let physicalValue = 0;
  let totalPurchaseCost = 0;

  const items: GoldAssetValuation[] = assets.map((asset) => {
    const purchaseTotalCost =
      Math.round(asset.weightGrams * asset.purchasePricePerGram) + Math.round(asset.feeAmount || 0);
    const currentMarketValue = Math.round(asset.weightGrams * liveGoldPricePerGram);
    const profitLossToman = currentMarketValue - purchaseTotalCost;
    const profitLossPercent =
      purchaseTotalCost > 0 ? (profitLossToman / purchaseTotalCost) * 100 : 0;

    if (asset.kind === 'online') {
      onlineGrams += asset.weightGrams;
      onlineValue += currentMarketValue;
    } else {
      physicalGrams += asset.weightGrams;
      physicalValue += currentMarketValue;
    }
    totalPurchaseCost += purchaseTotalCost;

    return {
      ...asset,
      purchaseTotalCost,
      currentMarketValue,
      profitLossToman,
      profitLossPercent,
    };
  });

  const totalCurrentValue = onlineValue + physicalValue;
  const totalProfitLoss = totalCurrentValue - totalPurchaseCost;
  const totalProfitLossPercent =
    totalPurchaseCost > 0 ? (totalProfitLoss / totalPurchaseCost) * 100 : 0;

  return {
    items,
    onlineGrams: Number(onlineGrams.toFixed(3)),
    physicalGrams: Number(physicalGrams.toFixed(3)),
    totalGrams: Number((onlineGrams + physicalGrams).toFixed(3)),
    onlineValue,
    physicalValue,
    totalCurrentValue,
    totalPurchaseCost,
    totalProfitLoss,
    totalProfitLossPercent,
  };
}

export function classifyObligationStatus(
  totalAmount: number,
  settledAmount: number,
  dueDateJalali: string,
  todayJalali: string,
): { status: ObligationStatus; remainingAmount: number; daysUntilDue: number } {
  const remainingAmount = Math.max(0, Math.round(totalAmount - settledAmount));
  const daysUntilDue = diffDaysJalali(todayJalali, dueDateJalali);
  if (remainingAmount <= 0) {
    return { status: 'settled', remainingAmount: 0, daysUntilDue };
  }
  if (compareJalaliDates(dueDateJalali, todayJalali) < 0) {
    return { status: 'overdue', remainingAmount, daysUntilDue };
  }
  return { status: 'upcoming', remainingAmount, daysUntilDue };
}

export interface ObligationSummary {
  totalOutstanding: number;
  overdueAmount: number;
  upcomingAmount: number;
  settledAmount: number;
  overdueCount: number;
  upcomingCount: number;
  settledCount: number;
}

export function summarizeDebts(debts: DebtRecord[], todayJalali: string): ObligationSummary {
  const summary: ObligationSummary = {
    totalOutstanding: 0,
    overdueAmount: 0,
    upcomingAmount: 0,
    settledAmount: 0,
    overdueCount: 0,
    upcomingCount: 0,
    settledCount: 0,
  };
  for (const d of debts) {
    const { status, remainingAmount } = classifyObligationStatus(
      d.totalAmount,
      d.paidAmount,
      d.dueDateJalali,
      todayJalali,
    );
    summary.settledAmount += Math.min(d.totalAmount, d.paidAmount);
    if (status === 'settled') {
      summary.settledCount += 1;
    } else if (status === 'overdue') {
      summary.overdueCount += 1;
      summary.overdueAmount += remainingAmount;
      summary.totalOutstanding += remainingAmount;
    } else {
      summary.upcomingCount += 1;
      summary.upcomingAmount += remainingAmount;
      summary.totalOutstanding += remainingAmount;
    }
  }
  return summary;
}

export function summarizeReceivables(
  receivables: ReceivableRecord[],
  todayJalali: string,
): ObligationSummary {
  const summary: ObligationSummary = {
    totalOutstanding: 0,
    overdueAmount: 0,
    upcomingAmount: 0,
    settledAmount: 0,
    overdueCount: 0,
    upcomingCount: 0,
    settledCount: 0,
  };
  for (const r of receivables) {
    const { status, remainingAmount } = classifyObligationStatus(
      r.totalAmount,
      r.receivedAmount,
      r.dueDateJalali,
      todayJalali,
    );
    summary.settledAmount += Math.min(r.totalAmount, r.receivedAmount);
    if (status === 'settled') {
      summary.settledCount += 1;
    } else if (status === 'overdue') {
      summary.overdueCount += 1;
      summary.overdueAmount += remainingAmount;
      summary.totalOutstanding += remainingAmount;
    } else {
      summary.upcomingCount += 1;
      summary.upcomingAmount += remainingAmount;
      summary.totalOutstanding += remainingAmount;
    }
  }
  return summary;
}

export interface MonthlyOutlookRow {
  monthIndex: number; // 1..12
  monthKey: string; // e.g. "1405/01"
  monthName: string;
  deposits: number;
  withdrawals: number;
  netCashflow: number;
}

export interface YearlyOutlookSummary {
  year: number;
  monthly: MonthlyOutlookRow[];
  totalDeposits: number;
  totalWithdrawals: number;
  netSavings: number;
  averageMonthlyIncome: number;
  averageMonthlyExpense: number;
  savingsRatePercent: number;
  projectedAnnualSavings: number;
}

export function computeYearlyOutlook(
  transactions: Transaction[],
  jalaliYear: number,
  activeMonthsElapsed = 9,
): YearlyOutlookSummary {
  const monthly: MonthlyOutlookRow[] = JALALI_MONTH_NAMES.map((monthName, idx) => {
    const m = idx + 1;
    return {
      monthIndex: m,
      monthKey: `${jalaliYear}/${String(m).padStart(2, '0')}`,
      monthName,
      deposits: 0,
      withdrawals: 0,
      netCashflow: 0,
    };
  });

  for (const tx of transactions) {
    const parsed = parseJalaliISO(tx.dateJalali);
    if (!parsed || parsed.jy !== jalaliYear) continue;
    const row = monthly[parsed.jm - 1];
    if (!row) continue;
    if (tx.type === 'deposit') row.deposits += tx.amount;
    else row.withdrawals += tx.amount;
    row.netCashflow = row.deposits - row.withdrawals;
  }

  let totalDeposits = 0;
  let totalWithdrawals = 0;
  let monthsWithActivity = 0;
  for (const row of monthly) {
    totalDeposits += row.deposits;
    totalWithdrawals += row.withdrawals;
    if (row.deposits > 0 || row.withdrawals > 0) monthsWithActivity += 1;
  }

  const divisor = Math.max(1, monthsWithActivity || activeMonthsElapsed);
  const netSavings = totalDeposits - totalWithdrawals;
  const averageMonthlyIncome = Math.round(totalDeposits / divisor);
  const averageMonthlyExpense = Math.round(totalWithdrawals / divisor);
  const savingsRatePercent = totalDeposits > 0 ? (netSavings / totalDeposits) * 100 : 0;
  const projectedAnnualSavings = Math.round((netSavings / divisor) * 12);

  return {
    year: jalaliYear,
    monthly,
    totalDeposits,
    totalWithdrawals,
    netSavings,
    averageMonthlyIncome,
    averageMonthlyExpense,
    savingsRatePercent,
    projectedAnnualSavings,
  };
}

export interface KhumsCalculationResult {
  bankCashTotal: number;
  onlineGoldValue: number;
  physicalGoldValue: number;
  collectibleReceivables: number;
  grossEligibleAssets: number;
  totalDeductions: number;
  netKhumsableAmount: number;
  khumsPayable: number; // 20%
  sahmImam: number; // 10%
  sahmSadat: number; // 10%
  khumsInGoldGrams: number;
  daysUntilKhumsDate: number;
}

export function calculateKhums(params: {
  bankCashTotal: number;
  onlineGoldValue: number;
  physicalGoldValue: number;
  collectibleReceivables: number;
  liveGoldPricePerGram: number;
  settings: KhumsSettings;
  todayJalali: string;
}): KhumsCalculationResult {
  const {
    bankCashTotal,
    onlineGoldValue,
    physicalGoldValue,
    collectibleReceivables,
    liveGoldPricePerGram,
    settings,
    todayJalali,
  } = params;

  const includedOnline = settings.includeOnlineGold ? onlineGoldValue : 0;
  const includedPhysical = settings.includePhysicalGold ? physicalGoldValue : 0;
  const includedRec = settings.includeReceivables ? collectibleReceivables : 0;

  const grossEligibleAssets = Math.max(
    0,
    Math.round(bankCashTotal + includedOnline + includedPhysical + includedRec),
  );

  const totalDeductions = Math.max(
    0,
    Math.round(
      (settings.previousKhumsedCapital || 0) +
        (settings.deductibleLivingDebts || 0) +
        (settings.exemptAssetsAmount || 0),
    ),
  );

  const netKhumsableAmount = Math.max(0, grossEligibleAssets - totalDeductions);
  const khumsPayable = Math.round(netKhumsableAmount * 0.2);
  const sahmImam = Math.round(khumsPayable / 2);
  const sahmSadat = khumsPayable - sahmImam;
  const khumsInGoldGrams =
    liveGoldPricePerGram > 0 ? Number((khumsPayable / liveGoldPricePerGram).toFixed(3)) : 0;
  const daysUntilKhumsDate = diffDaysJalali(todayJalali, settings.khumsDateJalali);

  return {
    bankCashTotal: Math.round(bankCashTotal),
    onlineGoldValue: Math.round(includedOnline),
    physicalGoldValue: Math.round(includedPhysical),
    collectibleReceivables: Math.round(includedRec),
    grossEligibleAssets,
    totalDeductions,
    netKhumsableAmount,
    khumsPayable,
    sahmImam,
    sahmSadat,
    khumsInGoldGrams,
    daysUntilKhumsDate,
  };
}

export interface InflationComparisonPoint {
  monthLabel: string;
  monthJalali: string;
  actualPortfolioNominal: number; // Actual Cash + Gold value in Toman
  allCashNominal: number; // If gold purchases had stayed as Toman cash
  realPurchasingPowerActual: number; // Actual portfolio deflated to base-period purchasing power (gold+USD basket)
  realPurchasingPowerAllCash: number; // If kept 100% cash, deflated to base-period purchasing power
  goldIndexBenchmark: number; // If 100% of initial capital had been in gold
  usdIndexBenchmark: number; // If 100% of initial capital had been in USD
  preservedWealthToman: number; // Nominal wealth saved by holding gold instead of cash
}

export interface InflationPreservationReport {
  goldInflationPercent: number; // % increase in gold price over period
  usdInflationPercent: number; // % increase in USD price over period
  compositeInflationPercent: number; // 50% gold + 50% USD benchmark inflation
  tomanPurchasingPowerLossGoldPercent: number; // (1 - baseGold/currGold) * 100
  tomanPurchasingPowerLossUsdPercent: number; // (1 - baseUsd/currUsd) * 100
  portfolioValueInUsd: number;
  portfolioValueInGoldGrams: number;
  cashValueInUsd: number;
  wealthPreservedToman: number; // How much value holding gold prevented from eroding vs staying cash
  preservationShieldRatioPercent: number; // % of total portfolio hedged in gold
  series: InflationComparisonPoint[];
}

export function computeInflationAndPreservation(params: {
  cashTotal: number;
  goldSummary: GoldPortfolioSummary;
  liveGoldPricePerGram: number;
  inflationSettings: InflationSettings;
  marketHistory: MarketHistoryPoint[];
}): InflationPreservationReport {
  const { cashTotal, goldSummary, liveGoldPricePerGram, inflationSettings, marketHistory } =
    params;

  const baseGold = Math.max(1, inflationSettings.baseGold18Price);
  const currGold = Math.max(1, liveGoldPricePerGram);
  const baseUsd = Math.max(1, inflationSettings.baseUsdPrice);
  const currUsd = Math.max(1, inflationSettings.currentUsdPrice);

  const goldInflationPercent = ((currGold - baseGold) / baseGold) * 100;
  const usdInflationPercent = ((currUsd - baseUsd) / baseUsd) * 100;
  const compositeInflationPercent = (goldInflationPercent + usdInflationPercent) / 2;

  const tomanPurchasingPowerLossGoldPercent =
    currGold > baseGold ? (1 - baseGold / currGold) * 100 : 0;
  const tomanPurchasingPowerLossUsdPercent =
    currUsd > baseUsd ? (1 - baseUsd / currUsd) * 100 : 0;

  const totalPortfolioNominal = cashTotal + goldSummary.totalCurrentValue;
  const portfolioValueInUsd = Number((totalPortfolioNominal / currUsd).toFixed(2));
  const portfolioValueInGoldGrams = Number((totalPortfolioNominal / currGold).toFixed(3));
  const cashValueInUsd = Number((cashTotal / currUsd).toFixed(2));

  // Wealth preserved = current value of gold minus original purchase cost (the gain that shielded against Toman erosion)
  const wealthPreservedToman = Math.round(goldSummary.totalProfitLoss);
  const preservationShieldRatioPercent =
    totalPortfolioNominal > 0
      ? Number(((goldSummary.totalCurrentValue / totalPortfolioNominal) * 100).toFixed(1))
      : 0;

  // Build comparative timeline using marketHistory, ending at the live current portfolio point
  const historyWithLive: MarketHistoryPoint[] =
    marketHistory.length > 0
      ? marketHistory.map((pt, idx) =>
          idx === marketHistory.length - 1
            ? {
                ...pt,
                gold18PerGram: currGold,
                usdPrice: currUsd,
                cashBalanceEstimate: Math.max(0, cashTotal),
                goldGramsHeld: goldSummary.totalGrams,
              }
            : pt,
        )
      : [
          {
            monthJalali: '1405/01',
            monthLabel: inflationSettings.basePeriodLabel,
            gold18PerGram: baseGold,
            usdPrice: baseUsd,
            cashBalanceEstimate: Math.max(0, cashTotal),
            goldGramsHeld: goldSummary.totalGrams,
          },
          {
            monthJalali: '1405/09',
            monthLabel: 'آذر ۱۴۰۵ (امروز)',
            gold18PerGram: currGold,
            usdPrice: currUsd,
            cashBalanceEstimate: Math.max(0, cashTotal),
            goldGramsHeld: goldSummary.totalGrams,
          },
        ];

  const firstPoint = historyWithLive[0];
  const initialTotalNominal =
    firstPoint.cashBalanceEstimate + firstPoint.goldGramsHeld * firstPoint.gold18PerGram;
  const startGold = Math.max(1, firstPoint.gold18PerGram);
  const startUsd = Math.max(1, firstPoint.usdPrice);

  const series: InflationComparisonPoint[] = historyWithLive.map((pt, idx) => {
    const isLast = idx === historyWithLive.length - 1;
    const goldVal = Math.round(pt.goldGramsHeld * pt.gold18PerGram);
    const actualPortfolioNominal = Math.round(pt.cashBalanceEstimate + goldVal);

    // If all gold had been kept as Toman cash at historical purchase price
    const goldCostBasis = isLast
      ? goldSummary.totalPurchaseCost
      : Math.round(pt.goldGramsHeld * startGold);
    const allCashNominal = Math.round(pt.cashBalanceEstimate + goldCostBasis);

    const goldFactor = pt.gold18PerGram / startGold;
    const usdFactor = pt.usdPrice / startUsd;
    const compositeDeflator = Math.max(0.1, (goldFactor + usdFactor) / 2);

    const realPurchasingPowerActual = Math.round(actualPortfolioNominal / compositeDeflator);
    const realPurchasingPowerAllCash = Math.round(allCashNominal / compositeDeflator);

    const goldIndexBenchmark = Math.round(initialTotalNominal * goldFactor);
    const usdIndexBenchmark = Math.round(initialTotalNominal * usdFactor);

    return {
      monthLabel: pt.monthLabel,
      monthJalali: pt.monthJalali,
      actualPortfolioNominal,
      allCashNominal,
      realPurchasingPowerActual,
      realPurchasingPowerAllCash,
      goldIndexBenchmark,
      usdIndexBenchmark,
      preservedWealthToman: actualPortfolioNominal - allCashNominal,
    };
  });

  return {
    goldInflationPercent: Number(goldInflationPercent.toFixed(1)),
    usdInflationPercent: Number(usdInflationPercent.toFixed(1)),
    compositeInflationPercent: Number(compositeInflationPercent.toFixed(1)),
    tomanPurchasingPowerLossGoldPercent: Number(tomanPurchasingPowerLossGoldPercent.toFixed(1)),
    tomanPurchasingPowerLossUsdPercent: Number(tomanPurchasingPowerLossUsdPercent.toFixed(1)),
    portfolioValueInUsd,
    portfolioValueInGoldGrams,
    cashValueInUsd,
    wealthPreservedToman,
    preservationShieldRatioPercent,
    series,
  };
}

export function computeNetWorthOverview(
  state: AccountingLedgerState,
  liveGoldPricePerGram: number,
  todayJalali: string,
) {
  const accounts = computeAccountsWithBalances(state.accounts, state.transactions);
  const totalBankCash = accounts.reduce((sum, a) => sum + a.currentBalance, 0);
  const gold = computeGoldPortfolio(state.goldAssets, liveGoldPricePerGram);
  const debts = summarizeDebts(state.debts, todayJalali);
  const receivables = summarizeReceivables(state.receivables, todayJalali);
  const grossAssets = totalBankCash + gold.totalCurrentValue + receivables.totalOutstanding;
  const netWorth = grossAssets - debts.totalOutstanding;

  return {
    accounts,
    totalBankCash,
    gold,
    debts,
    receivables,
    grossAssets,
    netWorth,
  };
}
