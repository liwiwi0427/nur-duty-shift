import { AppData, ShiftEntry, ShiftType } from '../types/schedule';

export const DEFAULT_SHIFT_TYPES: ShiftType[] = [
  {
    id: 'shift-d',
    code: 'D',
    name: '白班',
    color: 'sky',
    isWorkingShift: true,
    nightPackageCategory: 'none',
    startTime: '08:00',
    endTime: '16:00',
    breakMinutes: 0,
    allowance: 0,
    packageAllowance: 0,
  },
  {
    id: 'shift-e',
    code: 'E',
    name: '小夜班',
    color: 'amber',
    isWorkingShift: true,
    nightPackageCategory: 'evening',
    startTime: '16:00',
    endTime: '00:00',
    breakMinutes: 0,
    allowance: 500,
    packageAllowance: 700,
  },
  {
    id: 'shift-n',
    code: 'N',
    name: '大夜班',
    color: 'indigo',
    isWorkingShift: true,
    nightPackageCategory: 'night',
    startTime: '00:00',
    endTime: '08:00',
    breakMinutes: 0,
    allowance: 700,
    packageAllowance: 1000,
  },
  {
    id: 'shift-l',
    code: 'L',
    name: '長白班',
    color: 'teal',
    isWorkingShift: true,
    nightPackageCategory: 'none',
    startTime: '08:00',
    endTime: '20:00',
    breakMinutes: 60,
    allowance: 300,
    packageAllowance: 300,
  },
  {
    id: 'shift-off',
    code: 'OFF',
    name: '例休假',
    color: 'slate',
    isWorkingShift: false,
    nightPackageCategory: 'none',
    startTime: '00:00',
    endTime: '00:00',
    breakMinutes: 0,
    allowance: 0,
    packageAllowance: 0,
  },
  {
    id: 'shift-al',
    code: 'AL',
    name: '特休',
    color: 'emerald',
    isWorkingShift: false,
    nightPackageCategory: 'none',
    startTime: '08:00',
    endTime: '16:00',
    breakMinutes: 0,
    allowance: 0,
    packageAllowance: 0,
  },
];

function createSeedEntries(year: number, month: number): Record<string, ShiftEntry> {
  const daysInMonth = new Date(year, month, 0).getDate();
  const pattern = [
    'shift-d', 'shift-d', 'shift-d', 'shift-d', 'shift-off',
    'shift-e', 'shift-e', 'shift-e', 'shift-e', 'shift-e', 'shift-off', 'shift-off',
    'shift-e', 'shift-e', 'shift-e', 'shift-e', 'shift-off',
    'shift-n', 'shift-n', 'shift-n', 'shift-n', 'shift-off', 'shift-off',
    'shift-d', 'shift-d', 'shift-al', 'shift-d', 'shift-d', 'shift-e', 'shift-off', 'shift-d',
  ];

  const sampleNotes: Record<number, { note: string; overtime?: number; bonus?: number }> = {
    2: { note: '新進人員臨床指導、交班完成', overtime: 0.5 },
    6: { note: '單位在職教育 2 小時（急救 ACLS 複訓）', overtime: 1.5 },
    10: { note: '小夜急救車點班與庫存盤點' },
    15: { note: '支援跨科調度，領取臨時支援津貼', bonus: 600 },
    19: { note: '大夜班交班注意 12 床生命徵象追蹤', overtime: 1.0 },
    26: { note: '特休安排健檢' },
    28: { note: '病房品質會議紀錄彙整' },
  };

  const entries: Record<string, ShiftEntry> = {};
  const mm = String(month).padStart(2, '0');

  for (let d = 1; d <= daysInMonth; d++) {
    const dd = String(d).padStart(2, '0');
    const date = `${year}-${mm}-${dd}`;
    const shiftTypeId = pattern[(d - 1) % pattern.length];
    const meta = sampleNotes[d];

    entries[date] = {
      id: `entry-${date}`,
      date,
      shiftTypeId,
      overtimeHours: meta?.overtime ?? 0,
      overtimeMultiplier: 1.34,
      isHoliday: false,
      extraBonus: meta?.bonus ?? 0,
      extraDeduction: 0,
      note: meta?.note ?? '',
      reminderEnabled: shiftTypeId !== 'shift-off' && shiftTypeId !== 'shift-al',
    };
  }

  return entries;
}

export function createInitialAppData(refDate = new Date()): AppData {
  const year = refDate.getFullYear();
  const month = refDate.getMonth() + 1;
  const mm = String(month).padStart(2, '0');

  return {
    profile: {
      name: '林佳穎 RN',
      department: '內科加護病房 MICU',
      employeeId: 'N-10482',
    },
    shiftTypes: DEFAULT_SHIFT_TYPES,
    entries: createSeedEntries(year, month),
    salaryConfig: {
      mode: 'monthly',
      baseMonthlySalary: 43000,
      hourlyRate: 265,
      autoComputeOvertimeHourly: true,
      overtimeBaseHourly: 180,
      eveningPackageThreshold: 15,
      nightPackageThreshold: 15,
      holidayBonusPerShift: 1200,
      fixedItems: [
        { id: 'fix-1', name: '護理專業執照津貼', amount: 3500, type: 'allowance', enabled: true },
        { id: 'fix-2', name: '特殊單位津貼 (ICU)', amount: 4000, type: 'allowance', enabled: true },
        { id: 'fix-3', name: '伙食交通津貼', amount: 2400, type: 'allowance', enabled: true },
        { id: 'fix-4', name: '勞健保自付額', amount: 2150, type: 'deduction', enabled: true },
        { id: 'fix-5', name: '職工福利金', amount: 250, type: 'deduction', enabled: true },
      ],
    },
    reminderSettings: {
      enabled: true,
      defaultMinutesBefore: 60,
      nightBeforeEnabled: true,
      nightBeforeTime: '21:00',
      customReminders: [
        {
          id: 'rem-1',
          title: '下月預班志願填寫截止',
          dateTime: `${year}-${mm}-28T17:00`,
          note: '記得先跟護理長確認連假特休申請',
          completed: false,
        },
        {
          id: 'rem-2',
          title: '感染管制線上學分課程',
          dateTime: `${year}-${mm}-29T14:00`,
          note: '院內學習網需完成 2 學分',
          completed: false,
        },
      ],
    },
  };
}
