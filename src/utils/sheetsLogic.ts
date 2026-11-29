import {
  ExpenseEntry,
  Order,
  PosBill,
  Product,
  UdharCustomer,
} from '../types/store';
import { formatPosPaymentLabel } from './posAnalyticsLogic';

export type SheetSyncDataset = 'products' | 'orders' | 'udhar' | 'expenses';

export interface SheetTabMeta {
  sheetId: number;
  title: string;
  index: number;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SpreadsheetDetails {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTabMeta[];
}

export interface ParsedImportedProductRow {
  sku: string;
  nameEn: string;
  nameBn: string;
  category: string;
  unit: string;
  mrp: number;
  salePrice: number;
  purchaseCost: number;
  wholesalePrice: number;
  stock: number;
  expiryDate: string;
}

/**
 * Quote a Google Sheets tab title safely for A1 notation (handles spaces, quotes, Bengali script).
 */
export function quoteSheetTabTitle(sheetTitle: string): string {
  const clean = String(sheetTitle || '').trim();
  const escaped = clean.replace(/'/g, "''");
  return `'${escaped}'`;
}

/**
 * Build a safe A1 range string without ever hardcoding "Sheet1".
 */
export function buildSheetA1Range(sheetTitle: string, cellRange = 'A1:Z200'): string {
  return `${quoteSheetTabTitle(sheetTitle)}!${cellRange}`;
}

export function buildProductsSheetRows(products: Product[]): (string | number)[][] {
  const headers = [
    'SKU',
    'Product Name (EN)',
    'Product Name (BN)',
    'Category',
    'Unit',
    'MRP (INR)',
    'Sale Price (INR)',
    'Purchase Cost (INR)',
    'Wholesale Price (INR)',
    'Stock Qty',
    'Batch No',
    'Expiry Date',
  ];
  const rows = products.map((p) => [
    p.sku,
    p.nameEn,
    p.nameBn,
    p.category,
    p.unit,
    p.mrp,
    p.salePrice,
    p.purchaseCost,
    p.wholesalePrice,
    p.stock,
    p.batchNo,
    p.expiryDate,
  ]);
  return [headers, ...rows];
}

export function buildOrdersAndSalesSheetRows(
  orders: Order[],
  posBills: PosBill[]
): (string | number)[][] {
  const headers = [
    'Source',
    'Order / Bill Code',
    'Customer Name',
    'Phone',
    'Payment Method',
    'Status',
    'Items Count',
    'Delivery Charge (INR)',
    'Rider Tip (INR)',
    'Total (INR)',
    'Date / Time',
  ];

  const orderRows = orders.map((o) => [
    'Online',
    o.orderCode,
    o.customerName,
    o.customerPhone,
    o.paymentMethod,
    o.status,
    o.items.length,
    o.deliveryCharge,
    o.riderTip || 0,
    o.total,
    o.createdAt,
  ]);

  const posRows = posBills.map((b) => [
    'POS',
    b.billNo,
    b.customerName,
    b.customerPhone || '',
    formatPosPaymentLabel(b, 'en'),
    b.synced ? 'Synced' : 'Offline',
    b.items.length,
    0,
    0,
    b.total,
    b.createdAt,
  ]);

  return [headers, ...orderRows, ...posRows];
}

export function buildUdharSheetRows(udharAccounts: UdharCustomer[]): (string | number)[][] {
  const headers = [
    'Customer Name',
    'Mobile Number',
    'Village / Address',
    'Opening Due (INR)',
    'Current Due (INR)',
    'Transactions Count',
    'Last Updated',
  ];

  const rows = udharAccounts.map((c) => [
    c.name,
    c.phone,
    c.village || '',
    c.openingDue,
    c.currentDue,
    c.transactions.length,
    c.updatedAt,
  ]);

  return [headers, ...rows];
}

export function buildExpensesSheetRows(expenses: ExpenseEntry[]): (string | number)[][] {
  const headers = ['Date', 'Category', 'Description', 'Amount (INR)'];
  const rows = expenses.map((e) => [e.date, e.category, e.title, e.amount]);
  return [headers, ...rows];
}

export function buildDatasetSheetRows(
  dataset: SheetSyncDataset,
  data: {
    products: Product[];
    orders: Order[];
    posBills: PosBill[];
    udharAccounts: UdharCustomer[];
    expenses: ExpenseEntry[];
  }
): (string | number)[][] {
  switch (dataset) {
    case 'products':
      return buildProductsSheetRows(data.products);
    case 'orders':
      return buildOrdersAndSalesSheetRows(data.orders, data.posBills);
    case 'udhar':
      return buildUdharSheetRows(data.udharAccounts);
    case 'expenses':
      return buildExpensesSheetRows(data.expenses);
  }
}

export function buildMasterLedgerTitle(dateStr: string = new Date().toISOString().slice(0, 10)): string {
  const safeDate = String(dateStr || '').replace(/[^0-9-]/g, '') || 'ledger';
  return `SHAJAHAN MINI SUPER STORE — Store Ledger (${safeDate})`;
}

/**
 * Parse rows fetched from a Google Sheet tab into product update/import candidates.
 * Matches header columns flexibly (SKU, Name, MRP, Sale Price, Stock, etc.).
 */
export function parseProductsFromSheetValues(values: string[][]): {
  validRows: ParsedImportedProductRow[];
  skippedCount: number;
} {
  if (!Array.isArray(values) || values.length < 2) {
    return { validRows: [], skippedCount: 0 };
  }

  const headerRow = values[0].map((h) => String(h || '').trim().toLowerCase());
  const findCol = (patterns: RegExp[]): number =>
    headerRow.findIndex((h) => patterns.some((p) => p.test(h)));

  const skuIdx = findCol([/^sku$/, /barcode/, /code/]);
  const nameEnIdx = findCol([/product name \(en\)/, /name \(en\)/, /^product name$/, /^name$/, /item/]);
  const nameBnIdx = findCol([/name \(bn\)/, /bengali/, /বাংলা/]);
  const catIdx = findCol([/category/]);
  const unitIdx = findCol([/unit/, /pack/]);
  const mrpIdx = findCol([/^mrp/]);
  const saleIdx = findCol([/sale price/, /^price/, /selling/]);
  const costIdx = findCol([/purchase cost/, /^cost/]);
  const wholesaleIdx = findCol([/wholesale/]);
  const stockIdx = findCol([/stock/, /qty/, /quantity/]);
  const expiryIdx = findCol([/expiry/]);

  if (nameEnIdx === -1 && skuIdx === -1) {
    return { validRows: [], skippedCount: values.length - 1 };
  }

  const parseNum = (raw: string | undefined, fallback = 0): number => {
    const cleaned = String(raw || '').replace(/[^0-9.-]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(2)) : fallback;
  };

  const validRows: ParsedImportedProductRow[] = [];
  let skippedCount = 0;

  for (let i = 1; i < values.length; i++) {
    const row = values[i] || [];
    const nameEn = nameEnIdx >= 0 ? String(row[nameEnIdx] || '').trim() : '';
    const skuRaw = skuIdx >= 0 ? String(row[skuIdx] || '').trim() : '';

    if (!nameEn && !skuRaw) {
      skippedCount += 1;
      continue;
    }

    const finalNameEn = nameEn || skuRaw;
    const finalSku = skuRaw || `SHEET-${i}`;
    const salePrice = saleIdx >= 0 ? parseNum(row[saleIdx], 0) : 0;
    const mrpRaw = mrpIdx >= 0 ? parseNum(row[mrpIdx], salePrice) : salePrice;
    const mrp = Math.max(mrpRaw, salePrice);
    const purchaseCost =
      costIdx >= 0 ? parseNum(row[costIdx], Number((salePrice * 0.82).toFixed(2))) : Number((salePrice * 0.82).toFixed(2));
    const wholesalePrice =
      wholesaleIdx >= 0
        ? parseNum(row[wholesaleIdx], Number((salePrice * 0.92).toFixed(2)))
        : Number((salePrice * 0.92).toFixed(2));

    validRows.push({
      sku: finalSku.slice(0, 40),
      nameEn: finalNameEn.slice(0, 120),
      nameBn: (nameBnIdx >= 0 ? String(row[nameBnIdx] || '').trim() : '') || finalNameEn.slice(0, 120),
      category: (catIdx >= 0 ? String(row[catIdx] || '').trim() : '') || 'Staples & Grains',
      unit: (unitIdx >= 0 ? String(row[unitIdx] || '').trim() : '') || '1 pc',
      mrp,
      salePrice,
      purchaseCost,
      wholesalePrice,
      stock: stockIdx >= 0 ? Math.round(parseNum(row[stockIdx], 0)) : 0,
      expiryDate: (expiryIdx >= 0 ? String(row[expiryIdx] || '').trim() : '') || '2027-09-30',
    });
  }

  return { validRows, skippedCount };
}
