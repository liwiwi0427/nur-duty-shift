import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  LogOut,
  RefreshCw,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import {
  clearAccessToken,
  getAccessToken,
  getCachedProfile,
  GoogleAccountProfile,
  googleSignIn,
  googleSignInDirectOAuth,
  initAuth,
  isEmbeddedIframe,
  logoutGoogle,
  PopupBlockedError,
  UnauthorizedDomainError,
} from '../services/googleAuth';
import {
  BACKUP_FOLDER_NAME,
  deleteDriveFile,
  downloadDriveBackup,
  DriveAuthExpiredError,
  DriveBackupFile,
  isSafeDriveUrl,
  listDriveBackups,
  SYNC_LATEST_FILENAME,
  syncJsonBackupToDrive,
  uploadExcelReportToDrive,
} from '../services/googleDrive';
import { AppData } from '../types/schedule';
import { buildMonthExcelBuffer } from '../utils/exportUtils';

interface CloudSyncViewProps {
  year: number;
  month: number;
  data: AppData;
  onRestoreData: (restored: AppData) => void;
  onOpenLegal?: (doc: 'privacy' | 'terms') => void;
}

type PendingConfirmation =
  | {
      kind: 'overwrite-sync';
      existingFile: DriveBackupFile;
    }
  | {
      kind: 'overwrite-excel';
      existingFile: DriveBackupFile;
      fileName: string;
    }
  | {
      kind: 'restore';
      file: DriveBackupFile;
    }
  | {
      kind: 'delete';
      file: DriveBackupFile;
    };

