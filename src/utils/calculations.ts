import { AppData, ShiftEntry, ShiftType } from '../types/schedule';

export function parseTimeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function calcWorkHours(
  startTime: string,
  endTime: string,
  breakMinutes: number
): number {
  if (!startTime || !endTime) return 0;
  if (startTime === endTime) return 0;
  const start = parseTimeToMinutes(startTime);
  let end = parseTimeToMinutes(endTime);
  if (end <= start) {
    end += 24 * 60; // overnight crossing
  }
  const netMinutes = Math.max(0, end - start - (breakMinutes || 0));
  return Math.round((netMinutes / 60) * 100) / 100;
}

export function getEffectiveTimes(entry: ShiftEntry, shiftType?: ShiftType) {
  const startTime = entry.customStartTime ?? shiftType?.startTime ?? '08:00';
  const endTime = entry.customEndTime ?? shiftType?.endTime ?? '16:00';
  const breakMinutes =
    entry.customBreakMinutes !== undefined
      ? entry.customBreakMinutes
      : (shiftType?.breakMinutes ?? 0);

  const regularHours =
    shiftType && !shiftType.isWorkingShift && !entry.customStartTime
      ? 0
      : calcWorkHours(startTime, endTime, breakMinutes);

  return { startTime, endTime, breakMinutes, regularHours };
}

export interface ShiftBreakdownItem {
  shiftType: ShiftType;
  count: number;
  regularHours: number;
  overtimeHours: number;
  unitAllowance: number;
  totalAllowance: number;
  isPackageApplied: boolean;
}

export interface MonthlySalarySummary {
  year: number;
  month: number;
  totalWorkingDays: number;
  totalOffDays: number;
  totalRegularHours: number;
  totalOvertimeHours: number;
  totalHours: number;
  eveningShiftCount: number;
  nightShiftCount: number;
  eveningPackageApplied: boolean;
  nightPackageApplied: boolean;
  effectiveOvertimeBaseHourly: number;
  basePay: number;
  shiftAllowanceTotal: number;
  overtimePayTotal: number;
  holidayPayTotal: number;
  fixedAllowancesTotal: number;
  extraBonusTotal: number;
  fixedDeductionsTotal: number;
  extraDeductionTotal: number;
  grossPay: number;
  netPay: number;
  shiftBreakdown: ShiftBreakdownItem[];
}

