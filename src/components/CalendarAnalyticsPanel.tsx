import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppData, ShiftColorKey, ShiftType } from '../types/schedule';
import { getEffectiveTimes, getMonthEntries } from '../utils/calculations';

interface CalendarAnalyticsPanelProps {
  year: number;
  month: number;
  data: AppData;
}

type DistributionScope = 'working' | 'all';
type TrendGranularity = 'daily' | 'weekly';

const SHIFT_HEX_COLORS: Record<ShiftColorKey, string> = {
  sky: '#0284c7',
  amber: '#d97706',
  indigo: '#4f46e5',
  teal: '#0f766e',
  emerald: '#059669',
  rose: '#e11d48',
  slate: '#64748b',
};

interface DistributionDatum {
  id: string;
  code: string;
  name: string;
  count: number;
  hours: number;
  percentage: number;
  color: string;
  isWorkingShift: boolean;
}

interface TrendDatum {
  label: string;
  shiftSummary: string;
  regularHours: number;
  overtimeHours: number;
  totalDayHours: number;
  cumulativeHours: number;
}

interface TooltipPayloadItem {
  payload?: TrendDatum;
}

const TrendTooltip: React.FC<{
  active?: boolean;
  payload?: TooltipPayloadItem[];
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const d = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-sm px-3 py-2 text-xs space-y-1">
      <div className="font-semibold text-slate-900 tabular-nums">
        {d.label} · {d.shiftSummary}
      </div>
      <div className="flex items-center justify-between gap-4 text-slate-600 tabular-nums">
        <span>正常工時</span>
        <span className="font-mono font-medium text-teal-700">
          {d.regularHours} 小時
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-slate-600 tabular-nums">
        <span>加班時數</span>
        <span className="font-mono font-medium text-amber-700">
          {d.overtimeHours} 小時
        </span>
      </div>
      <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-4 text-slate-800 font-medium tabular-nums">
        <span>累計總工時</span>
        <span className="font-mono">{d.cumulativeHours} 小時</span>
      </div>
    </div>
  );
};

interface PieTooltipPayloadItem {
  payload?: DistributionDatum;
}

const DistributionTooltip: React.FC<{
  active?: boolean;
  payload?: PieTooltipPayloadItem[];
}> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }
  const d = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow-sm px-3 py-2 text-xs space-y-1">
      <div className="font-semibold text-slate-900">
        [{d.code}] {d.name}
      </div>
      <div className="text-slate-600 font-mono tabular-nums">
        {d.count} 班 · 佔比 {d.percentage}%
      </div>
      <div className="text-slate-600 font-mono tabular-nums">
        工時 {d.hours} 小時
      </div>
    </div>
  );
};

