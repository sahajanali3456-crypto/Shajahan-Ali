import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { auth } from './firebase';
import {
  buildDriveListQuery,
  buildMultipartDriveUploadBody,
  DRIVE_FOLDER_MIME,
  DriveFileItem,
  escapeDriveQueryString,
  GOOGLE_WORKSPACE_SCOPES,
  STORE_DRIVE_FOLDER_NAME,
} from '../utils/driveLogic';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

// Reuse existing Firebase `auth` instance; configure GoogleAuthProvider with all enabled Workspace scopes (Drive + Sheets).
const driveGoogleProvider = new GoogleAuthProvider();
for (const scope of GOOGLE_WORKSPACE_SCOPES) {
  driveGoogleProvider.addScope(scope);
}
driveGoogleProvider.setCustomParameters({ prompt: 'select_account' });

// In-memory access token cache ONLY (never persisted to localStorage or sessionStorage).
let isSigningInDrive = false;
let cachedDriveAccessToken: string | null = null;

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive session expired. Please sign in with Google again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

/**
 * Subscribe to Firebase auth state and automatically clear the in-memory Drive
 * access token whenever the user signs out or has no active token.
 */
export function initGoogleDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedDriveAccessToken) {
        onAuthSuccess?.(user, cachedDriveAccessToken);
      } else if (!isSigningInDrive) {
        cachedDriveAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedDriveAccessToken = null;
      onAuthFailure?.();
    }
  });
}

/**
 * Must be triggered by an explicit user click (Sign in with Google button).
 */
export async function signInWithGoogleDrive(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningInDrive = true;
    const result = await signInWithPopup(auth, driveGoogleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve Google Drive access token from Google Sign-In.');
    }
    cachedDriveAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedDriveAccessToken };
  } finally {
    isSigningInDrive = false;
  }
}

export function getGoogleDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function clearGoogleDriveAccessToken(): void {
  cachedDriveAccessToken = null;
}

async function driveFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(url, { ...init, headers });

  if (response.status === 401) {
    cachedDriveAccessToken = null;
    throw new DriveAuthError();
  }

  if (!response.ok) {
    let detail = `Google Drive API error (${response.status})`;
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // keep HTTP status message
    }
    throw new Error(detail);
  }

  return response;
}

/**
 * Find or create the dedicated "SHAJAHAN MINI SUPER STORE Backups" folder in My Drive.
 */
export async function ensureStoreBackupFolder(accessToken: string): Promise<DriveFileItem> {
  const q = `name = '${escapeDriveQueryString(STORE_DRIVE_FOLDER_NAME)}' and mimeType = '${DRIVE_FOLDER_MIME}' and trashed = false`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,modifiedTime,webViewLink)',
    pageSize: '1',
    spaces: 'drive',
  });

  const listRes = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`, accessToken);
  const listData = (await listRes.json()) as { files?: DriveFileItem[] };
  if (listData.files && listData.files.length > 0) {
    return listData.files[0];
  }

  const createRes = await driveFetch(
    `${DRIVE_API_BASE}/files?fields=id,name,mimeType,modifiedTime,webViewLink`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: STORE_DRIVE_FOLDER_NAME,
        mimeType: DRIVE_FOLDER_MIME,
      }),
    }
  );
  return (await createRes.json()) as DriveFileItem;
}

export async function listDriveFiles(
  accessToken: string,
  options: {
    folderId?: string | null;
    search?: string;
    pageSize?: number;
  } = {}
): Promise<DriveFileItem[]> {
  const q = buildDriveListQuery({
    folderId: options.folderId,
    search: options.search,
  });

  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink,parents,starred)',
    orderBy: 'folder,modifiedTime desc',
    pageSize: String(options.pageSize ?? 50),
    spaces: 'drive',
  });

  const res = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`, accessToken);
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return Array.isArray(data.files) ? data.files : [];
}

export async function uploadTextFileToDrive(
  accessToken: string,
  params: {
    name: string;
    content: string;
    mimeType: string;
    folderId?: string | null;
    existingFileId?: string | null;
  }
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: params.name,
    mimeType: params.mimeType,
  };
  if (!params.existingFileId && params.folderId) {
    metadata.parents = [params.folderId];
  }

  const { body, contentTypeHeader } = buildMultipartDriveUploadBody(
    metadata,
    params.content,
    params.mimeType
  );

  const isUpdate = Boolean(params.existingFileId);
  const url = isUpdate
    ? `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(params.existingFileId!)}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents`
    : `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents`;

  const res = await driveFetch(url, accessToken, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: { 'Content-Type': contentTypeHeader },
    body,
  });

  return (await res.json()) as DriveFileItem;
}

export async function uploadBinaryFileToDrive(
  accessToken: string,
  file: File,
  folderId?: string | null
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);

  const res = await driveFetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents`,
    accessToken,
    {
      method: 'POST',
      body: form,
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function downloadDriveFileText(accessToken: string, fileId: string): Promise<string> {
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`,
    accessToken
  );
  return res.text();
}

export async function downloadDriveFileBlob(accessToken: string, fileId: string): Promise<Blob> {
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`,
    accessToken
  );
  return res.blob();
}

export async function renameDriveFile(
  accessToken: string,
  fileId: string,
  newName: string
): Promise<DriveFileItem> {
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,modifiedTime,webViewLink,parents`,
    accessToken,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    }
  );
  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  await driveFetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, accessToken, {
    method: 'DELETE',
  });
}
