import React, { useEffect, useRef, useState } from 'react';
import { Cloud, Download, Upload, X } from 'lucide-react';
import { AppData, NurseProfile } from '../types/schedule';

interface ProfileBackupModalProps {
  isOpen: boolean;
  data: AppData;
  onClose: () => void;
  onUpdateProfile: (profile: NurseProfile) => void;
  onExportJSON: () => void;
  onImportJSON: (imported: AppData) => void;
  onOpenCloudSync?: () => void;
}

export const ProfileBackupModal: React.FC<ProfileBackupModalProps> = ({
  isOpen,
  data,
  onClose,
  onUpdateProfile,
  onExportJSON,
  onImportJSON,
  onOpenCloudSync,
}) => {
  const [name, setName] = useState(data.profile.name);
  const [department, setDepartment] = useState(data.profile.department);
  const [employeeId, setEmployeeId] = useState(data.profile.employeeId);
  const [importStatus, setImportStatus] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setName(data.profile.name);
      setDepartment(data.profile.department);
      setEmployeeId(data.profile.employeeId);
      setImportStatus('');
    }
  }, [isOpen, data.profile]);

  if (!isOpen) return null;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      name: name.trim() || '護理人員',
      department: department.trim() || '病房單位',
      employeeId: employeeId.trim(),
    });
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData;
        if (
          parsed &&
          Array.isArray(parsed.shiftTypes) &&
          typeof parsed.entries === 'object' &&
          parsed.salaryConfig
        ) {
          onImportJSON(parsed);
          setImportStatus('備份資料還原成功！');
        } else {
          setImportStatus('檔案格式不正確，請選擇由本系統匯出的 JSON 備份檔。');
        }
      } catch {
        setImportStatus('讀取備份檔失敗，請確認檔案是否完整。');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            個人資料與跨裝置備份
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              姓名 / 職稱（顯示於 Excel 報表表頭）
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                單位 / 科別
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                員工編號
              </label>
              <input
                type="text"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="text-xs font-semibold text-slate-800">
              跨裝置資料同步備份 (JSON)
            </div>
            <p className="text-xs text-slate-500">
              所有排班與薪資設定皆自動儲存在瀏覽器本機；若需於手機與電腦間切換使用，可匯出備份檔並在另一台裝置匯入還原。
            </p>
            <div className="flex flex-wrap gap-2">
              {onOpenCloudSync && (
                <button
                  type="button"
                  onClick={onOpenCloudSync}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  Google Drive 雲端同步
                </button>
              )}
              <button
                type="button"
                onClick={onExportJSON}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg"
              >
                <Download className="w-3.5 h-3.5" />
                匯出 JSON 備份
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg"
              >
                <Upload className="w-3.5 h-3.5" />
                匯入備份檔還原
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            {importStatus && (
              <p className="text-xs text-teal-700 font-medium">{importStatus}</p>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              儲存資料
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