export const CalendarAnalyticsPanel: React.FC<CalendarAnalyticsPanelProps> = ({
  year,
  month,
  data,
}) => {
  const [distScope, setDistScope] = useState<DistributionScope>('working');
  const [granularity, setGranularity] = useState<TrendGranularity>('daily');

  const shiftMap = useMemo(
    () => new Map<string, ShiftType>(data.shiftTypes.map((st) => [st.id, st])),
    [data.shiftTypes]
  );

  const monthEntries = useMemo(
    () => getMonthEntries(year, month, data.entries),
    [year, month, data.entries]
  );

  // 1. Shift Distribution Data
  const { distributionData, totalDistCount, totalRegular, totalOvertime } =
    useMemo(() => {
      const countMap = new Map<
        string,
        { shiftType: ShiftType; count: number; hours: number }
      >();

      let regSum = 0;
      let otSum = 0;

      for (const entry of monthEntries) {
        const st = shiftMap.get(entry.shiftTypeId);
        if (!st) continue;
        const times = getEffectiveTimes(entry, st);
        const dayHours =
          Math.round((times.regularHours + (entry.overtimeHours || 0)) * 100) /
          100;

        regSum += times.regularHours;
        otSum += entry.overtimeHours || 0;

        if (distScope === 'working' && !st.isWorkingShift) continue;

        const prev = countMap.get(st.id);
        if (prev) {
          prev.count += 1;
          prev.hours = Math.round((prev.hours + dayHours) * 100) / 100;
        } else {
          countMap.set(st.id, { shiftType: st, count: 1, hours: dayHours });
        }
      }

      const items = Array.from(countMap.values());
      const total = items.reduce((s, i) => s + i.count, 0);

      const formatted: DistributionDatum[] = items
        .map((i) => ({
          id: i.shiftType.id,
          code: i.shiftType.code,
          name: i.shiftType.name,
          count: i.count,
          hours: i.hours,
          percentage:
            total > 0 ? Math.round((i.count / total) * 1000) / 10 : 0,
          color: SHIFT_HEX_COLORS[i.shiftType.color] ?? '#64748b',
          isWorkingShift: i.shiftType.isWorkingShift,
        }))
        .sort((a, b) => b.count - a.count);

      return {
        distributionData: formatted,
        totalDistCount: total,
        totalRegular: Math.round(regSum * 100) / 100,
        totalOvertime: Math.round(otSum * 100) / 100,
      };
    }, [monthEntries, shiftMap, distScope]);

  // 2. Work Hours Trend Data (Daily or Weekly)
  const trendData = useMemo(() => {
    const daysInMonth = new Date(year, month, 0).getDate();
    const mm = String(month).padStart(2, '0');
    const entryMap = new Map(monthEntries.map((e) => [e.date, e]));

    if (granularity === 'daily') {
      const rows: TrendDatum[] = [];
      let cumulative = 0;
      for (let d = 1; d <= daysInMonth; d++) {
        const dd = String(d).padStart(2, '0');
        const date = `${year}-${mm}-${dd}`;
        const entry = entryMap.get(date);
        const st = entry ? shiftMap.get(entry.shiftTypeId) : undefined;
        const times = entry && st ? getEffectiveTimes(entry, st) : null;
        const reg = times ? times.regularHours : 0;
        const ot = entry?.overtimeHours ?? 0;
        const dayTotal = Math.round((reg + ot) * 100) / 100;
        cumulative = Math.round((cumulative + dayTotal) * 100) / 100;

        rows.push({
          label: `${d}日`,
          shiftSummary: st ? `${st.code} ${st.name}` : '未排班',
          regularHours: reg,
          overtimeHours: ot,
          totalDayHours: dayTotal,
          cumulativeHours: cumulative,
        });
      }
      return rows;
    }

    // Weekly grouping (Days 1-7, 8-14, 15-21, 22-28, 29-end)
    const buckets: Array<{
      label: string;
      start: number;
      end: number;
    }> = [
      { label: '第1週 (1-7日)', start: 1, end: 7 },
      { label: '第2週 (8-14日)', start: 8, end: 14 },
      { label: '第3週 (15-21日)', start: 15, end: 21 },
      { label: '第4週 (22-28日)', start: 22, end: 28 },
    ];
    if (daysInMonth > 28) {
      buckets.push({
        label: `第5週 (29-${daysInMonth}日)`,
        start: 29,
        end: daysInMonth,
      });
    }

    const rows: TrendDatum[] = [];
    let cumulative = 0;

    for (const b of buckets) {
      let reg = 0;
      let ot = 0;
      let workDays = 0;

      for (let d = b.start; d <= b.end; d++) {
        const dd = String(d).padStart(2, '0');
        const date = `${year}-${mm}-${dd}`;
        const entry = entryMap.get(date);
        const st = entry ? shiftMap.get(entry.shiftTypeId) : undefined;
        if (!entry || !st) continue;
        const times = getEffectiveTimes(entry, st);
        if (st.isWorkingShift) workDays += 1;
        reg += times.regularHours;
        ot += entry.overtimeHours || 0;
      }

      reg = Math.round(reg * 100) / 100;
      ot = Math.round(ot * 100) / 100;
      const weekTotal = Math.round((reg + ot) * 100) / 100;
      cumulative = Math.round((cumulative + weekTotal) * 100) / 100;

      rows.push({
        label: b.label,
        shiftSummary: `出勤 ${workDays} 班`,
        regularHours: reg,
        overtimeHours: ot,
        totalDayHours: weekTotal,
        cumulativeHours: cumulative,
      });
    }

    return rows;
  }, [year, month, monthEntries, shiftMap, granularity]);

  const totalHoursAll = Math.round((totalRegular + totalOvertime) * 100) / 100;

  return (
    <section
      aria-label="班別分佈與工時趨勢圖表"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            本月班別分佈與工時趨勢
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {year} 年 {month} 月 · 正常工時 {totalRegular} 小時 · 加班{' '}
            {totalOvertime} 小時 · 總工時 {totalHoursAll} 小時
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setDistScope('working')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                distScope === 'working'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              僅出勤班別
            </button>
            <button
              type="button"
              onClick={() => setDistScope('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                distScope === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              含休假全部
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setGranularity('daily')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                granularity === 'daily'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              每日趨勢
            </button>
            <button
              type="button"
              onClick={() => setGranularity('weekly')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                granularity === 'weekly'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              每週彙總
            </button>
          </div>
        </div>
      </div>

      {monthEntries.length === 0 ? (
        <div className="py-14 px-6 text-center">
          <p className="text-sm font-medium text-slate-800">
            {year} 年 {month} 月尚無排班資料可繪製圖表
          </p>
          <p className="text-xs text-slate-500 mt-1">
            在上方月曆新增排班紀錄後，系統會自動統計各班別比例與累計工時趨勢。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Left: Shift Type Distribution Donut */}
          <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                各班別分佈比例
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                共 {totalDistCount} {distScope === 'working' ? '班' : '天'}
              </span>
            </div>

            {distributionData.length === 0 ? (
              <div className="h-[220px] flex items-center justify-center text-xs text-slate-400">
                本月目前僅有休假紀錄，可切換至「含休假全部」檢視比例
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4 items-center">
                <div className="relative h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={distributionData}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={80}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {distributionData.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<DistributionTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-bold text-slate-900 font-mono tabular-nums leading-none">
                      {totalDistCount}
                    </span>
                    <span className="text-[11px] text-slate-500 mt-1">
                      {distScope === 'working' ? '總出勤班' : '已排天數'}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {distributionData.map((item) => (
                    <div
                      key={item.id}
                      className="py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-mono font-semibold text-slate-800">
                          {item.code}
                        </span>
                        <span className="text-slate-600 truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0 text-slate-800">
                        <span className="font-semibold">{item.count}</span>
                        <span className="text-slate-400 ml-1.5">
                          ({item.percentage}%)
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Work Hours & Cumulative Trend */}
          <div className="lg:col-span-7 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                {granularity === 'daily'
                  ? '每日工時與本月累計趨勢'
                  : '每週工時與本月累計趨勢'}
              </span>
              <div className="flex items-center gap-4 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-teal-700 inline-block" />
                  正常工時
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" />
                  加班時數
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-indigo-600 inline-block" />
                  累計總工時
                </span>
              </div>
            </div>

            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={trendData}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e2e8f0"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={{ stroke: '#cbd5e1' }}
                    interval={granularity === 'daily' ? 2 : 0}
                  />
                  <YAxis
                    yAxisId="hours"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={false}
                    unit="h"
                  />
                  <YAxis
                    yAxisId="cum"
                    orientation="right"
                    tick={{ fontSize: 11, fill: '#4f46e5' }}
                    tickLine={false}
                    axisLine={false}
                    unit="h"
                  />
                  <Tooltip content={<TrendTooltip />} />
                  <Bar
                    yAxisId="hours"
                    dataKey="regularHours"
                    stackId="work"
                    fill="#0f766e"
                    radius={[0, 0, 0, 0]}
                    maxBarSize={granularity === 'daily' ? 14 : 36}
                  />
                  <Bar
                    yAxisId="hours"
                    dataKey="overtimeHours"
                    stackId="work"
                    fill="#d97706"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={granularity === 'daily' ? 14 : 36}
                  />
                  <Line
                    yAxisId="cum"
                    type="monotone"
                    dataKey="cumulativeHours"
                    stroke="#4f46e5"
                    strokeWidth={2}
                    dot={granularity === 'weekly' ? { r: 3.5 } : false}
                    activeDot={{ r: 4.5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
