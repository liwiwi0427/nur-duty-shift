import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarDays,
  ClipboardList,
  Clock,
  Cloud,
  Download,
  SlidersHorizontal,
  UserCog,
  Wallet,
  X,
} from 'lucide-react';
import { CalendarView } from './components/CalendarView';
import { CloudSyncView } from './components/CloudSyncView';
import { DayEditorModal } from './components/DayEditorModal';
import { LegalDocType, LegalView } from './components/LegalView';
import { OfflineBanner } from './components/OfflineBanner';
import { ProfileBackupModal } from './components/ProfileBackupModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RecordsView } from './components/RecordsView';
import { RemindersView } from './components/RemindersView';
import { SalaryView } from './components/SalaryView';
import { ShiftTypesView } from './components/ShiftTypesView';
import { createInitialAppData } from './data/defaultData';
import {
  ActiveTab,
  AppData,
  NurseProfile,
  ReminderSettings,
  SalaryConfig,
  ShiftEntry,
  ShiftType,
} from './types/schedule';
import {
  calculateMonthlySalary,
  formatCurrency,
  getEffectiveTimes,
  parseTimeToMinutes,
} from './utils/calculations';
import {
  exportBackupJSON,
  exportMonthToExcel,
  exportMonthToICS,
} from './utils/exportUtils';

const STORAGE_KEY = 'nurseshift_app_data_v1';

interface InAppAlert {
  id: string;
  title: string;
  body: string;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'calendar', label: '班表日曆', shortLabel: '班表', icon: CalendarDays },
  { id: 'records', label: '出勤與備註', shortLabel: '紀錄', icon: ClipboardList },
  { id: 'salary', label: '薪資試算', shortLabel: '薪資', icon: Wallet },
  { id: 'shifts', label: '班別自訂', shortLabel: '班別', icon: SlidersHorizontal },
  { id: 'reminders', label: '提醒與行事曆', shortLabel: '提醒', icon: Bell },
  { id: 'cloud', label: 'Google Drive 同步', shortLabel: '雲端', icon: Cloud },
];

