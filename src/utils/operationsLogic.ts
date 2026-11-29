import { DEFAULT_DELIVERY_SETTINGS } from '../data/storeConfig';
import {
  Lang,
  Order,
  OrderStatus,
  RiderLiveLocation,
  StaffAccount,
} from '../types/store';
import { toBengaliDigits, toIstDateKey } from './storeLogic';

export interface PickingProgressInfo {
  pickedCount: number;
  totalCount: number;
  percent: number;
  labelEn: string;
  labelBn: string;
}

export interface PickerOperationsSummary {
  id: string;
  name: string;
  phone: string;
  dutyOn: boolean;
  assignedOrders: Order[];
  overallProgress: PickingProgressInfo;
  completedTodayCount: number;
}

export const RIDER_TIP_PRESETS = [10, 20, 50] as const;

export function sanitizeRiderTip(
  value: unknown,
  fulfillmentType: 'delivery' | 'pickup' = 'delivery'
): number {
  if (fulfillmentType === 'pickup') return 0;
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Number(Math.min(5000, Math.round(num * 100) / 100).toFixed(2));
}

export interface DeliveryRiderOperationsSummary {
  id: string;
  name: string;
  phone: string;
  dutyOn: boolean;
  activeOrders: Order[];
  deliveredTodayCount: number;
  codBaseToday: number;
  riderTipsToday: number;
  dailySettlementTotal: number;
  codCollectedToday: number;
  codSettledToday: number;
  cashInHand: number;
  isSettled: boolean;
  lat: number | null;
  lng: number | null;
  accuracyMeters?: number;
  lastUpdated: string;
  googleMapsUrl: string | null;
}

export interface OperationsKpiSummary {
  activePickersCount: number;
  totalPickersCount: number;
  activeRidersCount: number;
  totalRidersCount: number;
  ordersPackingCount: number;
  ordersOutForDeliveryCount: number;
  deliveredTodayCount: number;
  totalRiderTipsToday: number;
  totalCodCashWithRiders: number;
}

export type PipelineStatusFilter =
  | 'all'
  | 'active'
  | 'Pending'
  | 'Packing'
  | 'Ready'
  | 'Out for Delivery'
  | 'Delivered';

export function buildGoogleMapsLiveUrl(lat: number | null, lng: number | null): string | null {
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    return null;
  }
  return `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function formatRelativeUpdatedTime(
  iso: string | null | undefined,
  lang: Lang,
  nowMs: number = Date.now()
): string {
  if (!iso) {
    return lang === 'bn' ? 'এখনো কোনো লোকেশন নেই' : 'No location yet';
  }
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) {
    return lang === 'bn' ? 'অজানা সময়' : 'Unknown time';
  }
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 5) {
    return lang === 'bn' ? 'এইমাত্র আপডেট হয়েছে' : 'Updated just now';
  }
  if (diffSec < 60) {
    return lang === 'bn'
      ? `${toBengaliDigits(diffSec)} সেকেন্ড আগে আপডেট`
      : `Updated ${diffSec}s ago`;
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return lang === 'bn'
      ? `${toBengaliDigits(diffMin)} মিনিট আগে আপডেট`
      : `Updated ${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return lang === 'bn'
      ? `${toBengaliDigits(diffHr)} ঘণ্টা আগে আপডেট`
      : `Updated ${diffHr}h ago`;
  }
  const diffDays = Math.floor(diffHr / 24);
  return lang === 'bn'
    ? `${toBengaliDigits(diffDays)} দিন আগে আপডেট`
    : `Updated ${diffDays}d ago`;
}

export function extractVillageFromAddress(address: string): string {
  const clean = String(address || '').trim();
  if (!clean) return 'Jathigram';
  const parts = clean
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return 'Jathigram';
  if (parts.length === 1) return parts[0].slice(0, 48);
  // Return first two concise locality segments (e.g., "Dakshin Para, Jathigram")
  const filtered = parts.filter((p) => !/^west bengal$/i.test(p) && !/^india$/i.test(p));
  if (filtered.length === 0) return parts[0].slice(0, 48);
  return filtered.slice(0, 2).join(', ').slice(0, 56);
}

export function computeOrderPickingProgress(order: Order): PickingProgressInfo {
  const totalCount = order.items.length;
  const pickedCount = order.items.filter((i) => Boolean(i.picked)).length;
  const percent = totalCount > 0 ? Math.round((pickedCount / totalCount) * 100) : 0;
  return {
    pickedCount,
    totalCount,
    percent,
    labelEn: `${pickedCount}/${totalCount} Items Picked`,
    labelBn: `${toBengaliDigits(pickedCount)}/${toBengaliDigits(totalCount)} আইটেম প্যাকড`,
  };
}

