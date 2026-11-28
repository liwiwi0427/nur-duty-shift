import React, { useState } from 'react';
import { MonitorDown, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
      >
        <MonitorDown className="w-3.5 h-3.5 text-teal-700" />
        <span className="hidden sm:inline">安裝離線版</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
      >
        <Smartphone className="w-3.5 h-3.5 text-teal-700" />
        <span className="hidden sm:inline">離線安裝說明</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                將「護班通」安裝為離線單機 App
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="關閉視窗"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600 space-y-3 leading-relaxed">
              <p>
                本工具支援 PWA 離線快取與本機資料庫儲存。安裝至桌面或手機主畫面後，無網路環境也能正常排班、記帳與匯出 Excel。
              </p>

              {isIOS ? (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                  <div className="font-semibold text-slate-800">
                    iPhone / iPad (Safari) 安裝步驟：
                  </div>
                  <p>1. 請先點擊 Safari 底部工具列的「分享」圖示。</p>
                  <p>2. 往下滑動並選擇「加入主畫面」。</p>
                  <p>3. 點擊右上角「新增」，即可從桌面離線開啟使用。</p>
                </div>
              ) : (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                  <div className="font-semibold text-slate-800">
                    電腦 / Android (Chrome / Edge) 安裝步驟：
                  </div>
                  <p>
                    1. 若在預覽框內無法安裝，請先在瀏覽器新分頁開啟本應用程式網址。
                  </p>
                  <p>
                    2. 點擊網址列右側的「安裝」圖示，或開啟瀏覽器選單選擇「安裝 護班通 NurseShift」。
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                我知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
