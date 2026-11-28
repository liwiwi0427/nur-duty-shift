import React, { useMemo, useState } from 'react';
import { Bell, BellOff, Edit3, Search } from 'lucide-react';
import { AppData, ShiftType } from '../types/schedule';
import {
  calculateMonthlySalary,
  formatCurrency,
  getEffectiveTimes,
  getMonthEntries,
  SHIFT_COLOR_CLASSES,
} from '../utils/calculations';

interface RecordsViewProps {
  year: number;
  month: number;
  data: AppData;
  onEditDay: (date: string) => void;
}

type RecordFilter = 'all' | 'working' | 'off' | 'overtime' | 'notes';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

export const RecordsView: React.FC<RecordsViewProps> = ({
  year,
  month,
  data,
  onEditDay,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RecordFilter>('all');

  const shiftMap = useMemo(
    () => new Map<string, ShiftType>(data.shiftTypes.map((st) => [st.id, st])),
    [data.shiftTypes]
  );

  const salarySummary = useMemo(
    () => calculateMonthlySalary(year, month, data),
    [year, month, data]
  );

  const monthEntries = useMemo(
    () => getMonthEntries(year, month, data.entries),
    [year, month, data.entries]
  );

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return monthEntries.filter((entry) => {
      const st = shiftMap.get(entry.shiftTypeId);
      if (!st) return false;

      if (filter === 'working' && !st.isWorkingShift) return false;
      if (filter === 'off' && st.isWorkingShift) return false;
      if (filter === 'overtime' && !(entry.overtimeHours > 0)) return false;
      if (filter === 'notes' && !entry.note.trim()) return false;

      if (!q) return true;
      return (
        entry.date.includes(q) ||
        st.code.toLowerCase().includes(q) ||
        st.name.toLowerCase().includes(q) ||
        entry.note.toLowerCase().includes(q)
      );
    });
  }, [monthEntries, shiftMap, filter, search]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(
            [
              { id: 'all', label: '全部紀錄' },
              { id: 'working', label: '出勤班別' },
              { id: 'off', label: '休假 / 請假' },
              { id: 'overtime', label: '有加班' },
              { id: 'notes', label: '有備註' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜尋日期、班別或備註內容..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
      </div>

      {/* Table / Empty State */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredEntries.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <p className="text-sm font-medium text-slate-800">
              {monthEntries.length === 0
                ? `${year} 年 ${month} 月尚無任何排班紀錄`
                : '沒有符合篩選條件的排班紀錄'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {monthEntries.length === 0
                ? '請前往「班表日曆」點擊日期新增班別與工作備註。'
                : '請嘗試調整搜尋關鍵字或切換上方篩選分頁。'}
            </p>
            {filter !== 'all' || search ? (
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSearch('');
                }}
                className="mt-4 px-4 py-2 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
              >
                重設篩選條件
              </button>
            ) : null}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">日期</th>
                    <th className="py-3 px-4">班別</th>
                    <th className="py-3 px-4">上下班時間</th>
                    <th className="py-3 px-4 text-right">工時</th>
                    <th className="py-3 px-4 text-right">加班</th>
                    <th className="py-3 px-4 text-right">津貼 / 獎金</th>
                    <th className="py-3 px-4">工作紀錄與備註</th>
                    <th className="py-3 px-4 text-center">提醒</th>
                    <th className="py-3 px-4 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredEntries.map((entry) => {
                    const st = shiftMap.get(entry.shiftTypeId);
                    if (!st) return null;
                    const times = getEffectiveTimes(entry, st);
                    const weekday =
                      WEEKDAYS[new Date(entry.date + 'T00:00:00').getDay()];
                    const colors = SHIFT_COLOR_CLASSES[st.color];
                    const breakdown = salarySummary.shiftBreakdown.find(
                      (b) => b.shiftType.id === st.id
                    );
                    const shiftAllowance = breakdown
                      ? breakdown.unitAllowance
                      : st.allowance;
                    const holidayBonus =
                      entry.isHoliday && st.isWorkingShift
                        ? data.salaryConfig.holidayBonusPerShift
                        : 0;
                    const totalDayBonus =
                      shiftAllowance + holidayBonus + (entry.extraBonus || 0);

                    return (
                      <tr
                        key={entry.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                          {entry.date} · 週{weekday}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-xs font-medium ${colors.badge}`}
                          >
                            <span className="font-mono font-semibold">
                              {st.code}
                            </span>
                            <span>{st.name}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                          {st.isWorkingShift
                            ? `${times.startTime}–${times.endTime}`
                            : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {times.regularHours}h
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          {entry.overtimeHours > 0 ? (
                            <span className="text-amber-800 font-medium">
                              +{entry.overtimeHours}h ({entry.overtimeMultiplier}x)
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                          {totalDayBonus > 0
                            ? formatCurrency(totalDayBonus)
                            : '—'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">
                          {entry.note || (
                            <span className="text-slate-400">無備註</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {entry.reminderEnabled ? (
                            <Bell className="w-4 h-4 text-teal-700 inline" />
                          ) : (
                            <BellOff className="w-4 h-4 text-slate-300 inline" />
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onEditDay(entry.date)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md transition-colors whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            編輯
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile List */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredEntries.map((entry) => {
                const st = shiftMap.get(entry.shiftTypeId);
                if (!st) return null;
                const times = getEffectiveTimes(entry, st);
                const weekday =
                  WEEKDAYS[new Date(entry.date + 'T00:00:00').getDay()];
                const colors = SHIFT_COLOR_CLASSES[st.color];

                return (
                  <div
                    key={entry.id}
                    onClick={() => onEditDay(entry.date)}
                    className="p-4 hover:bg-slate-50 active:bg-slate-100 cursor-pointer space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
                          {entry.date.slice(5)} · 週{weekday}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded border text-xs font-medium ${colors.badge}`}
                        >
                          {st.code} {st.name}
                        </span>
                      </div>
                      <span className="font-mono text-xs text-slate-600 tabular-nums">
                        {st.isWorkingShift
                          ? `${times.startTime}–${times.endTime}`
                          : '休假'}
                        {entry.overtimeHours > 0
                          ? ` (+${entry.overtimeHours}h)`
                          : ''}
                      </span>
                    </div>
                    {entry.note && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {entry.note}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
