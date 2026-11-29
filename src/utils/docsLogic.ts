import { Lang, Order, PosBill, Product } from '../types/store';
import { STORE_INFO } from '../data/storeConfig';
import { computeLowStockSummary } from './lowStockLogic';
import { formatINR } from './storeLogic';

export const GOOGLE_DOCS_MIME = 'application/vnd.google-apps.document';

export interface GoogleDocListItem {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface GoogleDocStructuralElement {
  startIndex?: number;
  endIndex?: number;
  paragraph?: {
    elements?: Array<{
      textRun?: {
        content?: string;
      };
    }>;
  };
  table?: {
    tableRows?: Array<{
      tableCells?: Array<{
        content?: GoogleDocStructuralElement[];
      }>;
    }>;
  };
}

export interface GoogleDocResource {
  documentId: string;
  title?: string;
  revisionId?: string;
  body?: {
    content?: GoogleDocStructuralElement[];
  };
}

export interface ParsedGoogleDocContent {
  documentId: string;
  title: string;
  plainText: string;
  wordCount: number;
  charCount: number;
  endIndex: number;
}

export interface StoreDocTemplate {
  id: string;
  title: string;
  summary: string;
  bodyText: string;
}

export function extractGoogleDocId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/document\/d\/([a-zA-Z0-9_-]{10,})/);
  if (urlMatch?.[1]) return urlMatch[1];

  const idMatch = trimmed.match(/^[a-zA-Z0-9_-]{10,}$/);
  if (idMatch) return trimmed;

  return null;
}

export function buildDocsDriveListQuery(searchQuery?: string): string {
  const base = `mimeType='${GOOGLE_DOCS_MIME}' and trashed=false`;
  const clean = (searchQuery || '').trim();
  if (!clean) return base;
  const escaped = clean.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `${base} and name contains '${escaped}'`;
}

function collectTextFromElements(elements: GoogleDocStructuralElement[] | undefined): string {
  if (!elements || elements.length === 0) return '';
  const chunks: string[] = [];

  for (const el of elements) {
    if (el.paragraph?.elements) {
      for (const pe of el.paragraph.elements) {
        if (typeof pe.textRun?.content === 'string') {
          chunks.push(pe.textRun.content);
        }
      }
    } else if (el.table?.tableRows) {
      for (const row of el.table.tableRows) {
        const cellTexts = (row.tableCells || []).map((cell) =>
          collectTextFromElements(cell.content).trim()
        );
        chunks.push(cellTexts.join(' | ') + '\n');
      }
    }
  }

  return chunks.join('');
}

export function extractPlainTextFromGoogleDoc(doc: GoogleDocResource): ParsedGoogleDocContent {
  const content = doc.body?.content || [];
  const plainText = collectTextFromElements(content).trim();
  let maxEndIndex = 1;
  for (const el of content) {
    if (typeof el.endIndex === 'number' && el.endIndex > maxEndIndex) {
      maxEndIndex = el.endIndex;
    }
  }

  const words = plainText ? plainText.split(/\s+/).filter(Boolean) : [];
  return {
    documentId: doc.documentId,
    title: doc.title || 'Untitled Document',
    plainText,
    wordCount: words.length,
    charCount: plainText.length,
    endIndex: Math.max(1, maxEndIndex),
  };
}

export function buildAppendTextBatchRequests(
  textToAppend: string,
  documentEndIndex: number
): Array<Record<string, unknown>> {
  const clean = textToAppend.trim();
  if (!clean) return [];
  const insertionIndex = Math.max(1, documentEndIndex - 1);
  const prefix = insertionIndex > 1 ? '\n\n' : '';
  return [
    {
      insertText: {
        location: { index: insertionIndex },
        text: `${prefix}${clean}\n`,
      },
    },
  ];
}

