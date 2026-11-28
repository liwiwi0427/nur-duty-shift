export type ShiftColorKey =
  | 'sky'
  | 'amber'
  | 'indigo'
  | 'teal'
  | 'emerald'
  | 'rose'
  | 'slate';

export type NightPackageCategory = 'none' | 'evening' | 'night';

export interface ShiftType {
  id: string;
  code: string;
  name: string;
  color: ShiftColorKey;
  isWorkingShift: boolean;
  nightPackageCategory: NightPackageCategory;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  breakMinutes: number;
  allowance: number;
  packageAllowance: number;
}

export interface ShiftEntry {
  id: string;
  date: string; // YYYY-MM-DD
  shiftTypeId: string;
  customStartTime?: string;
  customEndTime?: string;
  customBreakMinutes?: number;
  overtimeHours: number;
  overtimeMultiplier: number;
  isHoliday?: boolean;
  extraBonus: number;
  extraDeduction: number;
  note: string;
  reminderEnabled: boolean;
  reminderMinutesBefore?: number;
}

export interface FixedSalaryItem {
  id: string;
  name: string;
  amount: number;
  type: 'allowance' | 'deduction';
  enabled: boolean;
}

export interface SalaryConfig {
  mode: 'monthly' | 'hourly';
  baseMonthlySalary: number;
  hourlyRate: number;
  autoComputeOvertimeHourly: boolean;
  overtimeBaseHourly: number;
  eveningPackageThreshold: number;
  nightPackageThreshold: number;
  holidayBonusPerShift: number;
  fixedItems: FixedSalaryItem[];
}

export interface CustomReminder {
  id: string;
  title: string;
  dateTime: string; // YYYY-MM-DDTHH:mm
  note: string;
  completed: boolean;
}

export interface ReminderSettings {
  enabled: boolean;
  defaultMinutesBefore: number;
  nightBeforeEnabled: boolean;
  nightBeforeTime: string; // HH:mm
  customReminders: CustomReminder[];
}

export interface NurseProfile {
  name: string;
  department: string;
  employeeId: string;
}

export interface AppData {
  profile: NurseProfile;
  shiftTypes: ShiftType[];
  entries: Record<string, ShiftEntry>; // keyed by YYYY-MM-DD
  salaryConfig: SalaryConfig;
  reminderSettings: ReminderSettings;
}

export type ActiveTab =
  | 'calendar'
  | 'records'
  | 'salary'
  | 'shifts'
  | 'reminders'
  | 'cloud';