export function getMonthEntries(
  year: number,
  month: number,
  entries: Record<string, ShiftEntry>
): ShiftEntry[] {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  return Object.values(entries)
    .filter((e) => e.date.startsWith(prefix))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function calculateMonthlySalary(
  year: number,
  month: number,
  data: AppData
): MonthlySalarySummary {
  const shiftMap = new Map<string, ShiftType>(
    data.shiftTypes.map((st) => [st.id, st])
  );
  const monthEntries = getMonthEntries(year, month, data.entries);
  const { salaryConfig } = data;

  let eveningShiftCount = 0;
  let nightShiftCount = 0;

  for (const entry of monthEntries) {
    const st = shiftMap.get(entry.shiftTypeId);
    if (!st || !st.isWorkingShift) continue;
    if (st.nightPackageCategory === 'evening') eveningShiftCount += 1;
    if (st.nightPackageCategory === 'night') nightShiftCount += 1;
  }

  const eveningPackageApplied =
    eveningShiftCount >= salaryConfig.eveningPackageThreshold &&
    salaryConfig.eveningPackageThreshold > 0;
  const nightPackageApplied =
    nightShiftCount >= salaryConfig.nightPackageThreshold &&
    salaryConfig.nightPackageThreshold > 0;

  const effectiveOvertimeBaseHourly =
    salaryConfig.mode === 'hourly'
      ? salaryConfig.hourlyRate
      : salaryConfig.autoComputeOvertimeHourly
        ? Math.round(salaryConfig.baseMonthlySalary / 240)
        : salaryConfig.overtimeBaseHourly;

  let totalWorkingDays = 0;
  let totalOffDays = 0;
  let totalRegularHours = 0;
  let totalOvertimeHours = 0;
  let shiftAllowanceTotal = 0;
  let overtimePayTotal = 0;
  let holidayPayTotal = 0;
  let extraBonusTotal = 0;
  let extraDeductionTotal = 0;

  const breakdownMap = new Map<string, ShiftBreakdownItem>();

  for (const st of data.shiftTypes) {
    const usePackage =
      (st.nightPackageCategory === 'evening' && eveningPackageApplied) ||
      (st.nightPackageCategory === 'night' && nightPackageApplied);
    const unitAllowance = usePackage ? st.packageAllowance : st.allowance;

    breakdownMap.set(st.id, {
      shiftType: st,
      count: 0,
      regularHours: 0,
      overtimeHours: 0,
      unitAllowance,
      totalAllowance: 0,
      isPackageApplied: usePackage && st.packageAllowance > st.allowance,
    });
  }

  for (const entry of monthEntries) {
    const st = shiftMap.get(entry.shiftTypeId);
    if (!st) continue;

    const { regularHours } = getEffectiveTimes(entry, st);
    const otHours = entry.overtimeHours || 0;
    const otRate = entry.overtimeMultiplier || 1.34;

    if (st.isWorkingShift) {
      totalWorkingDays += 1;
    } else {
      totalOffDays += 1;
    }

    totalRegularHours += regularHours;
    totalOvertimeHours += otHours;
    overtimePayTotal += Math.round(otHours * effectiveOvertimeBaseHourly * otRate);

    if (entry.isHoliday && st.isWorkingShift) {
      holidayPayTotal += salaryConfig.holidayBonusPerShift;
    }

    extraBonusTotal += entry.extraBonus || 0;
    extraDeductionTotal += entry.extraDeduction || 0;

    const item = breakdownMap.get(st.id);
    if (item) {
      item.count += 1;
      item.regularHours += regularHours;
      item.overtimeHours += otHours;
      item.totalAllowance += item.unitAllowance;
      shiftAllowanceTotal += item.unitAllowance;
    }
  }

  const basePay =
    salaryConfig.mode === 'monthly'
      ? salaryConfig.baseMonthlySalary
      : Math.round(totalRegularHours * salaryConfig.hourlyRate);

  const fixedAllowancesTotal = salaryConfig.fixedItems
    .filter((i) => i.enabled && i.type === 'allowance')
    .reduce((sum, i) => sum + i.amount, 0);

  const fixedDeductionsTotal = salaryConfig.fixedItems
    .filter((i) => i.enabled && i.type === 'deduction')
    .reduce((sum, i) => sum + i.amount, 0);

  const grossPay =
    basePay +
    shiftAllowanceTotal +
    overtimePayTotal +
    holidayPayTotal +
    fixedAllowancesTotal +
    extraBonusTotal;

  const netPay = grossPay - fixedDeductionsTotal - extraDeductionTotal;

  return {
    year,
    month,
    totalWorkingDays,
    totalOffDays,
    totalRegularHours: Math.round(totalRegularHours * 100) / 100,
    totalOvertimeHours: Math.round(totalOvertimeHours * 100) / 100,
    totalHours: Math.round((totalRegularHours + totalOvertimeHours) * 100) / 100,
    eveningShiftCount,
    nightShiftCount,
    eveningPackageApplied,
    nightPackageApplied,
    effectiveOvertimeBaseHourly,
    basePay,
    shiftAllowanceTotal,
    overtimePayTotal,
    holidayPayTotal,
    fixedAllowancesTotal,
    extraBonusTotal,
    fixedDeductionsTotal,
    extraDeductionTotal,
    grossPay,
    netPay,
    shiftBreakdown: Array.from(breakdownMap.values()).filter((i) => i.count > 0),
  };
}

export interface RosterWarning {
  id: string;
  type: 'consecutive' | 'turnaround';
  title: string;
  description: string;
  dates: string[];
}

export function detectRosterWarnings(
  year: number,
  month: number,
  data: AppData
): RosterWarning[] {
  const shiftMap = new Map<string, ShiftType>(
    data.shiftTypes.map((st) => [st.id, st])
  );
  const monthEntries = getMonthEntries(year, month, data.entries);
  const warnings: RosterWarning[] = [];

  // 1. Check consecutive working days >= 7
  let streak: string[] = [];
  for (const entry of monthEntries) {
    const st = shiftMap.get(entry.shiftTypeId);
    if (st?.isWorkingShift) {
      streak.push(entry.date);
    } else {
      if (streak.length >= 7) {
        warnings.push({
          id: `consec-${streak[0]}`,
          type: 'consecutive',
          title: `連續出勤 ${streak.length} 天`,
          description: `${streak[0].slice(5)} 至 ${streak[streak.length - 1].slice(5)} 連續排班未休，建議留意輪休規定。`,
          dates: [...streak],
        });
      }
      streak = [];
    }
  }
  if (streak.length >= 7) {
    warnings.push({
      id: `consec-${streak[0]}`,
      type: 'consecutive',
      title: `連續出勤 ${streak.length} 天`,
      description: `${streak[0].slice(5)} 至 ${streak[streak.length - 1].slice(5)} 連續排班未休，建議留意輪休規定。`,
      dates: [...streak],
    });
  }

  // 2. Check turnaround < 11 hours between adjacent days
  for (let i = 0; i < monthEntries.length - 1; i++) {
    const curr = monthEntries[i];
    const next = monthEntries[i + 1];
    const currDate = new Date(curr.date + 'T00:00:00');
    const nextDate = new Date(next.date + 'T00:00:00');
    const diffDays = Math.round(
      (nextDate.getTime() - currDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffDays !== 1) continue;

    const st1 = shiftMap.get(curr.shiftTypeId);
    const st2 = shiftMap.get(next.shiftTypeId);
    if (!st1?.isWorkingShift || !st2?.isWorkingShift) continue;

    const t1 = getEffectiveTimes(curr, st1);
    const t2 = getEffectiveTimes(next, st2);

    const start1 = parseTimeToMinutes(t1.startTime);
    let end1 = parseTimeToMinutes(t1.endTime);
    if (end1 <= start1) end1 += 24 * 60;

    const start2 = 24 * 60 + parseTimeToMinutes(t2.startTime);
    const gapHours = (start2 - end1) / 60;

    if (gapHours >= 0 && gapHours < 11) {
      warnings.push({
        id: `gap-${curr.date}-${next.date}`,
        type: 'turnaround',
        title: `輪班間隔不足 11 小時 (${gapHours.toFixed(1)}h)`,
        description: `${curr.date.slice(5)} ${st1.name}(${t1.endTime}下班) 接 ${next.date.slice(5)} ${st2.name}(${t2.startTime}上班)。`,
        dates: [curr.date, next.date],
      });
    }
  }

  return warnings;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('zh-TW', {
    style: 'currency',
    currency: 'TWD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const SHIFT_COLOR_CLASSES: Record<
  ShiftType['color'],
  { badge: string; cell: string; dot: string; text: string; border: string }
> = {
  sky: {
    badge: 'bg-sky-50 text-sky-800 border-sky-200',
    cell: 'bg-sky-50/70 hover:bg-sky-100/70 border-sky-200/80',
    dot: 'bg-sky-600',
    text: 'text-sky-800',
    border: 'border-sky-300',
  },
  amber: {
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    cell: 'bg-amber-50/70 hover:bg-amber-100/70 border-amber-200/80',
    dot: 'bg-amber-600',
    text: 'text-amber-800',
    border: 'border-amber-300',
  },
  indigo: {
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    cell: 'bg-indigo-50/70 hover:bg-indigo-100/70 border-indigo-200/80',
    dot: 'bg-indigo-600',
    text: 'text-indigo-800',
    border: 'border-indigo-300',
  },
  teal: {
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
    cell: 'bg-teal-50/70 hover:bg-teal-100/70 border-teal-200/80',
    dot: 'bg-teal-600',
    text: 'text-teal-800',
    border: 'border-teal-300',
  },
  emerald: {
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    cell: 'bg-emerald-50/70 hover:bg-emerald-100/70 border-emerald-200/80',
    dot: 'bg-emerald-600',
    text: 'text-emerald-800',
    border: 'border-emerald-300',
  },
  rose: {
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    cell: 'bg-rose-50/70 hover:bg-rose-100/70 border-rose-200/80',
    dot: 'bg-rose-600',
    text: 'text-rose-800',
    border: 'border-rose-300',
  },
  slate: {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    cell: 'bg-slate-50 hover:bg-slate-100 border-slate-200',
    dot: 'bg-slate-500',
    text: 'text-slate-700',
    border: 'border-slate-300',
  },
};
