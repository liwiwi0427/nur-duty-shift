import React, { useEffect, useState } from 'react';
import { Bell, Clock, RotateCcw, Trash2, X } from 'lucide-react';
import { ShiftEntry, ShiftType } from '../types/schedule';
import { calcWorkHours, SHIFT_COLOR_CLASSES } from '../utils/calculations';

interface DayEditorModalProps {
  isOpen: boolean;
  date: string | null;
  entry?: ShiftEntry;
  shiftTypes: ShiftType[];
  defaultReminderMinutes: number;
  onClose: () => void;
  onSave: (entry: ShiftEntry) => void;
  onDelete: (date: string) => void;
}

const NOTE_TEMPLATES = [
  '在職教育',
  '支援跨科',
  '新進人員指導',
  '急救車點班',
  '病房會議',
  'On-Call 待命',
];

const WEEKDAYS_FULL = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

export const DayEditorModal: React.FC<DayEditorModalProps> = ({
  isOpen,
  date,
  entry,
  shiftTypes,
  defaultReminderMinutes,
  onClose,
  onSave,
  onDelete,
}) => {
  const [shiftTypeId, setShiftTypeId] = useState<string>('');
  const [customStartTime, setCustomStartTime] = useState<string>('');
  const [customEndTime, setCustomEndTime] = useState<string>('');
  const [customBreakMinutes, setCustomBreakMinutes] = useState<number>(0);
  const [useCustomTime, setUseCustomTime] = useState<boolean>(false);
  const [overtimeHours, setOvertimeHours] = useState<number>(0);
  const [overtimeMultiplier, setOvertimeMultiplier] = useState<number>(1.34);
  const [isHoliday, setIsHoliday] = useState<boolean>(false);
  const [extraBonus, setExtraBonus] = useState<number>(0);
  const [extraDeduction, setExtraDeduction] = useState<number>(0);
  const [note, setNote] = useState<string>('');
  const [reminderEnabled, setReminderEnabled] = useState<boolean>(true);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState<number>(
    defaultReminderMinutes
  );

  useEffect(() => {
    if (!isOpen || !date) return;

    const initialType =
      shiftTypes.find((s) => s.id === entry?.shiftTypeId) ?? shiftTypes[0];

    setShiftTypeId(initialType?.id ?? '');
    const hasCustom =
      entry?.customStartTime !== undefined ||
      entry?.customEndTime !== undefined ||
      entry?.customBreakMinutes !== undefined;
    setUseCustomTime(hasCustom);
    setCustomStartTime(entry?.customStartTime ?? initialType?.startTime ?? '08:00');
    setCustomEndTime(entry?.customEndTime ?? initialType?.endTime ?? '16:00');
    setCustomBreakMinutes(
      entry?.customBreakMinutes ?? initialType?.breakMinutes ?? 0
    );
    setOvertimeHours(entry?.overtimeHours ?? 0);
    setOvertimeMultiplier(entry?.overtimeMultiplier ?? 1.34);
    setIsHoliday(entry?.isHoliday ?? false);
    setExtraBonus(entry?.extraBonus ?? 0);
    setExtraDeduction(entry?.extraDeduction ?? 0);
    setNote(entry?.note ?? '');
    setReminderEnabled(
      entry?.reminderEnabled ?? (initialType?.isWorkingShift ?? true)
    );
    setReminderMinutesBefore(
      entry?.reminderMinutesBefore ?? defaultReminderMinutes
    );
  }, [isOpen, date, entry, shiftTypes, defaultReminderMinutes]);

  if (!isOpen || !date) return null;

  const selectedShift = shiftTypes.find((s) => s.id === shiftTypeId);
  const effectiveStart = useCustomTime
    ? customStartTime
    : (selectedShift?.startTime ?? '08:00');
  const effectiveEnd = useCustomTime
    ? customEndTime
    : (selectedShift?.endTime ?? '16:00');
  const effectiveBreak = useCustomTime
    ? customBreakMinutes
    : (selectedShift?.breakMinutes ?? 0);

  const regularHours =
    selectedShift && !selectedShift.isWorkingShift && !useCustomTime
      ? 0
      : calcWorkHours(effectiveStart, effectiveEnd, effectiveBreak);

  const dateObj = new Date(date + 'T00:00:00');
  const weekdayLabel = WEEKDAYS_FULL[dateObj.getDay()];

  const handleSelectShift = (st: ShiftType) => {
    setShiftTypeId(st.id);
    if (!useCustomTime) {
      setCustomStartTime(st.startTime);
      setCustomEndTime(st.endTime);
      setCustomBreakMinutes(st.breakMinutes);
    }
    setReminderEnabled(st.isWorkingShift);
  };

  const handleResetDefaultTime = () => {
    setUseCustomTime(false);
    if (selectedShift) {
      setCustomStartTime(selectedShift.startTime);
      setCustomEndTime(selectedShift.endTime);
      setCustomBreakMinutes(selectedShift.breakMinutes);
    }
  };

  const handleAppendNote = (snippet: string) => {
    setNote((prev) => (prev.trim() ? `${prev.trim()}、${snippet}` : snippet));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shiftTypeId) return;

    onSave({
      id: entry?.id ?? `entry-${date}`,
      date,
      shiftTypeId,
      customStartTime: useCustomTime ? customStartTime : undefined,
      customEndTime: useCustomTime ? customEndTime : undefined,
      customBreakMinutes: useCustomTime ? customBreakMinutes : undefined,
      overtimeHours: Number(overtimeHours) || 0,
      overtimeMultiplier: Number(overtimeMultiplier) || 1.34,
      isHoliday,
      extraBonus: Number(extraBonus) || 0,
      extraDeduction: Number(extraDeduction) || 0,
      note: note.trim(),
      reminderEnabled,
      reminderMinutesBefore: Number(reminderMinutesBefore) || defaultReminderMinutes,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="day-editor-title"
    >
      <div className="w-full max-w-2xl bg-white sm:rounded-xl rounded-t-2xl border border-slate-200 shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2
              id="day-editor-title"
              className="text-lg font-semibold text-slate-900 tabular-nums"
            >
              {date} · {weekdayLabel}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              設定當日班別、實際上班時間、加班時數與交班備註
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center"
            aria-label="關閉編輯視窗"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6">
          {/* Shift Type Grid */}
          <div>
            <label className="block text-sm font-medium text-slate-800 mb-2.5">
              選擇班別
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {shiftTypes.map((st) => {
                const isSelected = st.id === shiftTypeId;
                const colors = SHIFT_COLOR_CLASSES[st.color];
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleSelectShift(st)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-left transition-all min-h-[48px] ${
                      isSelected
                        ? `${colors.badge} ring-2 ring-teal-600 ring-offset-1`
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-sm">
                          {st.code}
                        </span>
                        <span className="text-sm font-medium truncate">
                          {st.name}
                        </span>
                      </div>
                      <div className="text-xs opacity-80 tabular-nums mt-0.5">
                        {st.isWorkingShift
                          ? `${st.startTime}–${st.endTime}`
                          : '非執勤班別'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Work Hours Section */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-500" />
                <span className="text-sm font-medium text-slate-800">
                  上下班時間與工時
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  · 正常工時 {regularHours} 小時
                </span>
              </div>
              {useCustomTime ? (
                <button
                  type="button"
                  onClick={handleResetDefaultTime}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  恢復班別預設時間
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setUseCustomTime(true)}
                  className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
                >
                  自訂當日上下班時間
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  上班時間
                </label>
                <input
                  type="time"
                  value={effectiveStart}
                  onChange={(e) => {
                    setUseCustomTime(true);
                    setCustomStartTime(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  下班時間
                </label>
                <input
                  type="time"
                  value={effectiveEnd}
                  onChange={(e) => {
                    setUseCustomTime(true);
                    setCustomEndTime(e.target.value);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  休息 (分鐘)
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  step={15}
                  value={effectiveBreak}
                  onChange={(e) => {
                    setUseCustomTime(true);
                    setCustomBreakMinutes(Math.max(0, Number(e.target.value)));
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Overtime & Holiday & Extra Bonus */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">
                    加班時數 (小時)
                  </label>
                  <div className="flex items-center gap-1">
                    {[0.5, 1, 2].map((inc) => (
                      <button
                        key={inc}
                        type="button"
                        onClick={() =>
                          setOvertimeHours((prev) =>
                            Math.round((prev + inc) * 100) / 100
                          )
                        }
                        className="px-2 py-0.5 text-xs font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded transition-colors"
                      >
                        +{inc}h
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min={0}
                  max={16}
                  step={0.5}
                  value={overtimeHours}
                  onChange={(e) =>
                    setOvertimeHours(Math.max(0, Number(e.target.value)))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  加班費率倍率
                </label>
                <select
                  value={overtimeMultiplier}
                  onChange={(e) =>
                    setOvertimeMultiplier(Number(e.target.value))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600 tabular-nums"
                >
                  <option value={1.34}>1.34x（前兩小時）</option>
                  <option value={1.67}>1.67x（第三小時起）</option>
                  <option value={2.0}>2.00x（國定假日 / 休息日加倍）</option>
                  <option value={1.0}>1.00x（平時補休折算）</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  額外津貼 / 代班獎金 (元)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={extraBonus}
                  onChange={(e) =>
                    setExtraBonus(Math.max(0, Number(e.target.value)))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  單日額外扣款 (元)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={extraDeduction}
                  onChange={(e) =>
                    setExtraDeduction(Math.max(0, Number(e.target.value)))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 tabular-nums"
                />
              </div>
              <label className="flex items-center gap-2.5 px-3 py-2 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 min-h-[38px]">
                <input
                  type="checkbox"
                  checked={isHoliday}
                  onChange={(e) => setIsHoliday(e.target.checked)}
                  className="w-4 h-4 accent-teal-700 rounded"
                />
                <span className="text-sm text-slate-700 whitespace-nowrap">
                  國定假日出勤加給
                </span>
              </label>
            </div>
          </div>

          {/* Notes */}
          <div className="pt-4 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label
                htmlFor="shift-note-input"
                className="text-sm font-medium text-slate-800"
              >
                工作紀錄與交班備註
              </label>
              <div className="flex flex-wrap gap-1.5">
                {NOTE_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => handleAppendNote(tpl)}
                    className="px-2 py-1 text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 rounded transition-colors"
                  >
                    + {tpl}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              id="shift-note-input"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="輸入當日交班重點、跨科支援紀錄、教育訓練時數或休假事項..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 resize-none"
            />
          </div>

          {/* Reminder per shift */}
          <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="w-4 h-4 accent-teal-700 rounded"
              />
              <Bell className="w-4 h-4 text-slate-500" />
              <span className="text-sm font-medium text-slate-800">
                啟用當日班前提醒
              </span>
            </label>
            {reminderEnabled && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">提前時間</span>
                <select
                  value={reminderMinutesBefore}
                  onChange={(e) =>
                    setReminderMinutesBefore(Number(e.target.value))
                  }
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value={30}>30 分鐘前</option>
                  <option value={60}>1 小時前</option>
                  <option value={120}>2 小時前</option>
                  <option value={480}>8 小時前</option>
                  <option value={720}>12 小時前</option>
                </select>
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
            {entry ? (
              <button
                type="button"
                onClick={() => onDelete(date)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 rounded-lg transition-colors min-h-[40px] whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                清除當日排班
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors min-h-[40px] whitespace-nowrap"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors min-h-[40px] whitespace-nowrap"
              >
                儲存排班
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