export function createDefaultRiderLocations(
  staffAccounts: StaffAccount[],
  nowIso: string = new Date().toISOString()
): RiderLiveLocation[] {
  const todayIst = toIstDateKey(nowIso);
  const storeLat = DEFAULT_DELIVERY_SETTINGS.storeLat;
  const storeLng = DEFAULT_DELIVERY_SETTINGS.storeLng;

  const seededOffsets: Record<string, { lat: number; lng: number; phone: string; dutyOn: boolean }> = {
    'staff-delivery': {
      lat: Number((storeLat + 0.0036).toFixed(6)),
      lng: Number((storeLng + 0.0037).toFixed(6)),
      phone: '9647551208',
      dutyOn: true,
    },
    'staff-delivery-2': {
      lat: Number((storeLat - 0.0021).toFixed(6)),
      lng: Number((storeLng - 0.0024).toFixed(6)),
      phone: '9830448912',
      dutyOn: false,
    },
    'staff-picker': {
      lat: storeLat,
      lng: storeLng,
      phone: '9832114501',
      dutyOn: true,
    },
    'staff-picker-2': {
      lat: storeLat,
      lng: storeLng,
      phone: '9734226710',
      dutyOn: true,
    },
  };

  return staffAccounts
    .filter((acc) => acc.enabled && (acc.role === 'picker' || acc.role === 'delivery'))
    .map((acc) => {
      const seed = seededOffsets[acc.id];
      return {
        id: acc.id,
        staffName: acc.name,
        phone: acc.phone || seed?.phone || '8001700176',
        role: acc.role === 'delivery' ? 'delivery' : 'picker',
        dutyOn: seed ? seed.dutyOn : true,
        lat: acc.role === 'delivery' ? (seed?.lat ?? storeLat) : null,
        lng: acc.role === 'delivery' ? (seed?.lng ?? storeLng) : null,
        accuracyMeters: acc.role === 'delivery' ? 18 : undefined,
        lastUpdated: nowIso,
        codSettledAmount: 0,
        codSettledDate: todayIst,
        updatedAt: nowIso,
      };
    });
}

export function normalizeRiderLocation(
  raw: Record<string, unknown> | null | undefined,
  fallbackNowIso: string = new Date().toISOString()
): RiderLiveLocation | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const staffName = typeof raw.staffName === 'string' ? raw.staffName.trim() : '';
  const role = raw.role === 'delivery' ? 'delivery' : raw.role === 'picker' ? 'picker' : null;
  if (!id || !staffName || !role) return null;

  const latRaw = raw.lat;
  const lngRaw = raw.lng;
  const lat =
    typeof latRaw === 'number' && Number.isFinite(latRaw) && latRaw >= -90 && latRaw <= 90
      ? Number(latRaw.toFixed(6))
      : null;
  const lng =
    typeof lngRaw === 'number' && Number.isFinite(lngRaw) && lngRaw >= -180 && lngRaw <= 180
      ? Number(lngRaw.toFixed(6))
      : null;

  const accuracyMeters =
    typeof raw.accuracyMeters === 'number' && Number.isFinite(raw.accuracyMeters) && raw.accuracyMeters >= 0
      ? Math.round(raw.accuracyMeters)
      : undefined;

  return {
    id: id.slice(0, 128),
    staffName: staffName.slice(0, 120),
    phone: typeof raw.phone === 'string' ? raw.phone.trim().slice(0, 20) : '',
    role,
    dutyOn: typeof raw.dutyOn === 'boolean' ? raw.dutyOn : true,
    lat,
    lng,
    accuracyMeters,
    lastUpdated:
      typeof raw.lastUpdated === 'string' && raw.lastUpdated.trim()
        ? raw.lastUpdated.slice(0, 64)
        : fallbackNowIso,
    codSettledAmount:
      typeof raw.codSettledAmount === 'number' && Number.isFinite(raw.codSettledAmount) && raw.codSettledAmount >= 0
        ? Number(raw.codSettledAmount.toFixed(2))
        : 0,
    codSettledDate:
      typeof raw.codSettledDate === 'string' && raw.codSettledDate.trim()
        ? raw.codSettledDate.slice(0, 20)
        : toIstDateKey(fallbackNowIso),
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt.trim()
        ? raw.updatedAt.slice(0, 64)
        : fallbackNowIso,
  };
}

