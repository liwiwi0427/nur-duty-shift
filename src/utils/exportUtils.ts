import * as XLSX from 'xlsx';
import { AppData, ShiftType } from '../types/schedule';
import {
  calculateMonthlySalary,
  getEffectiveTimes,
  getMonthEntries,
  parseTimeToMinutes,
} from './calculations';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

function buildMonthExcelWorkbook(year: number, month: number, data: AppData) {
  const shiftMap = new Map<string, ShiftType>(
    data.shiftTypes.map((st) => [st.id, st])
  );
  const salary = calculateMonthlySalary(year, month, data);
  const monthEntries = getMonthEntries(year, month, data.entries);
  const entryMap = new Map(monthEntries.map((e) => [e.date, e]));

  const daysInMonth = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, '0');

  // Sheet 1: 班表與出勤明細
  const detailRows: Record<string, string | number>[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dd = String(d).padStart(2, '0');
    const date = `${year}-${mm}-${dd}`;
    const weekday = WEEKDAYS[new Date(year, month - 1, d).getDay()];
    const entry = entryMap.get(date);
    const st = entry ? shiftMap.get(entry.shiftTypeId) : undefined;

    if (!entry || !st) {
      detailRows.push({
        日期: date,
        星期: weekday,
        班別代碼: '-',
        班別名稱: '未排班',
        上班時間: '-',
        下班時間: '-',
        休息分鐘: 0,
        正常工時: 0,
        加班時數: 0,
        加班倍率: '-',
        班別津貼: 0,
        假日加給: 0,
        額外獎金: 0,
        額外扣款: 0,
        工作備註: '',
      });
      continue;
    }

    const times = getEffectiveTimes(entry, st);
    const breakdownItem = salary.shiftBreakdown.find(
      (b) => b.shiftType.id === st.id
    );
    const unitAllowance = breakdownItem ? breakdownItem.unitAllowance : st.allowance;
    const holidayBonus =
      entry.isHoliday && st.isWorkingShift
        ? data.salaryConfig.holidayBonusPerShift
        : 0;

    detailRows.push({
      日期: date,
      星期: weekday,
      班別代碼: st.code,
      班別名稱: st.name,
      上班時間: st.isWorkingShift ? times.startTime : '-',
      下班時間: st.isWorkingShift ? times.endTime : '-',
      休息分鐘: st.isWorkingShift ? times.breakMinutes : 0,
      正常工時: times.regularHours,
      加班時數: entry.overtimeHours || 0,
      加班倍率: entry.overtimeHours > 0 ? `${entry.overtimeMultiplier}x` : '-',
      班別津貼: unitAllowance,
      假日加給: holidayBonus,
      額外獎金: entry.extraBonus || 0,
      額外扣款: entry.extraDeduction || 0,
      工作備註: entry.note || '',
    });
  }

  detailRows.push({
    日期: '本月合計',
    星期: '',
    班別代碼: '',
    班別名稱: `出勤 ${salary.totalWorkingDays} 天 / 休假 ${salary.totalOffDays} 天`,
    上班時間: '',
    下班時間: '',
    休息分鐘: 0,
    正常工時: salary.totalRegularHours,
    加班時數: salary.totalOvertimeHours,
    加班倍率: '',
    班別津貼: salary.shiftAllowanceTotal,
    假日加給: salary.holidayPayTotal,
    額外獎金: salary.extraBonusTotal,
    額外扣款: salary.extraDeductionTotal,
    工作備註: `總工時 ${salary.totalHours} 小時`,
  });

  const wsDetails = XLSX.utils.json_to_sheet(detailRows);
  wsDetails['!cols'] = [
    { wch: 12 },
    { wch: 6 },
    { wch: 10 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 36 },
  ];

  // Sheet 2: 薪資結算總表
  const salaryRows: (string | number)[][] = [
    ['護班通 — 月度薪資結算總表', '', ''],
    ['護理人員姓名', data.profile.name, ''],
    ['所屬單位', data.profile.department, ''],
    ['員工編號', data.profile.employeeId, ''],
    ['結算月份', `${year} 年 ${month} 月`, ''],
    ['薪資計算模式', data.salaryConfig.mode === 'monthly' ? '月薪制' : '時薪制', ''],
    ['', '', ''],
    ['項目分類', '細項說明', '金額 (TWD)'],
    [
      '基本薪資',
      data.salaryConfig.mode === 'monthly'
        ? '月薪底薪'
        : `${salary.totalRegularHours} 小時 × ${data.salaryConfig.hourlyRate} 元/時`,
      salary.basePay,
    ],
    ...salary.shiftBreakdown.map((item) => [
      '班別津貼',
      `${item.shiftType.name} (${item.shiftType.code}) × ${item.count} 班${
        item.isPackageApplied ? ' [已達包班費率]' : ''
      }`,
      item.totalAllowance,
    ]),
    [
      '加班費',
      `總加班 ${salary.totalOvertimeHours} 小時（時薪基準 ${salary.effectiveOvertimeBaseHourly} 元）`,
      salary.overtimePayTotal,
    ],
    ['國定假日出勤加給', '假日出勤津貼合計', salary.holidayPayTotal],
    ...data.salaryConfig.fixedItems
      .filter((i) => i.enabled && i.type === 'allowance')
      .map((i) => ['固定津貼', i.name, i.amount]),
    ['單日額外獎金', '支援 / On-call / 其他加給合計', salary.extraBonusTotal],
    ['應發總額 (Gross)', '以上所有加項合計', salary.grossPay],
    ['', '', ''],
    ...data.salaryConfig.fixedItems
      .filter((i) => i.enabled && i.type === 'deduction')
      .map((i) => ['固定扣項', i.name, -i.amount]),
    ['單日額外扣款', '其他扣款合計', -salary.extraDeductionTotal],
    ['預估實領金額 (Net)', '應發總額扣除所有扣項', salary.netPay],
  ];

  const wsSalary = XLSX.utils.aoa_to_sheet(salaryRows);
  wsSalary['!cols'] = [{ wch: 22 }, { wch: 42 }, { wch: 16 }];

  // Sheet 3: 月曆視圖
  const calendarAoA: string[][] = [
    [`${year}年 ${month}月 護理排班月曆 — ${data.profile.name} (${data.profile.department})`],
    ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'],
  ];

  const firstWeekday = new Date(year, month - 1, 1).getDay();
  let currentWeek: string[] = new Array(firstWeekday).fill('');

  for (let d = 1; d <= daysInMonth; d++) {
    const dd = String(d).padStart(2, '0');
    const date = `${year}-${mm}-${dd}`;
    const entry = entryMap.get(date);
    const st = entry ? shiftMap.get(entry.shiftTypeId) : undefined;
    const cellLabel = st
      ? `${d}日 [${st.code}] ${st.name}${
          entry?.overtimeHours ? ` (+${entry.overtimeHours}h)` : ''
        }`
      : `${d}日`;

    currentWeek.push(cellLabel);
    if (currentWeek.length === 7) {
      calendarAoA.push(currentWeek);
      currentWeek = [];
    }
  }
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push('');
    calendarAoA.push(currentWeek);
  }

  const wsCalendar = XLSX.utils.aoa_to_sheet(calendarAoA);
  wsCalendar['!cols'] = new Array(7).fill({ wch: 22 });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsDetails, '班表與出勤明細');
  XLSX.utils.book_append_sheet(wb, wsSalary, '薪資結算總表');
  XLSX.utils.book_append_sheet(wb, wsCalendar, '月曆視圖');

  return {
    wb,
    fileName: `${year}-${mm}_護理班表與薪資報表.xlsx`,
  };
}

