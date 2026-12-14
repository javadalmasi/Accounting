export type CurrencyUnit = 'toman';

export interface BankAccount {
  id: string;
  bankName: string;
  accountTitle: string;
  accountNumber: string;
  cardNumber: string;
  iban?: string;
  initialBalance: number; // Toman
  createdAtJalali: string; // YYYY/MM/DD
}

export type TransactionType = 'deposit' | 'withdrawal';

export interface Transaction {
  id: string;
  accountId: string;
  type: TransactionType;
  amount: number; // Toman
  category: string;
  dateJalali: string; // YYYY/MM/DD
  description: string;
}

export type GoldAssetKind = 'online' | 'physical';

export interface GoldAsset {
  id: string;
  kind: GoldAssetKind;
  title: string; // e.g. طلای آب‌شده دیجیتال دیجی‌کالا / سکه پارسیان / شمش ۱۸ عیار
  platformOrSource: string; // e.g. دیجی‌کالا / میلی / بازار زرگرها
  weightGrams: number; // grams (can have 3 decimals e.g. 2.450)
  purchasePricePerGram: number; // Toman per gram on purchase day
  feeAmount: number; // Optional craftsmanship/commission in Toman
  purchaseDateJalali: string; // YYYY/MM/DD
  note?: string;
}

export type ObligationStatus = 'upcoming' | 'overdue' | 'settled';

export interface DebtRecord {
  id: string;
  counterparty: string; // Creditor name
  title: string;
  totalAmount: number; // Toman
  paidAmount: number; // Toman
  dueDateJalali: string; // YYYY/MM/DD
  createdDateJalali: string; // YYYY/MM/DD
  settledDateJalali?: string;
  note?: string;
}

export interface ReceivableRecord {
  id: string;
  counterparty: string; // Debtor name
  title: string;
  totalAmount: number; // Toman
  receivedAmount: number; // Toman
  dueDateJalali: string; // YYYY/MM/DD
  createdDateJalali: string; // YYYY/MM/DD
  settledDateJalali?: string;
  note?: string;
}

export interface MarketHistoryPoint {
  monthJalali: string; // e.g. "1405/01"
  monthLabel: string; // e.g. "فروردین ۱۴۰۵"
  gold18PerGram: number; // Toman
  usdPrice: number; // Toman
  cashBalanceEstimate: number; // Toman
  goldGramsHeld: number; // Grams held at that month
}

export interface KhumsSettings {
  khumsDateJalali: string; // Annual Khums date e.g. "1405/12/29"
  previousKhumsedCapital: number; // سرمایه مخمس سال قبل (تومان)
  deductibleLivingDebts: number; // بدهی‌های مؤونه قابل کسر (تومان)
  exemptAssetsAmount: number; // اموال غیرمشمول مثل ارث/مهریه (تومان)
  includeReceivables: boolean; // آیا مطالبات قابل وصول لحاظ شود؟
  includeOnlineGold: boolean;
  includePhysicalGold: boolean;
}

export interface InflationSettings {
  basePeriodLabel: string; // e.g. "فروردین ۱۴۰۵"
  baseGold18Price: number; // Toman per gram at start of period
  baseUsdPrice: number; // Toman per USD at start of period
  currentUsdPrice: number; // Current USD price in Toman
  manualGold18Price?: number | null; // Optional manual override if Digikala offline
  digikalaMultiplier: number; // Default 100 (Digikala wealth price unit -> Toman/gram)
}

export interface AccountingLedgerState {
  accounts: BankAccount[];
  transactions: Transaction[];
  goldAssets: GoldAsset[];
  debts: DebtRecord[];
  receivables: ReceivableRecord[];
  khumsSettings: KhumsSettings;
  inflationSettings: InflationSettings;
  marketHistory: MarketHistoryPoint[];
}

export type GoldChartRange = 'daily' | 'weekly' | 'monthly';

export interface DigikalaBucket {
  date_time: string;
  price: number;
  pricePerGramToman: number;
  jalaliLabel: string;
}

export interface GoldChartResponse {
  range: GoldChartRange;
  source: 'digikala-live' | 'fallback';
  fetchedAt: string;
  currentPriceRaw: number;
  currentPricePerGramToman: number;
  minPricePerGramToman: number;
  maxPricePerGramToman: number;
  changePercentage: number;
  trendDirection: 'UP' | 'DOWN' | 'FLAT';
  buckets: DigikalaBucket[];
  note?: string;
}

export type NavigationTab =
  | 'dashboard'
  | 'accounts'
  | 'transactions'
  | 'gold'
  | 'obligations'
  | 'outlook'
  | 'khums'
  | 'inflation'
  | 'php-export';
