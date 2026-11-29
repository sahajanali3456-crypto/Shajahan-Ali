import {
  ExpenseEntry,
  Order,
  PosBill,
  Product,
  Supplier,
  UdharCustomer,
} from '../types/store';

/**
 * Full set of Google Drive OAuth scopes configured for this application.
 * Matches the user-selected Google Drive integration scopes.
 */
export const GOOGLE_DRIVE_SCOPES: readonly string[] = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
] as const;

export const GOOGLE_SHEETS_SCOPES: readonly string[] = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
] as const;

export const GOOGLE_GMAIL_SCOPES: readonly string[] = [
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.addons.current.action.compose',
  'https://www.googleapis.com/auth/gmail.addons.current.message.action',
  'https://www.googleapis.com/auth/gmail.addons.current.message.metadata',
  'https://www.googleapis.com/auth/gmail.addons.current.message.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.insert',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/gmail.metadata',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
  'https://www.googleapis.com/auth/gmail.settings.sharing',
] as const;

export const GOOGLE_TASKS_SCOPES: readonly string[] = [
  'https://www.googleapis.com/auth/tasks',
] as const;

export const GOOGLE_FORMS_SCOPES: readonly string[] = [
  'https://www.googleapis.com/auth/forms.body',
  'https://www.googleapis.com/auth/forms.body.readonly',
  'https://www.googleapis.com/auth/forms.responses.readonly',
] as const;

export const GOOGLE_DOCS_SCOPES: readonly string[] = [
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/documents.readonly',
] as const;

/**
 * Combined OAuth scopes for all enabled Google Workspace integrations (Drive + Sheets + Gmail + Tasks + Forms + Docs).
 */
export const GOOGLE_WORKSPACE_SCOPES: readonly string[] = Array.from(
  new Set([
    ...GOOGLE_DRIVE_SCOPES,
    ...GOOGLE_SHEETS_SCOPES,
    ...GOOGLE_GMAIL_SCOPES,
    ...GOOGLE_TASKS_SCOPES,
    ...GOOGLE_FORMS_SCOPES,
    ...GOOGLE_DOCS_SCOPES,
  ])
);

export const STORE_DRIVE_FOLDER_NAME = 'SHAJAHAN MINI SUPER STORE Backups';
export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';
export const GOOGLE_SHEET_MIME = 'application/vnd.google-apps.spreadsheet';

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  parents?: string[];
  starred?: boolean;
}

export type DriveFileKind =
  | 'folder'
  | 'spreadsheet'
  | 'document'
  | 'pdf'
  | 'image'
  | 'json'
  | 'file';

export type StoreBackupKind = 'full-backup' | 'products-csv' | 'sales-csv' | 'udhar-csv';

export interface StoreDriveBackupPayload {
  version: string;
  exportedAt: string;
  storeName: string;
  counts: {
    products: number;
    orders: number;
    posBills: number;
    udharCustomers: number;
    suppliers: number;
    expenses: number;
  };
  products: Product[];
  orders: Order[];
  posBills: PosBill[];
  udharCustomers: UdharCustomer[];
  suppliers: Supplier[];
  expenses: ExpenseEntry[];
}

export function escapeDriveQueryString(value: string): string {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'");
}

export function buildDriveListQuery(options: {
  folderId?: string | null;
  search?: string;
  foldersOnly?: boolean;
}): string {
  const parts: string[] = ['trashed = false'];

  if (options.folderId && options.folderId.trim()) {
    parts.push(`'${escapeDriveQueryString(options.folderId.trim())}' in parents`);
  }

  if (options.foldersOnly) {
    parts.push(`mimeType = '${DRIVE_FOLDER_MIME}'`);
  }

  const trimmedSearch = (options.search || '').trim();
  if (trimmedSearch) {
    parts.push(`name contains '${escapeDriveQueryString(trimmedSearch)}'`);
  }

  return parts.join(' and ');
}

