import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export type LegalDocType = 'privacy' | 'terms';

interface LegalViewProps {
  docType: LegalDocType;
  onSwitchDoc: (doc: LegalDocType) => void;
  onBackToApp: () => void;
}

export const LegalView: React.FC<LegalViewProps> = ({
  docType,
  onSwitchDoc,
  onBackToApp,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToApp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              返回護班通主畫面
            </button>
            <span className="text-sm font-semibold text-slate-900 whitespace-nowrap">
              護班通 NurseShift
            </span>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onSwitchDoc('privacy')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                docType === 'privacy'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              隱私權政策
            </button>
            <button
              type="button"
              onClick={() => onSwitchDoc('terms')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                docType === 'terms'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              服務條款
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-8 py-8">
        <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 text-sm text-slate-700 leading-relaxed">
          {docType === 'privacy' ? (
            <>
              <div className="pb-4 border-b border-slate-200 space-y-1.5">
                <div className="flex items-center gap-2 text-teal-700 text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Privacy Policy · 隱私權政策</span>
                </div>
                <h1 className="text-2xl font-bold text-slate-900">
                  護班通 NurseShift 隱私權政策
                </h1>
                <p className="text-xs text-slate-500 tabular-nums">
                  最後更新日期：2026-11-28 · 聯絡信箱：lixpang0427@gmail.com
                </p>
              </div>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  1. 資訊蒐集與使用範圍 (Data Collection &amp; Use)
                </h2>
                <p>
                  「護班通 NurseShift」（以下稱「本應用程式」）是一款專為護理人員設計的跨平台班表管理、工時計算與薪資紀錄工具。預設採離線優先架構，您輸入的所有班別、上下班時間、加班紀錄、薪資參數與交班備註，均僅儲存於您個人裝置的瀏覽器本機空間（localStorage）中，不會傳送至開發者伺服器。
                </p>
                <p className="text-xs text-slate-600">
                  By default, 護班通 NurseShift operates offline-first and stores all schedule entries, custom shift settings, salary configurations, and shift notes locally in your device browser storage without transmitting data to developer servers.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  2. Google 帳號與 Google Drive 權限說明 (Google User Data &amp; Drive API)
                </h2>
                <p>
                  登入 Google 帳號完全為選用功能。僅當您主動點擊「Sign in with Google 連結雲端硬碟」並明確授權後，本應用程式才會透過 Google OAuth 取得以下資訊與權限：
                </p>
                <ul className="list-disc pl-5 space-y-1.5">
                  <li>
                    <strong>基本帳號識別資訊 (Account Display Info)</strong>：僅用於在畫面顯示目前登入的 Google 帳號名稱與電子郵件信箱，方便您辨識雲端備份目標帳號。
                  </li>
                  <li>
                    <strong>
                      Google Drive 檔案權限（
                      <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                        https://www.googleapis.com/auth/drive.file
                      </code>
                      ）
                    </strong>
                    ：此權限採最小權限原則，本應用程式<strong>僅能建立、讀取、更新及刪除由本應用程式自行建立的備份資料夾（「護班通 NurseShift 備份」）及相關檔案</strong>（包含 JSON 同步備份檔與使用者匯出之 Excel 報表），絕對無法瀏覽、讀取、修改或刪除您 Google Drive 內的任何其他私人檔案。
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  3. 資料分享與 Google API 有限使用規範 (Data Sharing &amp; Limited Use Policy)
                </h2>
                <p>
                  本應用程式<strong>絕不出售、出租、交換或揭露</strong>您的任何個人資料或 Google Drive 檔案給第三方、廣告商或資料仲介，亦不用於廣告投放或訓練人工智慧模型。護班通 NurseShift 對所有來自 Google API 的資訊使用與傳輸，完全遵守{' '}
                  <a
                    href="https://developers.google.com/terms/api-services-user-data-policy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-teal-700 underline hover:text-teal-800"
                  >
                    Google API Services User Data Policy
                  </a>
                  ，包含 <strong>Limited Use（有限使用）</strong> 規範：
                </p>
                <p className="text-xs text-slate-600">
                  護班通 NurseShift's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  4. 資料保存、安全與刪除方式 (Retention, Security &amp; Deletion)
                </h2>
                <p>
                  Google 授權存取權杖（Access Token）僅暫存於瀏覽器執行期間的記憶體中，不會寫入持久化本機儲存或外部伺服器，登出或關閉頁面後即自動清除。您隨時可於本應用程式內刪除本機或雲端備份檔案、點擊「登出 Google 帳號」，或前往{' '}
                  <a
                    href="https://myaccount.google.com/permissions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-teal-700 underline hover:text-teal-800"
                  >
                    Google 帳戶安全性與第三方存取權設定
                  </a>{' '}
                  撤銷本應用程式的 Google Drive 存取權限。
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  5. 聯絡我們 (Contact Information)
                </h2>
                <p>
                  若您對本隱私權政策或資料使用有任何疑問，請來信聯絡開發者：
                  <span className="font-mono text-slate-900 ml-1">
                    lixpang0427@gmail.com
                  </span>
                  。
                </p>
              </section>
            </>
          ) : (
            <>
              <div className="pb-4 border-b border-slate-200 space-y-1.5">
                <div className="flex items-center gap-2 text-teal-700 text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Terms of Service · 服務條款</span>
                </div>
                <h1 className="text-2xl font-bold text-slate-900">
                  護班通 NurseShift 服務條款
                </h1>
                <p className="text-xs text-slate-500 tabular-nums">
                  最後更新日期：2026-11-28 · 聯絡信箱：lixpang0427@gmail.com
                </p>
              </div>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  1. 服務內容說明
                </h2>
                <p>
                  「護班通 NurseShift」提供護理人員免費的班表排班記錄、工時統計、薪資試算、Excel／行事曆報表匯出，以及選用的個人 Google Drive 雲端備份功能。使用本應用程式即表示您同意本服務條款及《隱私權政策》。
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  2. 薪資試算與排班提醒免責聲明
                </h2>
                <p>
                  本應用程式內建之薪資結算明細、加班費倍率、包班門檻與輪班間隔提醒（如連續出勤天數或 11 小時輪班間隔警示），係依據使用者自行設定之參數進行輔助試算與參考提示。實際薪資發放金額、津貼資格與勞動法規適用，仍應以各醫療機構人事及薪資單規定為準。
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  3. 使用者資料責任與備份建議
                </h2>
                <p>
                  單機離線模式之資料儲存於您的瀏覽器本機空間中，若清除瀏覽器快取或更換裝置可能導致本機資料遺失。建議定期使用「匯出 JSON 備份」或「Google Drive 同步」功能妥善保存重要班表紀錄。
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="text-base font-semibold text-slate-900">
                  4. 服務變更與聯絡方式
                </h2>
                <p>
                  本應用程式保留隨時更新、優化或調整功能與條款之權利。如有任何問題或建議，歡迎透過電子郵件{' '}
                  <span className="font-mono text-slate-900">
                    lixpang0427@gmail.com
                  </span>{' '}
                  與我們聯繫。
                </p>
              </section>
            </>
          )}
        </article>
      </main>
    </div>
  );
};
