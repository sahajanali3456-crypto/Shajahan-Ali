import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, TrendingDown, TrendingUp } from 'lucide-react';
import { Lang, Order, PosBill } from '../../types/store';
import {
  buildPosSalesDashboardSummary,
  PosDailySalesPoint,
} from '../../utils/posAnalyticsLogic';
import { formatINR } from '../../utils/storeLogic';

interface PosSalesDashboardProps {
  orders: Order[];
  posBills: PosBill[];
  lang: Lang;
  isFirestoreLive: boolean;
}

type RangeDays = 7 | 14 | 30;
type SeriesMode = 'all' | 'pos';

interface SalesTooltipProps {
  active?: boolean;
  payload?: { payload: PosDailySalesPoint }[];
  lang: Lang;
  mode: SeriesMode;
}

const SalesBarTooltip: React.FC<SalesTooltipProps> = ({ active, payload, lang, mode }) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;
  const txCount = mode === 'pos' ? pt.posBillsCount : pt.posBillsCount + pt.onlineOrdersCount;
  const headlineAmount = mode === 'pos' ? pt.posRevenue : pt.totalRevenue;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg text-xs space-y-1.5 min-w-[188px]">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-1">
        <span className="font-bold text-slate-900">{pt.label}</span>
        <span className="text-[11px] font-mono text-slate-500">
          {txCount} {lang === 'bn' ? 'টি বিল' : txCount === 1 ? 'bill' : 'bills'}
        </span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-slate-600">
          {mode === 'pos'
            ? lang === 'bn'
              ? 'POS বিক্রি'
              : 'POS Sales'
            : lang === 'bn'
              ? 'মোট দৈনিক বিক্রি'
              : 'Total Daily Sales'}
        </span>
        <span className="font-mono tabular-nums font-extrabold text-[#14532D]">
          {formatINR(headlineAmount)}
        </span>
      </div>
      {mode === 'all' && (
        <>
          <div className="flex items-center justify-between gap-3 text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="w-2 h-2 rounded-xs bg-[#15803D]" />
              {lang === 'bn' ? 'POS কাউন্টার' : 'POS Counter'}
            </span>
            <span className="font-mono tabular-nums font-semibold text-slate-800">
              {formatINR(pt.posRevenue)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="w-2 h-2 rounded-xs bg-[#EA580C]" />
              {lang === 'bn' ? 'অনলাইন অর্ডার' : 'Online Orders'}
            </span>
            <span className="font-mono tabular-nums font-semibold text-slate-800">
              {formatINR(pt.onlineRevenue)}
            </span>
          </div>
        </>
      )}
      <div className="flex items-center justify-between gap-3 text-[11px] pt-1 border-t border-slate-100">
        <span className="text-slate-500">{lang === 'bn' ? 'গড় বিল' : 'Avg Ticket'}</span>
        <span className="font-mono tabular-nums font-bold text-slate-800">
          {formatINR(pt.avgTicket)}
        </span>
      </div>
    </div>
  );
};

