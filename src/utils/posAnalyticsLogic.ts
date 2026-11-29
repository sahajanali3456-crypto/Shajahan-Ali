import {
  DocumentApplication,
  Lang,
  Order,
  PosBill,
  PosPaymentMethod,
  TopUpOrder,
  TrainBooking,
} from '../types/store';
import { buildDailyRevenueSeries, DailyRevenuePoint, formatINR } from './storeLogic';

export interface PosDailySalesPoint extends DailyRevenuePoint {
  posBillsCount: number;
  onlineOrdersCount: number;
  avgTicket: number;
}

export interface PosSalesDashboardSummary {
  points: PosDailySalesPoint[];
  todaySales: number;
  periodTotal: number;
  posTotal: number;
  onlineTotal: number;
  dailyAverage: number;
  totalTransactions: number;
  peakDay: PosDailySalesPoint | null;
  percentChange: number | null;
  paymentSplit: {
    cash: number;
    upi: number;
    due: number;
  };
}

export interface SplitPaymentValidation {
  valid: boolean;
  reason?: 'invalid_number' | 'negative' | 'mismatch';
  cashAmount: number;
  upiAmount: number;
}

export interface PaymentCollectionSummary {
  cashCollected: number;
  upiCollected: number;
  dueTotal: number;
  posCashCollected: number;
  posUpiCollected: number;
  onlineCashCollected: number;
  onlineUpiCollected: number;
  topUpUpiCollected: number;
  docCashCollected: number;
  docUpiCollected: number;
  ticketCashCollected: number;
  ticketUpiCollected: number;
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Given a Grand Total and an edited split field ('cash' or 'upi'), computes the
 * linked complement so Cash + UPI = Grand Total. Preserves exact raw inputs if
 * invalid/negative so the caller can display clear inline validation feedback.
 */
export function calculateSplitPaymentAmounts(
  grandTotal: number,
  editedField: 'cash' | 'upi',
  rawValue: number
): { cashAmount: number; upiAmount: number } {
  const safeTotal = Math.max(0, roundCurrency(Number(grandTotal) || 0));
  const safeEdited = roundCurrency(Number(rawValue));
  if (!Number.isFinite(safeEdited)) {
    return editedField === 'cash'
      ? { cashAmount: 0, upiAmount: safeTotal }
      : { cashAmount: safeTotal, upiAmount: 0 };
  }
  const complement = roundCurrency(safeTotal - safeEdited);
  return editedField === 'cash'
    ? { cashAmount: safeEdited, upiAmount: complement }
    : { cashAmount: complement, upiAmount: safeEdited };
}

/**
 * Validates that Cash >= 0, UPI >= 0, and Cash + UPI == Grand Total (within ₹0.01).
 */
export function validateSplitPayment(
  grandTotal: number,
  cashAmount: number,
  upiAmount: number
): SplitPaymentValidation {
  const total = Math.max(0, roundCurrency(Number(grandTotal) || 0));
  const cash = Number(cashAmount);
  const upi = Number(upiAmount);

  if (!Number.isFinite(cash) || !Number.isFinite(upi)) {
    return { valid: false, reason: 'invalid_number', cashAmount: 0, upiAmount: 0 };
  }

  const roundedCash = roundCurrency(cash);
  const roundedUpi = roundCurrency(upi);

  if (roundedCash < 0 || roundedUpi < 0) {
    return {
      valid: false,
      reason: 'negative',
      cashAmount: roundedCash,
      upiAmount: roundedUpi,
    };
  }

  if (Math.abs(roundCurrency(roundedCash + roundedUpi) - total) > 0.01) {
    return {
      valid: false,
      reason: 'mismatch',
      cashAmount: roundedCash,
      upiAmount: roundedUpi,
    };
  }

  return {
    valid: true,
    cashAmount: roundedCash,
    upiAmount: roundedUpi,
  };
}

/**
 * Resolves exact Cash, UPI, and Due amounts for any POS bill (including CASH_UPI split).
 */
export function resolvePosBillPaymentAmounts(
  bill: Pick<PosBill, 'paymentMethod' | 'total' | 'cashAmount' | 'upiAmount'>
): { cash: number; upi: number; due: number } {
  const total = Math.max(0, roundCurrency(Number(bill.total) || 0));

  if (bill.paymentMethod === 'CASH') {
    return { cash: total, upi: 0, due: 0 };
  }
  if (bill.paymentMethod === 'UPI') {
    return { cash: 0, upi: total, due: 0 };
  }
  if (bill.paymentMethod === 'DUE') {
    return { cash: 0, upi: 0, due: total };
  }

  // CASH_UPI split payment
  const hasCash = typeof bill.cashAmount === 'number' && Number.isFinite(bill.cashAmount) && bill.cashAmount >= 0;
  const hasUpi = typeof bill.upiAmount === 'number' && Number.isFinite(bill.upiAmount) && bill.upiAmount >= 0;

  if (hasCash && hasUpi) {
    return {
      cash: roundCurrency(bill.cashAmount!),
      upi: roundCurrency(bill.upiAmount!),
      due: 0,
    };
  }
  if (hasCash) {
    const cash = Math.min(total, roundCurrency(bill.cashAmount!));
    return { cash, upi: roundCurrency(Math.max(0, total - cash)), due: 0 };
  }
  if (hasUpi) {
    const upi = Math.min(total, roundCurrency(bill.upiAmount!));
    return { cash: roundCurrency(Math.max(0, total - upi)), upi, due: 0 };
  }
  return { cash: total, upi: 0, due: 0 };
}

/**
 * Formats a POS bill's payment method label in English or Bengali, showing the
 * full split breakdown for CASH_UPI bills (e.g., "Cash ₹100 + UPI ₹192").
 */
export function formatPosPaymentLabel(
  bill: Pick<PosBill, 'paymentMethod' | 'total' | 'cashAmount' | 'upiAmount'>,
  lang: Lang = 'en'
): string {
  if (bill.paymentMethod === 'CASH_UPI') {
    const { cash, upi } = resolvePosBillPaymentAmounts(bill);
    return lang === 'bn'
      ? `ক্যাশ ${formatINR(cash)} + ইউপিআই ${formatINR(upi)}`
      : `Cash ${formatINR(cash)} + UPI ${formatINR(upi)}`;
  }
  if (bill.paymentMethod === 'CASH') {
    return lang === 'bn' ? 'ক্যাশ' : 'CASH';
  }
  if (bill.paymentMethod === 'UPI') {
    return lang === 'bn' ? 'ইউপিআই (UPI)' : 'UPI';
  }
  return lang === 'bn' ? 'বাকি (DUE)' : 'DUE';
}

/**
 * Computes exact Cash Collected, UPI Collected, and Due totals across all non-cancelled
 * online orders and POS bills, accurately splitting CASH_UPI bills into Cash vs UPI.
 */
export function calculatePaymentCollections(
  orders: Order[],
  posBills: PosBill[],
  topUpOrders: TopUpOrder[] = [],
  docApplications: DocumentApplication[] = [],
  trainBookings: TrainBooking[] = []
): PaymentCollectionSummary {
  let posCash = 0;
  let posUpi = 0;
  let due = 0;

  for (const bill of posBills) {
    const split = resolvePosBillPaymentAmounts(bill);
    posCash += split.cash;
    posUpi += split.upi;
    due += split.due;
  }

  let onlineCash = 0;
  let onlineUpi = 0;
  for (const ord of orders) {
    if (ord.status === 'Cancelled') continue;
    const ordTotal = Math.max(0, Number(ord.total) || 0);
    if (ord.paymentMethod === 'UPI') onlineUpi += ordTotal;
    else onlineCash += ordTotal;
  }

  let topUpUpi = 0;
  for (const topUp of topUpOrders) {
    if (topUp.status !== 'Completed') continue;
    topUpUpi += Math.max(0, Number(topUp.amount) || 0);
  }

  let docCash = 0;
  let docUpi = 0;
  for (const docApp of docApplications) {
    if (docApp.paymentStatus !== 'Paid') continue;
    const fee = Math.max(0, Number(docApp.fee) || 0);
    if (docApp.paymentMode === 'UPI') docUpi += fee;
    else docCash += fee;
  }

  let ticketCash = 0;
  let ticketUpi = 0;
  for (const booking of trainBookings) {
    if (booking.status === 'Cancelled') continue;
    if (booking.paymentStatus !== 'Paid' && booking.status !== 'Confirmed') continue;
    const collected =
      Math.max(0, Number(booking.actualTicketFare) || 0) +
      Math.max(0, Number(booking.serviceCharge) || 0);
    if (booking.paymentMode === 'UPI') ticketUpi += collected;
    else ticketCash += collected;
  }

  return {
    cashCollected: roundCurrency(posCash + onlineCash + docCash + ticketCash),
    upiCollected: roundCurrency(posUpi + onlineUpi + topUpUpi + docUpi + ticketUpi),
    dueTotal: roundCurrency(due),
    posCashCollected: roundCurrency(posCash),
    posUpiCollected: roundCurrency(posUpi),
    onlineCashCollected: roundCurrency(onlineCash),
    onlineUpiCollected: roundCurrency(onlineUpi),
    topUpUpiCollected: roundCurrency(topUpUpi),
    docCashCollected: roundCurrency(docCash),
    docUpiCollected: roundCurrency(docUpi),
    ticketCashCollected: roundCurrency(ticketCash),
    ticketUpiCollected: roundCurrency(ticketUpi),
  };
}

function toIstDateKey(isoOrDate: string | Date): string | null {
  const ms = typeof isoOrDate === 'string' ? Date.parse(isoOrDate) : isoOrDate.getTime();
  if (!Number.isFinite(ms)) return null;
  const ist = new Date(ms + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function mapFirestoreDocToPosBill(raw: Record<string, unknown>): PosBill | null {
  const billId = typeof raw.billId === 'string' && raw.billId.trim()
    ? raw.billId.trim()
    : typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : '';
  const billNo = typeof raw.billNo === 'string' && raw.billNo.trim() ? raw.billNo.trim() : '';
  const total = Number(raw.total);

  if (!billId || !billNo || !Number.isFinite(total) || total < 0) {
    return null;
  }

  const rawMethod = String(raw.paymentMethod || 'CASH').toUpperCase().replace(/\s+/g, '');
  const paymentMethod: PosPaymentMethod =
    rawMethod === 'CASH_UPI' || rawMethod === 'CASH+UPI'
      ? 'CASH_UPI'
      : rawMethod === 'UPI' || rawMethod === 'DUE'
        ? rawMethod
        : 'CASH';

  const subtotal = Number.isFinite(Number(raw.subtotal)) && Number(raw.subtotal) >= 0
    ? Number(raw.subtotal)
    : total;
  const discount = Number.isFinite(Number(raw.discount)) && Number(raw.discount) >= 0
    ? Number(raw.discount)
    : 0;
  const costTotal = Number.isFinite(Number(raw.costTotal)) && Number(raw.costTotal) >= 0
    ? Number(raw.costTotal)
    : Number((total * 0.82).toFixed(2));
  const createdAt =
    typeof raw.createdAt === 'string' && raw.createdAt.trim()
      ? raw.createdAt.trim()
      : new Date().toISOString();

  const rawCash = raw.cashAmount !== undefined && raw.cashAmount !== null ? Number(raw.cashAmount) : undefined;
  const rawUpi = raw.upiAmount !== undefined && raw.upiAmount !== null ? Number(raw.upiAmount) : undefined;
  const cashAmount = rawCash !== undefined && Number.isFinite(rawCash) && rawCash >= 0 ? roundCurrency(rawCash) : undefined;
  const upiAmount = rawUpi !== undefined && Number.isFinite(rawUpi) && rawUpi >= 0 ? roundCurrency(rawUpi) : undefined;

  return {
    billId,
    billNo,
    cashierName:
      typeof raw.cashierName === 'string' && raw.cashierName.trim()
        ? raw.cashierName.trim()
        : 'Store Cashier',
    customerName:
      typeof raw.customerName === 'string' && raw.customerName.trim()
        ? raw.customerName.trim()
        : 'Walk-in Customer',
    customerPhone: typeof raw.customerPhone === 'string' ? raw.customerPhone.trim() : '',
    paymentMethod,
    ...(cashAmount !== undefined ? { cashAmount } : {}),
    ...(upiAmount !== undefined ? { upiAmount } : {}),
    items: Array.isArray(raw.items) ? (raw.items as PosBill['items']) : [],
    subtotal: Number(subtotal.toFixed(2)),
    discount: Number(discount.toFixed(2)),
    total: Number(total.toFixed(2)),
    costTotal: Number(costTotal.toFixed(2)),
    createdAt,
    synced: true,
  };
}

export function mergeRemotePosBillsWithLocal(
  localBills: PosBill[],
  remoteBills: PosBill[]
): PosBill[] {
  if (remoteBills.length === 0) return localBills;

  const byId = new Map<string, PosBill>();
  for (const local of localBills) {
    byId.set(local.billId, local);
  }

  for (const remote of remoteBills) {
    const existing = byId.get(remote.billId);
    if (!existing) {
      byId.set(remote.billId, { ...remote, synced: true });
    } else {
      byId.set(remote.billId, {
        ...remote,
        cashAmount: remote.cashAmount !== undefined ? remote.cashAmount : existing.cashAmount,
        upiAmount: remote.upiAmount !== undefined ? remote.upiAmount : existing.upiAmount,
        items: existing.items.length > 0 ? existing.items : remote.items,
        synced: true,
      });
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
  );
}

export function buildPosSalesDashboardSummary(
  orders: Order[],
  posBills: PosBill[],
  rangeDays: 7 | 14 | 30 = 7,
  nowDate: Date = new Date()
): PosSalesDashboardSummary {
  const base = buildDailyRevenueSeries(orders, posBills, rangeDays, nowDate);
  const posCounts = new Map<string, number>();
  const onlineCounts = new Map<string, number>();

  const dateKeysInRange = new Set(base.points.map((p) => p.dateKey));
  let cash = 0;
  let upi = 0;
  let due = 0;

  for (const bill of posBills) {
    const key = toIstDateKey(bill.createdAt);
    if (!key || !dateKeysInRange.has(key)) continue;
    posCounts.set(key, (posCounts.get(key) || 0) + 1);
    const split = resolvePosBillPaymentAmounts(bill);
    cash += split.cash;
    upi += split.upi;
    due += split.due;
  }

  for (const ord of orders) {
    if (ord.status === 'Cancelled') continue;
    const key = toIstDateKey(ord.createdAt);
    if (!key || !dateKeysInRange.has(key)) continue;
    onlineCounts.set(key, (onlineCounts.get(key) || 0) + 1);
    if (ord.paymentMethod === 'UPI') upi += ord.total;
    else cash += ord.total;
  }

  const points: PosDailySalesPoint[] = base.points.map((pt) => {
    const posBillsCount = posCounts.get(pt.dateKey) || 0;
    const onlineOrdersCount = onlineCounts.get(pt.dateKey) || 0;
    const totalCount = posBillsCount + onlineOrdersCount;
    return {
      ...pt,
      posBillsCount,
      onlineOrdersCount,
      avgTicket: totalCount > 0 ? Number((pt.totalRevenue / totalCount).toFixed(2)) : 0,
    };
  });

  const todayKey = toIstDateKey(nowDate);
  const todayPoint = points.find((p) => p.dateKey === todayKey);
  const totalTransactions = points.reduce(
    (sum, p) => sum + p.posBillsCount + p.onlineOrdersCount,
    0
  );

  let peakDay: PosDailySalesPoint | null = null;
  for (const pt of points) {
    if (pt.totalRevenue > 0 && (!peakDay || pt.totalRevenue > peakDay.totalRevenue)) {
      peakDay = pt;
    }
  }

  return {
    points,
    todaySales: todayPoint ? todayPoint.totalRevenue : 0,
    periodTotal: base.periodTotal,
    posTotal: base.posTotal,
    onlineTotal: base.onlineTotal,
    dailyAverage: base.dailyAverage,
    totalTransactions,
    peakDay,
    percentChange: base.percentChange,
    paymentSplit: {
      cash: Number(cash.toFixed(2)),
      upi: Number(upi.toFixed(2)),
      due: Number(due.toFixed(2)),
    },
  };
}
