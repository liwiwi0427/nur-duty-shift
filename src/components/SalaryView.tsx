import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { AppData, FixedSalaryItem, SalaryConfig } from '../types/schedule';
import { calculateMonthlySalary, formatCurrency } from '../utils/calculations';

interface SalaryViewProps {
  year: number;
  month: number;
  data: AppData;
  onUpdateSalaryConfig: (config: SalaryConfig) => void;
  onExportExcel: () => void;
}

export const SalaryView: React.FC<SalaryViewProps> = ({
  year,
  month,
  data,
  onUpdateSalaryConfig,
  onExportExcel,
}) => {
  const { salaryConfig } = data;
  const summary = useMemo(
    () => calculateMonthlySalary(year, month, data),
    [year, month, data]
  );

  const [newItemName, setNewItemName] = useState('');
  const [newItemAmount, setNewItemAmount] = useState('');
  const [newItemType, setNewItemType] = useState<'allowance' | 'deduction'>(
    'allowance'
  );

  const updateField = <K extends keyof SalaryConfig>(
    key: K,
    value: SalaryConfig[K]
  ) => {
    onUpdateSalaryConfig({ ...salaryConfig, [key]: value });
  };

  const handleAddFixedItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newItemName.trim();
    const amount = Number(newItemAmount);
    if (!name || Number.isNaN(amount) || amount <= 0) return;

    const item: FixedSalaryItem = {
      id: `fix-${Date.now()}`,
      name,
      amount,
      type: newItemType,
      enabled: true,
    };

    onUpdateSalaryConfig({
      ...salaryConfig,
      fixedItems: [...salaryConfig.fixedItems, item],
    });
    setNewItemName('');
    setNewItemAmount('');
  };

  const handleToggleFixedItem = (id: string) => {
    onUpdateSalaryConfig({
      ...salaryConfig,
      fixedItems: salaryConfig.fixedItems.map((i) =>
        i.id === id ? { ...i, enabled: !i.enabled } : i
      ),
    });
  };

  const handleUpdateFixedAmount = (id: string, amount: number) => {
    onUpdateSalaryConfig({
      ...salaryConfig,
      fixedItems: salaryConfig.fixedItems.map((i) =>
        i.id === id ? { ...i, amount: Math.max(0, amount) } : i
      ),
    });
  };

  const handleDeleteFixedItem = (id: string) => {
    onUpdateSalaryConfig({
      ...salaryConfig,
      fixedItems: salaryConfig.fixedItems.filter((i) => i.id !== id),
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Salary Configuration */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        <div className="p-5">
          <h3 className="text-base font-semibold text-slate-900">
            薪資結構與津貼參數
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            自訂月薪/時薪基準、包班門檻與固定加減項，即時套用至本月試算
          </p>
        </div>

        {/* Mode & Base Pay */}
        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              計薪模式
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => updateField('mode', 'monthly')}
                className={`py-2 text-xs font-medium rounded-md transition-colors ${
                  salaryConfig.mode === 'monthly'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                月薪制 (底薪 + 津貼)
              </button>
              <button
                type="button"
                onClick={() => updateField('mode', 'hourly')}
                className={`py-2 text-xs font-medium rounded-md transition-colors ${
                  salaryConfig.mode === 'hourly'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                時薪制 (工時 × 時薪)
              </button>
            </div>
          </div>

          {salaryConfig.mode === 'monthly' ? (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                基本月薪底薪 (TWD)
              </label>
              <input
                type="number"
                min={0}
                step={500}
                value={salaryConfig.baseMonthlySalary}
                onChange={(e) =>
                  updateField(
                    'baseMonthlySalary',
                    Math.max(0, Number(e.target.value))
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                基本時薪 (TWD / 小時)
              </label>
              <input
                type="number"
                min={0}
                step={10}
                value={salaryConfig.hourlyRate}
                onChange={(e) =>
                  updateField('hourlyRate', Math.max(0, Number(e.target.value)))
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          )}

          {salaryConfig.mode === 'monthly' && (
            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={salaryConfig.autoComputeOvertimeHourly}
                  onChange={(e) =>
                    updateField('autoComputeOvertimeHourly', e.target.checked)
                  }
                  className="w-4 h-4 accent-teal-700 rounded"
                />
                <span className="text-xs text-slate-700">
                  依勞基法自動換算加班時薪基準 (底薪 ÷ 240 ={' '}
                  <span className="font-mono font-semibold tabular-nums">
                    {Math.round(salaryConfig.baseMonthlySalary / 240)}
                  </span>{' '}
                  元/時)
                </span>
              </label>

              {!salaryConfig.autoComputeOvertimeHourly && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    自訂加班時薪基準 (TWD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10}
                    value={salaryConfig.overtimeBaseHourly}
                    onChange={(e) =>
                      updateField(
                        'overtimeBaseHourly',
                        Math.max(0, Number(e.target.value))
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Night Package & Holiday Settings */}
        <div className="p-5 space-y-4">
          <h4 className="text-xs font-semibold text-slate-700">
            包班門檻與假日加給
          </h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                小夜包班門檻 (班數)
              </label>
              <input
                type="number"
                min={0}
                max={31}
                value={salaryConfig.eveningPackageThreshold}
                onChange={(e) =>
                  updateField(
                    'eveningPackageThreshold',
                    Math.max(0, Number(e.target.value))
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                大夜包班門檻 (班數)
              </label>
              <input
                type="number"
                min={0}
                max={31}
                value={salaryConfig.nightPackageThreshold}
                onChange={(e) =>
                  updateField(
                    'nightPackageThreshold',
                    Math.max(0, Number(e.target.value))
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-600 mb-1">
              國定假日出勤單班加給 (TWD)
            </label>
            <input
              type="number"
              min={0}
              step={100}
              value={salaryConfig.holidayBonusPerShift}
              onChange={(e) =>
                updateField(
                  'holidayBonusPerShift',
                  Math.max(0, Number(e.target.value))
                )
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        {/* Fixed Allowances & Deductions */}
        <div className="p-5 space-y-4">
          <h4 className="text-xs font-semibold text-slate-700">
            固定津貼與自付扣項
          </h4>

          <div className="space-y-2">
            {salaryConfig.fixedItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0"
              >
                <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={() => handleToggleFixedItem(item.id)}
                    className="w-4 h-4 accent-teal-700 rounded shrink-0"
                  />
                  <span
                    className={`text-xs truncate ${
                      item.enabled ? 'text-slate-800' : 'text-slate-400 line-through'
                    }`}
                  >
                    {item.name}
                  </span>
                  <span
                    className={`text-[11px] shrink-0 ${
                      item.type === 'allowance'
                        ? 'text-teal-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {item.type === 'allowance' ? '加項' : '扣項'}
                  </span>
                </label>

                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={item.amount}
                    onChange={(e) =>
                      handleUpdateFixedAmount(item.id, Number(e.target.value))
                    }
                    className="w-24 px-2 py-1 text-xs text-right font-mono tabular-nums border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteFixedItem(item.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                    aria-label={`刪除 ${item.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add new fixed item */}
          <form onSubmit={handleAddFixedItem} className="pt-2 space-y-2">
            <div className="grid grid-cols-12 gap-2">
              <input
                type="text"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                placeholder="項目名稱 (如：績效獎金)"
                className="col-span-5 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <input
                type="number"
                min={0}
                value={newItemAmount}
                onChange={(e) => setNewItemAmount(e.target.value)}
                placeholder="金額"
                className="col-span-3 px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <select
                value={newItemType}
                onChange={(e) =>
                  setNewItemType(e.target.value as 'allowance' | 'deduction')
                }
                className="col-span-4 px-2 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="allowance">加項（津貼）</option>
                <option value="deduction">扣項（扣款）</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              新增固定薪資項目
            </button>
          </form>
        </div>
      </div>

      {/* Right: Monthly Payroll Statement */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900 tabular-nums">
              {year} 年 {month} 月 薪資結算明細表
            </h3>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {data.profile.name} · {data.profile.department} · 總工時{' '}
              {summary.totalHours} 小時
            </p>
          </div>

          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Download className="w-4 h-4" />
            匯出 Excel 薪資報表
          </button>
        </div>

        {/* Summary Highlight Row */}
        <div className="grid grid-cols-3 border-b border-slate-200 divide-x divide-slate-200 bg-slate-50/70">
          <div className="p-4 sm:p-5">
            <div className="text-xs text-slate-500">應發總額 (Gross)</div>
            <div className="mt-1 text-lg sm:text-xl font-semibold text-slate-900 font-mono tabular-nums">
              {formatCurrency(summary.grossPay)}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-xs text-slate-500">總扣款合計</div>
            <div className="mt-1 text-lg sm:text-xl font-semibold text-rose-700 font-mono tabular-nums">
              -
              {formatCurrency(
                summary.fixedDeductionsTotal + summary.extraDeductionTotal
              )}
            </div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="text-xs text-slate-500">預估實領 (Net)</div>
            <div className="mt-1 text-lg sm:text-xl font-bold text-teal-700 font-mono tabular-nums">
              {formatCurrency(summary.netPay)}
            </div>
          </div>
        </div>

        {/* Detailed Breakdown Table */}
        <div className="p-5 sm:p-6 space-y-6">
          {/* Earnings */}
          <div>
            <h4 className="text-xs font-semibold text-slate-500 mb-3">
              薪資加項明細
            </h4>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-sm border-collapse">
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-2.5 px-4 text-slate-800 font-medium">
                      基本薪資
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-500 tabular-nums">
                      {salaryConfig.mode === 'monthly'
                        ? '月薪底薪'
                        : `${summary.totalRegularHours} 小時 × ${salaryConfig.hourlyRate} 元`}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-900 tabular-nums">
                      {formatCurrency(summary.basePay)}
                    </td>
                  </tr>

                  {summary.shiftBreakdown.map((item) => (
                    <tr key={item.shiftType.id}>
                      <td className="py-2.5 px-4 text-slate-800">
                        {item.shiftType.name}津貼 ({item.shiftType.code})
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500 tabular-nums">
                        {item.count} 班 × {formatCurrency(item.unitAllowance)}
                        {item.isPackageApplied && (
                          <span className="ml-2 text-teal-700 font-medium">
                            已達包班門檻
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-900 tabular-nums">
                        {formatCurrency(item.totalAllowance)}
                      </td>
                    </tr>
                  ))}

                  <tr>
                    <td className="py-2.5 px-4 text-slate-800">加班費</td>
                    <td className="py-2.5 px-4 text-xs text-slate-500 tabular-nums">
                      {summary.totalOvertimeHours} 小時 · 基準時薪{' '}
                      {summary.effectiveOvertimeBaseHourly} 元
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-900 tabular-nums">
                      {formatCurrency(summary.overtimePayTotal)}
                    </td>
                  </tr>

                  {summary.holidayPayTotal > 0 && (
                    <tr>
                      <td className="py-2.5 px-4 text-slate-800">
                        國定假日出勤加給
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500 tabular-nums">
                        每班加給{' '}
                        {formatCurrency(salaryConfig.holidayBonusPerShift)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-900 tabular-nums">
                        {formatCurrency(summary.holidayPayTotal)}
                      </td>
                    </tr>
                  )}

                  {salaryConfig.fixedItems
                    .filter((i) => i.enabled && i.type === 'allowance')
                    .map((i) => (
                      <tr key={i.id}>
                        <td className="py-2.5 px-4 text-slate-800">{i.name}</td>
                        <td className="py-2.5 px-4 text-xs text-slate-500">
                          每月固定津貼
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-slate-900 tabular-nums">
                          {formatCurrency(i.amount)}
                        </td>
                      </tr>
                    ))}

                  {summary.extraBonusTotal > 0 && (
                    <tr>
                      <td className="py-2.5 px-4 text-slate-800">
                        單日額外獎金與代班津貼
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500">
                        班表單日調整加總
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-900 tabular-nums">
                        {formatCurrency(summary.extraBonusTotal)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Deductions */}
          <div>
            <h4 className="text-xs font-semibold text-slate-500 mb-3">
              薪資扣項明細
            </h4>
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-sm border-collapse">
                <tbody className="divide-y divide-slate-200">
                  {salaryConfig.fixedItems
                    .filter((i) => i.enabled && i.type === 'deduction')
                    .map((i) => (
                      <tr key={i.id}>
                        <td className="py-2.5 px-4 text-slate-800">{i.name}</td>
                        <td className="py-2.5 px-4 text-xs text-slate-500">
                          每月固定扣款
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-rose-700 tabular-nums">
                          -{formatCurrency(i.amount)}
                        </td>
                      </tr>
                    ))}

                  {summary.extraDeductionTotal > 0 && (
                    <tr>
                      <td className="py-2.5 px-4 text-slate-800">
                        單日額外扣款
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-500">
                        班表單日扣款加總
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-rose-700 tabular-nums">
                        -{formatCurrency(summary.extraDeductionTotal)}
                      </td>
                    </tr>
                  )}

                  {summary.fixedDeductionsTotal + summary.extraDeductionTotal ===
                    0 && (
                    <tr>
                      <td
                        colSpan={3}
                        className="py-3 px-4 text-xs text-slate-400 text-center"
                      >
                        本月無啟用任何扣款項目
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
