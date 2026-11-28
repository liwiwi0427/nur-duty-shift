import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  ChevronLeft,
  ChevronRight,
  Eraser,
  FileText,
  Paintbrush,
  RotateCcw,
} from 'lucide-react';
import { AppData, ShiftEntry, ShiftType } from '../types/schedule';
import {
  calculateMonthlySalary,
  detectRosterWarnings,
  formatCurrency,
  getEffectiveTimes,
  SHIFT_COLOR_CLASSES,
} from '../utils/calculations';
import { CalendarAnalyticsPanel } from './CalendarAnalyticsPanel';

interface CalendarViewProps {
  year: number;
  month: number;
  data: AppData;
  onChangeMonth: (year: number, month: number) => void;
  onOpenDayEditor: (date: string) => void;
  onQuickAssignShift: (date: string, shiftTypeId: string | null) => void;
  onClearMonth: () => void;
  onFillDemoMonth: () => void;
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  year,
  month,
  data,
  onChangeMonth,
  onOpenDayEditor,
  onQuickAssignShift,
  onClearMonth,
  onFillDemoMonth,
}) => {
  const [paintShiftId, setPaintShiftId] = useState<string | null>(null); // null = detail edit mode, 'CLEAR' = eraser
  const [confirmClear, setConfirmClear] = useState(false);

  const shiftMap = useMemo(
    () => new Map<string, ShiftType>(data.shiftTypes.map((st) => [st.id, st])),
    [data.shiftTypes]
  );

  const salarySummary = useMemo(
    () => calculateMonthlySalary(year, month, data),
    [year, month, data]
  );

  const warnings = useMemo(
    () => detectRosterWarnings(year, month, data),
    [year, month, data]
  );

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const daysInMonth = new Date(year, month, 0).getDate();
  const firstWeekday = new Date(year, month - 1, 1).getDay();
  const mm = String(month).padStart(2, '0');

  const calendarCells: Array<{ date: string; day: number } | null> = [];
  for (let i = 0; i < firstWeekday; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push({
      date: `${year}-${mm}-${String(d).padStart(2, '0')}`,
      day: d,
    });
  }
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);

  const handlePrevMonth = () => {
    if (month === 1) onChangeMonth(year - 1, 12);
    else onChangeMonth(year, month - 1);
  };

  const handleNextMonth = () => {
    if (month === 12) onChangeMonth(year + 1, 1);
    else onChangeMonth(year, month + 1);
  };

  const handleGoToday = () => {
    const now = new Date();
    onChangeMonth(now.getFullYear(), now.getMonth() + 1);
  };

  const handleCellClick = (date: string) => {
    if (paintShiftId === null) {
      onOpenDayEditor(date);
    } else if (paintShiftId === 'CLEAR') {
      onQuickAssignShift(date, null);
    } else {
      onQuickAssignShift(date, paintShiftId);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top 4-column KPI strip (hairline divided, single elevation) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">本月出勤 / 休假</div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-semibold text-slate-900">
              {salarySummary.totalWorkingDays}
            </span>
            <span className="text-xs text-slate-500">
              班 · 休假 {salarySummary.totalOffDays} 天
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">總工時 / 加班</div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-semibold text-slate-900">
              {salarySummary.totalHours}
            </span>
            <span className="text-xs text-slate-500">
              小時 · 加班 {salarySummary.totalOvertimeHours}h
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">夜班與包班狀態</div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-semibold text-slate-900">
              {salarySummary.eveningShiftCount + salarySummary.nightShiftCount}
            </span>
            <span className="text-xs text-slate-500">
              夜班 · 小夜{salarySummary.eveningShiftCount} / 大夜
              {salarySummary.nightShiftCount}
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">預估實領薪資</div>
          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-2xl font-semibold text-teal-700">
              {formatCurrency(salarySummary.netPay)}
            </span>
            <span className="text-xs text-slate-500">
              應發 {formatCurrency(salarySummary.grossPay)}
            </span>
          </div>
        </div>
      </div>

      {/* Calendar Controls & Quick Paint Bar */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Month Navigation */}
          <div className="flex items-center justify-between sm:justify-start gap-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 min-w-[40px] min-h-[40px] flex items-center justify-center"
                aria-label="上個月"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 min-w-[40px] min-h-[40px] flex items-center justify-center"
                aria-label="下個月"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <h2 className="text-lg font-semibold text-slate-900 tabular-nums whitespace-nowrap">
              {year} 年 {month} 月
            </h2>
            <button
              type="button"
              onClick={handleGoToday}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              回到本月
            </button>
          </div>

          {/* Month Batch Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            {salarySummary.totalWorkingDays === 0 &&
              salarySummary.totalOffDays === 0 && (
                <button
                  type="button"
                  onClick={onFillDemoMonth}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  帶入範例排班
                </button>
              )}

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap"
              >
                清空本月班表
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-rose-700">確定清空？</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearMonth();
                    setConfirmClear(false);
                  }}
                  className="px-2.5 py-1 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-md whitespace-nowrap"
                >
                  確認清空
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md whitespace-nowrap"
                >
                  取消
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Paint Mode Toolbar */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50/70 border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 shrink-0 mr-1">
            <Paintbrush className="w-3.5 h-3.5 text-slate-500" />
            <span>操作模式：</span>
          </div>

          <button
            type="button"
            onClick={() => setPaintShiftId(null)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
              paintShiftId === null
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            詳細編輯（點擊看備註/加班）
          </button>

          {data.shiftTypes.map((st) => {
            const active = paintShiftId === st.id;
            const c = SHIFT_COLOR_CLASSES[st.color];
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setPaintShiftId(active ? null : st.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[36px] flex items-center gap-1.5 ${
                  active
                    ? 'ring-2 ring-teal-600 bg-white border-teal-600 text-slate-900'
                    : `${c.badge} hover:opacity-90`
                }`}
              >
                <span className="font-mono font-semibold">{st.code}</span>
                <span>{st.name}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() =>
              setPaintShiftId(paintShiftId === 'CLEAR' ? null : 'CLEAR')
            }
            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
              paintShiftId === 'CLEAR'
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50 hover:text-rose-700'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
            清除格
          </button>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
          {WEEKDAYS.map((w, idx) => (
            <div
              key={w}
              className={`py-2.5 text-center text-xs font-semibold ${
                idx === 0 || idx === 6 ? 'text-rose-700' : 'text-slate-600'
              }`}
            >
              週{w}
            </div>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
          {calendarCells.map((cell, index) => {
            if (!cell) {
              return (
                <div
                  key={`empty-${index}`}
                  className="min-h-[82px] sm:min-h-[112px] bg-slate-50/40"
                />
              );
            }

            const entry: ShiftEntry | undefined = data.entries[cell.date];
            const st = entry ? shiftMap.get(entry.shiftTypeId) : undefined;
            const isToday = cell.date === todayStr;
            const colors = st ? SHIFT_COLOR_CLASSES[st.color] : null;
            const times = entry && st ? getEffectiveTimes(entry, st) : null;
            const dayOfWeek = new Date(cell.date + 'T00:00:00').getDay();
            const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => handleCellClick(cell.date)}
                className={`group relative min-h-[84px] sm:min-h-[116px] p-1.5 sm:p-2.5 text-left flex flex-col justify-between transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600 ${
                  colors ? colors.cell : 'bg-white hover:bg-slate-50'
                }`}
              >
                {/* Top row: Day number & status indicators */}
                <div className="flex items-center justify-between w-full gap-1">
                  <span
                    className={`text-xs sm:text-sm font-semibold tabular-nums leading-none ${
                      isToday
                        ? 'px-1.5 py-0.5 rounded bg-teal-700 text-white'
                        : isWeekend
                          ? 'text-rose-700'
                          : 'text-slate-800'
                    }`}
                  >
                    {cell.day}
                  </span>

                  <div className="flex items-center gap-1">
                    {entry?.isHoliday && (
                      <span className="text-[10px] font-semibold text-rose-700">
                        假
                      </span>
                    )}
                    {entry?.overtimeHours ? (
                      <span className="text-[10px] font-mono font-semibold text-amber-800">
                        +{entry.overtimeHours}h
                      </span>
                    ) : null}
                    {entry?.reminderEnabled && (
                      <Bell className="w-3 h-3 text-slate-400 hidden sm:inline" />
                    )}
                  </div>
                </div>

                {/* Middle: Shift Code & Time */}
                {st ? (
                  <div className="my-1">
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className={`font-mono font-bold text-sm sm:text-base leading-tight ${colors?.text}`}
                      >
                        {st.code}
                      </span>
                      <span
                        className={`text-[11px] sm:text-xs font-medium truncate hidden sm:inline ${colors?.text}`}
                      >
                        {st.name}
                      </span>
                    </div>
                    {st.isWorkingShift && times && (
                      <div className="text-[10px] sm:text-[11px] text-slate-600 font-mono tabular-nums mt-0.5 hidden sm:block">
                        {times.startTime}–{times.endTime}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="my-1 text-[11px] text-slate-400 group-hover:text-slate-600">
                    <span className="hidden sm:inline">點擊排班</span>
                    <span className="sm:hidden">—</span>
                  </div>
                )}

                {/* Bottom: Note preview */}
                <div className="min-h-[14px] w-full flex items-center gap-1 overflow-hidden">
                  {entry?.note ? (
                    <>
                      <FileText className="w-3 h-3 text-slate-400 shrink-0 hidden sm:inline" />
                      <span className="text-[10px] sm:text-[11px] text-slate-600 truncate">
                        {entry.note}
                      </span>
                    </>
                  ) : entry?.extraBonus ? (
                    <span className="text-[10px] font-mono text-teal-700 truncate">
                      +${entry.extraBonus}
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Recharts Analytics Panel */}
      <CalendarAnalyticsPanel year={year} month={month} data={data} />

      {/* Roster Health / Safety Warnings */}
      {warnings.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>排班疲勞與輪班間隔提醒 ({warnings.length})</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {warnings.map((w) => (
              <div
                key={w.id}
                className="bg-white/90 border border-amber-200/80 rounded-lg px-3.5 py-2.5 text-xs"
              >
                <div className="font-semibold text-amber-900">{w.title}</div>
                <div className="text-slate-600 mt-0.5">{w.description}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
