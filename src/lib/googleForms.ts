import { DriveAuthError } from './googleDrive';
import {
  buildCreateItemBatchRequest,
  buildFormsDriveListQuery,
  FormQuestionBlueprint,
  GoogleFormDetail,
  GoogleFormFileSummary,
  GoogleFormResponse,
} from '../utils/formsLogic';

const FORMS_API_BASE = 'https://forms.googleapis.com/v1/forms';
const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';

async function formsFetchJson<T>(
  accessToken: string,
  url: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    throw new DriveAuthError('Google Forms session expired. Please sign in with Google again.');
  }

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    let apiMessage = `Google Forms API error (${res.status})`;
    try {
      const parsed = JSON.parse(bodyText);
      if (parsed?.error?.message) {
        apiMessage = parsed.error.message;
      }
    } catch {
      if (bodyText) apiMessage = bodyText.slice(0, 220);
    }
    throw new Error(apiMessage);
  }

  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export async function listGoogleFormsFromDrive(
  accessToken: string,
  searchTerm?: string
): Promise<GoogleFormFileSummary[]> {
  const q = buildFormsDriveListQuery(searchTerm);
  const params = new URLSearchParams({
    q,
    pageSize: '30',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,modifiedTime,webViewLink)',
  });

  const data = await formsFetchJson<{ files?: GoogleFormFileSummary[] }>(
    accessToken,
    `${DRIVE_FILES_API}?${params.toString()}`
  );
  return Array.isArray(data?.files) ? data.files : [];
}

export async function getGoogleForm(
  accessToken: string,
  formId: string
): Promise<GoogleFormDetail> {
  const safeFormId = encodeURIComponent(formId.trim());
  return formsFetchJson<GoogleFormDetail>(
    accessToken,
    `${FORMS_API_BASE}/${safeFormId}`
  );
}

export async function listGoogleFormResponses(
  accessToken: string,
  formId: string
): Promise<GoogleFormResponse[]> {
  const safeFormId = encodeURIComponent(formId.trim());
  const data = await formsFetchJson<{ responses?: GoogleFormResponse[] }>(
    accessToken,
    `${FORMS_API_BASE}/${safeFormId}/responses`
  );
  return Array.isArray(data?.responses) ? data.responses : [];
}

export async function createGoogleForm(
  accessToken: string,
  title: string
): Promise<GoogleFormDetail> {
  const cleanTitle = title.trim();
  return formsFetchJson<GoogleFormDetail>(accessToken, FORMS_API_BASE, {
    method: 'POST',
    body: JSON.stringify({
      info: {
        title: cleanTitle,
        documentTitle: cleanTitle,
      },
    }),
  });
}

export async function batchUpdateGoogleForm(
  accessToken: string,
  formId: string,
  requests: Record<string, unknown>[]
): Promise<{ form?: GoogleFormDetail }> {
  const safeFormId = encodeURIComponent(formId.trim());
  return formsFetchJson<{ form?: GoogleFormDetail }>(
    accessToken,
    `${FORMS_API_BASE}/${safeFormId}:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({
        includeFormInResponse: true,
        requests,
      }),
    }
  );
}

export async function addQuestionToGoogleForm(
  accessToken: string,
  formId: string,
  question: FormQuestionBlueprint,
  insertIndex: number
): Promise<GoogleFormDetail | undefined> {
  const req = buildCreateItemBatchRequest(question, insertIndex);
  const res = await batchUpdateGoogleForm(accessToken, formId, [req]);
  return res?.form;
}
