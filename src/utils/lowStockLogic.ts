import { Lang, LowStockAlertSettings, LowStockThresholdMode, Product } from '../types/store';
import { STORE_INFO } from '../data/storeConfig';
import { formatRowsToCsv } from './storeLogic';

export type LowStockSeverity = 'out_of_stock' | 'critical' | 'low';

export const MIN_LOW_STOCK_THRESHOLD = 1;
export const MAX_LOW_STOCK_THRESHOLD = 1000;
export const LOW_STOCK_THRESHOLD_PRESETS = [5, 10, 15, 20, 30, 50] as const;

export const DEFAULT_LOW_STOCK_SETTINGS: LowStockAlertSettings = {
  id: 'inventoryAlerts',
  mode: 'global',
  globalThreshold: 10,
  updatedBy: 'Store Default',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export interface LowStockAlertItem {
  product: Product;
  severity: LowStockSeverity;
  currentStock: number;
  threshold: number;
  shortage: number;
  suggestedReorderQty: number;
  estimatedReorderCost: number;
}

export interface LowStockSummary {
  items: LowStockAlertItem[];
  totalCount: number;
  outOfStockCount: number;
  criticalCount: number;
  lowCount: number;
  totalEstimatedReorderCost: number;
}

const SEVERITY_RANK: Record<LowStockSeverity, number> = {
  out_of_stock: 0,
  critical: 1,
  low: 2,
};

export function clampLowStockThreshold(value: unknown, fallback = 10): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(
    MAX_LOW_STOCK_THRESHOLD,
    Math.max(MIN_LOW_STOCK_THRESHOLD, Math.floor(n))
  );
}

export function normalizeLowStockSettings(
  raw?: Partial<LowStockAlertSettings> | Record<string, unknown> | null
): LowStockAlertSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_LOW_STOCK_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const mode: LowStockThresholdMode =
    obj.mode === 'per_product' ? 'per_product' : 'global';
  const globalThreshold = clampLowStockThreshold(
    obj.globalThreshold,
    DEFAULT_LOW_STOCK_SETTINGS.globalThreshold
  );
  const updatedBy =
    typeof obj.updatedBy === 'string' && obj.updatedBy.trim()
      ? obj.updatedBy.trim().slice(0, 120)
      : DEFAULT_LOW_STOCK_SETTINGS.updatedBy;
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
      ? obj.updatedAt.trim().slice(0, 64)
      : new Date().toISOString();

  return {
    id: 'inventoryAlerts',
    mode,
    globalThreshold,
    updatedBy,
    updatedAt,
  };
}

export function resolveEffectiveThreshold(
  product: Pick<Product, 'lowStockThreshold'>,
  settings?: LowStockAlertSettings
): number {
  if (!settings) {
    return Math.max(0, Math.floor(Number(product.lowStockThreshold) || 0));
  }
  if (settings.mode === 'global') {
    return clampLowStockThreshold(settings.globalThreshold);
  }
  const perProduct = Number(product.lowStockThreshold);
  if (Number.isFinite(perProduct) && perProduct > 0) {
    return Math.min(MAX_LOW_STOCK_THRESHOLD, Math.floor(perProduct));
  }
  return clampLowStockThreshold(settings.globalThreshold);
}

export function classifyProductStockSeverity(
  stock: number,
  threshold: number
): LowStockSeverity | null {
  const safeStock = Number.isFinite(stock) ? Math.max(0, Math.floor(stock)) : 0;
  const safeThreshold = Number.isFinite(threshold) ? Math.max(0, Math.floor(threshold)) : 0;

  if (safeStock <= 0) return 'out_of_stock';
  if (safeThreshold <= 0 || safeStock > safeThreshold) return null;

  const criticalCutoff = Math.max(1, Math.floor(safeThreshold / 2));
  if (safeStock <= criticalCutoff) return 'critical';
  return 'low';
}

