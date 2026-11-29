import { DEFAULT_DELIVERY_SETTINGS, STORE_INFO } from '../data/storeConfig';
import {
  AdboardBanner,
  BankingTransaction,
  CartItem,
  DeliverySettings,
  DocumentApplication,
  DutyStatusState,
  ExpenseEntry,
  FulfillmentType,
  Order,
  PaymentMethod,
  PortalRole,
  PosBill,
  Product,
  RetailerAccount,
  StaffAccount,
  StaffPermission,
  StaffSession,
  StoreFeatureToggles,
  StorefrontPage,
  StoreReminder,
  Supplier,
  SyncQueueItem,
  TopUpOrder,
  TrainBooking,
  UdharCustomer,
  UdharTransaction,
} from '../types/store';

export interface DiscountSummary {
  savings: number;
  discountPercent: number;
  hasDiscount: boolean;
}

export function calculateDiscount(mrp: number, salePrice: number): DiscountSummary {
  const safeMrp = Math.max(0, Number(mrp) || 0);
  const safeSale = Math.max(0, Number(salePrice) || 0);
  if (safeMrp <= 0 || safeSale >= safeMrp) {
    return { savings: 0, discountPercent: 0, hasDiscount: false };
  }
  const savings = Number((safeMrp - safeSale).toFixed(2));
  const discountPercent = Math.round((savings / safeMrp) * 100);
  return { savings, discountPercent, hasDiscount: savings > 0 };
}

export function clampCartQuantity(requestedQty: number, availableStock: number): number {
  const safeStock = Math.max(0, Math.floor(availableStock));
  if (safeStock === 0) return 0;
  const safeReq = Math.floor(requestedQty);
  if (safeReq <= 0) return 0;
  return Math.min(safeReq, safeStock);
}

export function buildUpiUri(totalAmount: number, billNo: string): string {
  const formattedAmount = Math.max(0, Number(totalAmount) || 0).toFixed(2);
  const cleanBill = billNo.replace(/[^a-zA-Z0-9_-]/g, '');
  const encodedPn = encodeURIComponent(STORE_INFO.name);
  return `upi://pay?pa=${STORE_INFO.upiId}&pn=${encodedPn}&am=${formattedAmount}&cu=INR&tn=Bill-${cleanBill}`;
}

export function isStoreOpenAt(date: Date = new Date()): {
  isOpen: boolean;
  istHour: number;
  istMinute: number;
} {
  // Convert UTC time to IST (+05:30 = +330 minutes)
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60_000;
  const istDate = new Date(utcMs + 330 * 60_000);
  const istHour = istDate.getHours();
  const istMinute = istDate.getMinutes();
  const isOpen = istHour >= STORE_INFO.openHour && istHour < STORE_INFO.closeHour;
  return { isOpen, istHour, istMinute };
}