function formatAxisTick(value: number): string {
  if (value >= 1000) {
    const k = value / 1000;
    return `₹${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `₹${value}`;
}

export const PosSalesDashboard: React.FC<PosSalesDashboardProps> = ({
  orders,
  posBills,
  lang,
  isFirestoreLive,
}) => {
  const [rangeDays, setRangeDays] = useState<RangeDays>(7);
  const [seriesMode, setSeriesMode] = useState<SeriesMode>('all');

  const summary = useMemo(
    () => buildPosSalesDashboardSummary(orders, posBills, rangeDays),
    [orders, posBills, rangeDays]
  );

  const isGrowthPositive = summary.percentChange !== null && summary.percentChange >= 0;
  const displayedTotal = seriesMode === 'pos' ? summary.posTotal : summary.periodTotal;

  return (
    <section
      data-testid="pos-sales-dashboard"
      aria-label={lang === 'bn' ? 'POS দৈনিক বিক্রি ড্যাশবোর্ড' : 'POS Daily Sales Performance Dashboard'}
      className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#F0FDF4] border border-emerald-200 flex items-center justify-center text-[#15803D] shrink-0">
              <BarChart3 className="w-4 h-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-extrabold text-[#14532D]">
                  {lang === 'bn'
                    ? 'দৈনিক বিক্রি পারফরম্যান্স (বার চার্ট)'
                    : 'Daily Sales Performance'}
                </h2>
                <span
                  data-testid="pos-sales-source-badge"
                  className="inline-flex items-center gap-1 rounded-md bg-[#F0FDF4] border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#14532D]"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isFirestoreLive ? 'bg-[#15803D]' : 'bg-amber-500'
                    }`}
                  />
                  {isFirestoreLive
                    ? lang === 'bn'
                      ? 'Firestore লাইভ'
                      : 'Firestore Live'
                    : lang === 'bn'
                      ? 'অফলাইন + সিঙ্ক'
                      : 'Offline + Sync'}
                </span>
                {summary.percentChange !== null && (
                  <span
                    className={`inline-flex items-center gap-0.5 text-[11px] font-mono font-bold ${
                      isGrowthPositive ? 'text-[#15803D]' : 'text-[#DC2626]'
                    }`}
                  >
                    {isGrowthPositive ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isGrowthPositive ? '+' : ''}
                      {summary.percentChange}%
                    </span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'bn'
                  ? `গত ${rangeDays} দিনের POS বিল ও অনলাইন অর্ডারের দৈনিক বার চার্ট`
                  : `Daily POS counter bills & Firestore store sales over the last ${rangeDays} days`}
              </p>
            </div>
          </div>
        </div>

        {/* Mode & Range Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Sales channel filter"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]"
          >
            <button
              type="button"
              onClick={() => setSeriesMode('all')}
              data-testid="pos-chart-mode-all"
              className={`px-2.5 py-1 rounded-md font-semibold transition ${
                seriesMode === 'all'
                  ? 'bg-[#15803D] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'bn' ? 'POS + অনলাইন' : 'POS + Online'}
            </button>
            <button
              type="button"
              onClick={() => setSeriesMode('pos')}
              data-testid="pos-chart-mode-pos"
              className={`px-2.5 py-1 rounded-md font-semibold transition ${
                seriesMode === 'pos'
                  ? 'bg-[#15803D] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'bn' ? 'শুধু POS' : 'POS Only'}
            </button>
          </div>

          <div
            role="group"
            aria-label="Sales chart timeframe"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-mono"
          >
            {([7, 14, 30] as RangeDays[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRangeDays(d)}
                data-testid={`pos-chart-range-${d}`}
                className={`px-2.5 py-1 rounded-md font-bold transition ${
                  rangeDays === d
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d}D
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#F0FDF4] border border-emerald-100 px-3.5 py-2.5">
          <div className="text-[11px] text-slate-600">
            {lang === 'bn' ? 'আজকের বিক্রি' : "Today's Sales"}
          </div>
          <div
            data-testid="pos-sales-today-kpi"
            className="mt-0.5 text-base font-extrabold font-mono tabular-nums text-[#14532D]"
          >
            {formatINR(summary.todaySales)}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5">
          <div className="text-[11px] text-slate-600">
            {lang === 'bn' ? `${rangeDays} দিনের মোট` : `${rangeDays}D Total Sales`}
          </div>
          <div
            data-testid="pos-sales-period-kpi"
            className="mt-0.5 text-base font-extrabold font-mono tabular-nums text-slate-900"
          >
            {formatINR(displayedTotal)}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5">
          <div className="text-[11px] text-slate-600">
            {lang === 'bn' ? 'দৈনিক গড় / সেরা দিন' : 'Daily Avg · Peak'}
          </div>
          <div className="mt-0.5 text-xs font-extrabold font-mono tabular-nums text-[#15803D] truncate">
            {formatINR(summary.dailyAverage)}
            {summary.peakDay && (
              <span className="text-slate-500 font-semibold">
                {' '}
                · {summary.peakDay.label}
              </span>
            )}
          </div>
        </div>

        <div
          data-testid="pos-sales-payment-split-kpi"
          className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5"
        >
          <div className="text-[11px] text-slate-600">
            {lang === 'bn' ? 'ক্যাশ ও ইউপিআই সংগ্রহ' : 'Cash & UPI Collected'}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums font-bold text-slate-800">
            <span data-testid="pos-sales-cash-collected">
              {lang === 'bn' ? 'ক্যাশ' : 'Cash'} {formatINR(summary.paymentSplit.cash)}
            </span>
            <span className="text-slate-300">·</span>
            <span data-testid="pos-sales-upi-collected" className="text-[#15803D]">
              {lang === 'bn' ? 'ইউপিআই' : 'UPI'} {formatINR(summary.paymentSplit.upi)}
            </span>
            {summary.paymentSplit.due > 0 && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-[#DC2626]">
                  {lang === 'bn' ? 'বাকি' : 'Due'} {formatINR(summary.paymentSplit.due)}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Recharts Bar Chart */}
      {displayedTotal === 0 ? (
        <div className="h-56 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 flex flex-col items-center justify-center text-center px-4">
          <p className="text-xs font-semibold text-slate-600">
            {lang === 'bn'
              ? `গত ${rangeDays} দিনে কোনো বিক্রি রেকর্ড হয়নি।`
              : `No sales recorded in the last ${rangeDays} days.`}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {lang === 'bn'
              ? 'POS বিল সম্পন্ন করলেই এই বার চার্ট স্বয়ংক্রিয়ভাবে আপডেট হবে।'
              : 'Complete a POS bill above to watch this bar chart update live.'}
          </p>
        </div>
      ) : (
        <div data-testid="pos-sales-barchart-canvas" className="w-full h-60 sm:h-64 pt-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={summary.points}
              margin={{ top: 8, right: 16, left: -6, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={{ stroke: '#E2E8F0' }}
                tickLine={false}
                interval={rangeDays === 30 ? 4 : rangeDays === 14 ? 1 : 0}
              />
              <YAxis
                tickFormatter={formatAxisTick}
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <Tooltip content={<SalesBarTooltip lang={lang} mode={seriesMode} />} />
              <Bar
                dataKey="posRevenue"
                stackId="sales"
                name={lang === 'bn' ? 'POS কাউন্টার' : 'POS Counter'}
                fill="#15803D"
                radius={seriesMode === 'pos' ? [6, 6, 0, 0] : [0, 0, 4, 4]}
                maxBarSize={38}
              />
              {seriesMode === 'all' && (
                <Bar
                  dataKey="onlineRevenue"
                  stackId="sales"
                  name={lang === 'bn' ? 'অনলাইন অর্ডার' : 'Online Orders'}
                  fill="#EA580C"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Compact Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px] text-slate-500">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#15803D] inline-block" />
            {lang === 'bn' ? 'POS কাউন্টার বিল' : 'POS Counter Bills'}
          </span>
          {seriesMode === 'all' && (
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#EA580C] inline-block" />
              {lang === 'bn' ? 'অনলাইন ও পিকআপ অর্ডার' : 'Online & Pickup Orders'}
            </span>
          )}
        </div>
        <span className="font-mono tabular-nums">
          {summary.totalTransactions}{' '}
          {lang === 'bn' ? 'টি লেনদেন' : summary.totalTransactions === 1 ? 'transaction' : 'transactions'}
        </span>
      </div>
    </section>
  );
};