export function computeSuggestedReorderQty(
  product: Product,
  effectiveThreshold?: number
): number {
  const currentStock = Math.max(0, Math.floor(Number(product.stock) || 0));
  const rawThreshold =
    effectiveThreshold !== undefined ? effectiveThreshold : product.lowStockThreshold;
  const threshold = Math.max(1, Math.floor(Number(rawThreshold) || 5));
  const moq = Math.max(1, Math.floor(Number(product.wholesaleMoq) || 10));
  const targetStock = Math.max(threshold * 2, threshold + 5);
  const needed = Math.max(1, targetStock - currentStock);
  return Math.max(moq, needed);
}

export function computeLowStockSummary(
  products: Product[],
  settings?: LowStockAlertSettings
): LowStockSummary {
  const items: LowStockAlertItem[] = [];
  let outOfStockCount = 0;
  let criticalCount = 0;
  let lowCount = 0;
  let totalEstimatedReorderCost = 0;

  for (const product of products) {
    const threshold = resolveEffectiveThreshold(product, settings);
    const severity = classifyProductStockSeverity(product.stock, threshold);
    if (!severity) continue;

    const currentStock = Math.max(0, Math.floor(Number(product.stock) || 0));
    const shortage = Math.max(0, threshold - currentStock);
    const suggestedReorderQty = computeSuggestedReorderQty(product, threshold);
    const unitCost = Math.max(0, Number(product.purchaseCost) || 0);
    const estimatedReorderCost = Number((suggestedReorderQty * unitCost).toFixed(2));

    if (severity === 'out_of_stock') outOfStockCount += 1;
    else if (severity === 'critical') criticalCount += 1;
    else lowCount += 1;

    totalEstimatedReorderCost = Number(
      (totalEstimatedReorderCost + estimatedReorderCost).toFixed(2)
    );

    items.push({
      product,
      severity,
      currentStock,
      threshold,
      shortage,
      suggestedReorderQty,
      estimatedReorderCost,
    });
  }

  items.sort((a, b) => {
    const rankDiff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (rankDiff !== 0) return rankDiff;
    const ratioA = a.threshold > 0 ? a.currentStock / a.threshold : 0;
    const ratioB = b.threshold > 0 ? b.currentStock / b.threshold : 0;
    if (ratioA !== ratioB) return ratioA - ratioB;
    return a.product.nameEn.localeCompare(b.product.nameEn);
  });

  return {
    items,
    totalCount: items.length,
    outOfStockCount,
    criticalCount,
    lowCount,
    totalEstimatedReorderCost,
  };
}

/**
 * Detects items that newly crossed into low/critical/out-of-stock or dropped
 * further while already requiring reorder. Prevents noisy duplicate alerts.
 */
export function detectNewlyTriggeredLowStock(
  prevProducts: Product[],
  nextProducts: Product[],
  settings?: LowStockAlertSettings
): LowStockAlertItem[] {
  const prevById = new Map<string, Product>(prevProducts.map((p) => [p.id, p]));
  const triggered: LowStockAlertItem[] = [];

  for (const nextProd of nextProducts) {
    const nextThreshold = resolveEffectiveThreshold(nextProd, settings);
    const nextSeverity = classifyProductStockSeverity(nextProd.stock, nextThreshold);
    if (!nextSeverity) continue;

    const prevProd = prevById.get(nextProd.id);
    if (!prevProd) {
      const suggestedReorderQty = computeSuggestedReorderQty(nextProd, nextThreshold);
      triggered.push({
        product: nextProd,
        severity: nextSeverity,
        currentStock: Math.max(0, Math.floor(nextProd.stock)),
        threshold: nextThreshold,
        shortage: Math.max(0, nextThreshold - Math.max(0, Math.floor(nextProd.stock))),
        suggestedReorderQty,
        estimatedReorderCost: Number(
          (suggestedReorderQty * Math.max(0, nextProd.purchaseCost || 0)).toFixed(2)
        ),
      });
      continue;
    }

    const prevThreshold = resolveEffectiveThreshold(prevProd, settings);
    const prevSeverity = classifyProductStockSeverity(prevProd.stock, prevThreshold);
    const worsenedSeverity =
      prevSeverity === null || SEVERITY_RANK[nextSeverity] < SEVERITY_RANK[prevSeverity];
    const droppedStockWhileLow = nextProd.stock < prevProd.stock;

    if (worsenedSeverity || droppedStockWhileLow) {
      const suggestedReorderQty = computeSuggestedReorderQty(nextProd, nextThreshold);
      triggered.push({
        product: nextProd,
        severity: nextSeverity,
        currentStock: Math.max(0, Math.floor(nextProd.stock)),
        threshold: nextThreshold,
        shortage: Math.max(0, nextThreshold - Math.max(0, Math.floor(nextProd.stock))),
        suggestedReorderQty,
        estimatedReorderCost: Number(
          (suggestedReorderQty * Math.max(0, nextProd.purchaseCost || 0)).toFixed(2)
        ),
      });
    }
  }

  triggered.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
  return triggered;
}