export function buildReceiptWhatsAppUrl(bill: {
  billNo: string;
  customerName?: string;
  items: { name: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  discount: number;
  deliveryCharge?: number;
  total: number;
  paymentMethod: string;
  cashAmount?: number;
  upiAmount?: number;
}): string {
  const paymentDisplay =
    bill.paymentMethod === 'CASH_UPI' &&
    typeof bill.cashAmount === 'number' &&
    typeof bill.upiAmount === 'number'
      ? `Cash ${formatINR(bill.cashAmount)} + UPI ${formatINR(bill.upiAmount)}`
      : bill.paymentMethod;

  const lines = [
    `*${STORE_INFO.name}*`,
    `${STORE_INFO.location}`,
    `Phone: ${STORE_INFO.phone} | Email: ${STORE_INFO.email}`,
    `--------------------------------`,
    `Bill No: *${bill.billNo}*`,
    bill.customerName ? `Customer: ${bill.customerName}` : '',
    `Payment: ${paymentDisplay}`,
    `--------------------------------`,
    ...bill.items.map(
      (i) => `${i.name} (${i.quantity} x ₹${i.unitPrice}) = ₹${(i.quantity * i.unitPrice).toFixed(2)}`
    ),
    `--------------------------------`,
    `Subtotal: ₹${bill.subtotal.toFixed(2)}`,
    bill.discount > 0 ? `Discount: -₹${bill.discount.toFixed(2)}` : '',
    bill.deliveryCharge && bill.deliveryCharge > 0
      ? `Delivery: ₹${bill.deliveryCharge.toFixed(2)}`
      : '',
    `*TOTAL: ₹${bill.total.toFixed(2)}*`,
    `UPI ID: ${STORE_INFO.upiId}`,
    `Thank you for shopping with us!`,
  ].filter(Boolean);

  return `${STORE_INFO.whatsappBaseUrl}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export interface FinancialSummary {
  grossRevenue: number;
  cogs: number;
  grossProfit: number;
  totalExpenses: number;
  netProfit: number;
}

export function calculateFinancialSummary(
  orders: Order[],
  posBills: PosBill[],
  expenses: ExpenseEntry[],
  topUpOrders: TopUpOrder[] = [],
  docApplications: DocumentApplication[] = [],
  trainBookings: TrainBooking[] = [],
  bankingTransactions: BankingTransaction[] = []
): FinancialSummary {
  let grossRevenue = 0;
  let cogs = 0;

  for (const order of orders) {
    if (order.status === 'Cancelled') continue;
    grossRevenue += order.total;
    for (const item of order.items) {
      cogs += item.purchaseCost * item.quantity;
    }
  }

  for (const bill of posBills) {
    grossRevenue += bill.total;
    cogs += bill.costTotal;
  }

  for (const topUp of topUpOrders) {
    if (topUp.status !== 'Completed') continue;
    grossRevenue += Number(topUp.amount) || 0;
    cogs += Number(topUp.costPrice) || 0;
  }

  for (const docApp of docApplications) {
    if (docApp.paymentStatus !== 'Paid') continue;
    grossRevenue += Math.max(0, Number(docApp.fee) || 0);
  }

  for (const booking of trainBookings) {
    if (booking.status === 'Cancelled') continue;
    if (booking.paymentStatus !== 'Paid' && booking.status !== 'Confirmed') continue;
    const fare = Math.max(0, Number(booking.actualTicketFare) || 0);
    const charge = Math.max(0, Number(booking.serviceCharge) || 0);
    grossRevenue += fare + charge;
    cogs += fare;
  }

  for (const tx of bankingTransactions) {
    if (tx.status !== 'Completed') continue;
    grossRevenue += Math.max(0, Number(tx.serviceCharge) || 0);
  }

  const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const grossProfit = Number((grossRevenue - cogs).toFixed(2));
  const netProfit = Number((grossProfit - totalExpenses).toFixed(2));

  return {
    grossRevenue: Number(grossRevenue.toFixed(2)),
    cogs: Number(cogs.toFixed(2)),
    grossProfit,
    totalExpenses: Number(totalExpenses.toFixed(2)),
    netProfit,
  };
}

export interface MoqViolation {
  productId: string;
  productName: string;
  requiredMoq: number;
  currentQty: number;
}

export function validateWholesaleMoq(
  items: CartItem[],
  products: Product[]
): { valid: boolean; violations: MoqViolation[] } {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const violations: MoqViolation[] = [];

  for (const item of items) {
    const product = productMap.get(item.productId);
    if (!product) continue;
    if (item.quantity < product.wholesaleMoq) {
      violations.push({
        productId: product.id,
        productName: product.nameEn,
        requiredMoq: product.wholesaleMoq,
        currentQty: item.quantity,
      });
    }
  }

  return { valid: violations.length === 0, violations };
}

export function isExpiringSoon(
  expiryDate: string,
  refDate: Date = new Date(),
  withinDays = 30
): { expired: boolean; expiringSoon: boolean; daysLeft: number } {
  const exp = new Date(expiryDate + 'T00:00:00Z');
  const ref = new Date(refDate.toISOString().slice(0, 10) + 'T00:00:00Z');
  const diffMs = exp.getTime() - ref.getTime();
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return {
    expired: daysLeft < 0,
    expiringSoon: daysLeft >= 0 && daysLeft <= withinDays,
    daysLeft,
  };
}

export function formatRowsToCsv(
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): string {
  const escapeCell = (val: string | number | boolean | null | undefined): string => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const headerLine = headers.map(escapeCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCell).join(','));
  return [headerLine, ...bodyLines].join('\n');
}

export function formatINR(amount: number): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function normalizeBarcode(raw: string): string {
  return String(raw || '')
    .replace(/[\r\n\t\u0000-\u001F\u007F]/g, '')
    .trim();
}

export function findProductByBarcode(rawCode: string, products: Product[]): Product | null {
  const clean = normalizeBarcode(rawCode);
  if (!clean) return null;
  const upper = clean.toUpperCase();
  const digitsOnly = /^\d+$/.test(clean) ? clean.replace(/^0+/, '') : '';

  for (const p of products) {
    const skuNorm = normalizeBarcode(p.sku).toUpperCase();
    const idNorm = normalizeBarcode(p.id).toUpperCase();
    const batchNorm = normalizeBarcode(p.batchNo).toUpperCase();

    if (skuNorm && skuNorm === upper) return p;
    if (idNorm && idNorm === upper) return p;
    if (batchNorm && batchNorm === upper) return p;

    // Handle UPC-A (12 digits) vs EAN-13 (leading zero + 12 digits) numeric equivalence
    if (digitsOnly && /^\d+$/.test(skuNorm)) {
      const skuDigits = skuNorm.replace(/^0+/, '');
      if (skuDigits && skuDigits === digitsOnly) return p;
    }
  }
  return null;
}

export function isDuplicateScanWithinCooldown(
  lastScan: { code: string; timestamp: number } | null,
  rawCode: string,
  nowMs: number,
  cooldownMs = 1500
): boolean {
  if (!lastScan) return false;
  const normalized = normalizeBarcode(rawCode).toUpperCase();
  if (!normalized) return false;
  return (
    normalizeBarcode(lastScan.code).toUpperCase() === normalized &&
    nowMs - lastScan.timestamp < cooldownMs
  );
}

export type PosBarcodeScanOutcome =
  | { status: 'empty' }
  | { status: 'not_found'; code: string }
  | { status: 'out_of_stock'; product: Product }
  | { status: 'max_stock_reached'; product: Product; maxStock: number }
  | { status: 'added'; product: Product; nextQty: number; addedQty: number; clampedToStock: boolean };

export function evaluatePosScanResult(
  rawCode: string,
  products: Product[],
  currentBillItems: { productId: string; quantity: number }[],
  qtyToAdd = 1
): PosBarcodeScanOutcome {
  const code = normalizeBarcode(rawCode);
  if (!code) return { status: 'empty' };

  const product = findProductByBarcode(code, products);
  if (!product) return { status: 'not_found', code };

  if (product.stock <= 0) {
    return { status: 'out_of_stock', product };
  }

  const existing = currentBillItems.find((i) => i.productId === product.id);
  const currentQty = existing ? existing.quantity : 0;
  if (currentQty >= product.stock) {
    return { status: 'max_stock_reached', product, maxStock: product.stock };
  }

  const safeDelta = Math.max(1, Math.floor(Number(qtyToAdd) || 1));
  const nextQty = Math.min(product.stock, currentQty + safeDelta);
  const addedQty = nextQty - currentQty;
  const clampedToStock = currentQty + safeDelta > product.stock;

  return {
    status: 'added',
    product,
    nextQty,
    addedQty,
    clampedToStock,
  };
}

/**
 * Selects the best rear/environment camera index from MediaDeviceInfo list so
 * mobile POS cashiers immediately scan with the back camera instead of selfie cam.
 */
export function selectPreferredRearCameraIndex(devices: { label?: string }[]): number {
  if (!devices || devices.length <= 1) return 0;

  const rearRegex = /\b(back|rear|environment|world|main|wide)\b/i;
  const frontRegex = /\b(front|user|selfie|facetime|integrated)\b/i;

  const exactRearIdx = devices.findIndex((d) => {
    const label = d.label || '';
    return rearRegex.test(label) && !frontRegex.test(label);
  });
  if (exactRearIdx >= 0) return exactRearIdx;

  // If camera 0 is explicitly front-facing, prefer any other camera
  if (frontRegex.test(devices[0]?.label || '')) {
    const nonFrontIdx = devices.findIndex((d) => !frontRegex.test(d.label || ''));
    if (nonFrontIdx >= 0) return nonFrontIdx;
  }

  return 0;
}

/**
 * Offline quick lookup against cached IndexedDB products for manual barcode/SKU
 * fallback when camera access is unavailable or a barcode label is damaged.
 */
export function matchOfflineCatalogQuickSearch(
  query: string,
  products: Product[],
  limit = 5
): Product[] {
  const clean = normalizeBarcode(query).toLowerCase();
  if (!clean) return [];

  const scored: { product: Product; score: number }[] = [];
  for (const p of products) {
    const sku = normalizeBarcode(p.sku).toLowerCase();
    const batch = normalizeBarcode(p.batchNo).toLowerCase();
    const nameEn = p.nameEn.toLowerCase();
    const nameBn = p.nameBn.toLowerCase();
    const brand = p.brand.toLowerCase();

    let score = 0;
    if (sku === clean || batch === clean) score = 100;
    else if (sku.startsWith(clean) || batch.startsWith(clean)) score = 80;
    else if (sku.includes(clean)) score = 60;
    else if (nameEn.startsWith(clean) || nameBn.startsWith(clean)) score = 50;
    else if (nameEn.includes(clean) || nameBn.includes(clean) || brand.includes(clean)) score = 30;

    if (score > 0) {
      scored.push({ product: p, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || b.product.stock - a.product.stock)
    .slice(0, Math.max(1, limit))
    .map((entry) => entry.product);
}

export interface DailyRevenuePoint {
  dateKey: string; // YYYY-MM-DD in IST
  label: string; // e.g. "23 Nov"
  posRevenue: number;
  onlineRevenue: number;
  totalRevenue: number;
  grossProfit: number;
  orderCount: number;
}

export interface DailyRevenueTrendSummary {
  points: DailyRevenuePoint[];
  periodTotal: number;
  posTotal: number;
  onlineTotal: number;
  periodProfit: number;
  dailyAverage: number;
  peakDay: DailyRevenuePoint | null;
  activeDays: number;
  percentChange: number | null;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toIstDateKey(isoOrDate: string | Date): string {
  const date = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return '';
  // Shift UTC ms by +05:30 (330 mins) and read UTC calendar components
  const ist = new Date(date.getTime() + 330 * 60_000);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateKeyLabel(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const monthIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  const day = Number(parts[2]);
  return `${day} ${SHORT_MONTHS[monthIdx]}`;
}

export function buildDailyRevenueSeries(
  orders: Order[],
  posBills: PosBill[],
  days = 7,
  refDate: Date = new Date(),
  topUpOrders: TopUpOrder[] = [],
  docApplications: DocumentApplication[] = [],
  trainBookings: TrainBooking[] = []
): DailyRevenueTrendSummary {
  const safeDays = Math.max(1, Math.min(90, Math.floor(days)));
  const refIstMs = refDate.getTime() + 330 * 60_000;
  const refIstMidnightUtc = Date.UTC(
    new Date(refIstMs).getUTCFullYear(),
    new Date(refIstMs).getUTCMonth(),
    new Date(refIstMs).getUTCDate()
  );

  // Build ordered buckets for the current window [today-(days-1) .. today]
  const bucketMap = new Map<string, DailyRevenuePoint>();
  const currentKeys: string[] = [];
  for (let offset = safeDays - 1; offset >= 0; offset--) {
    const dayDate = new Date(refIstMidnightUtc - offset * 24 * 60 * 60 * 1000);
    const key = `${dayDate.getUTCFullYear()}-${String(dayDate.getUTCMonth() + 1).padStart(
      2,
      '0'
    )}-${String(dayDate.getUTCDate()).padStart(2, '0')}`;
    currentKeys.push(key);
    bucketMap.set(key, {
      dateKey: key,
      label: formatDateKeyLabel(key),
      posRevenue: 0,
      onlineRevenue: 0,
      totalRevenue: 0,
      grossProfit: 0,
      orderCount: 0,
    });
  }

  // Track previous N-day window for period-over-period growth comparison
  const prevKeys = new Set<string>();
  for (let offset = safeDays * 2 - 1; offset >= safeDays; offset--) {
    const dayDate = new Date(refIstMidnightUtc - offset * 24 * 60 * 60 * 1000);
    const key = `${dayDate.getUTCFullYear()}-${String(dayDate.getUTCMonth() + 1).padStart(
      2,
      '0'
    )}-${String(dayDate.getUTCDate()).padStart(2, '0')}`;
    prevKeys.add(key);
  }

  let prevPeriodRevenue = 0;

  for (const order of orders) {
    if (order.status === 'Cancelled') continue;
    const key = toIstDateKey(order.createdAt);
    if (!key) continue;
    const orderTotal = Number(order.total) || 0;
    const orderCogs = order.items.reduce(
      (sum, item) => sum + (Number(item.purchaseCost) || 0) * (Number(item.quantity) || 0),
      0
    );

    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.onlineRevenue = Number((bucket.onlineRevenue + orderTotal).toFixed(2));
      bucket.totalRevenue = Number((bucket.totalRevenue + orderTotal).toFixed(2));
      bucket.grossProfit = Number((bucket.grossProfit + (orderTotal - orderCogs)).toFixed(2));
      bucket.orderCount += 1;
    } else if (prevKeys.has(key)) {
      prevPeriodRevenue += orderTotal;
    }
  }

  for (const bill of posBills) {
    const key = toIstDateKey(bill.createdAt);
    if (!key) continue;
    const billTotal = Number(bill.total) || 0;
    const billCogs = Number(bill.costTotal) || 0;

    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.posRevenue = Number((bucket.posRevenue + billTotal).toFixed(2));
      bucket.totalRevenue = Number((bucket.totalRevenue + billTotal).toFixed(2));
      bucket.grossProfit = Number((bucket.grossProfit + (billTotal - billCogs)).toFixed(2));
      bucket.orderCount += 1;
    } else if (prevKeys.has(key)) {
      prevPeriodRevenue += billTotal;
    }
  }

  for (const topUp of topUpOrders) {
    if (topUp.status !== 'Completed') continue;
    const key = toIstDateKey(topUp.updatedAt || topUp.createdAt);
    if (!key) continue;
    const topUpAmt = Number(topUp.amount) || 0;
    const topUpProfit = Number(topUp.profit ?? topUpAmt - (Number(topUp.costPrice) || 0)) || 0;

    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.onlineRevenue = Number((bucket.onlineRevenue + topUpAmt).toFixed(2));
      bucket.totalRevenue = Number((bucket.totalRevenue + topUpAmt).toFixed(2));
      bucket.grossProfit = Number((bucket.grossProfit + topUpProfit).toFixed(2));
      bucket.orderCount += 1;
    } else if (prevKeys.has(key)) {
      prevPeriodRevenue += topUpAmt;
    }
  }

  for (const docApp of docApplications) {
    if (docApp.paymentStatus !== 'Paid') continue;
    const key = toIstDateKey(docApp.updatedAt || docApp.createdAt);
    if (!key) continue;
    const feeAmt = Math.max(0, Number(docApp.fee) || 0);

    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.onlineRevenue = Number((bucket.onlineRevenue + feeAmt).toFixed(2));
      bucket.totalRevenue = Number((bucket.totalRevenue + feeAmt).toFixed(2));
      bucket.grossProfit = Number((bucket.grossProfit + feeAmt).toFixed(2));
      bucket.orderCount += 1;
    } else if (prevKeys.has(key)) {
      prevPeriodRevenue += feeAmt;
    }
  }

  for (const booking of trainBookings) {
    if (booking.status === 'Cancelled') continue;
    if (booking.paymentStatus !== 'Paid' && booking.status !== 'Confirmed') continue;
    const key = toIstDateKey(booking.updatedAt || booking.createdAt);
    if (!key) continue;
    const fare = Math.max(0, Number(booking.actualTicketFare) || 0);
    const charge = Math.max(0, Number(booking.serviceCharge) || 0);
    const totalCollected = fare + charge;

    const bucket = bucketMap.get(key);
    if (bucket) {
      bucket.onlineRevenue = Number((bucket.onlineRevenue + totalCollected).toFixed(2));
      bucket.totalRevenue = Number((bucket.totalRevenue + totalCollected).toFixed(2));
      bucket.grossProfit = Number((bucket.grossProfit + charge).toFixed(2));
      bucket.orderCount += 1;
    } else if (prevKeys.has(key)) {
      prevPeriodRevenue += totalCollected;
    }
  }

  const points = currentKeys.map((k) => bucketMap.get(k)!);
  let periodTotal = 0;
  let posTotal = 0;
  let onlineTotal = 0;
  let periodProfit = 0;
  let activeDays = 0;
  let peakDay: DailyRevenuePoint | null = null;

  for (const pt of points) {
    periodTotal += pt.totalRevenue;
    posTotal += pt.posRevenue;
    onlineTotal += pt.onlineRevenue;
    periodProfit += pt.grossProfit;
    if (pt.totalRevenue > 0) {
      activeDays += 1;
      if (!peakDay || pt.totalRevenue > peakDay.totalRevenue) {
        peakDay = pt;
      }
    }
  }

  periodTotal = Number(periodTotal.toFixed(2));
  posTotal = Number(posTotal.toFixed(2));
  onlineTotal = Number(onlineTotal.toFixed(2));
  periodProfit = Number(periodProfit.toFixed(2));
  const dailyAverage = Number((periodTotal / safeDays).toFixed(2));
  const percentChange =
    prevPeriodRevenue > 0
      ? Number((((periodTotal - prevPeriodRevenue) / prevPeriodRevenue) * 100).toFixed(1))
      : null;

  return {
    points,
    periodTotal,
    posTotal,
    onlineTotal,
    periodProfit,
    dailyAverage,
    peakDay,
    activeDays,
    percentChange,
  };
}

export interface TopOfferHighlight {
  maxDiscountPercent: number;
  maxSavings: number;
  discountedCount: number;
}

export function getTopOfferHighlight(products: Product[]): TopOfferHighlight {
  let maxDiscountPercent = 0;
  let maxSavings = 0;
  let discountedCount = 0;

  for (const p of products) {
    const d = calculateDiscount(p.mrp, p.salePrice);
    if (d.hasDiscount) {
      discountedCount += 1;
      if (d.discountPercent > maxDiscountPercent) {
        maxDiscountPercent = d.discountPercent;
      }
      if (d.savings > maxSavings) {
        maxSavings = d.savings;
      }
    }
  }

  return { maxDiscountPercent, maxSavings, discountedCount };
}

export function getHomeDiscountedProducts(products: Product[], limit = 8): Product[] {
  return products
    .filter((p) => calculateDiscount(p.mrp, p.salePrice).hasDiscount)
    .sort((a, b) => {
      if (a.isFlashSale !== b.isFlashSale) return Number(b.isFlashSale) - Number(a.isFlashSale);
      return (
        calculateDiscount(b.mrp, b.salePrice).discountPercent -
        calculateDiscount(a.mrp, a.salePrice).discountPercent
      );
    })
    .slice(0, limit);
}

export interface DiscountedProductEntry {
  product: Product;
  discount: DiscountSummary;
}

export interface DiscountCatalogSummary {
  items: DiscountedProductEntry[];
  topDiscountPercent: number;
  activeDealsCount: number;
  flashSaleCount: number;
  combinedSavings: number;
}

export function getDiscountCatalogSummary(products: Product[]): DiscountCatalogSummary {
  const items: DiscountedProductEntry[] = products
    .map((product) => ({ product, discount: calculateDiscount(product.mrp, product.salePrice) }))
    .filter((entry) => entry.discount.hasDiscount)
    .sort((a, b) => {
      if (a.product.isFlashSale !== b.product.isFlashSale) {
        return Number(b.product.isFlashSale) - Number(a.product.isFlashSale);
      }
      return b.discount.discountPercent - a.discount.discountPercent;
    });

  let topDiscountPercent = 0;
  let combinedSavings = 0;
  let flashSaleCount = 0;

  for (const entry of items) {
    if (entry.discount.discountPercent > topDiscountPercent) {
      topDiscountPercent = entry.discount.discountPercent;
    }
    combinedSavings += entry.discount.savings;
    if (entry.product.isFlashSale) flashSaleCount += 1;
  }

  return {
    items,
    topDiscountPercent,
    activeDealsCount: items.length,
    flashSaleCount,
    combinedSavings: Number(combinedSavings.toFixed(2)),
  };
}

export function getActiveAdboardBanners(banners: AdboardBanner[]): AdboardBanner[] {
  return [...banners]
    .filter((b) => b.active)
    .sort((a, b) => a.priority - b.priority || b.updatedAt.localeCompare(a.updatedAt));
}

export function getNextSlideIndex(currentIndex: number, total: number, delta: number): number {
  if (total <= 0) return 0;
  return (((currentIndex + delta) % total) + total) % total;
}

export function validateAdboardBannerInput(input: {
  titleBn?: string;
  titleEn?: string;
  subtitleBn?: string;
  subtitleEn?: string;
  badgeBn?: string;
  badgeEn?: string;
}): { valid: boolean; error?: string } {
  const titleBn = (input.titleBn || '').trim();
  const titleEn = (input.titleEn || '').trim();
  if (!titleBn && !titleEn) {
    return { valid: false, error: 'Please enter a banner title in Bengali or English.' };
  }
  if (titleBn.length > 140 || titleEn.length > 140) {
    return { valid: false, error: 'Banner title must be 140 characters or fewer.' };
  }
  const subtitleBn = (input.subtitleBn || '').trim();
  const subtitleEn = (input.subtitleEn || '').trim();
  if (subtitleBn.length > 260 || subtitleEn.length > 260) {
    return { valid: false, error: 'Banner subtitle must be 260 characters or fewer.' };
  }
  const badgeBn = (input.badgeBn || '').trim();
  const badgeEn = (input.badgeEn || '').trim();
  if (badgeBn.length > 60 || badgeEn.length > 60) {
    return { valid: false, error: 'Badge text must be 60 characters or fewer.' };
  }
  return { valid: true };
}

// ============================================================================
// Security, Staff PIN Auth, Session Epoch & Feature Toggle Pure Helpers
// ============================================================================

export function validatePinFormat(pin: string): boolean {
  return /^\d{4}$/.test(String(pin || '').trim());
}

/**
 * Deterministic salted hash for offline 4-digit Staff PIN verification
 * (avoids storing raw plaintext PINs in IndexedDB / localStorage).
 */
export function hashPin(pin: string): string {
  const clean = String(pin || '').trim();
  const salted = `SMS-JATHIGRAM-V2::${clean}::${clean.split('').reverse().join('')}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < salted.length; i++) {
    const c = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `pin_v2_${part1}${part2}`;
}

export function verifyPin(pin: string, expectedHash: string): boolean {
  if (!validatePinFormat(pin) || !expectedHash) return false;
  return hashPin(pin) === expectedHash;
}

export type StaffPinAuthResult =
  | { ok: true; account: StaffAccount }
  | { ok: false; reason: 'invalid_format' | 'not_found' | 'disabled' };

export function authenticateStaffPin(
  rawPin: string,
  accounts: StaffAccount[]
): StaffPinAuthResult {
  const clean = String(rawPin || '').trim();
  if (!validatePinFormat(clean)) {
    return { ok: false, reason: 'invalid_format' };
  }
  const targetHash = hashPin(clean);
  const matched = accounts.find((acc) => acc.pinHash === targetHash);
  if (!matched) {
    return { ok: false, reason: 'not_found' };
  }
  if (!matched.enabled) {
    return { ok: false, reason: 'disabled' };
  }
  return { ok: true, account: matched };
}

export function getDefaultPermissionsForRole(
  role: Exclude<PortalRole, 'retailer'>
): StaffPermission[] {
  switch (role) {
    case 'admin':
      return ['pos', 'stock', 'orders', 'picker', 'delivery', 'reports'];
    case 'pos':
      return ['pos'];
    case 'stock':
      return ['stock'];
    case 'picker':
      return ['picker', 'orders'];
    case 'delivery':
      return ['delivery', 'orders'];
  }
}

export function getAllowedPortalRolesForSession(session: StaffSession | null): PortalRole[] {
  if (!session) return [];
  if (session.isOwner || session.role === 'admin') {
    return ['pos', 'admin', 'stock', 'picker', 'delivery', 'retailer'];
  }
  if (session.role === 'retailer') {
    return ['retailer'];
  }
  const roles = new Set<PortalRole>([session.role]);
  const perms = session.permissions || [];
  if (perms.includes('pos')) roles.add('pos');
  if (perms.includes('stock')) roles.add('stock');
  if (perms.includes('picker')) roles.add('picker');
  if (perms.includes('delivery')) roles.add('delivery');
  return Array.from(roles);
}

/**
 * Checks whether an active staff session has been revoked by Owner's
 * "Force Logout All Staff Sessions" action (incrementing sessionEpoch).
 * Owner sessions remain active; all non-owner staff sessions with an older epoch expire.
 */
export function isSessionInvalidated(
  session: StaffSession | null,
  currentEpoch: number
): boolean {
  if (!session) return false;
  if (session.isOwner) return false;
  const sessionEpoch = session.sessionEpoch ?? 0;
  return sessionEpoch < currentEpoch;
}

export function filterVisibleStorefrontProducts(
  products: Product[],
  toggles: StoreFeatureToggles
): Product[] {
  if (toggles.showSampleProducts) return products;
  return products.filter((p) => !p.isSample);
}

export function getAvailableCheckoutOptions(toggles: StoreFeatureToggles): {
  fulfillmentMethods: FulfillmentType[];
  paymentMethods: PaymentMethod[];
  canCheckoutAsGuest: boolean;
} {
  const fulfillmentMethods: FulfillmentType[] = [];
  if (toggles.homeDelivery) fulfillmentMethods.push('delivery');

  const paymentMethods: PaymentMethod[] = [];
  if (toggles.onlineUpiPayment) paymentMethods.push('UPI');
  if (toggles.cashOnDelivery) paymentMethods.push('COD');

  return {
    fulfillmentMethods,
    paymentMethods,
    canCheckoutAsGuest: toggles.guestCheckout,
  };
}

export function createDefaultStaffAccounts(nowIso: string = new Date().toISOString()): StaffAccount[] {
  return [
    {
      id: 'staff-owner',
      name: 'Sahajan Ali (Owner)',
      role: 'admin',
      pinHash: hashPin('1234'),
      enabled: true,
      isOwner: true,
      permissions: ['pos', 'stock', 'orders', 'picker', 'delivery', 'reports'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'staff-cashier',
      name: 'Counter Cashier',
      role: 'pos',
      pinHash: hashPin('2222'),
      enabled: true,
      permissions: ['pos'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'staff-stock',
      name: 'Stock Supervisor',
      role: 'stock',
      pinHash: hashPin('6666'),
      enabled: true,
      permissions: ['stock'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'staff-picker',
      name: 'Raju Picker',
      phone: '9832114501',
      role: 'picker',
      pinHash: hashPin('3333'),
      enabled: true,
      permissions: ['picker', 'orders'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'staff-picker-2',
      name: 'Suman Picker',
      phone: '9734226710',
      role: 'picker',
      pinHash: hashPin('3344'),
      enabled: true,
      permissions: ['picker', 'orders'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'staff-delivery',
      name: 'Imran Delivery',
      phone: '9647551208',
      role: 'delivery',
      pinHash: hashPin('4444'),
      enabled: true,
      permissions: ['delivery', 'orders'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'staff-delivery-2',
      name: 'Bappa Delivery',
      phone: '9830448912',
      role: 'delivery',
      pinHash: hashPin('4455'),
      enabled: true,
      permissions: ['delivery', 'orders'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

const VALID_FIRESTORE_COLLECTIONS = new Set<string>([
  'products',
  'orders',
  'posBills',
  'stockMovements',
  'expenses',
  'retailers',
  'adboardBanners',
  'udharAccounts',
  'storeReminders',
  'storeNotes',
  'dutyStatus',
  'storeSettings',
  'riderLocations',
  'topUpGames',
  'topUpOrders',
  'commissionEntries',
  'commissionPayouts',
  'commissionPayoutRequests',
  'documentServices',
  'documentApplications',
  'trainBookings',
  'bankingTransactions',
  'productCategories',
]);

const SAMPLE_ORDER_IDS = new Set<string>(['ord-1001', 'ord-1002', 'ord-1003']);
const SAMPLE_TOPUP_ORDER_IDS = new Set<string>(['topup-2000', 'topup-2001']);
const SAMPLE_DOC_APP_IDS = new Set<string>(['docapp-sample-1', 'docapp-sample-2']);
const SAMPLE_TRAIN_BOOKING_IDS = new Set<string>(['train-sample-1', 'train-sample-2']);
const SAMPLE_BANKING_TX_IDS = new Set<string>(['bnk-sample-1', 'bnk-sample-2', 'bnk-sample-3']);

/**
 * Evaluates whether a queued offline mutation can be pushed to Firestore right now
 * under the current auth state without violating firestore.rules.
 *
 * - Verified Store Owner (`isOwnerAuthed === true`) can sync any valid collection.
 * - Unauthenticated / non-owner clients can ONLY create brand-new `'Pending'` orders,
 *   `'Pending Verification'` UPI top-up orders, `'Pending'` commission payout requests,
 *   `'Submitted'` document applications, `'Requested'` train bookings, or
 *   `'Pending'` customer banking requests.
 */
export function canSyncQueueItemToFirestore(
  item: Pick<SyncQueueItem, 'collectionName' | 'docId' | 'payload' | 'operation'>,
  isOwnerAuthed: boolean,
  currentUserUid?: string | null
): { allowed: boolean; createOnly: boolean; obsolete?: boolean } {
  if (!VALID_FIRESTORE_COLLECTIONS.has(String(item.collectionName))) {
    return { allowed: false, createOnly: false, obsolete: true };
  }

  if (isOwnerAuthed) {
    return { allowed: true, createOnly: false };
  }

  if (item.collectionName === 'trainBookings') {
    if (item.operation === 'write' || SAMPLE_TRAIN_BOOKING_IDS.has(item.docId)) {
      return { allowed: false, createOnly: false };
    }
    const payload = item.payload || {};
    if (
      payload.id !== item.docId ||
      payload.status !== 'Requested' ||
      payload.paymentStatus !== 'Pending' ||
      'pnrNumber' in payload ||
      'eTicketFile' in payload
    ) {
      return { allowed: false, createOnly: false };
    }
    if (payload.paymentOption === 'UPI_PREPAID') {
      if (typeof payload.utrNumber !== 'string' || !/^[0-9]{12}$/.test(payload.utrNumber)) {
        return { allowed: false, createOnly: false };
      }
    }
    if ('ownerUid' in payload && payload.ownerUid !== undefined && payload.ownerUid !== null) {
      if (!currentUserUid || payload.ownerUid !== currentUserUid) {
        return { allowed: false, createOnly: false };
      }
    }
    return { allowed: true, createOnly: true };
  }

  if (item.collectionName === 'bankingTransactions') {
    if (item.operation === 'write' || SAMPLE_BANKING_TX_IDS.has(item.docId)) {
      return { allowed: false, createOnly: false };
    }
    const payload = item.payload || {};
    if (
      payload.id !== item.docId ||
      payload.source !== 'customer_request' ||
      payload.status !== 'Pending' ||
      ('rrnNumber' in payload && payload.rrnNumber !== '' && payload.rrnNumber !== undefined)
    ) {
      return { allowed: false, createOnly: false };
    }
    if ('ownerUid' in payload && payload.ownerUid !== undefined && payload.ownerUid !== null) {
      if (!currentUserUid || payload.ownerUid !== currentUserUid) {
        return { allowed: false, createOnly: false };
      }
    }
    return { allowed: true, createOnly: true };
  }

  if (item.collectionName === 'documentApplications') {
    if (item.operation === 'write' || SAMPLE_DOC_APP_IDS.has(item.docId)) {
      return { allowed: false, createOnly: false };
    }
    const payload = item.payload || {};
    if (
      payload.id !== item.docId ||
      payload.status !== 'Submitted' ||
      payload.paymentStatus !== 'Pending' ||
      payload.mobileVerified !== true ||
      'liveOtpCode' in payload
    ) {
      return { allowed: false, createOnly: false };
    }
    if (payload.paymentOption === 'UPI_PREPAID') {
      if (typeof payload.utrNumber !== 'string' || !/^[0-9]{12}$/.test(payload.utrNumber)) {
        return { allowed: false, createOnly: false };
      }
    }
    if ('ownerUid' in payload && payload.ownerUid !== undefined && payload.ownerUid !== null) {
      if (!currentUserUid || payload.ownerUid !== currentUserUid) {
        return { allowed: false, createOnly: false };
      }
    }
    return { allowed: true, createOnly: true };
  }

  if (item.collectionName === 'commissionPayoutRequests') {
    if (item.operation === 'write') {
      return { allowed: false, createOnly: false };
    }
    const payload = item.payload || {};
    if (
      payload.id !== item.docId ||
      payload.status !== 'Pending' ||
      typeof payload.amount !== 'number' ||
      payload.amount <= 0
    ) {
      return { allowed: false, createOnly: false };
    }
    if (
      'beneficiaryUid' in payload &&
      payload.beneficiaryUid !== undefined &&
      payload.beneficiaryUid !== null
    ) {
      if (!currentUserUid || payload.beneficiaryUid !== currentUserUid) {
        return { allowed: false, createOnly: false };
      }
    }
    return { allowed: true, createOnly: true };
  }

  if (item.collectionName === 'topUpOrders') {
    if (item.operation === 'write' || SAMPLE_TOPUP_ORDER_IDS.has(item.docId)) {
      return { allowed: false, createOnly: false };
    }
    const payload = item.payload || {};
    if (
      payload.id !== item.docId ||
      payload.status !== 'Pending Verification' ||
      payload.paymentMethod !== 'UPI' ||
      typeof payload.utrNumber !== 'string' ||
      !/^[0-9]{12}$/.test(payload.utrNumber)
    ) {
      return { allowed: false, createOnly: false };
    }
    if ('ownerUid' in payload && payload.ownerUid !== undefined && payload.ownerUid !== null) {
      if (!currentUserUid || payload.ownerUid !== currentUserUid) {
        return { allowed: false, createOnly: false };
      }
    }
    return { allowed: true, createOnly: true };
  }

  if (item.collectionName !== 'orders') {
    return { allowed: false, createOnly: false };
  }

  if (item.operation === 'write' || SAMPLE_ORDER_IDS.has(item.docId)) {
    return { allowed: false, createOnly: false };
  }

  const payload = item.payload || {};
  if (payload.id !== item.docId || payload.status !== 'Pending') {
    return { allowed: false, createOnly: false };
  }

  if (typeof payload.itemCount === 'number' && payload.itemCount < 1) {
    return { allowed: false, createOnly: false };
  }

  if ('ownerUid' in payload && payload.ownerUid !== undefined && payload.ownerUid !== null) {
    if (!currentUserUid || payload.ownerUid !== currentUserUid) {
      return { allowed: false, createOnly: false };
    }
  }

  return { allowed: true, createOnly: true };
}

export interface SavedDeliveryAddress {
  village?: string;
  landmark?: string;
  fullAddress?: string;
}

export function getInitials(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatSavedDeliveryAddress(addr?: SavedDeliveryAddress | null): string {
  if (!addr) return '';
  const village = (addr.village || '').trim();
  const landmark = (addr.landmark || '').trim();
  const fullAddress = (addr.fullAddress || '').trim();

  const segments: string[] = [];
  if (fullAddress) segments.push(fullAddress);
  if (landmark && !fullAddress.toLowerCase().includes(landmark.toLowerCase())) {
    segments.push(`Near ${landmark}`);
  }
  if (village && !fullAddress.toLowerCase().includes(village.toLowerCase())) {
    segments.push(village);
  }
  return segments.join(', ');
}

function normalizePhoneTail(phone?: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 10) return digits;
  return digits.slice(-10);
}

export interface CustomerProfileSummary {
  matchedOrders: Order[];
  totalOrders: number;
  totalSpent: number;
  dueBalance: number;
}

export function computeCustomerProfileSummary(
  customer: { name: string; phone?: string; email?: string },
  orders: Order[],
  posBills: PosBill[] = [],
  retailers: RetailerAccount[] = []
): CustomerProfileSummary {
  const targetPhone = normalizePhoneTail(customer.phone);
  const targetName = String(customer.name || '').trim().toLowerCase();
  const targetEmail = String(customer.email || '').trim().toLowerCase();

  const matchesIdentity = (candidateName?: string, candidatePhone?: string, candidateEmail?: string): boolean => {
    const candPhone = normalizePhoneTail(candidatePhone);
    if (targetPhone.length >= 10 && candPhone.length >= 10 && targetPhone === candPhone) {
      return true;
    }
    const candEmail = String(candidateEmail || '').trim().toLowerCase();
    if (targetEmail && targetEmail.includes('@') && candEmail && targetEmail === candEmail) {
      return true;
    }
    const candName = String(candidateName || '').trim().toLowerCase();
    if (
      targetName.length >= 2 &&
      candName.length >= 2 &&
      candName !== 'walk-in customer' &&
      candName === targetName
    ) {
      return true;
    }
    return false;
  };

  const matchedOrders = orders
    .filter((o) => matchesIdentity(o.customerName, o.customerPhone))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const matchedPosBills = posBills.filter((b) =>
    matchesIdentity(b.customerName, b.customerPhone)
  );

  let totalSpent = 0;
  let dueBalance = 0;

  for (const order of matchedOrders) {
    if (order.status === 'Cancelled') continue;
    totalSpent += Number(order.total) || 0;
    if (order.status === 'Delivered' && order.paymentStatus === 'Pending') {
      dueBalance += Number(order.total) || 0;
    }
  }

  for (const bill of matchedPosBills) {
    totalSpent += Number(bill.total) || 0;
    if (bill.paymentMethod === 'DUE') {
      dueBalance += Number(bill.total) || 0;
    }
  }

  const matchedRetailer = retailers.find((r) =>
    matchesIdentity(r.ownerName, r.phone, r.email)
  );
  if (matchedRetailer && matchedRetailer.dueBalance > 0) {
    dueBalance += Number(matchedRetailer.dueBalance) || 0;
  }

  return {
    matchedOrders,
    totalOrders: matchedOrders.length,
    totalSpent: Number(totalSpent.toFixed(2)),
    dueBalance: Number(dueBalance.toFixed(2)),
  };
}

// ============================================================================
// UDHAR KHATA (বাকি খাতা) PURE LOGIC
// ============================================================================

export interface UdharSummary {
  totalMarketDue: number;
  todaysCollection: number;
  customersWithDueCount: number;
}

export function computeUdharSummary(
  accounts: UdharCustomer[],
  todayDateKey: string = toIstDateKey(new Date().toISOString())
): UdharSummary {
  let totalMarketDue = 0;
  let todaysCollection = 0;
  let customersWithDueCount = 0;

  for (const acc of accounts) {
    const due = Math.max(0, Number(acc.currentDue) || 0);
    totalMarketDue += due;
    if (due > 0) customersWithDueCount += 1;

    for (const tx of acc.transactions || []) {
      if (tx.type === 'PAYMENT' && tx.date === todayDateKey) {
        todaysCollection += Math.max(0, Number(tx.amount) || 0);
      }
    }
  }

  return {
    totalMarketDue: Number(totalMarketDue.toFixed(2)),
    todaysCollection: Number(todaysCollection.toFixed(2)),
    customersWithDueCount,
  };
}

export function applyUdharTransaction(
  customer: UdharCustomer,
  tx: UdharTransaction
): UdharCustomer {
  const safeAmount = Math.max(0, Number(tx.amount) || 0);
  const delta = tx.type === 'DUE' ? safeAmount : -safeAmount;
  const nextDue = Math.max(0, Number(((Number(customer.currentDue) || 0) + delta).toFixed(2)));
  return {
    ...customer,
    currentDue: nextDue,
    transactions: [tx, ...(customer.transactions || [])],
    updatedAt: tx.createdAt || new Date().toISOString(),
  };
}

export function buildUdharWhatsAppReminderUrl(
  customer: Pick<UdharCustomer, 'name' | 'phone' | 'currentDue'>,
  lang: 'bn' | 'en'
): string {
  const digits = String(customer.phone || '').replace(/\D/g, '');
  const phone10 = digits.length >= 10 ? digits.slice(-10) : digits;
  const amountText = formatINR(Math.max(0, Number(customer.currentDue) || 0));

  const message =
    lang === 'bn'
      ? `নমস্কার ${customer.name},\n${STORE_INFO.name} (${STORE_INFO.location}) থেকে বিনীত অনুরোধ — আপনার বাকি খাতায় বর্তমানে ${amountText} বাকি আছে।\nসুবিধামতো দোকানে অথবা আমাদের অফিসিয়াল UPI আইডি *${STORE_INFO.upiId}* -এ পরিশোধ করার জন্য অনুরোধ রইল।\nধন্যবাদ — ${STORE_INFO.name} (ফোন: ${STORE_INFO.phone})`
      : `Namaskar ${customer.name},\nPolite reminder from ${STORE_INFO.name} (${STORE_INFO.location}) — your current Udhar Khata balance is *${amountText}*.\nYou may settle it at the store or via our official UPI ID: *${STORE_INFO.upiId}*.\nThank you — ${STORE_INFO.name} (Ph: ${STORE_INFO.phone})`;

  const base = phone10.length === 10 ? `https://wa.me/91${phone10}` : STORE_INFO.whatsappBaseUrl;
  return `${base}?text=${encodeURIComponent(message)}`;
}

// ============================================================================
// SMART SHOP CALCULATOR PURE LOGIC (Safe recursive-descent, zero eval)
// ============================================================================

export function evaluateCalculatorExpression(rawExpr: string): number | null {
  const normalized = String(rawExpr || '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');

  if (!normalized || /[^0-9+\-*/.()]/.test(normalized)) return null;

  let pos = 0;

  const parseExpression = (): number => {
    let val = parseTerm();
    while (pos < normalized.length && (normalized[pos] === '+' || normalized[pos] === '-')) {
      const op = normalized[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parseFactor();
    while (pos < normalized.length && (normalized[pos] === '*' || normalized[pos] === '/')) {
      const op = normalized[pos++];
      const rhs = parseFactor();
      if (op === '/' && rhs === 0) throw new Error('DIV_ZERO');
      val = op === '*' ? val * rhs : val / rhs;
    }
    return val;
  };

  const parseFactor = (): number => {
    if (normalized[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (normalized[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    if (normalized[pos] === '(') {
      pos++;
      const val = parseExpression();
      if (normalized[pos] !== ')') throw new Error('UNMATCHED_PAREN');
      pos++;
      return val;
    }
    const start = pos;
    let dots = 0;
    while (pos < normalized.length && (/[0-9]/.test(normalized[pos]) || normalized[pos] === '.')) {
      if (normalized[pos] === '.') dots++;
      if (dots > 1) throw new Error('INVALID_NUM');
      pos++;
    }
    if (start === pos) throw new Error('EXPECTED_NUM');
    const num = Number(normalized.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('NON_FINITE');
    return num;
  };

  try {
    const result = parseExpression();
    if (pos !== normalized.length || !Number.isFinite(result)) return null;
    return Number(result.toFixed(4));
  } catch {
    return null;
  }
}

export function calculateProfitMargin(costPrice: number, sellingPrice: number): {
  profit: number;
  marginPercent: number;
  markupPercent: number;
} {
  const cost = Math.max(0, Number(costPrice) || 0);
  const sell = Math.max(0, Number(sellingPrice) || 0);
  const profit = Number((sell - cost).toFixed(2));
  const marginPercent = sell > 0 ? Number(((profit / sell) * 100).toFixed(2)) : 0;
  const markupPercent = cost > 0 ? Number(((profit / cost) * 100).toFixed(2)) : 0;
  return { profit, marginPercent, markupPercent };
}

export function calculateDiscountPrice(mrp: number, discountPercent: number): {
  discountAmount: number;
  finalPrice: number;
} {
  const safeMrp = Math.max(0, Number(mrp) || 0);
  const safePct = Math.max(0, Math.min(100, Number(discountPercent) || 0));
  const discountAmount = Number(((safeMrp * safePct) / 100).toFixed(2));
  const finalPrice = Number((safeMrp - discountAmount).toFixed(2));
  return { discountAmount, finalPrice };
}

export function calculateGstBreakdown(
  amount: number,
  gstPercent: number,
  mode: 'add' | 'remove' = 'add'
): {
  baseAmount: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  totalAmount: number;
} {
  const safeAmt = Math.max(0, Number(amount) || 0);
  const rate = Math.max(0, Number(gstPercent) || 0);
  if (mode === 'add') {
    const gstAmount = Number(((safeAmt * rate) / 100).toFixed(2));
    const totalAmount = Number((safeAmt + gstAmount).toFixed(2));
    const half = Number((gstAmount / 2).toFixed(2));
    return { baseAmount: Number(safeAmt.toFixed(2)), gstAmount, cgst: half, sgst: half, totalAmount };
  }
  const baseAmount = Number((safeAmt / (1 + rate / 100)).toFixed(2));
  const gstAmount = Number((safeAmt - baseAmount).toFixed(2));
  const half = Number((gstAmount / 2).toFixed(2));
  return { baseAmount, gstAmount, cgst: half, sgst: half, totalAmount: Number(safeAmt.toFixed(2)) };
}

// ============================================================================
// STORE CALENDAR AGGREGATOR PURE LOGIC
// ============================================================================

export interface StoreCalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  subtitle?: string;
  category: 'expiry' | 'supplier' | 'custom';
  amount?: number;
  completed?: boolean;
  reminderId?: string;
}

export function buildStoreCalendarEvents(
  products: Product[],
  suppliers: Supplier[],
  reminders: StoreReminder[],
  fallbackTodayDateKey: string = toIstDateKey(new Date().toISOString())
): StoreCalendarEvent[] {
  const events: StoreCalendarEvent[] = [];

  for (const prod of products) {
    if (prod.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(prod.expiryDate)) {
      events.push({
        id: `exp-${prod.id}`,
        date: prod.expiryDate,
        title: `Expiry: ${prod.nameEn}`,
        subtitle: `Batch ${prod.batchNo} · Stock ${prod.stock}`,
        category: 'expiry',
      });
    }
  }

  for (const sup of suppliers) {
    if (sup.balanceDue > 0) {
      events.push({
        id: `sup-due-${sup.id}`,
        date: fallbackTodayDateKey,
        title: `Supplier Due: ${sup.name}`,
        subtitle: `${sup.category} · Ph ${sup.phone}`,
        category: 'supplier',
        amount: sup.balanceDue,
      });
    }
  }

  for (const rem of reminders) {
    if (rem.date && /^\d{4}-\d{2}-\d{2}$/.test(rem.date)) {
      events.push({
        id: `rem-${rem.id}`,
        date: rem.date,
        title: rem.title,
        subtitle: rem.note || undefined,
        category: rem.category,
        amount: rem.amount,
        completed: rem.completed,
        reminderId: rem.id,
      });
    }
  }

  return events.sort((a, b) => a.date.localeCompare(b.date));
}

// ============================================================================
// CROSS-DEVICE FIRESTORE ORDER SYNCING & UNREAD VISIBILITY HELPERS
// ============================================================================

export interface MinimalFirebaseConfig {
  projectId?: string;
  apiKey?: string;
  appId?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
}

const PLACEHOLDER_TOKENS = ['remixed-project-id', 'your_project_id', 'your_api_key', 'your_app_id', 'placeholder', 'example', 'demo-project'];

export function isValidFirebaseConfig(cfg: MinimalFirebaseConfig | null | undefined): boolean {
  if (!cfg || typeof cfg !== 'object') return false;
  const projectId = String(cfg.projectId || '').trim();
  const apiKey = String(cfg.apiKey || '').trim();
  const appId = String(cfg.appId || '').trim();
  if (projectId.length < 3 || apiKey.length < 10 || appId.length < 5) return false;
  const combined = `${projectId} ${apiKey} ${appId}`.toLowerCase();
  for (const token of PLACEHOLDER_TOKENS) {
    if (combined.includes(token)) return false;
  }
  return true;
}

export function buildFirestoreOrderPayload(
  order: Order,
  ownerUid?: string | null
): Record<string, unknown> {
  const safeId = String(order.id || `ord-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || `ord-${Date.now()}`;
  const safeOrderCode = String(order.orderCode || 'ORD-0000').trim().slice(0, 40) || 'ORD-0000';
  const safeName = String(order.customerName || 'Customer').trim().slice(0, 120) || 'Customer';
  const rawPhone = String(order.customerPhone || '').trim().slice(0, 20);
  const safePhone = rawPhone.length >= 6 ? rawPhone : '000000';
  const safeAddress = String(order.address || '').trim().slice(0, 300);
  const safeNotes = String(order.notes || '').trim().slice(0, 400);
  const safePicker = String(order.assignedPicker || 'Store Picker').trim().slice(0, 80);
  const safeDelivery = String(order.assignedDelivery || 'Store Delivery').trim().slice(0, 80);

  const sanitizedItems = (Array.isArray(order.items) ? order.items : []).slice(0, 100).map((item) => ({
    productId: String(item.productId || '').slice(0, 128),
    nameEn: String(item.nameEn || 'Item').slice(0, 160),
    nameBn: String(item.nameBn || item.nameEn || 'Item').slice(0, 160),
    unit: String(item.unit || '1 pc').slice(0, 40),
    quantity: Math.max(1, Number(item.quantity) || 1),
    unitPrice: Math.max(0, Number(item.unitPrice) || 0),
    purchaseCost: Math.max(0, Number(item.purchaseCost) || 0),
    picked: Boolean(item.picked),
    unavailable: Boolean(item.unavailable),
  }));

  const payload: Record<string, unknown> = {
    id: safeId,
    orderCode: safeOrderCode,
    customerName: safeName,
    customerPhone: safePhone,
    address: safeAddress,
    fulfillmentType: order.fulfillmentType === 'pickup' ? 'pickup' : 'delivery',
    paymentMethod: order.paymentMethod === 'UPI' ? 'UPI' : 'COD',
    paymentStatus: order.paymentStatus === 'Paid' ? 'Paid' : 'Pending',
    status: order.status || 'Pending',
    orderType: order.orderType === 'wholesale' ? 'wholesale' : 'retail',
    subtotal: Math.max(0, Number(order.subtotal) || 0),
    deliveryCharge: Math.max(0, Number(order.deliveryCharge) || 0),
    discount: Math.max(0, Number(order.discount) || 0),
    riderTip: Math.min(10000, Math.max(0, Number(order.riderTip) || 0)),
    total: Math.max(0, Number(order.total) || 0),
    itemCount: Math.max(1, sanitizedItems.length),
    notes: safeNotes,
    assignedPicker: safePicker,
    assignedDelivery: safeDelivery,
    createdAt: String(order.createdAt || new Date().toISOString()).slice(0, 64),
    updatedAt: String(order.updatedAt || new Date().toISOString()).slice(0, 64),
  };

  if (sanitizedItems.length >= 1) {
    payload.items = sanitizedItems;
  }

  if (order.referralCode && order.referralCode.trim().length > 0) {
    payload.referralCode = order.referralCode.trim().toUpperCase().slice(0, 40);
  }

  const resolvedUid = ownerUid || order.ownerUid;
  if (resolvedUid && typeof resolvedUid === 'string' && resolvedUid.trim().length > 0) {
    payload.ownerUid = resolvedUid.trim().slice(0, 128);
  }

  return payload;
}

export function mapFirestoreDocToOrder(docData: Record<string, unknown>): Order | null {
  const id = typeof docData.id === 'string' ? docData.id.trim() : '';
  const orderCode = typeof docData.orderCode === 'string' ? docData.orderCode.trim() : '';
  if (!id || !orderCode) return null;

  const rawItems = Array.isArray(docData.items) ? docData.items : [];
  const items = rawItems
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .map((item) => ({
      productId: String(item.productId || ''),
      nameEn: String(item.nameEn || 'Item'),
      nameBn: String(item.nameBn || item.nameEn || 'Item'),
      unit: String(item.unit || ''),
      quantity: Math.max(1, Number(item.quantity) || 1),
      unitPrice: Math.max(0, Number(item.unitPrice) || 0),
      purchaseCost: Math.max(0, Number(item.purchaseCost) || 0),
      picked: Boolean(item.picked),
      unavailable: Boolean(item.unavailable),
    }));

  const nowIso = new Date().toISOString();
  const statusVal = String(docData.status || 'Pending');
  const validStatuses: Order['status'][] = [
    'Pending',
    'Confirmed',
    'Packing',
    'Ready',
    'Out for Delivery',
    'Delivered',
    'Cancelled',
  ];
  const status = (validStatuses.includes(statusVal as Order['status'])
    ? statusVal
    : 'Pending') as Order['status'];

  return {
    id,
    orderCode,
    customerName: String(docData.customerName || 'Customer'),
    customerPhone: String(docData.customerPhone || ''),
    address: String(docData.address || ''),
    fulfillmentType: docData.fulfillmentType === 'pickup' ? 'pickup' : 'delivery',
    paymentMethod: docData.paymentMethod === 'UPI' ? 'UPI' : 'COD',
    paymentStatus: docData.paymentStatus === 'Paid' ? 'Paid' : 'Pending',
    status,
    orderType: docData.orderType === 'wholesale' ? 'wholesale' : 'retail',
    items,
    subtotal: Number(docData.subtotal) || 0,
    deliveryCharge: Number(docData.deliveryCharge) || 0,
    discount: Number(docData.discount) || 0,
    riderTip: Math.max(0, Number(docData.riderTip) || 0),
    total: Number(docData.total) || 0,
    notes: String(docData.notes || ''),
    assignedPicker: typeof docData.assignedPicker === 'string' ? docData.assignedPicker : 'Raju Picker',
    assignedDelivery: typeof docData.assignedDelivery === 'string' ? docData.assignedDelivery : 'Imran Delivery',
    referralCode:
      typeof docData.referralCode === 'string' && docData.referralCode.trim()
        ? docData.referralCode.trim().toUpperCase()
        : undefined,
    ownerUid: typeof docData.ownerUid === 'string' ? docData.ownerUid : undefined,
    createdAt: typeof docData.createdAt === 'string' ? docData.createdAt : nowIso,
    updatedAt: typeof docData.updatedAt === 'string' ? docData.updatedAt : nowIso,
    synced: true,
  };
}

export function sortOrdersPendingFirst(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => {
    const aPending = a.status === 'Pending' ? 0 : 1;
    const bPending = b.status === 'Pending' ? 0 : 1;
    if (aPending !== bPending) return aPending - bPending;
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
}

export function mergeRemoteOrdersWithLocal(
  localOrders: Order[],
  remoteOrders: Order[]
): { merged: Order[]; newlyArrived: Order[] } {
  const byId = new Map<string, Order>();
  for (const local of localOrders) {
    byId.set(local.id, local);
  }

  const newlyArrived: Order[] = [];

  for (const remote of remoteOrders) {
    const existing = byId.get(remote.id);
    if (!existing) {
      newlyArrived.push({ ...remote, synced: true });
      byId.set(remote.id, { ...remote, synced: true });
      continue;
    }

    const remoteTime = String(remote.updatedAt || remote.createdAt || '');
    const localTime = String(existing.updatedAt || existing.createdAt || '');
    if (existing.synced || remoteTime >= localTime) {
      byId.set(remote.id, {
        ...remote,
        items: remote.items.length > 0 ? remote.items : existing.items,
        synced: true,
      });
    }
  }

  return {
    merged: sortOrdersPendingFirst(Array.from(byId.values())),
    newlyArrived,
  };
}

export function getUnreadPendingOrderIds(orders: Order[], seenOrderIds: Iterable<string>): string[] {
  const seenSet = new Set(seenOrderIds);
  return orders
    .filter((o) => o.status === 'Pending' && !SAMPLE_ORDER_IDS.has(o.id) && !seenSet.has(o.id))
    .map((o) => o.id);
}

export function countUnreadPendingOrders(orders: Order[], seenOrderIds: Iterable<string>): number {
  return getUnreadPendingOrderIds(orders, seenOrderIds).length;
}

// ============================================================================
// ORDER ALERTS, HIGH PENDING ALARM (> 5) & PICKER / DELIVERY DUTY PURE LOGIC
// ============================================================================

export const HIGH_PENDING_ORDER_THRESHOLD = 5;

export function countPendingOrders(orders: Order[]): number {
  return orders.filter((o) => o.status === 'Pending').length;
}

export function countPickerAssignedOrders(orders: Order[]): number {
  return orders.filter(
    (o) => o.status === 'Pending' || o.status === 'Confirmed' || o.status === 'Packing'
  ).length;
}

export function countDeliveryActiveOrders(orders: Order[]): number {
  return orders.filter(
    (o) =>
      o.fulfillmentType === 'delivery' &&
      (o.status === 'Ready' || o.status === 'Out for Delivery')
  ).length;
}

export function normalizeDutyStatus(raw: unknown): DutyStatusState {
  const now = new Date().toISOString();
  if (!raw || typeof raw !== 'object') {
    return {
      id: 'store',
      pickerActive: true,
      deliveryActive: true,
      updatedAt: now,
    };
  }
  const rec = raw as Record<string, unknown>;
  return {
    id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : 'store',
    pickerActive: typeof rec.pickerActive === 'boolean' ? rec.pickerActive : true,
    deliveryActive: typeof rec.deliveryActive === 'boolean' ? rec.deliveryActive : true,
    updatedBy: typeof rec.updatedBy === 'string' ? rec.updatedBy.slice(0, 120) : undefined,
    updatedAt: typeof rec.updatedAt === 'string' && rec.updatedAt ? rec.updatedAt : now,
  };
}

export function shouldPlayNewOrderSound(params: {
  page: StorefrontPage;
  activePortalRole: PortalRole;
  pickerDutyOn: boolean;
  deliveryDutyOn: boolean;
}): boolean {
  if (params.page === 'portal' && params.activePortalRole === 'picker' && !params.pickerDutyOn) {
    return false;
  }
  if (params.page === 'portal' && params.activePortalRole === 'delivery' && !params.deliveryDutyOn) {
    return false;
  }
  return true;
}

export interface HighPendingAlarmEvaluation {
  isHighPending: boolean;
  showBanner: boolean;
  playSound: boolean;
  pausedByDutyOff: boolean;
}

export function shouldTriggerHighPendingAlarm(params: {
  pendingCount: number;
  isMuted: boolean;
  page: StorefrontPage;
  activePortalRole: PortalRole;
  pickerDutyOn: boolean;
  deliveryDutyOn: boolean;
}): HighPendingAlarmEvaluation {
  const isHighPending = params.pendingCount > HIGH_PENDING_ORDER_THRESHOLD;
  const onMonitoredPortal =
    params.page === 'portal' &&
    (params.activePortalRole === 'admin' ||
      params.activePortalRole === 'picker' ||
      params.activePortalRole === 'delivery');

  const pausedByDutyOff =
    params.page === 'portal' &&
    ((params.activePortalRole === 'picker' && !params.pickerDutyOn) ||
      (params.activePortalRole === 'delivery' && !params.deliveryDutyOn));

  const showBanner = isHighPending && onMonitoredPortal;
  const playSound = showBanner && !params.isMuted && !pausedByDutyOff;

  return {
    isHighPending,
    showBanner,
    playSound,
    pausedByDutyOff,
  };
}

export function resolveTargetPortalRoleAfterLogin(
  requestedRole: PortalRole | null,
  session: StaffSession | null
): PortalRole {
  const allowed = getAllowedPortalRolesForSession(session);
  if (requestedRole && allowed.includes(requestedRole)) {
    return requestedRole;
  }
  if (session && allowed.includes(session.role)) {
    return session.role;
  }
  return allowed[0] || 'pos';
}

// ============================================================================
// DELIVERY AREA (5 KM RADIUS), HAVERSINE GPS DISTANCE & DELIVERY TIME HELPERS
// ============================================================================

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

export function formatRadiusLabel(radiusKm: number, lang: 'bn' | 'en'): string {
  const rounded = Number.isInteger(radiusKm) ? String(radiusKm) : String(Number(radiusKm.toFixed(1)));
  return lang === 'bn' ? toBengaliDigits(rounded) : rounded;
}

export function formatDeliveryTimeLabel(settings: DeliverySettings, lang: 'bn' | 'en'): string {
  if (lang === 'bn') {
    const bn = (settings.estimatedDeliveryTimeBn || '').trim();
    if (bn) return bn;
    return toBengaliDigits(settings.estimatedDeliveryTimeEn || DEFAULT_DELIVERY_SETTINGS.estimatedDeliveryTimeBn);
  }
  return (settings.estimatedDeliveryTimeEn || DEFAULT_DELIVERY_SETTINGS.estimatedDeliveryTimeEn).trim();
}

export function buildDeliveryPromiseText(settings: DeliverySettings, lang: 'bn' | 'en'): string {
  const r = formatRadiusLabel(settings.deliveryRadiusKm, lang);
  const eta = formatDeliveryTimeLabel(settings, lang);
  if (lang === 'bn') {
    return `জঠিগ্রামের ${r} কিমি এলাকার মধ্যে ${eta}ে দ্রুত হোম ডেলিভারি`;
  }
  return `Fast Home Delivery within ${r} km of Jathigram in ${eta}`;
}

export function normalizeDeliverySettings(raw: unknown): DeliverySettings {
  const now = new Date().toISOString();
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_DELIVERY_SETTINGS, updatedAt: now };
  }
  const rec = raw as Record<string, unknown>;
  const radius = Number(rec.deliveryRadiusKm);
  const lat = Number(rec.storeLat);
  const lng = Number(rec.storeLng);
  const timeEn =
    typeof rec.estimatedDeliveryTimeEn === 'string' && rec.estimatedDeliveryTimeEn.trim()
      ? rec.estimatedDeliveryTimeEn.trim().slice(0, 80)
      : DEFAULT_DELIVERY_SETTINGS.estimatedDeliveryTimeEn;
  const timeBn =
    typeof rec.estimatedDeliveryTimeBn === 'string' && rec.estimatedDeliveryTimeBn.trim()
      ? rec.estimatedDeliveryTimeBn.trim().slice(0, 80)
      : DEFAULT_DELIVERY_SETTINGS.estimatedDeliveryTimeBn;

  return {
    id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim().slice(0, 128) : 'delivery',
    deliveryRadiusKm:
      Number.isFinite(radius) && radius >= 0.5 && radius <= 100
        ? Number(radius.toFixed(2))
        : DEFAULT_DELIVERY_SETTINGS.deliveryRadiusKm,
    estimatedDeliveryTimeEn: timeEn,
    estimatedDeliveryTimeBn: timeBn,
    storeLat:
      Number.isFinite(lat) && lat >= -90 && lat <= 90
        ? Number(lat.toFixed(6))
        : DEFAULT_DELIVERY_SETTINGS.storeLat,
    storeLng:
      Number.isFinite(lng) && lng >= -180 && lng <= 180
        ? Number(lng.toFixed(6))
        : DEFAULT_DELIVERY_SETTINGS.storeLng,
    updatedBy: typeof rec.updatedBy === 'string' ? rec.updatedBy.slice(0, 120) : undefined,
    updatedAt: typeof rec.updatedAt === 'string' && rec.updatedAt ? rec.updatedAt.slice(0, 64) : now,
  };
}

export function validateDeliverySettingsInput(input: {
  deliveryRadiusKm: number | string;
  estimatedDeliveryTimeEn: string;
  estimatedDeliveryTimeBn?: string;
  storeLat: number | string;
  storeLng: number | string;
  updatedBy?: string;
}): { valid: boolean; error?: string; normalized?: DeliverySettings } {
  const radius = Number(input.deliveryRadiusKm);
  if (!Number.isFinite(radius) || radius < 0.5 || radius > 100) {
    return { valid: false, error: 'Delivery radius must be between 0.5 km and 100 km.' };
  }

  const timeEn = String(input.estimatedDeliveryTimeEn || '').trim();
  if (!timeEn || timeEn.length > 80) {
    return { valid: false, error: 'Please enter a valid estimated delivery time (1–80 characters).' };
  }

  const rawBn = String(input.estimatedDeliveryTimeBn || '').trim();
  const timeBn = (
    rawBn ||
    toBengaliDigits(timeEn)
      .replace(/minutes?/gi, 'মিনিট')
      .replace(/mins?/gi, 'মিনিট')
      .replace(/hours?/gi, 'ঘণ্টা')
      .replace(/hrs?/gi, 'ঘণ্টা')
  ).slice(0, 80);

  const lat = Number(input.storeLat);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    return { valid: false, error: 'Store latitude must be between -90 and 90.' };
  }

  const lng = Number(input.storeLng);
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { valid: false, error: 'Store longitude must be between -180 and 180.' };
  }

  return {
    valid: true,
    normalized: {
      id: 'delivery',
      deliveryRadiusKm: Number(radius.toFixed(2)),
      estimatedDeliveryTimeEn: timeEn.slice(0, 80),
      estimatedDeliveryTimeBn: timeBn || DEFAULT_DELIVERY_SETTINGS.estimatedDeliveryTimeBn,
      storeLat: Number(lat.toFixed(6)),
      storeLng: Number(lng.toFixed(6)),
      updatedBy: input.updatedBy ? input.updatedBy.trim().slice(0, 120) : undefined,
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Great-circle distance between two GPS coordinates in kilometers using the Haversine formula.
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const EARTH_RADIUS_KM = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

export interface DeliveryDistanceResult {
  distanceKm: number;
  withinRadius: boolean;
  radiusKm: number;
}

export function evaluateDeliveryDistance(
  userLat: number,
  userLng: number,
  settings: Pick<DeliverySettings, 'storeLat' | 'storeLng' | 'deliveryRadiusKm'>
): DeliveryDistanceResult {
  const distanceKm = calculateHaversineDistanceKm(
    userLat,
    userLng,
    settings.storeLat,
    settings.storeLng
  );
  const radiusKm = Number(settings.deliveryRadiusKm) || DEFAULT_DELIVERY_SETTINGS.deliveryRadiusKm;
  return {
    distanceKm,
    withinRadius: distanceKm <= radiusKm,
    radiusKm,
  };
}




