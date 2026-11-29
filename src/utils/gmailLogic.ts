import { Lang, Order, Product } from '../types/store';
import { STORE_INFO } from '../data/storeConfig';

export interface GmailHeader {
  name: string;
  value: string;
}

export interface GmailMessagePart {
  partId?: string;
  mimeType?: string;
  filename?: string;
  headers?: GmailHeader[];
  body?: {
    size?: number;
    data?: string;
  };
  parts?: GmailMessagePart[];
}

export interface RawGmailMessage {
  id: string;
  threadId?: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: GmailMessagePart;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  labelIds: string[];
  isUnread: boolean;
  isStarred: boolean;
  bodyText: string;
}

export interface ComposeEmailPayload {
  to: string;
  subject: string;
  body: string;
  replyToMessageId?: string;
}

/**
 * UTF-8 safe Base64URL encoder (works in both Browser and Node.js test environments).
 */
export function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * UTF-8 safe Base64URL decoder for Gmail API message body parts.
 */
export function decodeBase64Url(base64Url: string): string {
  if (!base64Url) return '';
  const normalized = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);

  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  return Buffer.from(padded, 'base64').toString('utf-8');
}

/**
 * RFC 2047 UTF-8 Base64 encoding for non-ASCII email headers (Bengali text, ₹ symbol, etc.).
 */
export function encodeMimeHeader(value: string): string {
  const clean = String(value || '').replace(/[\r\n]+/g, ' ').trim();
  if (/^[\x20-\x7E]*$/.test(clean)) {
    return clean;
  }
  const bytes = new TextEncoder().encode(clean);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return `=?UTF-8?B?${b64}?=`;
}

/**
 * Validates a recipient email address (prevents header injection via CR/LF as well).
 */