export function mergeStaffWithRiderLocations(
  staffAccounts: StaffAccount[],
  existingLocations: RiderLiveLocation[],
  nowIso: string = new Date().toISOString()
): RiderLiveLocation[] {
  const defaults = createDefaultRiderLocations(staffAccounts, nowIso);
  const existingMap = new Map(existingLocations.map((r) => [r.id, r]));
  const result: RiderLiveLocation[] = [];

  for (const def of defaults) {
    const saved = existingMap.get(def.id);
    if (saved) {
      result.push({
        ...saved,
        staffName: def.staffName,
        phone: saved.phone || def.phone,
        role: def.role,
      });
    } else {
      result.push(def);
    }
  }

  return result;
}

export function buildPickerSummaries(
  staffAccounts: StaffAccount[],
  riderLocations: RiderLiveLocation[],
  orders: Order[],
  todayIstKey: string = toIstDateKey(new Date().toISOString())
): PickerOperationsSummary[] {
  const locationById = new Map(riderLocations.map((r) => [r.id, r]));
  const pickers = staffAccounts.filter((s) => s.enabled && s.role === 'picker');

  return pickers.map((picker) => {
    const loc = locationById.get(picker.id);
    const pickerNameLower = picker.name.trim().toLowerCase();

    const assignedOrders = orders.filter(
      (o) =>
        o.assignedPicker.trim().toLowerCase() === pickerNameLower &&
        (o.status === 'Pending' || o.status === 'Confirmed' || o.status === 'Packing')
    );

    const totalItems = assignedOrders.reduce((acc, o) => acc + o.items.length, 0);
    const pickedItems = assignedOrders.reduce(
      (acc, o) => acc + o.items.filter((i) => Boolean(i.picked)).length,
      0
    );
    const percent = totalItems > 0 ? Math.round((pickedItems / totalItems) * 100) : 0;

    const completedTodayCount = orders.filter(
      (o) =>
        o.assignedPicker.trim().toLowerCase() === pickerNameLower &&
        (o.status === 'Ready' || o.status === 'Out for Delivery' || o.status === 'Delivered') &&
        toIstDateKey(o.updatedAt || o.createdAt) === todayIstKey
    ).length;

    return {
      id: picker.id,
      name: picker.name,
      phone: loc?.phone || picker.phone || '8001700176',
      dutyOn: loc ? loc.dutyOn : true,
      assignedOrders,
      overallProgress: {
        pickedCount: pickedItems,
        totalCount: totalItems,
        percent,
        labelEn: `${pickedItems}/${totalItems} Items Picked`,
        labelBn: `${toBengaliDigits(pickedItems)}/${toBengaliDigits(totalItems)} আইটেম প্যাকড`,
      },
      completedTodayCount,
    };
  });
}

export function buildDeliveryRiderSummaries(
  staffAccounts: StaffAccount[],
  riderLocations: RiderLiveLocation[],
  orders: Order[],
  todayIstKey: string = toIstDateKey(new Date().toISOString())
): DeliveryRiderOperationsSummary[] {
  const locationById = new Map(riderLocations.map((r) => [r.id, r]));
  const riders = staffAccounts.filter((s) => s.enabled && s.role === 'delivery');

  return riders.map((rider) => {
    const loc = locationById.get(rider.id);
    const riderNameLower = rider.name.trim().toLowerCase();

    const activeOrders = orders.filter(
      (o) =>
        o.fulfillmentType === 'delivery' &&
        o.assignedDelivery.trim().toLowerCase() === riderNameLower &&
        (o.status === 'Ready' || o.status === 'Out for Delivery')
    );

    const deliveredTodayOrders = orders.filter(
      (o) =>
        o.fulfillmentType === 'delivery' &&
        o.assignedDelivery.trim().toLowerCase() === riderNameLower &&
        o.status === 'Delivered' &&
        toIstDateKey(o.updatedAt || o.createdAt) === todayIstKey
    );

    const codBaseToday = Number(
      deliveredTodayOrders
        .filter((o) => o.paymentMethod === 'COD')
        .reduce((sum, o) => {
          const tip = sanitizeRiderTip(o.riderTip, o.fulfillmentType);
          return sum + Math.max(0, o.total - tip);
        }, 0)
        .toFixed(2)
    );

    const riderTipsToday = Number(
      deliveredTodayOrders
        .reduce((sum, o) => sum + sanitizeRiderTip(o.riderTip, o.fulfillmentType), 0)
        .toFixed(2)
    );

    const codCollectedToday = Number(
      deliveredTodayOrders
        .filter((o) => o.paymentMethod === 'COD')
        .reduce((sum, o) => sum + o.total, 0)
        .toFixed(2)
    );

    // Daily cash settlement combines COD base order cash + all Rider Tips (COD & UPI) without double-counting
    const dailySettlementTotal = Number((codBaseToday + riderTipsToday).toFixed(2));

    const codSettledToday =
      loc && loc.codSettledDate === todayIstKey
        ? Math.min(dailySettlementTotal, loc.codSettledAmount)
        : 0;
    const cashInHand = Number(Math.max(0, dailySettlementTotal - codSettledToday).toFixed(2));

    const lat = loc?.lat ?? null;
    const lng = loc?.lng ?? null;

    return {
      id: rider.id,
      name: rider.name,
      phone: loc?.phone || rider.phone || '8001700176',
      dutyOn: loc ? loc.dutyOn : true,
      activeOrders,
      deliveredTodayCount: deliveredTodayOrders.length,
      codBaseToday,
      riderTipsToday,
      dailySettlementTotal,
      codCollectedToday,
      codSettledToday,
      cashInHand,
      isSettled: cashInHand === 0,
      lat,
      lng,
      accuracyMeters: loc?.accuracyMeters,
      lastUpdated: loc?.lastUpdated || '',
      googleMapsUrl: buildGoogleMapsLiveUrl(lat, lng),
    };
  });
}

