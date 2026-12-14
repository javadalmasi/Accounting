import express from 'express';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { createServer as createViteServer } from 'vite';
import type {
  AccountingLedgerState,
  BankAccount,
  DebtRecord,
  GoldAsset,
  GoldChartRange,
  GoldChartResponse,
  ReceivableRecord,
  Transaction,
} from './src/types/accounting';
import { createInitialSeedState } from './src/utils/seedData';
import { formatIsoDateTimeToJalali, parseJalaliISO } from './src/utils/jalali';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'ledger.json');
const PHP_EXPORT_DIR = path.resolve(process.cwd(), 'php-shared-host');

// Allowlist of Digikala Wealth 18K Gold chart endpoints (SSRF-safe static map)
const DIGIKALA_ENDPOINTS: Record<GoldChartRange, string> = {
  daily: 'https://api.digikala.com/wealth/v1/prices/chart/daily/?asset_type=gold18',
  weekly: 'https://api.digikala.com/wealth/v1/prices/chart/weekly/?asset_type=gold18',
  monthly: 'https://api.digikala.com/wealth/v1/prices/chart/monthly/?asset_type=gold18',
};

const PHP_PACKAGE_FILES = [
  'index.php',
  'api.php',
  'config.php',
  'jdf.php',
  'database.sql',
  'README-INSTALL.txt',
] as const;

interface ChartCacheEntry {
  expiresAt: number;
  payload: GoldChartResponse;
}

const goldChartCache = new Map<string, ChartCacheEntry>();

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadState(): AccountingLedgerState {
  ensureDataDir();
  if (!fs.existsSync(DATA_FILE)) {
    const seed = createInitialSeedState();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw) as AccountingLedgerState;
  } catch {
    const seed = createInitialSeedState();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

function saveState(state: AccountingLedgerState): void {
  ensureDataDir();
  fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

function isValidFiniteNumber(val: unknown, min = 0): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= min;
}

function cleanString(val: unknown, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Fetches Digikala Wealth Gold18 chart endpoint, handling DigiCDN's 307 + digicdn_cookie redirect.
 */
async function fetchDigikalaGoldChart(
  range: GoldChartRange,
  multiplier: number,
): Promise<GoldChartResponse> {
  const cacheKey = `${range}:${multiplier}`;
  const cached = goldChartCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.payload;
  }

  const targetUrl = DIGIKALA_ENDPOINTS[range];
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Origin: 'https://www.digikala.com',
    Referer: 'https://www.digikala.com/',
  };

  try {
    let cookieHeader = '';
    let finalJson: {
      buckets?: Array<{ date_time: string; price: number }>;
      change_percentage?: string | number;
      trend_direction?: string;
      max_price?: number;
      min_price?: number;
    } | null = null;

    // Follow up to 3 redirects preserving DigiCDN cookie
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(targetUrl, {
          method: 'GET',
          headers: cookieHeader ? { ...headers, Cookie: cookieHeader } : headers,
          redirect: 'manual',
          signal: controller.signal,
        });

        const setCookies =
          typeof res.headers.getSetCookie === 'function'
            ? res.headers.getSetCookie()
            : res.headers.get('set-cookie')
              ? [res.headers.get('set-cookie') as string]
              : [];

        if (setCookies.length > 0) {
          const pairs = setCookies.map((c) => c.split(';')[0]).filter(Boolean);
          if (pairs.length > 0) {
            cookieHeader = pairs.join('; ');
          }
        }

        if (res.status >= 300 && res.status < 400) {
          continue;
        }

        if (!res.ok) {
          throw new Error(`Digikala HTTP ${res.status}`);
        }

        const contentType = res.headers.get('content-type') || '';
        const text = await res.text();
        if (!contentType.includes('json') && !text.trim().startsWith('{')) {
          throw new Error('Non-JSON response from Digikala');
        }
        finalJson = JSON.parse(text);
        break;
      } finally {
        clearTimeout(timeout);
      }
    }

    if (!finalJson || !Array.isArray(finalJson.buckets) || finalJson.buckets.length === 0) {
      throw new Error('Empty buckets from Digikala');
    }

    const rawBuckets = finalJson.buckets;
    const includeTime = range !== 'monthly';
    const buckets = rawBuckets.map((b) => ({
      date_time: b.date_time,
      price: Number(b.price),
      pricePerGramToman: Math.round(Number(b.price) * multiplier),
      jalaliLabel: formatIsoDateTimeToJalali(b.date_time, includeTime),
    }));

    const latest = buckets[buckets.length - 1];
    const minRaw =
      typeof finalJson.min_price === 'number'
        ? finalJson.min_price
        : Math.min(...buckets.map((b) => b.price));
    const maxRaw =
      typeof finalJson.max_price === 'number'
        ? finalJson.max_price
        : Math.max(...buckets.map((b) => b.price));
    const changeNum = Number(finalJson.change_percentage ?? 0);
    const trendDirection =
      finalJson.trend_direction === 'UP'
        ? 'UP'
        : finalJson.trend_direction === 'DOWN'
          ? 'DOWN'
          : changeNum > 0
            ? 'UP'
            : changeNum < 0
              ? 'DOWN'
              : 'FLAT';

    const payload: GoldChartResponse = {
      range,
      source: 'digikala-live',
      fetchedAt: new Date().toISOString(),
      currentPriceRaw: latest.price,
      currentPricePerGramToman: latest.pricePerGramToman,
      minPricePerGramToman: Math.round(minRaw * multiplier),
      maxPricePerGramToman: Math.round(maxRaw * multiplier),
      changePercentage: Number.isFinite(changeNum) ? changeNum : 0,
      trendDirection,
      buckets,
    };

    goldChartCache.set(cacheKey, {
      expiresAt: Date.now() + 60_000,
      payload,
    });
    return payload;
  } catch {
    return buildFallbackGoldChart(range, multiplier);
  }
}

