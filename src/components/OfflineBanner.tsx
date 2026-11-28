import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs text-amber-900">
      <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
      <span>
        目前為離線單機模式 — 所有排班、備註、薪資試算與 Excel 匯出皆可正常運作，資料已安全儲存於本機。
      </span>
    </div>
  );
};