export function formatFileSize(bytes: string | number | undefined | null): string {
  if (bytes === undefined || bytes === null || bytes === '') return '—';
  const n = typeof bytes === 'number' ? bytes : Number(bytes);
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function classifyDriveMimeType(mimeType: string, fileName = ''): DriveFileKind {
  const m = String(mimeType || '').toLowerCase();
  const n = String(fileName || '').toLowerCase();
  if (m === DRIVE_FOLDER_MIME) return 'folder';
  if (
    m.includes('spreadsheet') ||
    m === 'text/csv' ||
    m.includes('excel') ||
    n.endsWith('.csv') ||
    n.endsWith('.xlsx')
  ) {
    return 'spreadsheet';
  }
  if (m === 'application/pdf' || n.endsWith('.pdf')) return 'pdf';
  if (m.startsWith('image/')) return 'image';
  if (m === 'application/json' || n.endsWith('.json')) return 'json';
  if (m.includes('document') || m.includes('wordprocessing') || m.startsWith('text/')) {
    return 'document';
  }
  return 'file';
}

export function buildBackupFileName(
  kind: StoreBackupKind,
  dateStr: string = new Date().toISOString().slice(0, 10)
): string {
  const safeDate = String(dateStr || '').replace(/[^0-9-]/g, '') || 'backup';
  switch (kind) {
    case 'full-backup':
      return `Shajahan-Store-Backup-${safeDate}.json`;
    case 'products-csv':
      return `Shajahan-Products-Stock-${safeDate}.csv`;
    case 'sales-csv':
      return `Shajahan-Orders-Sales-${safeDate}.csv`;
    case 'udhar-csv':
      return `Shajahan-Udhar-Khata-${safeDate}.csv`;
  }
}

export function buildMultipartDriveUploadBody(
  metadata: Record<string, unknown>,
  content: string,
  contentType: string,
  boundary = 'shajahan_drive_boundary_7391'
): { body: string; contentTypeHeader: string } {
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${contentType}\r\n\r\n` +
    `${content}\r\n` +
    `--${boundary}--`;

  return {
    body,
    contentTypeHeader: `multipart/related; boundary=${boundary}`,
  };
}

export function buildStoreBackupJsonPayload(input: {
  storeName: string;
  products: Product[];
  orders: Order[];
  posBills: PosBill[];
  udharCustomers: UdharCustomer[];
  suppliers: Supplier[];
  expenses: ExpenseEntry[];
  exportedAt?: string;
}): StoreDriveBackupPayload {
  return {
    version: '1.0',
    exportedAt: input.exportedAt || new Date().toISOString(),
    storeName: input.storeName,
    counts: {
      products: input.products.length,
      orders: input.orders.length,
      posBills: input.posBills.length,
      udharCustomers: input.udharCustomers.length,
      suppliers: input.suppliers.length,
      expenses: input.expenses.length,
    },
    products: input.products,
    orders: input.orders,
    posBills: input.posBills,
    udharCustomers: input.udharCustomers,
    suppliers: input.suppliers,
    expenses: input.expenses,
  };
}

export function parseAndValidateStoreBackupJson(
  rawText: string
): { valid: true; payload: StoreDriveBackupPayload } | { valid: false; error: string } {
  try {
    const parsed = JSON.parse(rawText) as Partial<StoreDriveBackupPayload> | null;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Backup file is not a valid JSON object.' };
    }
    if (!Array.isArray(parsed.products) || !Array.isArray(parsed.orders)) {
      return {
        valid: false,
        error: 'This JSON file is not a SHAJAHAN MINI SUPER STORE backup (missing products/orders arrays).',
      };
    }
    const products = parsed.products;
    const orders = parsed.orders;
    const posBills = Array.isArray(parsed.posBills) ? parsed.posBills : [];
    const udharCustomers = Array.isArray(parsed.udharCustomers) ? parsed.udharCustomers : [];
    const suppliers = Array.isArray(parsed.suppliers) ? parsed.suppliers : [];
    const expenses = Array.isArray(parsed.expenses) ? parsed.expenses : [];

    return {
      valid: true,
      payload: {
        version: typeof parsed.version === 'string' ? parsed.version : '1.0',
        exportedAt:
          typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
        storeName:
          typeof parsed.storeName === 'string' && parsed.storeName.trim()
            ? parsed.storeName.trim()
            : 'SHAJAHAN MINI SUPER STORE',
        counts: {
          products: products.length,
          orders: orders.length,
          posBills: posBills.length,
          udharCustomers: udharCustomers.length,
          suppliers: suppliers.length,
          expenses: expenses.length,
        },
        products,
        orders,
        posBills,
        udharCustomers,
        suppliers,
        expenses,
      },
    };
  } catch {
    return { valid: false, error: 'Unable to parse JSON content from this Drive file.' };
  }
}
