export interface ValidatedSqlOrderInput {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  address: string;
  fulfillmentType: 'delivery' | 'pickup';
  paymentMethod: string;
  status: string;
  subtotal: number;
  deliveryCharge: number;
  riderTip: number;
  total: number;
  itemsJson: unknown[];
}

export interface ValidatedSqlProductInput {
  id: string;
  sku: string;
  nameEn: string;
  nameBn: string;
  brand: string;
  category: string;
  unit: string;
  mrp: number;
  salePrice: number;
  purchaseCost: number;
  wholesalePrice: number;
  stock: number;
  lowStockThreshold: number;
  expiryDate: string;
}

export interface ValidatedSqlExpenseInput {
  id: string;
  category: string;
  title: string;
  amount: number;
  expenseDate: string;
}

export interface ValidatedSqlUdharInput {
  id: string;
  customerName: string;
  phone: string;
  village: string;
  openingDue: number;
  currentDue: number;
}

const ALLOWED_ORDER_STATUSES = new Set([
  'Pending',
  'Confirmed',
  'Packing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
]);

function cleanStr(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function cleanNonNegativeNumber(value: unknown, max = 10_000_000): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(num, max);
}

export function validateSqlOrderPayload(
  raw: unknown
): { valid: true; data: ValidatedSqlOrderInput } | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Order payload must be an object.' };
  }
  const obj = raw as Record<string, unknown>;
  const id = cleanStr(obj.id, 80);
  const orderCode = cleanStr(obj.orderCode, 60);
  const customerName = cleanStr(obj.customerName, 120);
  const customerPhone = cleanStr(obj.customerPhone, 30);
  const address = cleanStr(obj.address, 300);

  if (!id || !orderCode || !customerName || !customerPhone) {
    return {
      valid: false,
      error: 'Order id, orderCode, customerName, and customerPhone are required.',
    };
  }

  const fulfillmentType = obj.fulfillmentType === 'pickup' ? 'pickup' : 'delivery';
  const rawStatus = cleanStr(obj.status, 40, 'Pending');
  const status = ALLOWED_ORDER_STATUSES.has(rawStatus) ? rawStatus : 'Pending';
  const itemsJson = Array.isArray(obj.items)
    ? obj.items.slice(0, 100)
    : Array.isArray(obj.itemsJson)
      ? obj.itemsJson.slice(0, 100)
      : [];

  return {
    valid: true,
    data: {
      id,
      orderCode,
      customerName,
      customerPhone,
      address: address || 'Jathigram, West Bengal',
      fulfillmentType,
      paymentMethod: cleanStr(obj.paymentMethod, 30, 'COD') || 'COD',
      status,
      subtotal: cleanNonNegativeNumber(obj.subtotal),
      deliveryCharge: cleanNonNegativeNumber(obj.deliveryCharge, 5000),
      riderTip: fulfillmentType === 'pickup' ? 0 : cleanNonNegativeNumber(obj.riderTip, 5000),
      total: cleanNonNegativeNumber(obj.total),
      itemsJson,
    },
  };
}

export function validateSqlProductPayload(
  raw: unknown
): { valid: true; data: ValidatedSqlProductInput } | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Product payload must be an object.' };
  }
  const obj = raw as Record<string, unknown>;
  const id = cleanStr(obj.id, 80);
  const sku = cleanStr(obj.sku, 60);
  const nameEn = cleanStr(obj.nameEn, 160);
  const nameBn = cleanStr(obj.nameBn, 160) || nameEn;

  if (!id || !sku || !nameEn) {
    return { valid: false, error: 'Product id, sku, and nameEn are required.' };
  }

  return {
    valid: true,
    data: {
      id,
      sku,
      nameEn,
      nameBn,
      brand: cleanStr(obj.brand, 100),
      category: cleanStr(obj.category, 80, 'General') || 'General',
      unit: cleanStr(obj.unit, 40, '1 pc') || '1 pc',
      mrp: cleanNonNegativeNumber(obj.mrp),
      salePrice: cleanNonNegativeNumber(obj.salePrice),
      purchaseCost: cleanNonNegativeNumber(obj.purchaseCost),
      wholesalePrice: cleanNonNegativeNumber(obj.wholesalePrice),
      stock: Math.floor(cleanNonNegativeNumber(obj.stock, 1_000_000)),
      lowStockThreshold: Math.floor(cleanNonNegativeNumber(obj.lowStockThreshold ?? 5, 10_000)),
      expiryDate: cleanStr(obj.expiryDate, 30),
    },
  };
}

export function validateSqlExpensePayload(
  raw: unknown
): { valid: true; data: ValidatedSqlExpenseInput } | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Expense payload must be an object.' };
  }
  const obj = raw as Record<string, unknown>;
  const id = cleanStr(obj.id, 80);
  const category = cleanStr(obj.category, 80, 'General');
  const title = cleanStr(obj.title, 180);
  const amount = cleanNonNegativeNumber(obj.amount);
  const expenseDate = cleanStr(obj.expenseDate || obj.date, 30, new Date().toISOString().slice(0, 10));

  if (!id || !title || amount <= 0) {
    return { valid: false, error: 'Expense id, title, and positive amount are required.' };
  }

  return {
    valid: true,
    data: { id, category, title, amount, expenseDate },
  };
}

export function validateSqlUdharPayload(
  raw: unknown
): { valid: true; data: ValidatedSqlUdharInput } | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Udhar payload must be an object.' };
  }
  const obj = raw as Record<string, unknown>;
  const id = cleanStr(obj.id, 80);
  const customerName = cleanStr(obj.customerName || obj.name, 120);
  const phone = cleanStr(obj.phone, 30);

  if (!id || !customerName || !phone) {
    return { valid: false, error: 'Udhar id, customerName, and phone are required.' };
  }

  return {
    valid: true,
    data: {
      id,
      customerName,
      phone,
      village: cleanStr(obj.village, 120, 'Jathigram') || 'Jathigram',
      openingDue: cleanNonNegativeNumber(obj.openingDue),
      currentDue: cleanNonNegativeNumber(obj.currentDue),
    },
  };
}