export function mapFirestoreDocToProduct(
  raw: Record<string, unknown>,
  fallback?: Product
): Product | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : fallback?.id || '';
  const nameEn =
    typeof raw.nameEn === 'string' && raw.nameEn.trim()
      ? raw.nameEn.trim()
      : fallback?.nameEn || '';
  if (!id || !nameEn) return null;

  const num = (val: unknown, def: number) => {
    const n = Number(val);
    return Number.isFinite(n) && n >= 0 ? n : def;
  };
  const str = (val: unknown, def: string) =>
    typeof val === 'string' && val.trim() ? val.trim() : def;
  const bool = (val: unknown, def: boolean) => (typeof val === 'boolean' ? val : def);

  return {
    id,
    sku: str(raw.sku, fallback?.sku || id.toUpperCase()),
    nameEn,
    nameBn: str(raw.nameBn, fallback?.nameBn || nameEn),
    brand: str(raw.brand, fallback?.brand || STORE_INFO.name),
    category: str(raw.category, fallback?.category || 'Staples & Grains'),
    unit: str(raw.unit, fallback?.unit || '1 pc'),
    mrp: num(raw.mrp, fallback?.mrp ?? 0),
    salePrice: num(raw.salePrice, fallback?.salePrice ?? 0),
    purchaseCost: num(raw.purchaseCost, fallback?.purchaseCost ?? 0),
    wholesalePrice: num(raw.wholesalePrice, fallback?.wholesalePrice ?? 0),
    wholesaleMoq: Math.max(1, Math.floor(num(raw.wholesaleMoq, fallback?.wholesaleMoq ?? 10))),
    stock: Math.floor(num(raw.stock, fallback?.stock ?? 0)),
    lowStockThreshold: Math.floor(num(raw.lowStockThreshold, fallback?.lowStockThreshold ?? 5)),
    batchNo: str(raw.batchNo, fallback?.batchNo || ''),
    expiryDate: str(raw.expiryDate, fallback?.expiryDate || ''),
    isFlashSale: bool(raw.isFlashSale, fallback?.isFlashSale ?? false),
    isPopular: bool(raw.isPopular, fallback?.isPopular ?? false),
    isSample: bool(raw.isSample, fallback?.isSample ?? false),
    imageUrl: str(raw.imageUrl, fallback?.imageUrl || ''),
    descriptionEn: str(raw.descriptionEn, fallback?.descriptionEn || ''),
    descriptionBn: str(raw.descriptionBn, fallback?.descriptionBn || ''),
    updatedAt: str(raw.updatedAt, fallback?.updatedAt || new Date().toISOString()),
  };
}

export function mergeRemoteProductsWithLocal(
  localProducts: Product[],
  remoteProducts: Product[]
): Product[] {
  if (remoteProducts.length === 0) return localProducts;

  const byId = new Map<string, Product>();
  for (const local of localProducts) {
    byId.set(local.id, local);
  }

  for (const remote of remoteProducts) {
    const existing = byId.get(remote.id);
    if (!existing) {
      byId.set(remote.id, remote);
      continue;
    }

    const existingMs = Date.parse(existing.updatedAt || '') || 0;
    const remoteMs = Date.parse(remote.updatedAt || '') || 0;

    if (remoteMs >= existingMs) {
      byId.set(remote.id, {
        ...existing,
        ...remote,
        imageUrl: remote.imageUrl || existing.imageUrl,
        descriptionEn: remote.descriptionEn || existing.descriptionEn,
        descriptionBn: remote.descriptionBn || existing.descriptionBn,
      });
    }
  }

  return Array.from(byId.values());
}