export default function App() {
  const [data, setData] = useState<AppData>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AppData;
        if (parsed && Array.isArray(parsed.shiftTypes) && parsed.entries) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return createInitialAppData(new Date());
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('calendar');
  const [currentYear, setCurrentYear] = useState<number>(() =>
    new Date().getFullYear()
  );
  const [currentMonth, setCurrentMonth] = useState<number>(
    () => new Date().getMonth() + 1
  );

  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(() => {
    if (typeof window === 'undefined') return null;
    const param = new URLSearchParams(window.location.search).get('view');
    return param === 'privacy' || param === 'terms' ? param : null;
  });
  const [inAppAlert, setInAppAlert] = useState<InAppAlert | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  const notifiedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const handlePopState = () => {
      const param = new URLSearchParams(window.location.search).get('view');
      setLegalDoc(param === 'privacy' || param === 'terms' ? param : null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const openLegalDoc = (doc: LegalDocType | null) => {
    setLegalDoc(doc);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (doc) {
        url.searchParams.set('view', doc);
      } else {
        url.searchParams.delete('view');
      }
      window.history.pushState({}, '', url.toString());
    }
  };

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore quota errors
    }
  }, [data]);

  // Background in-app & browser notification checker (runs every 30s)
  useEffect(() => {
    const checkReminders = () => {
      if (!data.reminderSettings.enabled) return;
      const now = new Date();
      const shiftMap = new Map(data.shiftTypes.map((s) => [s.id, s]));

      // Check upcoming shifts within alert window
      for (const entry of Object.values(data.entries)) {
        if (!entry.reminderEnabled) continue;
        const st = shiftMap.get(entry.shiftTypeId);
        if (!st || !st.isWorkingShift) continue;

        const times = getEffectiveTimes(entry, st);
        const [y, m, d] = entry.date.split('-').map(Number);
        const startMins = parseTimeToMinutes(times.startTime);
        const shiftStart = new Date(
          y,
          m - 1,
          d,
          Math.floor(startMins / 60),
          startMins % 60
        );
        const minsBefore =
          entry.reminderMinutesBefore ??
          data.reminderSettings.defaultMinutesBefore;
        const triggerTime = new Date(
          shiftStart.getTime() - minsBefore * 60 * 1000
        );

        const key = `shift-${entry.date}-${times.startTime}`;
        if (
          now >= triggerTime &&
          now < shiftStart &&
          !notifiedIdsRef.current.has(key)
        ) {
          notifiedIdsRef.current.add(key);
          const title = `即將上班提醒：[${st.code}] ${st.name}`;
          const body = `${entry.date} ${times.startTime} 上班${
            entry.note ? ` · ${entry.note}` : ''
          }`;
          setInAppAlert({ id: key, title, body });
          if (
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            new Notification(title, { body });
          }
        }
      }

      // Check custom reminders due within the past 5 minutes
      for (const rem of data.reminderSettings.customReminders) {
        if (rem.completed || !rem.dateTime) continue;
        const target = new Date(rem.dateTime);
        const diffMs = now.getTime() - target.getTime();
        const key = `custom-${rem.id}`;
        if (
          diffMs >= 0 &&
          diffMs <= 5 * 60 * 1000 &&
          !notifiedIdsRef.current.has(key)
        ) {
          notifiedIdsRef.current.add(key);
          const title = `排班事項提醒：${rem.title}`;
          const body = rem.note || rem.dateTime.replace('T', ' ');
          setInAppAlert({ id: key, title, body });
          if (
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            new Notification(title, { body });
          }
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(timer);
  }, [data]);

  const usedShiftIds = useMemo(() => {
    return new Set(Object.values(data.entries).map((e) => e.shiftTypeId));
  }, [data.entries]);

  const currentSalarySummary = useMemo(
    () => calculateMonthlySalary(currentYear, currentMonth, data),
    [currentYear, currentMonth, data]
  );

  // Handlers
  const handleSaveDayEntry = (entry: ShiftEntry) => {
    setData((prev) => ({
      ...prev,
      entries: {
        ...prev.entries,
        [entry.date]: entry,
      },
    }));
    setEditingDate(null);
  };

  const handleDeleteDayEntry = (date: string) => {
    setData((prev) => {
      const nextEntries = { ...prev.entries };
      delete nextEntries[date];
      return { ...prev, entries: nextEntries };
    });
    setEditingDate(null);
  };

  const handleQuickAssignShift = (
    date: string,
    shiftTypeId: string | null
  ) => {
    setData((prev) => {
      const nextEntries = { ...prev.entries };
      if (shiftTypeId === null) {
        delete nextEntries[date];
        return { ...prev, entries: nextEntries };
      }
      const existing = nextEntries[date];
      const st = prev.shiftTypes.find((s) => s.id === shiftTypeId);
      nextEntries[date] = {
        id: existing?.id ?? `entry-${date}`,
        date,
        shiftTypeId,
        overtimeHours: existing?.overtimeHours ?? 0,
        overtimeMultiplier: existing?.overtimeMultiplier ?? 1.34,
        isHoliday: existing?.isHoliday ?? false,
        extraBonus: existing?.extraBonus ?? 0,
        extraDeduction: existing?.extraDeduction ?? 0,
        note: existing?.note ?? '',
        reminderEnabled:
          existing?.reminderEnabled ?? (st?.isWorkingShift ?? true),
        reminderMinutesBefore: existing?.reminderMinutesBefore,
      };
      return { ...prev, entries: nextEntries };
    });
  };

  const handleClearMonth = () => {
    const prefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}-`;
    setData((prev) => {
      const nextEntries: Record<string, ShiftEntry> = {};
      for (const [k, v] of Object.entries(prev.entries)) {
        if (!k.startsWith(prefix)) nextEntries[k] = v;
      }
      return { ...prev, entries: nextEntries };
    });
  };

  const handleFillDemoMonth = () => {
    const seed = createInitialAppData(
      new Date(currentYear, currentMonth - 1, 1)
    );
    setData((prev) => ({
      ...prev,
      entries: {
        ...prev.entries,
        ...seed.entries,
      },
    }));
  };

  const handleSaveShiftType = (shiftType: ShiftType) => {
    setData((prev) => {
      const exists = prev.shiftTypes.some((s) => s.id === shiftType.id);
      return {
        ...prev,
        shiftTypes: exists
          ? prev.shiftTypes.map((s) => (s.id === shiftType.id ? shiftType : s))
          : [...prev.shiftTypes, shiftType],
      };
    });
  };

  const handleDeleteShiftType = (id: string) => {
    setData((prev) => ({
      ...prev,
      shiftTypes: prev.shiftTypes.filter((s) => s.id !== id),
    }));
  };

  const handleUpdateSalaryConfig = (salaryConfig: SalaryConfig) => {
    setData((prev) => ({ ...prev, salaryConfig }));
  };

  const handleUpdateReminderSettings = (reminderSettings: ReminderSettings) => {
    setData((prev) => ({ ...prev, reminderSettings }));
  };

  const handleUpdateProfile = (profile: NurseProfile) => {
    setData((prev) => ({ ...prev, profile }));
  };

  const handleRequestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    const res = await Notification.requestPermission();
    setNotificationPermission(res);
  };

  const handleSendTestNotification = () => {
    const title = '護班通排班提醒測試';
    const body = `${data.profile.name} 您好，您的班前通知與系統提醒已正常運作。`;
    setInAppAlert({ id: `test-${Date.now()}`, title, body });
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  };

  const activeNavLabel =
    NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? '班表日曆';

  if (legalDoc) {
    return (
      <LegalView
        docType={legalDoc}
        onSwitchDoc={(doc) => openLegalDoc(doc)}
        onBackToApp={() => openLegalDoc(null)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            護班通 NurseShift
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Monthly Snapshot */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="px-2 space-y-1.5">
            <div className="text-xs text-slate-500 tabular-nums">
              {currentYear} 年 {currentMonth} 月概況
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">本月出勤</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {currentSalarySummary.totalWorkingDays} 班 ·{' '}
                {currentSalarySummary.totalHours}h
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">預估實領</span>
              <span className="font-mono font-semibold text-teal-700 tabular-nums">
                {formatCurrency(currentSalarySummary.netPay)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-left transition-colors"
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {data.profile.name}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {data.profile.department}
              </div>
            </div>
            <UserCog className="w-4 h-4 text-slate-400 shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-20 lg:pb-0">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              護班通
            </span>
            <span className="hidden lg:inline text-sm text-slate-500 tabular-nums whitespace-nowrap">
              {currentYear} 年 {currentMonth} 月
            </span>
            <span className="hidden lg:inline text-slate-300">/</span>
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              {activeNavLabel}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 min-w-[40px] min-h-[40px] flex items-center justify-center"
              aria-label="個人資料與備份"
            >
              <UserCog className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() =>
                exportMonthToExcel(currentYear, currentMonth, data)
              }
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>匯出 Excel 報表</span>
            </button>
          </div>
        </header>

        <OfflineBanner />

        {/* Active In-App Reminder Banner */}
        {inAppAlert && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 bg-teal-50 border border-teal-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Clock className="w-4 h-4 text-teal-700 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-teal-900 truncate">
                  {inAppAlert.title}
                </div>
                <div className="text-xs text-teal-800 truncate">
                  {inAppAlert.body}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setInAppAlert(null)}
              className="p-1.5 text-teal-700 hover:bg-teal-100 rounded-lg shrink-0"
              aria-label="關閉通知"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {activeTab === 'calendar' && (
            <CalendarView
              year={currentYear}
              month={currentMonth}
              data={data}
              onChangeMonth={(y, m) => {
                setCurrentYear(y);
                setCurrentMonth(m);
              }}
              onOpenDayEditor={(date) => setEditingDate(date)}
              onQuickAssignShift={handleQuickAssignShift}
              onClearMonth={handleClearMonth}
              onFillDemoMonth={handleFillDemoMonth}
            />
          )}

          {activeTab === 'records' && (
            <RecordsView
              year={currentYear}
              month={currentMonth}
              data={data}
              onEditDay={(date) => setEditingDate(date)}
            />
          )}

          {activeTab === 'salary' && (
            <SalaryView
              year={currentYear}
              month={currentMonth}
              data={data}
              onUpdateSalaryConfig={handleUpdateSalaryConfig}
              onExportExcel={() =>
                exportMonthToExcel(currentYear, currentMonth, data)
              }
            />
          )}

          {activeTab === 'shifts' && (
            <ShiftTypesView
              shiftTypes={data.shiftTypes}
              usedShiftIds={usedShiftIds}
              onSaveShiftType={handleSaveShiftType}
              onDeleteShiftType={handleDeleteShiftType}
            />
          )}

          {activeTab === 'reminders' && (
            <RemindersView
              year={currentYear}
              month={currentMonth}
              data={data}
              notificationPermission={notificationPermission}
              onRequestNotificationPermission={
                handleRequestNotificationPermission
              }
              onSendTestNotification={handleSendTestNotification}
              onUpdateReminderSettings={handleUpdateReminderSettings}
              onExportICS={() =>
                exportMonthToICS(currentYear, currentMonth, data)
              }
            />
          )}

          {activeTab === 'cloud' && (
            <CloudSyncView
              year={currentYear}
              month={currentMonth}
              data={data}
              onRestoreData={(restored) => setData(restored)}
              onOpenLegal={(doc) => openLegalDoc(doc)}
            />
          )}
        </main>

        {/* Quiet Legal Footer */}
        <footer className="px-4 sm:px-6 lg:px-8 py-4 border-t border-slate-200/80 text-xs text-slate-500">
          <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>
              護班通 NurseShift · 跨平台護理人員班表管理、薪資試算與離線單機記錄工具
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => openLegalDoc('privacy')}
                className="hover:text-slate-900 hover:underline transition-colors"
              >
                隱私權政策
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => openLegalDoc('terms')}
                className="hover:text-slate-900 hover:underline transition-colors"
              >
                服務條款
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Tab Navigation (<= 64px, well under 15% mobile height) */}
      <nav
        aria-label="行動版主導覽"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white border-t border-slate-200 grid grid-cols-6"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                isActive ? 'text-teal-700 font-semibold' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] leading-none whitespace-nowrap">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Day Editor Modal */}
      <DayEditorModal
        isOpen={editingDate !== null}
        date={editingDate}
        entry={editingDate ? data.entries[editingDate] : undefined}
        shiftTypes={data.shiftTypes}
        defaultReminderMinutes={data.reminderSettings.defaultMinutesBefore}
        onClose={() => setEditingDate(null)}
        onSave={handleSaveDayEntry}
        onDelete={handleDeleteDayEntry}
      />

      {/* Profile & Backup Modal */}
      <ProfileBackupModal
        isOpen={profileModalOpen}
        data={data}
        onClose={() => setProfileModalOpen(false)}
        onUpdateProfile={handleUpdateProfile}
        onExportJSON={() => exportBackupJSON(data)}
        onImportJSON={(imported) => setData(imported)}
        onOpenCloudSync={() => {
          setProfileModalOpen(false);
          setActiveTab('cloud');
        }}
      />
    </div>
  );
}