function buildFallbackGoldChart(range: GoldChartRange, multiplier: number): GoldChartResponse {
  const now = new Date();
  const pointsCount = range === 'daily' ? 24 : range === 'weekly' ? 28 : 30;
  const stepMs =
    range === 'daily' ? 3600_000 : range === 'weekly' ? 6 * 3600_000 : 24 * 3600_000;
  const baseRaw = range === 'monthly' ? 236000 : range === 'weekly' ? 252000 : 249500;
  const buckets = [];

  for (let i = 0; i < pointsCount; i += 1) {
    const dt = new Date(now.getTime() - (pointsCount - 1 - i) * stepMs);
    const iso = dt.toISOString().slice(0, 19);
    const wave = Math.sin(i * 0.45) * 2600 + (i / pointsCount) * (range === 'monthly' ? 11500 : -2200);
    const rawPrice = Math.round(baseRaw + wave);
    buckets.push({
      date_time: iso,
      price: rawPrice,
      pricePerGramToman: Math.round(rawPrice * multiplier),
      jalaliLabel: formatIsoDateTimeToJalali(iso, range !== 'monthly'),
    });
  }

  const first = buckets[0];
  const latest = buckets[buckets.length - 1];
  const changePct = Number((((latest.price - first.price) / first.price) * 100).toFixed(2));
  const minVal = Math.min(...buckets.map((b) => b.pricePerGramToman));
  const maxVal = Math.max(...buckets.map((b) => b.pricePerGramToman));

  return {
    range,
    source: 'fallback',
    fetchedAt: now.toISOString(),
    currentPriceRaw: latest.price,
    currentPricePerGramToman: latest.pricePerGramToman,
    minPricePerGramToman: minVal,
    maxPricePerGramToman: maxVal,
    changePercentage: changePct,
    trendDirection: changePct > 0 ? 'UP' : changePct < 0 ? 'DOWN' : 'FLAT',
    buckets,
    note: 'اتصال موقت به سرور دیجی‌کالا برقرار نشد؛ نرخ مرجع جایگزین نمایش داده می‌شود.',
  };
}

