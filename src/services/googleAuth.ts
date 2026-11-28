import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/drive.file'] as const;

export interface GoogleAccountProfile {
  displayName: string;
  email: string;
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({ prompt: 'select_account' });

// Strict in-memory caching for OAuth access token (never persisted to localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedProfile: GoogleAccountProfile | null = null;
let firebaseDomainUnauthorized = false;

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GisClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (res: GisTokenResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => GisClient;
          revoke?: (token: string, done: () => void) => void;
        };
      };
    };
  }
}

export const initAuth = (
  onAuthSuccess?: (profile: GoogleAccountProfile, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user) => {
    if (user && cachedAccessToken) {
      const profile: GoogleAccountProfile = {
        displayName: user.displayName || '已連結 Google 帳號',
        email: user.email || '',
      };
      cachedProfile = profile;
      onAuthSuccess?.(profile, cachedAccessToken);
    } else if (cachedAccessToken && cachedProfile) {
      onAuthSuccess?.(cachedProfile, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      cachedProfile = null;
      onAuthFailure?.();
    }
  });
};

async function fetchDriveUserProfile(
  accessToken: string
): Promise<GoogleAccountProfile> {
  try {
    const res = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)',
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (res.ok) {
      const json = (await res.json()) as {
        user?: { displayName?: string; emailAddress?: string };
      };
      return {
        displayName: json.user?.displayName || '已連結 Google 帳號',
        email: json.user?.emailAddress || '',
      };
    }
  } catch {
    // ignore profile lookup error
  }
  return { displayName: '已連結 Google 帳號', email: '' };
}

function requestGisAccessToken(): Promise<string> {
  return new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(
        new Error(
          'Google 登入模組尚未載入完成，請重新整理頁面或檢查網路連線後再試。'
        )
      );
      return;
    }
    if (!firebaseConfig.oAuthClientId) {
      reject(new Error('缺少 OAuth Client ID 設定，無法啟動 Google 登入。'));
      return;
    }

    const client = oauth2.initTokenClient({
      client_id: firebaseConfig.oAuthClientId,
      scope: SCOPES.join(' '),
      callback: (res) => {
        if (res.error || !res.access_token) {
          reject(
            new Error(
              res.error_description || res.error || 'Google 授權未完成或已取消。'
            )
          );
          return;
        }
        resolve(res.access_token);
      },
      error_callback: (err) => {
        if (
          err.type === 'popup_failed_to_open' ||
          err.message?.toLowerCase().includes('popup')
        ) {
          reject(new PopupBlockedError());
          return;
        }
        reject(
          new Error(
            err.message ||
              (err.type === 'popup_closed'
                ? '您已關閉登入視窗，請再試一次。'
                : '無法開啟 Google 授權視窗，請確認瀏覽器未封鎖彈出式視窗。')
          )
        );
      },
    });

    client.requestAccessToken({ prompt: 'select_account' });
  });
}

export function isEmbeddedIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export class UnauthorizedDomainError extends Error {
  hostname: string;
  projectId: string;
  constructor(hostname: string, projectId: string) {
    super(`Firebase: Error (auth/unauthorized-domain) — ${hostname}`);
    this.name = 'UnauthorizedDomainError';
    this.hostname = hostname;
    this.projectId = projectId;
  }
}

export class PopupBlockedError extends Error {
  constructor() {
    super(
      '瀏覽器阻擋了 Google 登入彈出視窗，請允許彈出式視窗或改用下方直接授權／新分頁開啟。'
    );
    this.name = 'PopupBlockedError';
  }
}

export const googleSignInDirectOAuth = async (): Promise<{
  profile: GoogleAccountProfile;
  accessToken: string;
}> => {
  isSigningIn = true;
  try {
    const accessToken = await requestGisAccessToken();
    const profile = await fetchDriveUserProfile(accessToken);
    cachedAccessToken = accessToken;
    cachedProfile = profile;
    return { profile, accessToken };
  } finally {
    isSigningIn = false;
  }
};

export const googleSignIn = async (): Promise<{
  profile: GoogleAccountProfile;
  accessToken: string;
}> => {
  // If Firebase already rejected this preview hostname earlier, go straight to GIS synchronously
  if (firebaseDomainUnauthorized) {
    return googleSignInDirectOAuth();
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('無法取得 Google Drive 存取權杖，請重新授權登入。');
    }
    const profile: GoogleAccountProfile = {
      displayName: result.user.displayName || '已連結 Google 帳號',
      email: result.user.email || '',
    };
    cachedAccessToken = credential.accessToken;
    cachedProfile = profile;
    return { profile, accessToken: cachedAccessToken };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';

    if (code === 'auth/popup-blocked') {
      throw new PopupBlockedError();
    }

    if (code === 'auth/popup-closed-by-user') {
      throw new Error('您已關閉 Google 登入視窗，若要連結雲端硬碟請再點擊一次。');
    }

    if (code === 'auth/unauthorized-domain') {
      firebaseDomainUnauthorized = true;
      try {
        const accessToken = await requestGisAccessToken();
        const profile = await fetchDriveUserProfile(accessToken);
        cachedAccessToken = accessToken;
        cachedProfile = profile;
        return { profile, accessToken };
      } catch {
        throw new UnauthorizedDomainError(
          window.location.hostname,
          firebaseConfig.projectId
        );
      }
    }
    throw err;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const getCachedProfile = (): GoogleAccountProfile | null => {
  return cachedProfile;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const logoutGoogle = async (): Promise<void> => {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  cachedProfile = null;
  try {
    await auth.signOut();
  } catch {
    // ignore signout error if signed in via GIS fallback
  }
  if (tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
    window.google.accounts.oauth2.revoke(tokenToRevoke, () => {});
  }
};