export function getStoreDocTemplates(
  context: {
    products: Product[];
    orders: Order[];
    posBills: PosBill[];
    grossRevenue: number;
    netProfit: number;
  },
  lang: Lang
): StoreDocTemplate[] {
  const todayStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const lowSummary = computeLowStockSummary(context.products);
  const activeOrders = context.orders.filter((o) => o.status !== 'Cancelled');
  const totalTips = activeOrders.reduce((s, o) => s + (Number(o.riderTip) || 0), 0);

  const lowStockLines =
    lowSummary.items.length > 0
      ? lowSummary.items
          .map(
            (item, idx) =>
              `${idx + 1}. ${item.product.nameEn} (${item.product.sku}, ${item.product.unit}) — Stock: ${item.currentStock}/${item.threshold} | Suggested Order: +${item.suggestedReorderQty} (~${formatINR(item.estimatedReorderCost)})`
          )
          .join('\n')
      : 'All products are currently above minimum stock thresholds.';

  const wholesaleLines = context.products
    .slice(0, 12)
    .map(
      (p, idx) =>
        `${idx + 1}. ${p.nameEn} (${p.unit}) — MRP ${formatINR(p.mrp)} | Retail ${formatINR(p.salePrice)} | Wholesale ${formatINR(p.wholesalePrice)} (MOQ: ${p.wholesaleMoq})`
    )
    .join('\n');

  return [
    {
      id: 'daily-closing-report',
      title:
        lang === 'bn'
          ? `${STORE_INFO.name} — দৈনিক ক্লোজিং রিপোর্ট (${todayStr})`
          : `${STORE_INFO.name} — Daily Closing Report (${todayStr})`,
      summary:
        lang === 'bn'
          ? 'আজকের মোট বিক্রি, POS বিল, রাইডার টিপস ও লো-স্টক সারসংক্ষেপ'
          : 'Daily sales totals, POS bills, rider tips, UPI ID & low-stock snapshot',
      bodyText: [
        `${STORE_INFO.name} — Daily Operations & Cash Closing Report`,
        `Date: ${todayStr}`,
        `Location: ${STORE_INFO.location} | Phone: ${STORE_INFO.phone} | UPI: ${STORE_INFO.upiId}`,
        '',
        '1. SALES & PROFIT SUMMARY',
        `- Gross Revenue: ${formatINR(context.grossRevenue)}`,
        `- Net Profit (after expenses): ${formatINR(context.netProfit)}`,
        `- Active Online Orders: ${activeOrders.length}`,
        `- POS Counter Bills Recorded: ${context.posBills.length}`,
        `- Rider Tips Tracked: ${formatINR(totalTips)}`,
        '',
        `2. ITEMS REQUIRING REORDER (${lowSummary.totalCount})`,
        lowStockLines,
        '',
        'Owner Sign-off: _______________________',
      ].join('\n'),
    },
    {
      id: 'supplier-restock-memo',
      title:
        lang === 'bn'
          ? `${STORE_INFO.name} — সাপ্লায়ার রিস্টক অর্ডার মেমো (${todayStr})`
          : `${STORE_INFO.name} — Supplier Restock Order Memo (${todayStr})`,
      summary:
        lang === 'bn'
          ? `${lowSummary.totalCount}টি কম স্টক পণ্যের প্রস্তুতকৃত পারচেজ অর্ডার ডক`
          : `Auto-generated purchase order memo for ${lowSummary.totalCount} low-stock item(s)`,
      bodyText: [
        `${STORE_INFO.name} — Supplier Purchase & Restock Request`,
        `Date: ${todayStr}`,
        `Store Address: ${STORE_INFO.location}`,
        `Contact: ${STORE_INFO.phone} | Email: ${STORE_INFO.ownerEmail}`,
        '',
        `Total Items to Reorder: ${lowSummary.totalCount}`,
        `Estimated Purchase Cost: ${formatINR(lowSummary.totalEstimatedReorderCost)}`,
        '',
        'REORDER LINE ITEMS:',
        lowStockLines,
        '',
        'Please confirm stock availability, latest batch expiry dates, and delivery schedule.',
      ].join('\n'),
    },
    {
      id: 'wholesale-rate-sheet',
      title:
        lang === 'bn'
          ? `${STORE_INFO.name} — পাইকারি মূল্য তালিকা ও শর্তাবলী (${todayStr})`
          : `${STORE_INFO.name} — Wholesale Rate Sheet & Terms (${todayStr})`,
      summary:
        lang === 'bn'
          ? 'অনুমোদিত রিটেইলারদের জন্য হোলসেল রেট ও MOQ তালিকা'
          : 'Shareable wholesale price list & minimum order quantities for local retailers',
      bodyText: [
        `${STORE_INFO.name} — Official Wholesale Rate Card`,
        `Effective Date: ${todayStr}`,
        `Store: ${STORE_INFO.location} | WhatsApp/Phone: ${STORE_INFO.phone} | UPI: ${STORE_INFO.upiId}`,
        '',
        'WHOLESALE CATALOG:',
        wholesaleLines,
        '',
        'TERMS:',
        '- Wholesale pricing applies on meeting the listed MOQ per SKU.',
        '- Instant UPI settlement or approved shop due ledger terms apply.',
      ].join('\n'),
    },
  ];
}
