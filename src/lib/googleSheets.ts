import {
  clearGoogleDriveAccessToken,
  DriveAuthError,
} from './googleDrive';
import {
  escapeDriveQueryString,
  GOOGLE_SHEET_MIME,
} from '../utils/driveLogic';
import {
  buildSheetA1Range,
  quoteSheetTabTitle,
  SheetTabMeta,
  SpreadsheetDetails,
  SpreadsheetSummary,
} from '../utils/sheetsLogic';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

async function workspaceFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    clearGoogleDriveAccessToken();
    throw new DriveAuthError(
      'Google Workspace session expired. Please sign in with Google again.'
    );
  }

  if (!res.ok) {
    let message = `Google Sheets API error (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // preserve HTTP status fallback
    }
    throw new Error(message);
  }

  return res;
}

/**
 * List Google Spreadsheets owned by or shared with the authenticated user via Drive v3 API.
 */
export async function listGoogleSpreadsheets(
  accessToken: string,
  search = '',
  pageSize = 30
): Promise<SpreadsheetSummary[]> {
  const queryParts = [`mimeType = '${GOOGLE_SHEET_MIME}'`, 'trashed = false'];
  if (search.trim()) {
    queryParts.push(`name contains '${escapeDriveQueryString(search.trim())}'`);
  }

  const params = new URLSearchParams({
    q: queryParts.join(' and '),
    fields: 'files(id,name,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: String(pageSize),
    spaces: 'drive',
  });

  const res = await workspaceFetch(`${DRIVE_API_BASE}/files?${params.toString()}`, accessToken);
  const data = (await res.json()) as { files?: SpreadsheetSummary[] };
  return Array.isArray(data.files) ? data.files : [];
}

/**
 * Fetch spreadsheet metadata & actual sheet tab names (never assume "Sheet1").
 */
export async function getSpreadsheetDetails(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetDetails> {
  const params = new URLSearchParams({
    fields:
      'spreadsheetId,properties.title,spreadsheetUrl,sheets(properties(sheetId,title,index,gridProperties(rowCount,columnCount)))',
  });

  const res = await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}?${params.toString()}`,
    accessToken
  );

  const raw = (await res.json()) as {
    spreadsheetId?: string;
    properties?: { title?: string };
    spreadsheetUrl?: string;
    sheets?: {
      properties?: {
        sheetId?: number;
        title?: string;
        index?: number;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }[];
  };

  const sheets: SheetTabMeta[] = (raw.sheets || []).map((s, idx) => ({
    sheetId: s.properties?.sheetId ?? idx,
    title: s.properties?.title || `Sheet ${idx + 1}`,
    index: s.properties?.index ?? idx,
    rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
    columnCount: s.properties?.gridProperties?.columnCount ?? 26,
  }));

  return {
    spreadsheetId: raw.spreadsheetId || spreadsheetId,
    title: raw.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl:
      raw.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheets,
  };
}

/**
 * Read cell values from a dynamically discovered tab name.
 */
export async function readSheetTabValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  cellRange = 'A1:Z200'
): Promise<string[][]> {
  const range = buildSheetA1Range(sheetTitle, cellRange);
  const res = await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    accessToken
  );
  const data = (await res.json()) as { values?: string[][] };
  return Array.isArray(data.values) ? data.values : [];
}

/**
 * Create a brand-new multi-tab SHAJAHAN MINI SUPER STORE workbook and populate all 4 sheets.
 */
export async function createStoreLedgerSpreadsheet(
  accessToken: string,
  title: string,
  tabs: { title: string; rows: (string | number)[][] }[]
): Promise<SpreadsheetDetails> {
  const createRes = await workspaceFetch(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      properties: { title },
      sheets: tabs.map((tab, idx) => ({
        properties: {
          title: tab.title,
          index: idx,
          gridProperties: { frozenRowCount: 1 },
        },
      })),
    }),
  });

  const created = (await createRes.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: {
      properties?: {
        sheetId?: number;
        title?: string;
        index?: number;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }[];
  };

  const spreadsheetId = created.spreadsheetId;

  // Populate all tabs in a single values:batchUpdate call
  await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: tabs.map((tab) => ({
          range: `${quoteSheetTabTitle(tab.title)}!A1`,
          values: tab.rows,
        })),
      }),
    }
  );

  // Bold and tint the frozen header rows for readability
  const sheetIds = (created.sheets || [])
    .map((s) => s.properties?.sheetId)
    .filter((id): id is number => typeof id === 'number');

  if (sheetIds.length > 0) {
    await workspaceFetch(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: sheetIds.map((sheetId) => ({
            repeatCell: {
              range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.082, green: 0.502, blue: 0.239 },
                  textFormat: {
                    bold: true,
                    foregroundColor: { red: 1, green: 1, blue: 1 },
                  },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          })),
        }),
      }
    ).catch(() => {
      // Styling is non-fatal if values already succeeded
    });
  }

  return getSpreadsheetDetails(accessToken, spreadsheetId);
}

/**
 * Replace all values in a selected sheet tab (clears existing range first, then writes fresh rows).
 */
export async function replaceSheetTabValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rows: (string | number)[][]
): Promise<void> {
  const clearRange = `${quoteSheetTabTitle(sheetTitle)}!A1:ZZ5000`;
  await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(clearRange)}:clear`,
    accessToken,
    { method: 'POST' }
  );

  const writeRange = `${quoteSheetTabTitle(sheetTitle)}!A1`;
  await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: rows }),
    }
  );
}

/**
 * Append rows to the end of a selected sheet tab without overwriting existing data.
 */
export async function appendSheetTabValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rows: (string | number)[][]
): Promise<void> {
  const range = `${quoteSheetTabTitle(sheetTitle)}!A1`;
  await workspaceFetch(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: rows }),
    }
  );
}