export function resolveRestockQuantity(
  item: LowStockAlertItem,
  customQuantities?: Record<string, number>
): number {
  const custom = customQuantities?.[item.product.id];
  if (typeof custom === 'number' && Number.isFinite(custom) && custom >= 1) {
    return Math.floor(custom);
  }
  return item.suggestedReorderQty;
}

export function buildRestockListCsv(
  alerts: LowStockAlertItem[],
  customQuantities?: Record<string, number>
): string {
  const headers = [
    'SKU',
    'Product Name (EN)',
    'Product Name (BN)',
    'Category',
    'Unit',
    'Status',
    'Current Stock',
    'Threshold',
    'Restock Qty',
    'Unit Cost (INR)',
    'Est. Reorder Cost (INR)',
  ];

  const rows = alerts.map((item) => {
    const qty = resolveRestockQuantity(item, customQuantities);
    const unitCost = Math.max(0, Number(item.product.purchaseCost) || 0);
    const estCost = Number((qty * unitCost).toFixed(2));
    const statusLabel =
      item.severity === 'out_of_stock'
        ? 'OUT OF STOCK'
        : item.severity === 'critical'
          ? 'CRITICAL'
          : 'LOW STOCK';

    return [
      item.product.sku,
      item.product.nameEn,
      item.product.nameBn,
      item.product.category,
      item.product.unit,
      statusLabel,
      item.currentStock,
      item.threshold,
      qty,
      unitCost,
      estCost,
    ];
  });

  return formatRowsToCsv(headers, rows);
}

export function buildReorderWhatsAppMessage(
  alerts: LowStockAlertItem[],
  lang: Lang,
  customQuantities?: Record<string, number>
): string {
  const header =
    lang === 'bn'
      ? `📦 *${STORE_INFO.name} — লো-স্টক রিস্টক তালিকা*`
      : `📦 *${STORE_INFO.name} — Low-Stock Reorder List*`;

  let totalCost = 0;
  let totalUnits = 0;

  const lines = alerts.map((a, idx) => {
    const name = lang === 'bn' ? a.product.nameBn : a.product.nameEn;
    const qty = resolveRestockQuantity(a, customQuantities);
    const unitCost = Math.max(0, Number(a.product.purchaseCost) || 0);
    const estCost = Number((qty * unitCost).toFixed(2));
    totalCost += estCost;
    totalUnits += qty;

    const tag =
      a.severity === 'out_of_stock'
        ? lang === 'bn'
          ? 'স্টক শেষ'
          : 'OUT OF STOCK'
        : a.severity === 'critical'
          ? lang === 'bn'
            ? 'জরুরি'
            : 'CRITICAL'
          : lang === 'bn'
            ? 'কম স্টক'
            : 'LOW';

    return `${idx + 1}. ${name} (${a.product.sku} · ${a.product.unit}) — [${tag}] Stock: ${a.currentStock}/${a.threshold} | Reorder: +${qty}`;
  });

  const footer =
    lang === 'bn'
      ? `মোট ${alerts.length}টি পণ্য (${totalUnits} ইউনিট · আনুমানিক ₹${Math.round(totalCost)}) দ্রুত রিস্টক প্রয়োজন। — ${STORE_INFO.location}`
      : `Total ${alerts.length} item(s) (${totalUnits} units · Est. ₹${Math.round(totalCost)}) requiring reorder. — ${STORE_INFO.location}`;

  return [header, '', ...lines, '', footer].join('\n');
}

export function buildReorderWhatsAppUrl(
  alerts: LowStockAlertItem[],
  lang: Lang,
  phoneNumber = STORE_INFO.whatsappNumber,
  customQuantities?: Record<string, number>
): string {
  const digits = phoneNumber.replace(/\D/g, '');
  const message = buildReorderWhatsAppMessage(alerts, lang, customQuantities);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
