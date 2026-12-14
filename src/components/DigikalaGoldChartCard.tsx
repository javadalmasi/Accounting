import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
import type { GoldChartRange, GoldChartResponse } from '../types/accounting';
import { formatNumberFa, formatToman, toPersianDigits } from '../utils/jalali';

interface DigikalaGoldChartCardProps {
  chartData: GoldChartResponse | null;
  range: GoldChartRange;
  loading: boolean;
  onRangeChange: (range: GoldChartRange) => void;
  onRefresh: () => void;
  effectiveGoldPricePerGram: number;
  isManualOverride: boolean;
}

const RANGE_LABELS: Array<{ key: GoldChartRange; label: string }> = [
  { key: 'daily', label: 'روزانه' },
  { key: 'weekly', label: 'هفتگی' },
  { key: 'monthly', label: 'ماهانه' },
];

export const DigikalaGoldChartCard: React.FC<DigikalaGoldChartCardProps> = ({
  chartData,
  range,
  loading,
  onRangeChange,
  onRefresh,
  effectiveGoldPricePerGram,
  isManualOverride,
}) => {
  const isUp = (chartData?.changePercentage ?? 0) >= 0;
  const strokeColor = isUp ? '#0F766E' : '#B45309';
  const fillId = `goldAreaFill-${range}`;

  const buckets = chartData?.buckets ?? [];
  // Thin out x-axis ticks cleanly for dense Digikala buckets
  const step = Math.max(1, Math.floor(buckets.length / 6));
  const chartPoints = buckets.map((b, index) => ({
    ...b,
    shortTick: index % step === 0 ? b.jalaliLabel.split(' · ')[0] : '',
  }));

  const prices = buckets.map((b) => b.pricePerGramToman);
  const minDomain = prices.length ? Math.floor(Math.min(...prices) * 0.996) : 0;
  const maxDomain = prices.length ? Math.ceil(Math.max(...prices) * 1.004) : 100;

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            نمودار لحظه‌ای طلای ۱۸ عیار (دیجی‌کالا ثروت)
          </h2>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-xs text-slate-500">
            <span>
              {chartData?.source === 'digikala-live'
                ? 'منبع زنده: API دیجی‌کالا'
                : 'منبع جایگزین آفلاین'}
            </span>
            {chartData && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  نرخ سوت: {formatNumberFa(chartData.currentPriceRaw, 0)} ریال
                </span>
              </>
            )}
            {isManualOverride && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-medium">نرخ دستی فعال</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="tablist"
            aria-label="بازه نمودار طلای ۱۸ عیار"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {RANGE_LABELS.map((item) => {
              const active = range === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onRangeChange(item.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="به‌روزرسانی قیمت لحظه‌ای طلا"
            className="h-9 w-9 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Price headline strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 py-5 border-b border-slate-100">
        <div className="sm:col-span-2">
          <div className="text-xs text-slate-500">قیمت لحظه‌ای هر گرم طلای ۱۸ عیار</div>
          <div className="flex flex-wrap items-baseline gap-3 mt-1">
            <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {formatToman(effectiveGoldPricePerGram)}
            </span>
            {chartData && (
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                  isUp ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {isUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                <span dir="ltr" className="tabular-nums">
                  {isUp ? '+' : ''}
                  {toPersianDigits(chartData.changePercentage.toFixed(2))}٪
                </span>
              </span>
            )}
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500">کمترین در این بازه</div>
          <div className="text-sm font-bold text-slate-800 mt-1.5 tabular-nums">
            {chartData ? formatToman(chartData.minPricePerGramToman) : '—'}
          </div>
        </div>

        <div>
          <div className="text-xs text-slate-500">بیشترین در این بازه</div>
          <div className="text-sm font-bold text-slate-800 mt-1.5 tabular-nums">
            {chartData ? formatToman(chartData.maxPricePerGramToman) : '—'}
          </div>
        </div>
      </div>

      {/* Interactive Recharts SVG area chart */}
      <div className="h-72 w-full pt-5" dir="ltr">
        {loading && buckets.length === 0 ? (
          <div className="h-full w-full rounded-lg bg-slate-50 animate-pulse flex items-center justify-center text-sm text-slate-400">
            در حال دریافت نمودار طلای ۱۸ عیار از دیجی‌کالا...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartPoints} margin={{ top: 8, right: 12, left: 8, bottom: 4 }}>
              <defs>
                <linearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={0.18} />
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="jalaliLabel"
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={{ stroke: '#E2E8F0' }}
                minTickGap={42}
                tickFormatter={(val: string) => {
                  const parts = val.split(' · ');
                  return range === 'daily' ? (parts[1] ?? parts[0]) : parts[0];
                }}
              />
              <YAxis
                domain={[minDomain, maxDomain]}
                tick={{ fontSize: 11, fill: '#64748B' }}
                tickLine={false}
                axisLine={false}
                width={72}
                tickFormatter={(v: number) => `${toPersianDigits((v / 1_000_000).toFixed(1))}م`}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const point = payload[0].payload as {
                    jalaliLabel: string;
                    pricePerGramToman: number;
                    price: number;
                  };
                  return (
                    <div
                      dir="rtl"
                      className="bg-slate-900 text-white px-3.5 py-2.5 rounded-lg text-xs shadow-md space-y-1"
                    >
                      <div className="text-slate-300">{point.jalaliLabel}</div>
                      <div className="font-bold text-sm tabular-nums">
                        {formatToman(point.pricePerGramToman)}
                      </div>
                      <div className="text-slate-400 tabular-nums">
                        مقدار خام دیجی‌کالا: {formatNumberFa(point.price, 0)}
                      </div>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="pricePerGramToman"
                stroke={strokeColor}
                strokeWidth={2}
                fillOpacity={1}
                fill={`url(#${fillId})`}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
};