function readSafePhpFile(filename: string): string | null {
  if (!PHP_PACKAGE_FILES.includes(filename as (typeof PHP_PACKAGE_FILES)[number])) {
    return null;
  }
  const resolved = path.resolve(PHP_EXPORT_DIR, filename);
  if (!resolved.startsWith(PHP_EXPORT_DIR + path.sep)) {
    return null;
  }
  if (!fs.existsSync(resolved)) {
    return null;
  }
  return fs.readFileSync(resolved, 'utf-8');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. Ledger full state
  app.get('/api/state', (_req, res) => {
    res.json(loadState());
  });

  // 2. Bank accounts CRUD
  app.post('/api/accounts', (req, res) => {
    const bankName = cleanString(req.body?.bankName, 80);
    const accountTitle = cleanString(req.body?.accountTitle, 100);
    const accountNumber = cleanString(req.body?.accountNumber, 40);
    const cardNumber = cleanString(req.body?.cardNumber, 25).replace(/\D/g, '');
    const iban = cleanString(req.body?.iban, 34);
    const initialBalance = Number(req.body?.initialBalance);
    const createdAtJalali = cleanString(req.body?.createdAtJalali, 15);

    if (!bankName || !accountTitle || !accountNumber) {
      res.status(400).json({ error: 'نام بانک، عنوان حساب و شماره حساب الزامی است.' });
      return;
    }
    if (cardNumber.length !== 16) {
      res.status(400).json({ error: 'شماره کارت بانکی باید دقیقاً ۱۶ رقم باشد.' });
      return;
    }
    if (!isValidFiniteNumber(initialBalance, 0)) {
      res.status(400).json({ error: 'موجودی اولیه باید عدد معتبر و غیرمنفی باشد.' });
      return;
    }
    if (!parseJalaliISO(createdAtJalali)) {
      res.status(400).json({ error: 'تاریخ شمسی معتبر نیست.' });
      return;
    }

    const state = loadState();
    const newAccount: BankAccount = {
      id: makeId('acc'),
      bankName,
      accountTitle,
      accountNumber,
      cardNumber,
      iban: iban || undefined,
      initialBalance: Math.round(initialBalance),
      createdAtJalali,
    };
    state.accounts.unshift(newAccount);
    saveState(state);
    res.status(201).json(state);
  });

  app.delete('/api/accounts/:id', (req, res) => {
    const id = cleanString(req.params.id, 60);
    const state = loadState();
    state.accounts = state.accounts.filter((a) => a.id !== id);
    state.transactions = state.transactions.filter((t) => t.accountId !== id);
    saveState(state);
    res.json(state);
  });

  // 3. Transactions CRUD
  app.post('/api/transactions', (req, res) => {
    const accountId = cleanString(req.body?.accountId, 60);
    const type = req.body?.type === 'deposit' || req.body?.type === 'withdrawal' ? req.body.type : null;
    const amount = Number(req.body?.amount);
    const category = cleanString(req.body?.category, 60);
    const dateJalali = cleanString(req.body?.dateJalali, 15);
    const description = cleanString(req.body?.description, 200);

    const state = loadState();
    if (!state.accounts.some((a) => a.id === accountId)) {
      res.status(400).json({ error: 'حساب بانکی انتخاب‌شده معتبر نیست.' });
      return;
    }
    if (!type) {
      res.status(400).json({ error: 'نوع تراکنش (واریز یا برداشت) نامعتبر است.' });
      return;
    }
    if (!isValidFiniteNumber(amount, 1)) {
      res.status(400).json({ error: 'مبلغ تراکنش باید بیشتر از صفر باشد.' });
      return;
    }
    if (!parseJalaliISO(dateJalali)) {
      res.status(400).json({ error: 'تاریخ شمسی تراکنش معتبر نیست.' });
      return;
    }

    const tx: Transaction = {
      id: makeId('tx'),
      accountId,
      type,
      amount: Math.round(amount),
      category: category || (type === 'deposit' ? 'واریز متفرقه' : 'هزینه متفرقه'),
      dateJalali,
      description: description || category || 'تراکنش ثبت‌شده',
    };
    state.transactions.unshift(tx);
    saveState(state);
    res.status(201).json(state);
  });

  app.delete('/api/transactions/:id', (req, res) => {
    const id = cleanString(req.params.id, 60);
    const state = loadState();
    state.transactions = state.transactions.filter((t) => t.id !== id);
    saveState(state);
    res.json(state);
  });

  // 4. Gold Assets CRUD
  app.post('/api/gold', (req, res) => {
    const kind = req.body?.kind === 'online' || req.body?.kind === 'physical' ? req.body.kind : null;
    const title = cleanString(req.body?.title, 120);
    const platformOrSource = cleanString(req.body?.platformOrSource, 100);
    const weightGrams = Number(req.body?.weightGrams);
    const purchasePricePerGram = Number(req.body?.purchasePricePerGram);
    const feeAmount = Number(req.body?.feeAmount ?? 0);
    const purchaseDateJalali = cleanString(req.body?.purchaseDateJalali, 15);
    const note = cleanString(req.body?.note, 200);

    if (!kind || !title) {
      res.status(400).json({ error: 'نوع طلا (آنلاین/فیزیکی) و عنوان دارایی الزامی است.' });
      return;
    }
    if (!isValidFiniteNumber(weightGrams, 0.001)) {
      res.status(400).json({ error: 'وزن طلا باید بیشتر از ۰٫۰۰۱ گرم باشد.' });
      return;
    }
    if (!isValidFiniteNumber(purchasePricePerGram, 1)) {
      res.status(400).json({ error: 'قیمت خرید در روز خرید باید معتبر باشد.' });
      return;
    }
    if (!isValidFiniteNumber(feeAmount, 0)) {
      res.status(400).json({ error: 'مبلغ اجرت یا کارمزد نمی‌تواند منفی باشد.' });
      return;
    }
    if (!parseJalaliISO(purchaseDateJalali)) {
      res.status(400).json({ error: 'تاریخ شمسی خرید معتبر نیست.' });
      return;
    }

    const state = loadState();
    const asset: GoldAsset = {
      id: makeId('gold'),
      kind,
      title,
      platformOrSource: platformOrSource || (kind === 'online' ? 'پلتفرم آنلاین' : 'بازار فیزیکی'),
      weightGrams: Number(weightGrams.toFixed(3)),
      purchasePricePerGram: Math.round(purchasePricePerGram),
      feeAmount: Math.round(feeAmount),
      purchaseDateJalali,
      note: note || undefined,
    };
    state.goldAssets.unshift(asset);
    saveState(state);
    res.status(201).json(state);
  });

  app.delete('/api/gold/:id', (req, res) => {
    const id = cleanString(req.params.id, 60);
    const state = loadState();
    state.goldAssets = state.goldAssets.filter((g) => g.id !== id);
    saveState(state);
    res.json(state);
  });

  // 5. Debts CRUD & settlement
  app.post('/api/debts', (req, res) => {
    const counterparty = cleanString(req.body?.counterparty, 100);
    const title = cleanString(req.body?.title, 120);
    const totalAmount = Number(req.body?.totalAmount);
    const paidAmount = Number(req.body?.paidAmount ?? 0);
    const dueDateJalali = cleanString(req.body?.dueDateJalali, 15);
    const createdDateJalali = cleanString(req.body?.createdDateJalali, 15);
    const note = cleanString(req.body?.note, 200);

    if (!counterparty || !title) {
      res.status(400).json({ error: 'نام طلبکار و عنوان بدهی الزامی است.' });
      return;
    }
    if (!isValidFiniteNumber(totalAmount, 1) || !isValidFiniteNumber(paidAmount, 0)) {
      res.status(400).json({ error: 'مبالغ بدهی معتبر نیست.' });
      return;
    }
    if (!parseJalaliISO(dueDateJalali) || !parseJalaliISO(createdDateJalali)) {
      res.status(400).json({ error: 'تاریخ شمسی سررسید معتبر نیست.' });
      return;
    }

    const state = loadState();
    const debt: DebtRecord = {
      id: makeId('debt'),
      counterparty,
      title,
      totalAmount: Math.round(totalAmount),
      paidAmount: Math.min(Math.round(totalAmount), Math.round(paidAmount)),
      dueDateJalali,
      createdDateJalali,
      settledDateJalali: paidAmount >= totalAmount ? createdDateJalali : undefined,
      note: note || undefined,
    };
    state.debts.unshift(debt);
    saveState(state);
    res.status(201).json(state);
  });

  app.patch('/api/debts/:id/pay', (req, res) => {
    const id = cleanString(req.params.id, 60);
    const payAmount = Number(req.body?.amount);
    const dateJalali = cleanString(req.body?.dateJalali, 15);
    const accountId = cleanString(req.body?.accountId, 60);

    if (!isValidFiniteNumber(payAmount, 1) || !parseJalaliISO(dateJalali)) {
      res.status(400).json({ error: 'مبلغ پرداخت و تاریخ شمسی معتبر نیست.' });
      return;
    }

    const state = loadState();
    const debt = state.debts.find((d) => d.id === id);
    if (!debt) {
      res.status(404).json({ error: 'بدهی مورد نظر یافت نشد.' });
      return;
    }

    const remaining = Math.max(0, debt.totalAmount - debt.paidAmount);
    const applied = Math.min(remaining, Math.round(payAmount));
    debt.paidAmount += applied;
    if (debt.paidAmount >= debt.totalAmount) {
      debt.settledDateJalali = dateJalali;
    }

    if (accountId && state.accounts.some((a) => a.id === accountId) && applied > 0) {
      state.transactions.unshift({
        id: makeId('tx'),
        accountId,
        type: 'withdrawal',
        amount: applied,
        category: 'تسویه بدهی',
        dateJalali,
        description: `پرداخت بدهی: ${debt.title} (${debt.counterparty})`,
      });
    }

    saveState(state);
    res.json(state);
  });

  app.delete('/api/debts/:id', (req, res) => {
    const id = cleanString(req.params.id, 60);
    const state = loadState();
    state.debts = state.debts.filter((d) => d.id !== id);
    saveState(state);
    res.json(state);
  });

  // 6. Receivables CRUD & collection
  app.post('/api/receivables', (req, res) => {
    const counterparty = cleanString(req.body?.counterparty, 100);
    const title = cleanString(req.body?.title, 120);
    const totalAmount = Number(req.body?.totalAmount);
    const receivedAmount = Number(req.body?.receivedAmount ?? 0);
    const dueDateJalali = cleanString(req.body?.dueDateJalali, 15);
    const createdDateJalali = cleanString(req.body?.createdDateJalali, 15);
    const note = cleanString(req.body?.note, 200);

    if (!counterparty || !title) {
      res.status(400).json({ error: 'نام بدهکار و عنوان طلب الزامی است.' });
      return;
    }
    if (!isValidFiniteNumber(totalAmount, 1) || !isValidFiniteNumber(receivedAmount, 0)) {
      res.status(400).json({ error: 'مبالغ طلب معتبر نیست.' });
      return;
    }
    if (!parseJalaliISO(dueDateJalali) || !parseJalaliISO(createdDateJalali)) {
      res.status(400).json({ error: 'تاریخ شمسی سررسید معتبر نیست.' });
      return;
    }

    const state = loadState();
    const rec: ReceivableRecord = {
      id: makeId('rec'),
      counterparty,
      title,
      totalAmount: Math.round(totalAmount),
      receivedAmount: Math.min(Math.round(totalAmount), Math.round(receivedAmount)),
      dueDateJalali,
      createdDateJalali,
      settledDateJalali: receivedAmount >= totalAmount ? createdDateJalali : undefined,
      note: note || undefined,
    };
    state.receivables.unshift(rec);
    saveState(state);
    res.status(201).json(state);
  });

  app.patch('/api/receivables/:id/collect', (req, res) => {
    const id = cleanString(req.params.id, 60);
    const collectAmount = Number(req.body?.amount);
    const dateJalali = cleanString(req.body?.dateJalali, 15);
    const accountId = cleanString(req.body?.accountId, 60);

    if (!isValidFiniteNumber(collectAmount, 1) || !parseJalaliISO(dateJalali)) {
      res.status(400).json({ error: 'مبلغ وصول و تاریخ شمسی معتبر نیست.' });
      return;
    }

    const state = loadState();
    const rec = state.receivables.find((r) => r.id === id);
    if (!rec) {
      res.status(404).json({ error: 'طلب مورد نظر یافت نشد.' });
      return;
    }

    const remaining = Math.max(0, rec.totalAmount - rec.receivedAmount);
    const applied = Math.min(remaining, Math.round(collectAmount));
    rec.receivedAmount += applied;
    if (rec.receivedAmount >= rec.totalAmount) {
      rec.settledDateJalali = dateJalali;
    }

    if (accountId && state.accounts.some((a) => a.id === accountId) && applied > 0) {
      state.transactions.unshift({
        id: makeId('tx'),
        accountId,
        type: 'deposit',
        amount: applied,
        category: 'وصول طلب',
        dateJalali,
        description: `وصول طلب: ${rec.title} (${rec.counterparty})`,
      });
    }

    saveState(state);
    res.json(state);
  });

  app.delete('/api/receivables/:id', (req, res) => {
    const id = cleanString(req.params.id, 60);
    const state = loadState();
    state.receivables = state.receivables.filter((r) => r.id !== id);
    saveState(state);
    res.json(state);
  });

  // 7. Khums & Inflation settings updates
  app.put('/api/settings/khums', (req, res) => {
    const state = loadState();
    const khumsDateJalali = cleanString(req.body?.khumsDateJalali, 15);
    const previousKhumsedCapital = Number(req.body?.previousKhumsedCapital ?? 0);
    const deductibleLivingDebts = Number(req.body?.deductibleLivingDebts ?? 0);
    const exemptAssetsAmount = Number(req.body?.exemptAssetsAmount ?? 0);

    if (!parseJalaliISO(khumsDateJalali)) {
      res.status(400).json({ error: 'تاریخ سال خمسی شمسی معتبر نیست.' });
      return;
    }
    if (
      !isValidFiniteNumber(previousKhumsedCapital, 0) ||
      !isValidFiniteNumber(deductibleLivingDebts, 0) ||
      !isValidFiniteNumber(exemptAssetsAmount, 0)
    ) {
      res.status(400).json({ error: 'مقادیر کسورات خمس باید اعداد غیرمنفی باشند.' });
      return;
    }

    state.khumsSettings = {
      khumsDateJalali,
      previousKhumsedCapital: Math.round(previousKhumsedCapital),
      deductibleLivingDebts: Math.round(deductibleLivingDebts),
      exemptAssetsAmount: Math.round(exemptAssetsAmount),
      includeReceivables: Boolean(req.body?.includeReceivables),
      includeOnlineGold: Boolean(req.body?.includeOnlineGold),
      includePhysicalGold: Boolean(req.body?.includePhysicalGold),
    };
    saveState(state);
    res.json(state);
  });

  app.put('/api/settings/inflation', (req, res) => {
    const state = loadState();
    const basePeriodLabel = cleanString(req.body?.basePeriodLabel, 50) || 'فروردین ۱۴۰۵';
    const baseGold18Price = Number(req.body?.baseGold18Price);
    const baseUsdPrice = Number(req.body?.baseUsdPrice);
    const currentUsdPrice = Number(req.body?.currentUsdPrice);
    const manualGold18PriceRaw = req.body?.manualGold18Price;
    const manualGold18Price =
      manualGold18PriceRaw === null || manualGold18PriceRaw === '' || manualGold18PriceRaw === undefined
        ? null
        : Number(manualGold18PriceRaw);

    if (
      !isValidFiniteNumber(baseGold18Price, 1) ||
      !isValidFiniteNumber(baseUsdPrice, 1) ||
      !isValidFiniteNumber(currentUsdPrice, 1)
    ) {
      res.status(400).json({ error: 'نرخ‌های پایه طلا و دلار باید معتبر و بزرگ‌تر از صفر باشند.' });
      return;
    }
    if (manualGold18Price !== null && !isValidFiniteNumber(manualGold18Price, 1)) {
      res.status(400).json({ error: 'نرخ دستی طلا نامعتبر است.' });
      return;
    }

    state.inflationSettings = {
      ...state.inflationSettings,
      basePeriodLabel,
      baseGold18Price: Math.round(baseGold18Price),
      baseUsdPrice: Math.round(baseUsdPrice),
      currentUsdPrice: Math.round(currentUsdPrice),
      manualGold18Price: manualGold18Price !== null ? Math.round(manualGold18Price) : null,
    };
    saveState(state);
    res.json(state);
  });

  // 8. Live Digikala Gold18 Chart Proxy (daily / weekly / monthly)
  app.get('/api/gold-chart/:range', async (req, res) => {
    const rangeParam = req.params.range;
    if (rangeParam !== 'daily' && rangeParam !== 'weekly' && rangeParam !== 'monthly') {
      res.status(400).json({ error: 'بازه نمودار باید یکی از daily، weekly یا monthly باشد.' });
      return;
    }
    const state = loadState();
    const multiplier = state.inflationSettings.digikalaMultiplier || 100;
    const forceRefresh = req.query.refresh === '1';
    if (forceRefresh) {
      goldChartCache.delete(`${rangeParam}:${multiplier}`);
    }
    const data = await fetchDigikalaGoldChart(rangeParam, multiplier);
    res.json(data);
  });

  // 9. PHP Shared-Hosting Package Inspector & ZIP Download
  app.get('/api/php-files', (_req, res) => {
    const files = PHP_PACKAGE_FILES.map((name) => {
      const content = readSafePhpFile(name);
      return {
        name,
        available: content !== null,
        sizeBytes: content ? Buffer.byteLength(content, 'utf-8') : 0,
        content: content ?? '',
      };
    });
    res.json({ files });
  });

  app.get('/api/download-php-package', async (_req, res) => {
    try {
      const zip = new JSZip();
      const folder = zip.folder('zarnegar-php-accounting');
      if (!folder) {
        res.status(500).json({ error: 'خطا در ساخت بسته فشرده PHP' });
        return;
      }
      for (const name of PHP_PACKAGE_FILES) {
        const content = readSafePhpFile(name);
        if (content !== null) {
          folder.file(name, content);
        }
      }
      const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="zarnegar-php-shared-host.zip"');
      res.send(buffer);
    } catch {
      res.status(500).json({ error: 'خطا در تولید فایل ZIP نسخه PHP' });
    }
  });

  // Mount Vite middleware in dev, or serve static dist in production
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve('dist'));
  if (isProd) {
    app.use(express.static(path.resolve('dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve('dist/index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zarnegar accounting server listening on http://localhost:${PORT}`);
  });
}

startServer();
