import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  AppData,
  CustomReminder,
  ReminderSettings,
  ShiftType,
} from '../types/schedule';
import { getEffectiveTimes, parseTimeToMinutes } from '../utils/calculations';

interface RemindersViewProps {
  year: number;
  month: number;
  data: AppData;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotificationPermission: () => void;
  onSendTestNotification: () => void;
  onUpdateReminderSettings: (settings: ReminderSettings) => void;
  onExportICS: () => void;
}

export const RemindersView: React.FC<RemindersViewProps> = ({
  year,
  month,
  data,
  notificationPermission,
  onRequestNotificationPermission,
  onSendTestNotification,
  onUpdateReminderSettings,
  onExportICS,
}) => {
  const { reminderSettings } = data;
  const [title, setTitle] = useState('');
  const [dateTime, setDateTime] = useState(() => {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${mm}-${dd}T09:00`;
  });
  const [note, setNote] = useState('');

  const shiftMap = useMemo(
    () => new Map<string, ShiftType>(data.shiftTypes.map((st) => [st.id, st])),
    [data.shiftTypes]
  );

  // Upcoming working shifts from today onward
  const upcomingShifts = useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    return Object.values(data.entries)
      .filter((e) => e.date >= todayStr)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((entry) => {
        const st = shiftMap.get(entry.shiftTypeId);
        if (!st || !st.isWorkingShift) return null;
        const times = getEffectiveTimes(entry, st);
        const minsBefore =
          entry.reminderMinutesBefore ?? reminderSettings.defaultMinutesBefore;
        const [y, m, d] = entry.date.split('-').map(Number);
        const startTotalMins = parseTimeToMinutes(times.startTime);
        const shiftStart = new Date(
          y,
          m - 1,
          d,
          Math.floor(startTotalMins / 60),
          startTotalMins % 60
        );
        const alertAt = new Date(shiftStart.getTime() - minsBefore * 60 * 1000);
        return {
          entry,
          shiftType: st,
          times,
          minsBefore,
          alertAt,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .slice(0, 8);
  }, [data.entries, shiftMap, reminderSettings.defaultMinutesBefore]);

  const handleAddCustomReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dateTime) return;
    const item: CustomReminder = {
      id: `rem-${Date.now()}`,
      title: title.trim(),
      dateTime,
      note: note.trim(),
      completed: false,
    };
    onUpdateReminderSettings({
      ...reminderSettings,
      customReminders: [item, ...reminderSettings.customReminders],
    });
    setTitle('');
    setNote('');
  };

  const handleToggleReminder = (id: string) => {
    onUpdateReminderSettings({
      ...reminderSettings,
      customReminders: reminderSettings.customReminders.map((r) =>
        r.id === id ? { ...r, completed: !r.completed } : r
      ),
    });
  };

  const handleDeleteReminder = (id: string) => {
    onUpdateReminderSettings({
      ...reminderSettings,
      customReminders: reminderSettings.customReminders.filter(
        (r) => r.id !== id
      ),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Notification Channels & Pre-Shift Rules */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          <div className="p-5">
            <h3 className="text-base font-semibold text-slate-900">
              排班提醒與通知設定
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              支援瀏覽器即時桌面/行動通知，並可匯出 .ics 同步至手機行事曆
            </p>
          </div>

          {/* Browser Notification Permission */}
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-teal-700" />
                <span className="text-sm font-medium text-slate-800">
                  瀏覽器系統通知狀態
                </span>
              </div>
              <span
                className={`text-xs font-medium ${
                  notificationPermission === 'granted'
                    ? 'text-emerald-700'
                    : notificationPermission === 'denied'
                      ? 'text-rose-700'
                      : 'text-amber-700'
                }`}
              >
                {notificationPermission === 'granted'
                  ? '已授權開啟'
                  : notificationPermission === 'denied'
                    ? '已被瀏覽器封鎖'
                    : notificationPermission === 'unsupported'
                      ? '目前瀏覽器不支援'
                      : '尚未授權'}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {notificationPermission !== 'granted' &&
                notificationPermission !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={onRequestNotificationPermission}
                    className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                  >
                    啟用瀏覽器通知權限
                  </button>
                )}
              <button
                type="button"
                onClick={onSendTestNotification}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
              >
                發送測試提醒通知
              </button>
            </div>
          </div>

          {/* Global Shift Reminder Options */}
          <div className="p-5 space-y-4">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-slate-800">
                  開啟班前自動提醒
                </div>
                <div className="text-xs text-slate-500">
                  依各班別上班時間自動計算提醒時機
                </div>
              </div>
              <input
                type="checkbox"
                checked={reminderSettings.enabled}
                onChange={(e) =>
                  onUpdateReminderSettings({
                    ...reminderSettings,
                    enabled: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-teal-700 rounded"
              />
            </label>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                預設班前提醒時間
              </label>
              <select
                value={reminderSettings.defaultMinutesBefore}
                onChange={(e) =>
                  onUpdateReminderSettings({
                    ...reminderSettings,
                    defaultMinutesBefore: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value={30}>上班前 30 分鐘</option>
                <option value={60}>上班前 1 小時</option>
                <option value={120}>上班前 2 小時</option>
                <option value={480}>上班前 8 小時</option>
                <option value={720}>上班前 12 小時</option>
              </select>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-slate-800">
                    前一晚總覽提醒
                  </div>
                  <div className="text-xs text-slate-500">
                    每日晚間檢查隔日是否有排班並提示
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={reminderSettings.nightBeforeEnabled}
                  onChange={(e) =>
                    onUpdateReminderSettings({
                      ...reminderSettings,
                      nightBeforeEnabled: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-teal-700 rounded"
                />
              </label>

              {reminderSettings.nightBeforeEnabled && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-600">晚間提醒時刻</span>
                  <input
                    type="time"
                    value={reminderSettings.nightBeforeTime}
                    onChange={(e) =>
                      onUpdateReminderSettings({
                        ...reminderSettings,
                        nightBeforeTime: e.target.value,
                      })
                    }
                    className="px-3 py-1.5 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              )}
            </div>
          </div>

          {/* ICS Calendar Sync */}
          <div className="p-5 bg-slate-50/70 space-y-3">
            <div className="text-sm font-semibold text-slate-900">
              跨裝置手機行事曆推播 (.ics)
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              將 {year} 年 {month} 月班表匯出為標準 .ics 行事曆檔（內含班前鬧鐘設定），匯入 iPhone 行事曆或 Google Calendar 後，即使關閉網頁也能準時在手機鎖定畫面收到推播。
            </p>
            <button
              type="button"
              onClick={onExportICS}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
            >
              <CalendarPlus className="w-4 h-4" />
              匯出本月班表至手機行事曆 (.ics)
            </button>
          </div>
        </div>
      </div>

      {/* Right: Upcoming Shifts & Custom Reminders */}
      <div className="lg:col-span-7 space-y-6">
        {/* Custom Reminders */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">
              護理事務與自訂排班提醒
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              記錄預班截止日、單位會議、在職教育學分期限等重要事項
            </p>
          </div>

          <form
            onSubmit={handleAddCustomReminder}
            className="p-5 bg-slate-50/60 border-b border-slate-200 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="提醒標題（例如：下月預班表截止）"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <input
                type="datetime-local"
                required
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                className="px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="補充備註（選填）"
                className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                新增提醒事項
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-200">
            {reminderSettings.customReminders.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                目前沒有自訂提醒事項
              </div>
            ) : (
              reminderSettings.customReminders.map((rem) => (
                <div
                  key={rem.id}
                  className="px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-slate-50/70"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleReminder(rem.id)}
                    className="flex items-start gap-3 text-left min-w-0 flex-1"
                  >
                    {rem.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-medium ${
                          rem.completed
                            ? 'text-slate-400 line-through'
                            : 'text-slate-900'
                        }`}
                      >
                        {rem.title}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        {rem.dateTime.replace('T', ' ')}
                        {rem.note ? ` · ${rem.note}` : ''}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteReminder(rem.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition-colors shrink-0"
                    aria-label={`刪除提醒 ${rem.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Upcoming Shift Reminders Schedule */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                近期班別提醒排程預覽
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                依今日起算之未來班別與預計觸發提醒時間
              </p>
            </div>
            <Bell className="w-4 h-4 text-slate-400" />
          </div>

          <div className="divide-y divide-slate-200">
            {upcomingShifts.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                今日之後尚無已排定的出勤班別
              </div>
            ) : (
              upcomingShifts.map(({ entry, shiftType, times, minsBefore, alertAt }) => (
                <div
                  key={entry.id}
                  className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 tabular-nums">
                      {entry.date} · [{shiftType.code}] {shiftType.name} (
                      {times.startTime}–{times.endTime})
                    </div>
                    {entry.note && (
                      <div className="text-slate-500 truncate mt-0.5">
                        備註：{entry.note}
                      </div>
                    )}
                  </div>

                  <div className="text-right shrink-0 font-mono tabular-nums">
                    {reminderSettings.enabled && entry.reminderEnabled ? (
                      <span className="text-teal-700 font-medium">
                        {alertAt.toLocaleDateString('zh-TW', {
                          month: '2-digit',
                          day: '2-digit',
                        })}{' '}
                        {String(alertAt.getHours()).padStart(2, '0')}:
                        {String(alertAt.getMinutes()).padStart(2, '0')} 提醒 (-
                        {minsBefore}分)
                      </span>
                    ) : (
                      <span className="text-slate-400">未開啟提醒</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