export function validateEmailRecipient(email: string): boolean {
  const trimmed = String(email || '').trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

/**
 * Builds a Base64URL-encoded RFC 2822 UTF-8 email ready for Gmail API `messages/send` or `drafts`.
 */
export function buildRfc2822RawEmail(payload: ComposeEmailPayload): string {
  const safeTo = String(payload.to || '').replace(/[\r\n]+/g, '').trim();
  const encodedSubject = encodeMimeHeader(payload.subject || '(No Subject)');
  const lines = [
    `To: ${safeTo}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
  ];
  if (payload.replyToMessageId) {
    const safeMsgId = payload.replyToMessageId.replace(/[\r\n]+/g, '').trim();
    if (safeMsgId) {
      lines.push(`In-Reply-To: ${safeMsgId}`);
      lines.push(`References: ${safeMsgId}`);
    }
  }
  lines.push('', String(payload.body || ''));
  return encodeBase64Url(lines.join('\r\n'));
}

export function extractGmailHeader(headers: GmailHeader[] | undefined, name: string): string {
  if (!Array.isArray(headers)) return '';
  const target = name.toLowerCase();
  const found = headers.find((h) => h.name.toLowerCase() === target);
  return found?.value?.trim() || '';
}

function stripHtmlTagsToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Recursively extracts safe plain text from a Gmail MIME payload (never returns executable HTML).
 */
export function extractGmailBodyText(payload?: GmailMessagePart): string {
  if (!payload) return '';

  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data).trim();
  }

  if (Array.isArray(payload.parts) && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data).trim();
      }
    }
    for (const part of payload.parts) {
      const nested = extractGmailBodyText(part);
      if (nested) return nested;
    }
  }

  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return stripHtmlTagsToText(decodeBase64Url(payload.body.data));
  }

  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data).trim();
  }

  return '';
}

export function parseGmailMessageSummary(raw: RawGmailMessage): GmailMessageSummary {
  const headers = raw.payload?.headers;
  const labelIds = Array.isArray(raw.labelIds) ? raw.labelIds : [];
  const bodyText = extractGmailBodyText(raw.payload);

  return {
    id: raw.id,
    threadId: raw.threadId || raw.id,
    subject: extractGmailHeader(headers, 'Subject') || '(No Subject)',
    from: extractGmailHeader(headers, 'From') || 'Unknown Sender',
    to: extractGmailHeader(headers, 'To') || '',
    date: extractGmailHeader(headers, 'Date') || '',
    snippet: raw.snippet || '',
    labelIds,
    isUnread: labelIds.includes('UNREAD'),
    isStarred: labelIds.includes('STARRED'),
    bodyText,
  };
}

/**
 * Extracts bare email address from a "Display Name <user@example.com>" header string.
 */
export function extractEmailAddress(headerValue: string): string {
  const match = String(headerValue || '').match(/<([^>]+)>/);
  if (match && match[1]) return match[1].trim();
  return String(headerValue || '').trim();
}

/**
 * Generates a ready-to-send Store Daily Summary email for the owner/accountant.
 */
export function buildDailyStoreSummaryEmailTemplate(input: {
  dateStr: string;
  totalRevenue: number;
  onlineOrdersCount: number;
  posBillsCount: number;
  pendingOrdersCount: number;
  totalUdharDue: number;
  lowStockCount: number;
  lang: Lang;
}): ComposeEmailPayload {
  if (input.lang === 'bn') {
    return {
      to: STORE_INFO.email,
      subject: `${STORE_INFO.name} — দৈনিক রিপোর্ট (${input.dateStr})`,
      body: [
        `${STORE_INFO.name} (${STORE_INFO.location})`,
        `তারিখ: ${input.dateStr}`,
        '----------------------------------------',
        `মোট বিক্রি: ₹${input.totalRevenue.toFixed(2)}`,
        `অনলাইন অর্ডার: ${input.onlineOrdersCount} (পেন্ডিং: ${input.pendingOrdersCount})`,
        `অফলাইন POS বিল: ${input.posBillsCount}`,
        `মোট বাজার বাকি (উধার খাতা): ₹${input.totalUdharDue.toFixed(2)}`,
        `কম স্টকের পণ্য: ${input.lowStockCount} টি`,
        '----------------------------------------',
        `যোগাযোগ: ${STORE_INFO.phoneFormatted} | UPI: ${STORE_INFO.upiId}`,
      ].join('\n'),
    };
  }

  return {
    to: STORE_INFO.email,
    subject: `${STORE_INFO.name} — Daily Store Report (${input.dateStr})`,
    body: [
      `${STORE_INFO.name} (${STORE_INFO.location})`,
      `Date: ${input.dateStr}`,
      '----------------------------------------',
      `Total Revenue: ₹${input.totalRevenue.toFixed(2)}`,
      `Online Orders: ${input.onlineOrdersCount} (Pending: ${input.pendingOrdersCount})`,
      `Offline POS Bills: ${input.posBillsCount}`,
      `Total Market Due (Udhar Khata): ₹${input.totalUdharDue.toFixed(2)}`,
      `Low Stock Products: ${input.lowStockCount}`,
      '----------------------------------------',
      `Phone: ${STORE_INFO.phoneFormatted} | Official UPI: ${STORE_INFO.upiId}`,
    ].join('\n'),
  };
}

/**
 * Generates a clean Order Bill / Invoice email template from a store order.
 */
export function buildOrderReceiptEmailTemplate(
  order: Order,
  recipientEmail: string,
  lang: Lang
): ComposeEmailPayload {
  const itemLines = order.items.map(
    (item) =>
      `- ${lang === 'bn' ? item.nameBn : item.nameEn} x ${item.quantity} = ₹${(
        item.unitPrice * item.quantity
      ).toFixed(2)}`
  );

  const tipLine =
    (order.riderTip || 0) > 0
      ? `${lang === 'bn' ? 'ডেলিভারি রাইডার টিপ' : 'Delivery Rider Tip'}: ₹${(
          order.riderTip || 0
        ).toFixed(2)}`
      : null;

  return {
    to: recipientEmail || STORE_INFO.email,
    subject:
      lang === 'bn'
        ? `${STORE_INFO.name} — অর্ডার বিল ${order.orderCode}`
        : `${STORE_INFO.name} — Order Invoice ${order.orderCode}`,
    body: [
      `${STORE_INFO.name}`,
      `${STORE_INFO.location} | Ph: ${STORE_INFO.phoneFormatted}`,
      '========================================',
      `Order ID: ${order.orderCode}`,
      `Customer: ${order.customerName} (${order.customerPhone})`,
      `Address: ${order.address}`,
      `Status: ${order.status} | Payment: ${order.paymentMethod}`,
      '----------------------------------------',
      ...itemLines,
      '----------------------------------------',
      `Subtotal: ₹${order.subtotal.toFixed(2)}`,
      `Delivery Charge: ₹${order.deliveryCharge.toFixed(2)}`,
      ...(tipLine ? [tipLine] : []),
      `Grand Total: ₹${order.total.toFixed(2)}`,
      '========================================',
      `Official UPI ID: ${STORE_INFO.upiId}`,
      'Estimated Delivery: 30–60 Minutes within 5 km of Jathigram.',
      'Thank you for shopping with SHAJAHAN MINI SUPER STORE!',
    ].join('\n'),
  };
}

/**
 * Generates a Supplier Restock Request email listing all low-stock products.
 */
export function buildSupplierRestockEmailTemplate(
  lowStockProducts: Product[],
  recipientEmail: string,
  lang: Lang
): ComposeEmailPayload {
  const lines =
    lowStockProducts.length > 0
      ? lowStockProducts.map(
          (p) =>
            `- [${p.sku}] ${p.nameEn} (${p.unit}) — Current Stock: ${p.stock} (Threshold: ${p.lowStockThreshold})`
        )
      : ['- (All items currently above low-stock threshold)'];

  return {
    to: recipientEmail || '',
    subject:
      lang === 'bn'
        ? `${STORE_INFO.name} — স্টক রিস্টক অর্ডার অনুরোধ`
        : `${STORE_INFO.name} — Low-Stock Restock Inquiry`,
    body: [
      `Hello,`,
      ``,
      `We would like to request wholesale pricing and delivery availability for the following low-stock items at ${STORE_INFO.name} (${STORE_INFO.location}):`,
      ``,
      ...lines,
      ``,
      `Please reply with your updated wholesale rate and expected delivery date.`,
      ``,
      `Regards,`,
      `${STORE_INFO.name}`,
      `Phone / WhatsApp: ${STORE_INFO.phoneFormatted}`,
      `Email: ${STORE_INFO.email}`,
    ].join('\n'),
  };
}