export function exportMonthToExcel(year: number, month: number, data: AppData) {
  const { wb, fileName } = buildMonthExcelWorkbook(year, month, data);
  XLSX.writeFile(wb, fileName);
}

export function buildMonthExcelBuffer(year: number, month: number, data: AppData): {
  buffer: ArrayBuffer;
  fileName: string;
} {
  const { wb, fileName } = buildMonthExcelWorkbook(year, month, data);
  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return { buffer, fileName };
}

function padICS(n: number): string {
  return String(n).padStart(2, '0');
}

function formatICSDateTime(date: Date): string {
  return (
    `${date.getFullYear()}${padICS(date.getMonth() + 1)}${padICS(date.getDate())}` +
    `T${padICS(date.getHours())}${padICS(date.getMinutes())}00`
  );
}

export function exportMonthToICS(year: number, month: number, data: AppData) {
  const shiftMap = new Map<string, ShiftType>(
    data.shiftTypes.map((st) => [st.id, st])
  );
  const monthEntries = getMonthEntries(year, month, data.entries);
  const defaultMinutes = data.reminderSettings.defaultMinutesBefore || 60;

  const events: string[] = [];

  for (const entry of monthEntries) {
    const st = shiftMap.get(entry.shiftTypeId);
    if (!st || !st.isWorkingShift) continue;

    const times = getEffectiveTimes(entry, st);
    const [y, m, d] = entry.date.split('-').map(Number);
    const startMins = parseTimeToMinutes(times.startTime);
    const endMins = parseTimeToMinutes(times.endTime);

    const startDate = new Date(y, m - 1, d, Math.floor(startMins / 60), startMins % 60);
    const endDate = new Date(y, m - 1, d, Math.floor(endMins / 60), endMins % 60);
    if (endMins <= startMins) {
      endDate.setDate(endDate.getDate() + 1);
    }

    const alarmMins = entry.reminderMinutesBefore ?? defaultMinutes;
    const summary = `[${st.code}] ${st.name} (${data.profile.department})`;
    const desc = [
      `上班時間：${times.startTime} - ${times.endTime}`,
      entry.overtimeHours > 0 ? `預計加班：${entry.overtimeHours} 小時` : '',
      entry.note ? `備註：${entry.note}` : '',
    ]
      .filter(Boolean)
      .join('\\n');

    events.push(
      [
        'BEGIN:VEVENT',
        `UID:${entry.id}@nurseshift.local`,
        `DTSTAMP:${formatICSDateTime(new Date())}`,
        `DTSTART:${formatICSDateTime(startDate)}`,
        `DTEND:${formatICSDateTime(endDate)}`,
        `SUMMARY:${summary}`,
        `DESCRIPTION:${desc}`,
        entry.reminderEnabled
          ? [
              'BEGIN:VALARM',
              'ACTION:DISPLAY',
              `DESCRIPTION:即將上班提醒：${summary}`,
              `TRIGGER:-PT${alarmMins}M`,
              'END:VALARM',
            ].join('\r\n')
          : '',
        'END:VEVENT',
      ]
        .filter(Boolean)
        .join('\r\n')
    );
  }

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NurseShift//Nursing Schedule Tool//ZH',
    'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:護理人員班表',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${year}-${String(month).padStart(2, '0')}_護理班表提醒.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBackupJSON(data: AppData) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const today = new Date().toISOString().slice(0, 10);
  a.download = `nurseshift-backup-${today}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
