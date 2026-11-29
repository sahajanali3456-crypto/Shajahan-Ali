import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, TrendingDown, TrendingUp } from 'lucide-react';
import {
  DocumentApplication,
  Lang,
  Order,
  PosBill,
  TopUpOrder,
  TrainBooking,
} from '../../types/store';
import {
  buildDailyRevenueSeries,
  DailyRevenuePoint,
  formatINR,
} from '../../utils/storeLogic';

interface DailyRevenueChartProps {
  orders: Order[];
  posBills: PosBill[];
  topUpOrders?: TopUpOrder[];
  documentApplications?: DocumentApplication[];
  trainBookings?: TrainBooking[];
  lang: Lang;
}

type RangeDays = 7 | 14 | 30;
type ChartView = 'trend' | 'channels';

interface CustomTooltipProps {
  active?: boolean;
  payload?: { payload: DailyRevenuePoint }[];
  lang: Lang;
}

const RevenueTooltip: React.FC<CustomTooltipProps> = ({ active, payload, lang }) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg text-xs space-y-1.5 min-w-[180px]">
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-1">
        <span className="font-bold text-slate-900">{pt.label}</span>
        <span className="text-[11px] text-slate-500">
          {pt.orderCount} {lang === 'bn' ? 'টি বিল' : pt.orderCount === 1 ? 'sale' : 'sales'}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-600">{lang === 'bn' ? 'মোট বিক্রি' : 'Total Revenue'}</span>
        <span className="font-mono tabular-nums font-extrabold text-[#14532D]">
          {formatINR(pt.totalRevenue)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-[11px]">
        <span className="flex items-center gap-1.5 text-slate-600">
          <span className="w-2 h-2 rounded-xs bg-[#15803D]" />
          {lang === 'bn' ? 'POS কাউন্টার' : 'POS Counter'}
        </span>
        <span className="font-mono tabular-nums font-semibold text-slate-800">
          {formatINR(pt.posRevenue)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-[11px]">
        <span className="flex items-center gap-1.5 text-slate-600">
          <span className="w-2 h-2 rounded-xs bg-[#EA580C]" />
          {lang === 'bn' ? 'অনলাইন অর্ডার' : 'Online Orders'}
        </span>
        <span className="font-mono tabular-nums font-semibold text-slate-800">
          {formatINR(pt.onlineRevenue)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-[11px] pt-1 border-t border-slate-100">
        <span className="text-slate-500">{lang === 'bn' ? 'গ্রস প্রফিট' : 'Gross Profit'}</span>
        <span className="font-mono tabular-nums font-bold text-[#15803D]">
          {formatINR(pt.grossProfit)}
        </span>
      </div>
    </div>
  );
};

function formatYAxisTick(val: number): string {
  if (val >= 1000) {
    const k = val / 1000;
    return `₹${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `₹${val}`;
}

export const DailyRevenueChart: React.FC<DailyRevenueChartProps> = ({
  orders,
  posBills,
  topUpOrders = [],
  documentApplications = [],
  trainBookings = [],
  lang,
}) => {
  const [rangeDays, setRangeDays] = useState<RangeDays>(7);
  const [chartView, setChartView] = useState<ChartView>('trend');

  const summary = useMemo(
    () =>
      buildDailyRevenueSeries(
        orders,
        posBills,
        rangeDays,
        new Date(),
        topUpOrders,
        documentApplications,
        trainBookings
      ),
    [documentApplications, orders, posBills, rangeDays, topUpOrders, trainBookings]
  );

  const isPositiveGrowth = summary.percentChange !== null && summary.percentChange >= 0;

  return (
    <section
      data-testid="daily-revenue-chart-card"
      aria-label={lang === 'bn' ? 'দৈনিক বিক্রির চার্ট' : 'Daily Revenue Trends'}
      className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4"
    >
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-extrabold text-[#14532D]">
              {lang === 'bn' ? 'দৈনিক বিক্রির ট্রেন্ড (POS + অনলাইন)' : 'Daily Revenue Trends'}
            </h2>
            {summary.percentChange !== null && (
              <span
                className={`inline-flex items-center gap-0.5 text-[11px] font-mono font-bold ${
                  isPositiveGrowth ? 'text-[#15803D]' : 'text-[#DC2626]'
                }`}
              >
                {isPositiveGrowth ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                <span>
                  {isPositiveGrowth ? '+' : ''}
                  {summary.percentChange}% vs prev {rangeDays}d
                </span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'bn'
              ? `গত ${rangeDays} দিনের POS কাউন্টার ও অনলাইন অর্ডারের দৈনিক পারফরম্যান্স`
              : `Track POS counter and online store performance across the last ${rangeDays} days (IST)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Chart View Mode Switcher */}
          <div
            role="group"
            aria-label="Chart view mode"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]"
          >
            <button
              type="button"
              onClick={() => setChartView('trend')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition ${
                chartView === 'trend'
                  ? 'bg-[#15803D] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TrendingUp className="w-3 h-3" />
              <span>{lang === 'bn' ? 'ট্রেন্ড' : 'Trend'}</span>
            </button>
            <button
              type="button"
              onClick={() => setChartView('channels')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold transition ${
                chartView === 'channels'
                  ? 'bg-[#15803D] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3 h-3" />
              <span>{lang === 'bn' ? 'POS ও অনলাইন' : 'POS vs Online'}</span>
            </button>
          </div>

          {/* Timeframe Range Switcher */}
          <div
            role="group"
            aria-label="Revenue trend timeframe"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-mono"
          >
            {([7, 14, 30] as RangeDays[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRangeDays(d)}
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

      {/* Period Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        <div className="rounded-xl bg-[#F0FDF4] border border-emerald-100 px-3.5 py-2.5">
          <div className="text-[11px] text-slate-600">
            {lang === 'bn' ? `${rangeDays} দিনের মোট বিক্রি` : `${rangeDays}D Revenue`}
          </div>
          <div
            data-testid="revenue-period-total"
            className="mt-0.5 text-base font-extrabold font-mono tabular-nums text-[#14532D]"
          >
            {formatINR(summary.periodTotal)}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5">
          <div className="text-[11px] text-slate-600">
            {lang === 'bn' ? 'দৈনিক গড়' : 'Daily Average'}
          </div>
          <div className="mt-0.5 text-base font-extrabold font-mono tabular-nums text-slate-900">
            {formatINR(summary.dailyAverage)}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5">
          <div className="text-[11px] text-slate-600">
            {lang === 'bn' ? 'সর্বোচ্চ বিক্রির দিন' : 'Peak Day'}
          </div>
          <div className="mt-0.5 text-sm font-extrabold font-mono tabular-nums text-[#15803D] truncate">
            {summary.peakDay
              ? `${summary.peakDay.label} · ${formatINR(summary.peakDay.totalRevenue)}`
              : '—'}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5">
          <div className="text-[11px] text-slate-600">
            {lang === 'bn' ? 'POS / অনলাইন ভাগ' : 'POS / Online Split'}
          </div>
          <div className="mt-0.5 text-xs font-mono tabular-nums font-bold text-slate-800 truncate">
            <span className="text-[#15803D]">{formatINR(summary.posTotal)}</span>
            <span className="text-slate-400"> / </span>
            <span className="text-[#EA580C]">{formatINR(summary.onlineTotal)}</span>
          </div>
        </div>
      </div>

      {/* Recharts Canvas */}
      {summary.periodTotal === 0 ? (
        <div className="h-60 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 flex flex-col items-center justify-center text-center px-4">
          <p className="text-xs font-semibold text-slate-600">
            {lang === 'bn'
              ? `গত ${rangeDays} দিনে কোনো বিক্রি রেকর্ড হয়নি।`
              : `No sales recorded in the last ${rangeDays} days.`}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            {lang === 'bn'
              ? 'POS বিল বা অনলাইন অর্ডার সম্পন্ন হলে এখানে দৈনিক গ্রাফ দেখা যাবে।'
              : 'Complete a POS bill or customer order to see live daily trends here.'}
          </p>
        </div>
      ) : (
        <div data-testid="daily-revenue-chart-canvas" className="w-full h-64 sm:h-72 pt-1">
          <ResponsiveContainer width="100%" height="100%">
            {chartView === 'trend' ? (
              <AreaChart
                data={summary.points}
                margin={{ top: 8, right: 24, left: -4, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="smsRevenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#15803D" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#15803D" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  padding={{ left: 6, right: 10 }}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                  interval={rangeDays === 30 ? 4 : rangeDays === 14 ? 1 : 0}
                />
                <YAxis
                  tickFormatter={formatYAxisTick}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip content={<RevenueTooltip lang={lang} />} />
                <Area
                  type="monotone"
                  dataKey="totalRevenue"
                  name={lang === 'bn' ? 'মোট বিক্রি' : 'Total Revenue'}
                  stroke="#15803D"
                  strokeWidth={2.5}
                  fill="url(#smsRevenueFill)"
                  activeDot={{ r: 5, fill: '#15803D', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
                <Area
                  type="monotone"
                  dataKey="grossProfit"
                  name={lang === 'bn' ? 'গ্রস প্রফিট' : 'Gross Profit'}
                  stroke="#EA580C"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill="none"
                  activeDot={{ r: 4, fill: '#EA580C', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            ) : (
              <BarChart
                data={summary.points}
                margin={{ top: 8, right: 24, left: -4, bottom: 0 }}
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
                  tickFormatter={formatYAxisTick}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip content={<RevenueTooltip lang={lang} />} />
                <Bar
                  dataKey="posRevenue"
                  stackId="rev"
                  name={lang === 'bn' ? 'POS কাউন্টার' : 'POS Counter'}
                  fill="#15803D"
                  radius={[0, 0, 4, 4]}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="onlineRevenue"
                  stackId="rev"
                  name={lang === 'bn' ? 'অনলাইন অর্ডার' : 'Online Orders'}
                  fill="#EA580C"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}

      {/* Legend Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-[11px] text-slate-500">
        {chartView === 'trend' ? (
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-3 h-0.5 bg-[#15803D] inline-block" />
              {lang === 'bn' ? 'মোট দৈনিক বিক্রি' : 'Total Daily Revenue'}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-[#EA580C] inline-block" />
              {lang === 'bn' ? 'দৈনিক গ্রস প্রফিট' : 'Daily Gross Profit'}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#15803D] inline-block" />
              {lang === 'bn' ? 'POS কাউন্টার বিক্রি' : 'POS Counter Sales'}
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#EA580C] inline-block" />
              {lang === 'bn' ? 'অনলাইন ও হোম ডেলিভারি' : 'Online & Pickup Orders'}
            </span>
          </div>
        )}
        <span>
          {lang === 'bn'
            ? 'বাতিল অর্ডার বাদে · লাইভ আপডেট'
            : 'Excludes cancelled orders · Updates live'}
        </span>
      </div>
    </section>
  );
};