function formatFileSize(bytesStr?: string): string {
  if (!bytesStr) return '—';
  const bytes = Number(bytesStr);
  if (Number.isNaN(bytes) || bytes === 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export const CloudSyncView: React.FC<CloudSyncViewProps> = ({
  year,
  month,
  data,
  onRestoreData,
  onOpenLegal,
}) => {
  const isOnline = useOnlineStatus();
  const [profile, setProfile] = useState<GoogleAccountProfile | null>(() =>
    getCachedProfile()
  );
  const [token, setToken] = useState<string | null>(() => getAccessToken());
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [folderId, setFolderId] = useState<string | undefined>(undefined);
  const [files, setFiles] = useState<DriveBackupFile[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [popupBlocked, setPopupBlocked] = useState<boolean>(false);
  const [domainHelpInfo, setDomainHelpInfo] = useState<{
    hostname: string;
    projectId: string;
  } | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [pendingConfirm, setPendingConfirm] =
    useState<PendingConfirmation | null>(null);

  const loadDriveFiles = useCallback(async (activeToken: string) => {
    setIsLoadingFiles(true);
    setErrorMsg('');
    try {
      const result = await listDriveBackups(activeToken);
      setFolderId(result.folderId);
      setFiles(result.files);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearAccessToken();
        setToken(null);
        setNeedsAuth(true);
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : '無法讀取 Google Drive 備份列表'
        );
      }
    } finally {
      setIsLoadingFiles(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedProfile, accessToken) => {
        setProfile(authedProfile);
        setToken(accessToken);
        setNeedsAuth(false);
        setDomainHelpInfo(null);
      },
      () => {
        setProfile(null);
        setToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (token && !needsAuth) {
      loadDriveFiles(token);
    }
  }, [token, needsAuth, loadDriveFiles]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setErrorMsg('');
    setStatusMsg('');
    setPopupBlocked(false);
    setDomainHelpInfo(null);
    try {
      const res = await googleSignIn();
      setProfile(res.profile);
      setToken(res.accessToken);
      setNeedsAuth(false);
    } catch (err) {
      if (err instanceof PopupBlockedError) {
        setPopupBlocked(true);
        setErrorMsg(err.message);
      } else if (err instanceof UnauthorizedDomainError) {
        setDomainHelpInfo({
          hostname: err.hostname,
          projectId: err.projectId,
        });
        setErrorMsg(
          '目前網域尚未加入 Firebase 授權網域清單，您可以改用下方的「Google OAuth 直接授權」，或將網域加入 Firebase 主控台。'
        );
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Google 登入失敗，請再試一次。'
        );
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDirectOAuthLogin = async () => {
    setIsLoggingIn(true);
    setErrorMsg('');
    setStatusMsg('');
    setPopupBlocked(false);
    try {
      const res = await googleSignInDirectOAuth();
      setProfile(res.profile);
      setToken(res.accessToken);
      setNeedsAuth(false);
      setDomainHelpInfo(null);
    } catch (err) {
      if (err instanceof PopupBlockedError) {
        setPopupBlocked(true);
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Google OAuth 授權失敗，請再試一次。'
        );
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleCopyHostname = async (hostname: string) => {
    try {
      await navigator.clipboard.writeText(hostname);
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleLogout = async () => {
    await logoutGoogle();
    setProfile(null);
    setToken(null);
    setNeedsAuth(true);
    setFiles([]);
    setFolderId(undefined);
    setStatusMsg('已登出 Google 帳號。');
  };

  const handleSyncLatestClick = async () => {
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    const existingSync = files.find((f) => f.name === SYNC_LATEST_FILENAME);
    if (existingSync) {
      setPendingConfirm({ kind: 'overwrite-sync', existingFile: existingSync });
      return;
    }

    await executeSyncLatest(undefined);
  };

  const executeSyncLatest = async (existingFileId?: string) => {
    if (!token) return;
    setIsBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await syncJsonBackupToDrive(token, data, {
        fileName: SYNC_LATEST_FILENAME,
        existingFileId,
        folderId,
      });
      setStatusMsg(
        existingFileId
          ? `已更新雲端同步檔「${SYNC_LATEST_FILENAME}」`
          : `已建立並上傳雲端同步檔「${SYNC_LATEST_FILENAME}」`
      );
      await loadDriveFiles(token);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearAccessToken();
        setToken(null);
        setNeedsAuth(true);
      }
      setErrorMsg(err instanceof Error ? err.message : '同步至雲端失敗');
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreateSnapshot = async () => {
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setIsBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    const now = new Date();
    const stamp =
      `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}` +
      `${String(now.getDate()).padStart(2, '0')}-` +
      `${String(now.getHours()).padStart(2, '0')}${String(
        now.getMinutes()
      ).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    const snapshotName = `nurseshift-backup-${stamp}.json`;

    try {
      await syncJsonBackupToDrive(token, data, {
        fileName: snapshotName,
        folderId,
      });
      setStatusMsg(`已新增獨立備份快照「${snapshotName}」`);
      await loadDriveFiles(token);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearAccessToken();
        setToken(null);
        setNeedsAuth(true);
      }
      setErrorMsg(err instanceof Error ? err.message : '建立備份快照失敗');
    } finally {
      setIsBusy(false);
    }
  };

  const handleUploadExcelClick = async () => {
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    const { fileName } = buildMonthExcelBuffer(year, month, data);
    const existing = files.find((f) => f.name === fileName);
    if (existing) {
      setPendingConfirm({
        kind: 'overwrite-excel',
        existingFile: existing,
        fileName,
      });
      return;
    }
    await executeUploadExcel(fileName, undefined);
  };

  const executeUploadExcel = async (
    fileName: string,
    existingFileId?: string
  ) => {
    if (!token) return;
    setIsBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const { buffer } = buildMonthExcelBuffer(year, month, data);
      await uploadExcelReportToDrive(
        token,
        buffer,
        fileName,
        existingFileId,
        folderId
      );
      setStatusMsg(`已將本月 Excel 報表「${fileName}」備份至 Google Drive`);
      await loadDriveFiles(token);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearAccessToken();
        setToken(null);
        setNeedsAuth(true);
      }
      setErrorMsg(err instanceof Error ? err.message : '上傳 Excel 報表失敗');
    } finally {
      setIsBusy(false);
    }
  };

  const executeRestore = async (file: DriveBackupFile) => {
    if (!token) return;
    setIsBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const restored = await downloadDriveBackup(token, file.id);
      onRestoreData(restored);
      setStatusMsg(`已成功從「${file.name}」還原所有排班與薪資資料！`);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearAccessToken();
        setToken(null);
        setNeedsAuth(true);
      }
      setErrorMsg(err instanceof Error ? err.message : '還原備份失敗');
    } finally {
      setIsBusy(false);
    }
  };

  const executeDelete = async (file: DriveBackupFile) => {
    if (!token) return;
    setIsBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await deleteDriveFile(token, file.id);
      setStatusMsg(`已從 Google Drive 刪除「${file.name}」`);
      await loadDriveFiles(token);
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        clearAccessToken();
        setToken(null);
        setNeedsAuth(true);
      }
      setErrorMsg(err instanceof Error ? err.message : '刪除雲端檔案失敗');
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);

    if (action.kind === 'overwrite-sync') {
      await executeSyncLatest(action.existingFile.id);
    } else if (action.kind === 'overwrite-excel') {
      await executeUploadExcel(action.fileName, action.existingFile.id);
    } else if (action.kind === 'restore') {
      await executeRestore(action.file);
    } else if (action.kind === 'delete') {
      await executeDelete(action.file);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status & Error Alerts */}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-3 space-y-2.5 text-xs text-rose-800">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>

          {popupBlocked && (
            <div className="pl-6 space-y-2 text-slate-700">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDirectOAuthLogin}
                  disabled={isLoggingIn}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                >
                  使用 Google OAuth 直接授權
                </button>
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  在新分頁開啟應用以完成登入
                </a>
              </div>
              <p className="text-[11px] text-slate-600">
                若您在預覽視窗或手機瀏覽器中操作，請允許瀏覽器彈出式視窗，或點擊「在新分頁開啟應用」即可順利授權。
              </p>
            </div>
          )}

          {domainHelpInfo && (
            <div className="pl-6 space-y-2 text-slate-700">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDirectOAuthLogin}
                  disabled={isLoggingIn}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                >
                  使用 Google OAuth 直接授權連線
                </button>
                <a
                  href={`https://console.firebase.google.com/project/${domainHelpInfo.projectId}/authentication/settings`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  開啟 Firebase 授權網域設定
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                <span>目前網域：</span>
                <code className="px-2 py-0.5 bg-white border border-slate-200 rounded font-mono">
                  {domainHelpInfo.hostname}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyHostname(domainHelpInfo.hostname)}
                  className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-800 font-medium"
                >
                  <Copy className="w-3 h-3" />
                  {copiedDomain ? '已複製網域' : '複製網域'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {statusMsg && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center gap-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Auth Gate or Connected Workspace */}
      {needsAuth || !token ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-2xl">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 shrink-0">
              <Cloud className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-slate-900">
                連結 Google Drive 雲端同步與備份
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                登入您的 Google 帳號並授權後，系統會在您的個人 Google Drive 建立專屬資料夾「
                {BACKUP_FOLDER_NAME}
                」，僅存取本工具建立的排班備份與報表檔案，不會讀取您雲端硬碟中的其他個人檔案。
              </p>
              <ul className="text-xs text-slate-500 space-y-1 pt-1">
                <li>· 跨裝置即時同步班表、工作備註、自訂班別與薪資參數</li>
                <li>· 保留歷史快照版本，換手機或清除快取後可一鍵還原</li>
                <li>· 支援將每月 Excel 班表與薪資報表直接存入雲端硬碟</li>
              </ul>

              {!isOnline && (
                <div className="mt-3 p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-center gap-2 text-xs text-amber-900">
                  <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    目前處於離線狀態，需恢復網路連線後才可登入或同步 Google Drive。
                  </span>
                </div>
              )}

              <div className="pt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleLogin}
                  disabled={isLoggingIn || !isOnline}
                  className="gsi-material-button inline-flex items-center gap-3 px-4 py-2.5 bg-white border border-slate-300 hover:bg-slate-50 active:bg-slate-100 rounded-lg shadow-xs text-sm font-medium text-slate-800 transition-colors disabled:opacity-60 min-h-[44px]"
                >
                  <div className="gsi-material-button-icon w-5 h-5 shrink-0">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{ display: 'block' }}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span className="gsi-material-button-contents">
                    {isLoggingIn
                      ? '正在連線 Google 帳號...'
                      : 'Sign in with Google 連結雲端硬碟'}
                  </span>
                </button>

                {isEmbeddedIframe() && (
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg min-h-[44px]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    在獨立分頁開啟（若彈窗被擋）
                  </a>
                )}
              </div>

              {onOpenLegal && (
                <div className="pt-2 flex items-center gap-2 text-xs text-slate-500">
                  <span>授權前請參閱</span>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('privacy')}
                    className="text-teal-700 hover:underline font-medium"
                  >
                    隱私權政策
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenLegal('terms')}
                    className="text-teal-700 hover:underline font-medium"
                  >
                    服務條款
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Account & Sync Actions Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700 font-semibold text-sm shrink-0">
                  {profile?.displayName?.slice(0, 1) || 'G'}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {profile?.displayName || '已連結 Google 帳號'}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {profile?.email || 'Google Drive 同步已就緒'} · 備份資料夾：
                    {BACKUP_FOLDER_NAME}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-700 border border-slate-200 hover:bg-rose-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                登出 Google 帳號
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                type="button"
                disabled={isBusy}
                onClick={handleSyncLatestClick}
                className="flex items-center justify-center gap-2 px-4 py-3 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60 min-h-[44px]"
              >
                <CloudUpload className="w-4 h-4 shrink-0" />
                <span>立即同步最新狀態至雲端</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={handleCreateSnapshot}
                className="flex items-center justify-center gap-2 px-4 py-3 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-60 min-h-[44px]"
              >
                <Cloud className="w-4 h-4 text-teal-700 shrink-0" />
                <span>建立時間戳記備份快照</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={handleUploadExcelClick}
                className="flex items-center justify-center gap-2 px-4 py-3 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-60 min-h-[44px]"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  上傳 {year}年{month}月 Excel 報表到 Drive
                </span>
              </button>
            </div>
          </div>

          {/* Cloud Backup Files Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Google Drive 雲端備份紀錄
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  顯示「{BACKUP_FOLDER_NAME}」資料夾內的 JSON 同步檔與 Excel 報表
                </p>
              </div>
              <button
                type="button"
                disabled={isLoadingFiles || isBusy}
                onClick={() => token && loadDriveFiles(token)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    isLoadingFiles ? 'animate-spin' : ''
                  }`}
                />
                重新整理
              </button>
            </div>

            {isLoadingFiles && files.length === 0 ? (
              <div className="p-8 space-y-3">
                <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
              </div>
            ) : files.length === 0 ? (
              <div className="py-14 px-6 text-center">
                <p className="text-sm font-medium text-slate-800">
                  雲端資料夾目前尚無備份檔案
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  點擊上方「立即同步最新狀態至雲端」即可建立您的第一份 Google Drive 雲端備份。
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">檔案名稱</th>
                      <th className="py-3 px-4">類型</th>
                      <th className="py-3 px-4">最後更新時間</th>
                      <th className="py-3 px-4 text-right">大小</th>
                      <th className="py-3 px-4 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {files.map((file) => {
                      const isJson =
                        file.name.endsWith('.json') ||
                        file.mimeType === 'application/json';
                      const isSyncLatest = file.name === SYNC_LATEST_FILENAME;

                      return (
                        <tr key={file.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              {isJson ? (
                                <FileText className="w-4 h-4 text-teal-700 shrink-0" />
                              ) : (
                                <FileSpreadsheet className="w-4 h-4 text-emerald-700 shrink-0" />
                              )}
                              <span className="font-mono text-xs text-slate-900 font-medium">
                                {file.name}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {isSyncLatest
                              ? '主要同步檔'
                              : isJson
                                ? '歷史備份快照'
                                : 'Excel 報表'}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatDateTime(file.modifiedTime)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatFileSize(file.size)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {isJson && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    setPendingConfirm({
                                      kind: 'restore',
                                      file,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md transition-colors"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  還原此備份
                                </button>
                              )}

                              {isSafeDriveUrl(file.webViewLink) && (
                                <a
                                  href={file.webViewLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  開啟
                                </a>
                              )}

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  setPendingConfirm({
                                    kind: 'delete',
                                    file,
                                  })
                                }
                                className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors"
                                aria-label={`刪除 ${file.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Explicit Confirmation Dialog for Drive Overwrite / Restore / Delete */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              {pendingConfirm.kind === 'overwrite-sync' &&
                '確認覆寫更新雲端同步檔？'}
              {pendingConfirm.kind === 'overwrite-excel' &&
                '確認覆寫更新雲端 Excel 報表？'}
              {pendingConfirm.kind === 'restore' &&
                '確認從雲端備份還原本機資料？'}
              {pendingConfirm.kind === 'delete' &&
                '確認從 Google Drive 刪除檔案？'}
            </h3>

            <p className="text-xs text-slate-600 leading-relaxed">
              {pendingConfirm.kind === 'overwrite-sync' &&
                `Google Drive 資料夾中已有「${pendingConfirm.existingFile.name}」（上次更新：${formatDateTime(
                  pendingConfirm.existingFile.modifiedTime
                )}）。確認後將以目前的本機班表與薪資資料覆寫更新該檔案。`}
              {pendingConfirm.kind === 'overwrite-excel' &&
                `Google Drive 資料夾中已有同名報表「${pendingConfirm.fileName}」。確認後將以本月最新班表與薪資重新產製並覆寫該 Excel 檔案。`}
              {pendingConfirm.kind === 'restore' &&
                `將下載「${pendingConfirm.file.name}」並取代您目前瀏覽器本機的所有班表紀錄、自訂班別與薪資設定，此操作無法自動復原。`}
              {pendingConfirm.kind === 'delete' &&
                `確定要從 Google Drive 永久刪除「${pendingConfirm.file.name}」嗎？刪除後將無法復原此雲端檔案。`}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors min-h-[38px]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                className={`px-4 py-2 text-xs font-medium text-white rounded-lg transition-colors min-h-[38px] ${
                  pendingConfirm.kind === 'delete'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-teal-700 hover:bg-teal-800'
                }`}
              >
                {pendingConfirm.kind === 'delete'
                  ? '確認刪除'
                  : pendingConfirm.kind === 'restore'
                    ? '確認還原'
                    : '確認覆寫更新'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
