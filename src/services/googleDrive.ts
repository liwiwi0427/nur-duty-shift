import { AppData } from '../types/schedule';

const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

export const BACKUP_FOLDER_NAME = '護班通 NurseShift 備份';
export const SYNC_LATEST_FILENAME = 'nurseshift-sync-latest.json';

export interface DriveBackupFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  size?: string;
  webViewLink?: string;
}

export class DriveAuthExpiredError extends Error {
  constructor() {
    super('Google Drive 授權已過期，請重新登入授權。');
    this.name = 'DriveAuthExpiredError';
  }
}

async function handleDriveResponse(res: Response): Promise<Response> {
  if (res.status === 401) {
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    let message = `Google Drive 請求失敗 (${res.status})`;
    try {
      const errData = await res.json();
      if (errData?.error?.message) {
        message = errData.error.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return res;
}

export async function findOrCreateBackupFolder(
  accessToken: string
): Promise<string> {
  const q = encodeURIComponent(
    `name = '${BACKUP_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await handleDriveResponse(
    await fetch(`${DRIVE_FILES_API}?q=${q}&fields=files(id,name)&spaces=drive`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  );
  const searchData = (await searchRes.json()) as {
    files?: Array<{ id: string; name: string }>;
  };

  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const createRes = await handleDriveResponse(
    await fetch(DRIVE_FILES_API, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: BACKUP_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    })
  );
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function listDriveBackups(
  accessToken: string
): Promise<{ folderId: string; files: DriveBackupFile[] }> {
  const folderId = await findOrCreateBackupFolder(accessToken);
  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const fields = encodeURIComponent(
    'files(id,name,mimeType,modifiedTime,size,webViewLink)'
  );
  const res = await handleDriveResponse(
    await fetch(
      `${DRIVE_FILES_API}?q=${q}&fields=${fields}&orderBy=modifiedTime desc&pageSize=50`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    )
  );
  const json = (await res.json()) as { files?: DriveBackupFile[] };
  return {
    folderId,
    files: json.files ?? [],
  };
}

async function uploadMultipartFile(
  accessToken: string,
  metadata: Record<string, unknown>,
  content: Blob,
  existingFileId?: string
): Promise<DriveBackupFile> {
  const boundary = 'nurseshift_boundary_' + Date.now().toString(36);
  const metadataPart = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(metadata),
      `\r\n--${boundary}\r\nContent-Type: ${
        content.type || 'application/octet-stream'
      }\r\n\r\n`,
    ],
    { type: 'text/plain' }
  );
  const closingPart = new Blob([`\r\n--${boundary}--`], {
    type: 'text/plain',
  });

  const bodyBlob = new Blob([metadataPart, content, closingPart]);

  const url = existingFileId
    ? `${DRIVE_UPLOAD_API}/${encodeURIComponent(
        existingFileId
      )}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink`
    : `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,mimeType,modifiedTime,size,webViewLink`;

  const res = await handleDriveResponse(
    await fetch(url, {
      method: existingFileId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: bodyBlob,
    })
  );

  return (await res.json()) as DriveBackupFile;
}

export async function syncJsonBackupToDrive(
  accessToken: string,
  data: AppData,
  options: { fileName: string; existingFileId?: string; folderId?: string }
): Promise<DriveBackupFile> {
  const folderId =
    options.folderId ?? (await findOrCreateBackupFolder(accessToken));
  const payload = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });

  const metadata: Record<string, unknown> = options.existingFileId
    ? { name: options.fileName }
    : {
        name: options.fileName,
        parents: [folderId],
        description: '護班通 NurseShift 班表與薪資雲端備份檔',
      };

  return uploadMultipartFile(
    accessToken,
    metadata,
    payload,
    options.existingFileId
  );
}

export async function uploadExcelReportToDrive(
  accessToken: string,
  buffer: ArrayBuffer,
  fileName: string,
  existingFileId?: string,
  folderId?: string
): Promise<DriveBackupFile> {
  const targetFolderId =
    folderId ?? (await findOrCreateBackupFolder(accessToken));
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const metadata: Record<string, unknown> = existingFileId
    ? { name: fileName }
    : {
        name: fileName,
        parents: [targetFolderId],
        description: '護班通 NurseShift 月度 Excel 報表',
      };

  return uploadMultipartFile(accessToken, metadata, blob, existingFileId);
}

export async function downloadDriveBackup(
  accessToken: string,
  fileId: string
): Promise<AppData> {
  const res = await handleDriveResponse(
    await fetch(
      `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    )
  );

  const parsed = (await res.json()) as AppData;
  if (
    !parsed ||
    !Array.isArray(parsed.shiftTypes) ||
    typeof parsed.entries !== 'object' ||
    !parsed.salaryConfig
  ) {
    throw new Error('雲端備份檔案格式無效，無法還原。');
  }
  return parsed;
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  await handleDriveResponse(
    await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(fileId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    })
  );
}

export function isSafeDriveUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
