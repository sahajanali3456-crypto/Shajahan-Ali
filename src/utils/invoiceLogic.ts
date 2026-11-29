import { STORE_INFO } from '../data/storeConfig';
import { Lang, Order, OrderStatus } from '../types/store';
import { buildUpiUri, formatINR, toBengaliDigits } from './storeLogic';

export interface CustomerInvoiceLineItem {
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface CustomerInvoiceModel {
  fileNamePdf: string;
  fileNamePng: string;
  storeName: string;
  storeNameLocal: string;
  storeAddress: string;
  storePhone: string;
  storeEmail: string;
  upiId: string;
  orderId: string;
  orderDateFormatted: string;
  orderStatusLabel: string;
  paymentMethodLabel: string;
  paymentStatusLabel: string;
  isPaid: boolean;
  showPaidStamp: boolean;
  showUpiQr: boolean;
  upiUri: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  items: CustomerInvoiceLineItem[];
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  riderTip: number;
  grandTotal: number;
  footerMessageEn: string;
  footerMessageBn: string;
}

export function sanitizeOrderCodeForFileName(orderCode: string): string {
  const cleaned = String(orderCode || 'ORDER')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || 'ORDER';
}

export function buildBillFileName(orderCode: string, ext: 'pdf' | 'png' = 'pdf'): string {
  const safeCode = sanitizeOrderCodeForFileName(orderCode);
  return `Shajahan-Bill-${safeCode}.${ext}`;
}

export function formatInvoiceOrderStatus(status: OrderStatus, lang: Lang): string {
  if (lang === 'en') return status;
  switch (status) {
    case 'Pending':
      return 'অপেক্ষমাণ (Pending)';
    case 'Confirmed':
      return 'নিশ্চিত (Confirmed)';
    case 'Packing':
      return 'প্যাকিং চলছে (Packing)';
    case 'Ready':
      return 'প্রস্তুত (Ready)';
    case 'Out for Delivery':
      return 'ডেলিভারির পথে (Out for Delivery)';
    case 'Delivered':
      return 'ডেলিভারি সম্পন্ন (Delivered)';
    case 'Cancelled':
      return 'বাতিল (Cancelled)';
    default:
      return status;
  }
}

export function formatInvoiceDate(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    const formatted = d.toLocaleString(lang === 'bn' ? 'bn-IN' : 'en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    return lang === 'bn' ? toBengaliDigits(formatted) : formatted;
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function buildCustomerInvoiceModel(order: Order, lang: Lang): CustomerInvoiceModel {
  const isPaid = order.paymentStatus === 'Paid';
  const orderCode = order.orderCode || order.id;

  const items: CustomerInvoiceLineItem[] = (order.items || []).map((item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
    return {
      name: lang === 'bn' ? item.nameBn || item.nameEn : item.nameEn || item.nameBn,
      unit: item.unit || '',
      quantity: qty,
      unitPrice,
      lineTotal: Number((qty * unitPrice).toFixed(2)),
    };
  });

  const subtotal = Number((Number(order.subtotal) || 0).toFixed(2));
  const discount = Number((Number(order.discount) || 0).toFixed(2));
  const deliveryCharge = Number((Number(order.deliveryCharge) || 0).toFixed(2));
  const riderTip = Number(Math.max(0, Number(order.riderTip) || 0).toFixed(2));
  const grandTotal = Number((Number(order.total) || 0).toFixed(2));

  return {
    fileNamePdf: buildBillFileName(orderCode, 'pdf'),
    fileNamePng: buildBillFileName(orderCode, 'png'),
    storeName: STORE_INFO.name,
    storeNameLocal: lang === 'bn' ? STORE_INFO.nameBn : STORE_INFO.name,
    storeAddress: STORE_INFO.location,
    storePhone: STORE_INFO.phone,
    storeEmail: STORE_INFO.email,
    upiId: STORE_INFO.upiId,
    orderId: orderCode,
    orderDateFormatted: formatInvoiceDate(order.createdAt, lang),
    orderStatusLabel: formatInvoiceOrderStatus(order.status, lang),
    paymentMethodLabel:
      order.paymentMethod === 'UPI'
        ? lang === 'bn'
          ? 'UPI (অনলাইন পেমেন্ট)'
          : 'UPI'
        : lang === 'bn'
          ? 'COD (ক্যাশ অন ডেলিভারি)'
          : 'COD',
    paymentStatusLabel: isPaid
      ? lang === 'bn'
        ? 'পরিশোধিত (Paid)'
        : 'Paid'
      : lang === 'bn'
        ? 'পেমেন্ট বাকি (Pending Payment)'
        : 'Pending Payment',
    isPaid,
    showPaidStamp: isPaid,
    showUpiQr: !isPaid,
    upiUri: buildUpiUri(grandTotal, orderCode),
    customerName: order.customerName || (lang === 'bn' ? 'সম্মানিত ক্রেতা' : 'Valued Customer'),
    customerPhone: order.customerPhone || '—',
    deliveryAddress: order.address || STORE_INFO.location,
    items,
    subtotal,
    discount,
    deliveryCharge,
    riderTip,
    grandTotal,
    footerMessageEn: `Thank you for shopping with ${STORE_INFO.name}!`,
    footerMessageBn: `${STORE_INFO.nameBn}-এ কেনাকাটা করার জন্য ধন্যবাদ!`,
  };
}

export function formatInvoiceAmount(amount: number, lang: Lang): string {
  const formatted = formatINR(amount);
  return lang === 'bn' ? toBengaliDigits(formatted) : formatted;
}

/**
 * Pure, zero-dependency PDF-1.4 builder that wraps a high-resolution JPEG image
 * (rendered from a 2x Canvas containing crisp Bengali/English Unicode typography,
 * vector store logo, Rupee symbols, Paid stamp, and Dynamic UPI QR code) into a
 * valid, printable PDF file with an exact byte-offset xref table.
 */
export function buildPdfFromJpegBytes(
  jpegBytes: Uint8Array,
  pixelWidth: number,
  pixelHeight: number
): Uint8Array {
  const safeW = Math.max(1, Math.round(pixelWidth));
  const safeH = Math.max(1, Math.round(pixelHeight));

  // Scale to standard A4 width (595.28 pt) while preserving exact aspect ratio so tall bills never clip
  const pageWidthPt = 595.28;
  const pageHeightPt = Number(((safeH / safeW) * pageWidthPt).toFixed(2));
  const wStr = pageWidthPt.toFixed(2);
  const hStr = pageHeightPt.toFixed(2);

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;

  const pushStr = (str: string) => {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    offset += bytes.length;
  };

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    offset += bytes.length;
  };

  const objectOffsets: number[] = [0]; // index 0 unused; objects are 1..5

  // PDF header + binary marker comment
  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // 1: Catalog
  objectOffsets.push(offset);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  objectOffsets.push(offset);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page
  objectOffsets.push(offset);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wStr} ${hStr}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // 4: Image XObject (DCTDecode = raw JPEG)
  objectOffsets.push(offset);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${safeW} /Height ${safeH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  // 5: Page Content Stream
  const contentStream = `q\n${wStr} 0 0 ${hStr} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = encoder.encode(contentStream);
  objectOffsets.push(offset);
  pushStr(`5 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`);
  pushBytes(contentBytes);
  pushStr('endstream\nendobj\n');

  // Cross-reference table
  const xrefOffset = offset;
  pushStr(`xref\n0 ${objectOffsets.length}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < objectOffsets.length; i++) {
    pushStr(`${String(objectOffsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  // Trailer
  pushStr(
    `trailer\n<< /Size ${objectOffsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  // Concatenate all chunks into a single Uint8Array
  const totalLength = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLength);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}
