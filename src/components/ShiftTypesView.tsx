import React, { useState } from 'react';
import { Check, Edit2, Plus, Trash2, X } from 'lucide-react';
import {
  NightPackageCategory,
  ShiftColorKey,
  ShiftType,
} from '../types/schedule';
import { calcWorkHours, SHIFT_COLOR_CLASSES } from '../utils/calculations';

interface ShiftTypesViewProps {
  shiftTypes: ShiftType[];
  usedShiftIds: Set<string>;
  onSaveShiftType: (shiftType: ShiftType) => void;
  onDeleteShiftType: (id: string) => void;
}

const COLOR_OPTIONS: Array<{ key: ShiftColorKey; label: string }> = [
  { key: 'sky', label: '天空藍' },
  { key: 'amber', label: '琥珀橘' },
  { key: 'indigo', label: '深夜靛' },
  { key: 'teal', label: '醫療青' },
  { key: 'emerald', label: '休假綠' },
  { key: 'rose', label: '警示紅' },
  { key: 'slate', label: '中性灰' },
];

export const ShiftTypesView: React.FC<ShiftTypesViewProps> = ({
  shiftTypes,
  usedShiftIds,
  onSaveShiftType,
  onDeleteShiftType,
}) => {
  const [editing, setEditing] = useState<ShiftType | null>(null);
  const [deleteBlockedId, setDeleteBlockedId] = useState<string | null>(null);

  const handleCreateNew = () => {
    setEditing({
      id: `shift-${Date.now()}`,
      code: '',
      name: '',
      color: 'teal',
      isWorkingShift: true,
      nightPackageCategory: 'none',
      startTime: '08:00',
      endTime: '16:00',
      breakMinutes: 0,
      allowance: 0,
      packageAllowance: 0,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.code.trim() || !editing.name.trim()) return;

    onSaveShiftType({
      ...editing,
      code: editing.code.trim().toUpperCase(),
      name: editing.name.trim(),
    });
    setEditing(null);
  };

  const handleAttemptDelete = (id: string) => {
    if (usedShiftIds.has(id)) {
      setDeleteBlockedId(id);
      return;
    }
    onDeleteShiftType(id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            自訂班別與上班時間設定
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            依各醫院病房規定自由增修班別代碼、起訖時間、休息扣除分鐘數及單班/包班津貼
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateNew}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <Plus className="w-4 h-4" />
          新增自訂班別
        </button>
      </div>

      {/* Inline Editor Panel when editing */}
      {editing && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-teal-300 rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h4 className="text-sm font-semibold text-slate-900">
              {shiftTypes.some((s) => s.id === editing.id)
                ? `編輯班別：${editing.name}`
                : '新增自訂班別'}
            </h4>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                班別代碼 (如 D, E, N, 7-3)
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={editing.code}
                onChange={(e) =>
                  setEditing({ ...editing, code: e.target.value })
                }
                placeholder="例如：D1"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                班別名稱
              </label>
              <input
                type="text"
                required
                value={editing.name}
                onChange={(e) =>
                  setEditing({ ...editing, name: e.target.value })
                }
                placeholder="例如：早白班"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                班別性質
              </label>
              <select
                value={editing.isWorkingShift ? 'work' : 'off'}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    isWorkingShift: e.target.value === 'work',
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="work">出勤班別（計入工時與提醒）</option>
                <option value="off">休假 / 請假（不計工作提醒）</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                夜班包班歸類
              </label>
              <select
                value={editing.nightPackageCategory}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    nightPackageCategory: e.target.value as NightPackageCategory,
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="none">不參與夜班包班門檻</option>
                <option value="evening">小夜班類（計入小夜包班數）</option>
                <option value="night">大夜班類（計入大夜包班數）</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                上班時間
              </label>
              <input
                type="time"
                value={editing.startTime}
                onChange={(e) =>
                  setEditing({ ...editing, startTime: e.target.value })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                下班時間
              </label>
              <input
                type="time"
                value={editing.endTime}
                onChange={(e) =>
                  setEditing({ ...editing, endTime: e.target.value })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                休息扣除 (分鐘)
              </label>
              <input
                type="number"
                min={0}
                max={240}
                step={15}
                value={editing.breakMinutes}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    breakMinutes: Math.max(0, Number(e.target.value)),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                單班津貼 (元)
              </label>
              <input
                type="number"
                min={0}
                step={50}
                value={editing.allowance}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    allowance: Math.max(0, Number(e.target.value)),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                包班單班津貼 (元)
              </label>
              <input
                type="number"
                min={0}
                step={50}
                value={editing.packageAllowance}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    packageAllowance: Math.max(0, Number(e.target.value)),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium text-slate-700">
                識別色彩：
              </span>
              {COLOR_OPTIONS.map((opt) => {
                const c = SHIFT_COLOR_CLASSES[opt.key];
                const selected = editing.color === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setEditing({ ...editing, color: opt.key })}
                    className={`px-2.5 py-1 text-xs rounded-md border transition-all ${
                      c.badge
                    } ${selected ? 'ring-2 ring-teal-600 font-semibold' : 'opacity-75 hover:opacity-100'}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                取消
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                <Check className="w-3.5 h-3.5" />
                儲存班別
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Shift Types Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">代碼與名稱</th>
                <th className="py-3 px-4">性質</th>
                <th className="py-3 px-4">預設上班時間</th>
                <th className="py-3 px-4 text-right">休息</th>
                <th className="py-3 px-4 text-right">計算工時</th>
                <th className="py-3 px-4 text-right">單班津貼</th>
                <th className="py-3 px-4 text-right">包班津貼</th>
                <th className="py-3 px-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {shiftTypes.map((st) => {
                const c = SHIFT_COLOR_CLASSES[st.color];
                const hours = st.isWorkingShift
                  ? calcWorkHours(st.startTime, st.endTime, st.breakMinutes)
                  : 0;
                return (
                  <tr key={st.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-2 px-2.5 py-1 rounded border text-xs font-medium ${c.badge}`}
                      >
                        <span className="font-mono font-bold">{st.code}</span>
                        <span>{st.name}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {st.isWorkingShift ? '執勤班別' : '休假 / 請假'}
                      {st.nightPackageCategory === 'evening' && ' · 小夜包班群'}
                      {st.nightPackageCategory === 'night' && ' · 大夜包班群'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {st.isWorkingShift
                        ? `${st.startTime} – ${st.endTime}`
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {st.isWorkingShift ? `${st.breakMinutes} 分` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                      {hours} 小時
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-800 tabular-nums whitespace-nowrap">
                      ${st.allowance.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-teal-700 tabular-nums whitespace-nowrap">
                      ${st.packageAllowance.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteBlockedId(null);
                            setEditing(st);
                          }}
                          className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors"
                          aria-label={`編輯 ${st.name}`}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAttemptDelete(st.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors"
                          aria-label={`刪除 ${st.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {deleteBlockedId === st.id && (
                        <div className="text-[11px] text-rose-700 mt-1">
                          此班別已有排班紀錄，無法刪除
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
