import { DriveAuthError, clearGoogleDriveAccessToken, getGoogleDriveAccessToken } from './googleDrive';
import {
  GoogleDocListItem,
  GoogleDocResource,
  buildAppendTextBatchRequests,
  buildDocsDriveListQuery,
} from '../utils/docsLogic';

const DOCS_API_BASE = 'https://docs.googleapis.com/v1/documents';
const DRIVE_FILES_BASE = 'https://www.googleapis.com/drive/v3/files';

async function docsFetchJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = await getGoogleDriveAccessToken();
  if (!token) {
    throw new DriveAuthError('Please sign in with Google to access Google Docs.');
  }

  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    clearGoogleDriveAccessToken();
    throw new DriveAuthError('Google session expired. Please sign in with Google again.');
  }

  if (!res.ok) {
    let detail = `Google Docs request failed (${res.status})`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) detail = errJson.error.message;
    } catch {
      // ignore non-json errors
    }
    throw new Error(detail);
  }

  return (await res.json()) as T;
}

export async function listGoogleDocsFromDrive(searchQuery?: string): Promise<GoogleDocListItem[]> {
  const q = buildDocsDriveListQuery(searchQuery);
  const params = new URLSearchParams({
    q,
    pageSize: '25',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,modifiedTime,webViewLink)',
  });
  const data = await docsFetchJson<{ files?: GoogleDocListItem[] }>(
    `${DRIVE_FILES_BASE}?${params.toString()}`
  );
  return data.files || [];
}

export async function getGoogleDoc(documentId: string): Promise<GoogleDocResource> {
  const cleanId = encodeURIComponent(documentId.trim());
  return docsFetchJson<GoogleDocResource>(`${DOCS_API_BASE}/${cleanId}`);
}

export async function createGoogleDoc(
  title: string,
  initialBodyText?: string
): Promise<GoogleDocResource> {
  const created = await docsFetchJson<GoogleDocResource>(DOCS_API_BASE, {
    method: 'POST',
    body: JSON.stringify({ title: title.trim() || 'Untitled Store Document' }),
  });

  if (initialBodyText && initialBodyText.trim() && created.documentId) {
    const requests = buildAppendTextBatchRequests(initialBodyText, 1);
    if (requests.length > 0) {
      await batchUpdateGoogleDoc(created.documentId, requests);
      return getGoogleDoc(created.documentId);
    }
  }

  return created;
}

export async function batchUpdateGoogleDoc(
  documentId: string,
  requests: Array<Record<string, unknown>>
): Promise<unknown> {
  const cleanId = encodeURIComponent(documentId.trim());
  return docsFetchJson(`${DOCS_API_BASE}/${cleanId}:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({ requests }),
  });
}

export async function appendTextToGoogleDoc(
  documentId: string,
  textToAppend: string,
  currentEndIndex: number
): Promise<GoogleDocResource> {
  const requests = buildAppendTextBatchRequests(textToAppend, currentEndIndex);
  if (requests.length > 0) {
    await batchUpdateGoogleDoc(documentId, requests);
  }
  return getGoogleDoc(documentId);
}
