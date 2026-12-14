import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateKhums,
  classifyObligationStatus,
  computeAccountsWithBalances,
  computeGoldPortfolio,
  computeInflationAndPreservation,
  computeYearlyOutlook,
  summarizeDebts,
  summarizeReceivables,
} from './finance';
import { createInitialSeedState } from './seedData';

test('computeAccountsWithBalances accurately tracks initial + deposits - withdrawals', () => {
  const accounts = [
    {
      id: 'a1',
      bankName: 'ملت',
      accountTitle: 'اصلی',
      accountNumber: '123',
      cardNumber: '6104337819204815',
      initialBalance: 10000000,
      createdAtJalali: '1405/01/01',
    },
  ];
  const txs = [
    {
      id: 't1',
      accountId: 'a1',
      type: 'deposit' as const,
      amount: 5000000,
      category: 'حقوق',
      dateJalali: '1405/02/01',
      description: 'واریز',
    },
    {
      id: 't2',
      accountId: 'a1',
      type: 'withdrawal' as const,
      amount: 3200000,
      category: 'خرید',
      dateJalali: '1405/02/05',
      description: 'برداشت',
    },
  ];
  const res = computeAccountsWithBalances(accounts, txs);
  assert.equal(res[0].totalDeposits, 5000000);
  assert.equal(res[0].totalWithdrawals, 3200000);
  assert.equal(res[0].currentBalance, 11800000);
});

test('computeGoldPortfolio separates online and physical gold and computes profit/loss', () => {
  const summary = computeGoldPortfolio(
    [
      {
        id: 'g1',
        kind: 'online',
        title: 'دیجی‌کالا',
        platformOrSource: 'دیجی‌کالا',
        weightGrams: 2,
        purchasePricePerGram: 20000000,
        feeAmount: 200000,
        purchaseDateJalali: '1405/05/01',
      },
      {
        id: 'g2',
        kind: 'physical',
        title: 'آب‌شده',
        platformOrSource: 'بازار',
        weightGrams: 3,
        purchasePricePerGram: 19000000,
        feeAmount: 800000,
        purchaseDateJalali: '1405/06/01',
      },
    ],
    25000000,
  );
  assert.equal(summary.onlineGrams, 2);
  assert.equal(summary.physicalGrams, 3);
  assert.equal(summary.totalGrams, 5);
  assert.equal(summary.totalPurchaseCost, 98000000);
  assert.equal(summary.totalCurrentValue, 125000000);
  assert.equal(summary.totalProfitLoss, 27000000);
});

test('classifyObligationStatus distinguishes overdue, upcoming, and settled', () => {
  const today = '1405/09/23';
  assert.equal(classifyObligationStatus(10000000, 2000000, '1405/09/10', today).status, 'overdue');
  assert.equal(classifyObligationStatus(10000000, 0, '1405/10/15', today).status, 'upcoming');
  assert.equal(classifyObligationStatus(10000000, 10000000, '1405/08/01', today).status, 'settled');
});

test('calculateKhums computes 20% Khums, Sahm Imam 10%, Sahm Sadat 10%, and floors at zero', () => {
  const res = calculateKhums({
    bankCashTotal: 100000000,
    onlineGoldValue: 50000000,
    physicalGoldValue: 50000000,
    collectibleReceivables: 20000000,
    liveGoldPricePerGram: 25000000,
    settings: {
      khumsDateJalali: '1405/12/29',
      previousKhumsedCapital: 100000000,
      deductibleLivingDebts: 15000000,
      exemptAssetsAmount: 5000000,
      includeReceivables: true,
      includeOnlineGold: true,
      includePhysicalGold: true,
    },
    todayJalali: '1405/09/23',
  });
  assert.equal(res.grossEligibleAssets, 220000000);
  assert.equal(res.totalDeductions, 120000000);
  assert.equal(res.netKhumsableAmount, 100000000);
  assert.equal(res.khumsPayable, 20000000);
  assert.equal(res.sahmImam, 10000000);
  assert.equal(res.sahmSadat, 10000000);
  assert.equal(res.khumsInGoldGrams, 0.8);

  const zeroRes = calculateKhums({
    bankCashTotal: 10000000,
    onlineGoldValue: 0,
    physicalGoldValue: 0,
    collectibleReceivables: 0,
    liveGoldPricePerGram: 25000000,
    settings: {
      khumsDateJalali: '1405/12/29',
      previousKhumsedCapital: 50000000,
      deductibleLivingDebts: 0,
      exemptAssetsAmount: 0,
      includeReceivables: false,
      includeOnlineGold: true,
      includePhysicalGold: true,
    },
    todayJalali: '1405/09/23',
  });
  assert.equal(zeroRes.khumsPayable, 0);
});

test('computeInflationAndPreservation & computeYearlyOutlook produce valid analytics on seed data', () => {
  const seed = createInitialSeedState();
  const goldSummary = computeGoldPortfolio(seed.goldAssets, 24734000);
  const report = computeInflationAndPreservation({
    cashTotal: 356200000,
    goldSummary,
    liveGoldPricePerGram: 24734000,
    inflationSettings: seed.inflationSettings,
    marketHistory: seed.marketHistory,
  });

  assert.ok(report.goldInflationPercent > 40);
  assert.ok(report.usdInflationPercent > 35);
  assert.ok(report.wealthPreservedToman > 0);
  assert.equal(report.series.length, seed.marketHistory.length);
  const last = report.series[report.series.length - 1];
  assert.ok(last.actualPortfolioNominal > last.allCashNominal);
  assert.ok(last.realPurchasingPowerActual > last.realPurchasingPowerAllCash);

  const outlook = computeYearlyOutlook(seed.transactions, 1405);
  assert.equal(outlook.monthly.length, 12);
  assert.ok(outlook.totalDeposits > outlook.totalWithdrawals);

  const debtSum = summarizeDebts(seed.debts, '1405/09/23');
  const recSum = summarizeReceivables(seed.receivables, '1405/09/23');
  assert.equal(debtSum.overdueCount, 1);
  assert.equal(recSum.overdueCount, 1);
});