export function computeOperationsKpis(
  pickerSummaries: PickerOperationsSummary[],
  riderSummaries: DeliveryRiderOperationsSummary[],
  orders: Order[],
  todayIstKey: string = toIstDateKey(new Date().toISOString())
): OperationsKpiSummary {
  const activePickersCount = pickerSummaries.filter((p) => p.dutyOn).length;
  const activeRidersCount = riderSummaries.filter((r) => r.dutyOn).length;
  const ordersPackingCount = orders.filter((o) => o.status === 'Packing').length;
  const ordersOutForDeliveryCount = orders.filter((o) => o.status === 'Out for Delivery').length;
  const deliveredTodayCount = orders.filter(
    (o) => o.status === 'Delivered' && toIstDateKey(o.updatedAt || o.createdAt) === todayIstKey
  ).length;
  const totalRiderTipsToday = Number(
    riderSummaries.reduce((sum, r) => sum + r.riderTipsToday, 0).toFixed(2)
  );
  const totalCodCashWithRiders = Number(
    riderSummaries.reduce((sum, r) => sum + r.cashInHand, 0).toFixed(2)
  );

  return {
    activePickersCount,
    totalPickersCount: pickerSummaries.length,
    activeRidersCount,
    totalRidersCount: riderSummaries.length,
    ordersPackingCount,
    ordersOutForDeliveryCount,
    deliveredTodayCount,
    totalRiderTipsToday,
    totalCodCashWithRiders,
  };
}

export function filterPipelineOrders(
  orders: Order[],
  statusFilter: PipelineStatusFilter,
  searchQuery: string
): Order[] {
  const q = searchQuery.trim().toLowerCase();
  return orders.filter((order) => {
    if (statusFilter === 'active') {
      if (order.status === 'Delivered' || order.status === 'Cancelled') return false;
    } else if (statusFilter !== 'all') {
      if (order.status !== statusFilter) return false;
    }

    if (!q) return true;
    const haystack = [
      order.orderCode,
      order.customerName,
      order.customerPhone,
      order.address,
      order.assignedPicker,
      order.assignedDelivery,
      order.status,
      order.paymentMethod,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function formatOrderStatusBilingual(status: OrderStatus, lang: Lang): string {
  if (lang === 'en') return status;
  switch (status) {
    case 'Pending':
      return 'অপেক্ষমাণ';
    case 'Confirmed':
      return 'নিশ্চিত';
    case 'Packing':
      return 'প্যাকিং চলছে';
    case 'Ready':
      return 'প্রস্তুত';
    case 'Out for Delivery':
      return 'ডেলিভারির পথে';
    case 'Delivered':
      return 'ডেলিভারি সম্পন্ন';
    case 'Cancelled':
      return 'বাতিল';
    default:
      return status;
  }
}

export function buildRiderWhatsAppUrl(riderName: string, phone: string, lang: Lang): string {
  const digits = phone.replace(/\D/g, '').slice(-10);
  const msg =
    lang === 'bn'
      ? `হ্যালো ${riderName}, SHAJAHAN MINI SUPER STORE থেকে যোগাযোগ করছি — আপনার ডেলিভারি স্ট্যাটাস আপডেট করুন।`
      : `Hello ${riderName}, contacting from SHAJAHAN MINI SUPER STORE regarding your active deliveries.`;
  return `https://wa.me/91${digits}?text=${encodeURIComponent(msg)}`;
}
