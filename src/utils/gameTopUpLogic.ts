import { STORE_INFO } from '../data/storeConfig';
import {
  CustomerSession,
  Lang,
  TopUpGame,
  TopUpInputMode,
  TopUpOrder,
  TopUpOrderStatus,
  TopUpPack,
} from '../types/store';
import { formatINR } from './storeLogic';

export const TOPUP_IMAGES = {
  bannerHero: '/src/assets/images/topup_banner_hero_1795760131554.jpg',
  bgmiUc: '/src/assets/images/game_bgmi_uc_1795760132709.jpg',
  freeFireDiamonds: '/src/assets/images/game_freefire_diamonds_1795760134633.jpg',
  playRedeem: '/src/assets/images/game_play_redeem_1795760135313.jpg',
  mobileRecharge: '/src/assets/images/game_mobile_recharge_1795760135757.jpg',
} as const;

export const TOPUP_IMAGE_PRESETS = [
  { id: 'bgmi', labelEn: 'BGMI Tactical UC', labelBn: 'BGMI ইউসি আর্ট', url: TOPUP_IMAGES.bgmiUc },
  {
    id: 'freefire',
    labelEn: 'Free Fire Diamonds',
    labelBn: 'ফ্রি ফায়ার ডায়মন্ড',
    url: TOPUP_IMAGES.freeFireDiamonds,
  },
  {
    id: 'play',
    labelEn: 'Google Play Voucher',
    labelBn: 'গুগল প্লে ভাউচার',
    url: TOPUP_IMAGES.playRedeem,
  },
  {
    id: 'recharge',
    labelEn: 'Mobile Recharge',
    labelBn: 'মোবাইল রিচার্জ',
    url: TOPUP_IMAGES.mobileRecharge,
  },
  {
    id: 'hero',
    labelEn: 'Gaming & Vouchers Desk',
    labelBn: 'গেমিং ও ভাউচার ব্যানার',
    url: TOPUP_IMAGES.bannerHero,
  },
] as const;

const NOW_ISO = new Date().toISOString();

export const DEFAULT_TOPUP_GAMES: TopUpGame[] = [
  {
    id: 'game-bgmi-uc',
    nameEn: 'BGMI (UC)',
    nameBn: 'বিজিএমআই (BGMI UC)',
    currencyLabelEn: 'Unknown Cash (UC)',
    currencyLabelBn: 'ইউসি (UC)',
    subtitleEn: 'Instant direct UID top-up for Battlegrounds Mobile India',
    subtitleBn: 'BGMI প্লেয়ার আইডিতে দ্রুত ডাইরেক্ট UC টপ-আপ',
    inputMode: 'player_uid',
    imageUrl: TOPUP_IMAGES.bgmiUc,
    enabled: true,
    priority: 1,
    packs: [
      { id: 'bgmi-60', nameEn: '60 UC', nameBn: '৬০ UC', price: 75, costPrice: 68, enabled: true },
      {
        id: 'bgmi-325',
        nameEn: '325 UC',
        nameBn: '৩২৫ UC',
        price: 380,
        costPrice: 350,
        enabled: true,
        popular: true,
      },
      {
        id: 'bgmi-660',
        nameEn: '660 UC',
        nameBn: '৬৬০ UC',
        price: 750,
        costPrice: 695,
        enabled: true,
        popular: true,
      },
      {
        id: 'bgmi-1800',
        nameEn: '1800 UC',
        nameBn: '১৮০০ UC',
        price: 1900,
        costPrice: 1780,
        enabled: true,
      },
    ],
    updatedAt: NOW_ISO,
  },
  {
    id: 'game-freefire-diamonds',
    nameEn: 'Free Fire (Diamonds)',
    nameBn: 'ফ্রি ফায়ার (Diamonds)',
    currencyLabelEn: 'Diamonds & Memberships',
    currencyLabelBn: 'ডায়মন্ড ও মেম্বারশিপ',
    subtitleEn: 'Fast UID Diamond delivery, Weekly & Monthly Memberships',
    subtitleBn: 'ফ্রি ফায়ার UID-তে দ্রুত ডায়মন্ড ও উইকলি মেম্বারশিপ',
    inputMode: 'player_uid',
    imageUrl: TOPUP_IMAGES.freeFireDiamonds,
    enabled: true,
    priority: 2,
    packs: [
      {
        id: 'ff-100',
        nameEn: '100 Diamonds',
        nameBn: '১০০ ডায়মন্ড',
        price: 85,
        costPrice: 77,
        enabled: true,
        popular: true,
      },
      {
        id: 'ff-310',
        nameEn: '310 Diamonds',
        nameBn: '৩১০ ডায়মন্ড',
        price: 250,
        costPrice: 230,
        enabled: true,
      },
      {
        id: 'ff-weekly',
        nameEn: 'Weekly Membership',
        nameBn: 'উইকলি মেম্বারশিপ',
        price: 165,
        costPrice: 152,
        enabled: true,
        popular: true,
      },
      {
        id: 'ff-monthly',
        nameEn: 'Monthly Membership',
        nameBn: 'মান্থলি মেম্বারশিপ',
        price: 799,
        costPrice: 745,
        enabled: true,
      },
    ],
    updatedAt: NOW_ISO,
  },
  {
    id: 'game-google-play',
    nameEn: 'Google Play Redeem Code',
    nameBn: 'গুগল প্লে রিডিম কোড',
    currencyLabelEn: 'Official Gift Code',
    currencyLabelBn: 'অফিশিয়াল রিডিম কোড',
    subtitleEn: '16-digit Play Store voucher code delivered to Profile & WhatsApp',
    subtitleBn: 'প্রোফাইল ও হোয়াটসঅ্যাপে ১৬ সংখ্যার প্লে স্টোর রিডিম কোড',
    inputMode: 'redeem_contact',
    imageUrl: TOPUP_IMAGES.playRedeem,
    enabled: true,
    priority: 3,
    packs: [
      {
        id: 'gp-100',
        nameEn: '₹100 Play Store Code',
        nameBn: '₹১০০ প্লে স্টোর কোড',
        price: 100,
        costPrice: 95,
        enabled: true,
        popular: true,
      },
      {
        id: 'gp-250',
        nameEn: '₹250 Play Store Code',
        nameBn: '₹২৫০ প্লে স্টোর কোড',
        price: 250,
        costPrice: 238,
        enabled: true,
      },
      {
        id: 'gp-500',
        nameEn: '₹500 Play Store Code',
        nameBn: '₹৫০০ প্লে স্টোর কোড',
        price: 500,
        costPrice: 478,
        enabled: true,
        popular: true,
      },
      {
        id: 'gp-1000',
        nameEn: '₹1,000 Play Store Code',
        nameBn: '₹১,০০০ প্লে স্টোর কোড',
        price: 1000,
        costPrice: 960,
        enabled: true,
      },
    ],
    updatedAt: NOW_ISO,
  },
  {
    id: 'game-mobile-recharge',
    nameEn: 'Mobile Recharge',
    nameBn: 'মোবাইল রিচার্জ',
    currencyLabelEn: 'Jio / Airtel / Vi / BSNL',
    currencyLabelBn: 'জিও / এয়ারটেল / ভিআই',
    subtitleEn: 'Quick prepaid SIM recharge with instant UPI verification',
    subtitleBn: 'যেকোনো প্রিপেইড সিমে দ্রুত রিচার্জ — ইউপিআই পেমেন্টে',
    inputMode: 'mobile_recharge',
    imageUrl: TOPUP_IMAGES.mobileRecharge,
    enabled: true,
    priority: 4,
    packs: [
      {
        id: 'mr-19',
        nameEn: '₹19 Data Booster (1 GB)',
        nameBn: '₹১৯ ডেটা বুস্টার (১ জিবি)',
        price: 19,
        costPrice: 18,
        enabled: true,
      },
      {
        id: 'mr-239',
        nameEn: '₹239 Unlimited (28 Days)',
        nameBn: '₹২৩৯ আনলিমিটেড (২৮ দিন)',
        price: 239,
        costPrice: 232,
        enabled: true,
        popular: true,
      },
      {
        id: 'mr-299',
        nameEn: '₹299 1.5GB/Day (28 Days)',
        nameBn: '₹২৯৯ ১.৫ জিবি/দিন (২৮ দিন)',
        price: 299,
        costPrice: 290,
        enabled: true,
        popular: true,
      },
      {
        id: 'mr-666',
        nameEn: '₹666 Long Validity (84 Days)',
        nameBn: '₹৬৬৬ লং ভ্যালিডিটি (৮৪ দিন)',
        price: 666,
        costPrice: 646,
        enabled: true,
      },
    ],
    updatedAt: NOW_ISO,
  },
];

export const SAMPLE_TOPUP_ORDERS: TopUpOrder[] = [
  {
    id: 'topup-2001',
    orderCode: 'TOP-2001',
    gameId: 'game-bgmi-uc',
    gameNameEn: 'BGMI (UC)',
    gameNameBn: 'বিজিএমআই (BGMI UC)',
    packId: 'bgmi-325',
    packNameEn: '325 UC',
    packNameBn: '৩২৫ UC',
    inputMode: 'player_uid',
    targetId: '5194820341',
    inGameName: 'BengalSniper',
    customerName: 'Arjun Roy',
    customerPhone: '9832451120',
    amount: 380,
    costPrice: 350,
    profit: 30,
    paymentMethod: 'UPI',
    utrNumber: '633194820115',
    status: 'Pending Verification',
    createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    synced: true,
  },
  {
    id: 'topup-2000',
    orderCode: 'TOP-2000',
    gameId: 'game-google-play',
    gameNameEn: 'Google Play Redeem Code',
    gameNameBn: 'গুগল প্লে রিডিম কোড',
    packId: 'gp-100',
    packNameEn: '₹100 Play Store Code',
    packNameBn: '₹১০০ প্লে স্টোর কোড',
    inputMode: 'redeem_contact',
    targetId: '9832451120',
    customerName: 'Ananya Mondal',
    customerPhone: '9832451120',
    amount: 100,
    costPrice: 95,
    profit: 5,
    paymentMethod: 'UPI',
    utrNumber: '633188402917',
    status: 'Completed',
    redeemCode: 'GPLY-8X4M-9K2P-7Q5R',
    deliveryNote: 'Redeem directly in Google Play Store → Payments & Subscriptions.',
    verifiedBy: 'Sahajan Ali (Owner)',
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2.5 * 60 * 60 * 1000).toISOString(),
    synced: true,
  },
];

export const TOPUP_STATUS_ORDER: Record<TopUpOrderStatus, number> = {
  'Pending Verification': 0,
  Processing: 1,
  Completed: 2,
  Rejected: 3,
};

export function sanitizeUtrInput(raw: string): string {
  return String(raw || '').replace(/\D/g, '').slice(0, 12);
}

export function isValidUtrNumber(raw: string): boolean {
  return /^[0-9]{12}$/.test(String(raw || '').trim());
}

export function computePackProfit(price: number, costPrice: number): {
  profit: number;
  marginPercent: number;
} {
  const safePrice = Math.max(0, Number(price) || 0);
  const safeCost = Math.max(0, Number(costPrice) || 0);
  const profit = Number((safePrice - safeCost).toFixed(2));
  const marginPercent = safePrice > 0 ? Number(((profit / safePrice) * 100).toFixed(1)) : 0;
  return { profit, marginPercent };
}

export interface TopUpSubmissionValidation {
  valid: boolean;
  errorEn?: string;
  errorBn?: string;
  cleanUtr: string;
  cleanTargetId: string;
  cleanPhone: string;
}

export function validateTopUpSubmission(input: {
  game: TopUpGame | null | undefined;
  pack: TopUpPack | null | undefined;
  targetId: string;
  customerName: string;
  customerPhone: string;
  utrNumber: string;
}): TopUpSubmissionValidation {
  const cleanTargetId = String(input.targetId || '').trim();
  const cleanPhone = String(input.customerPhone || '').replace(/[^\d+]/g, '').trim();
  const cleanUtr = sanitizeUtrInput(input.utrNumber);

  if (!input.game || !input.game.enabled) {
    return {
      valid: false,
      errorEn: 'Please select an active game or recharge service.',
      errorBn: 'অনুগ্রহ করে একটি সক্রিয় গেম বা রিচার্জ সার্ভিস নির্বাচন করুন।',
      cleanUtr,
      cleanTargetId,
      cleanPhone,
    };
  }

  if (!input.pack || !input.pack.enabled || input.pack.price <= 0) {
    return {
      valid: false,
      errorEn: 'Please select a valid top-up pack.',
      errorBn: 'অনুগ্রহ করে একটি সঠিক টপ-আপ প্যাক নির্বাচন করুন।',
      cleanUtr,
      cleanTargetId,
      cleanPhone,
    };
  }

  if (cleanTargetId.length < 3 || cleanTargetId.length > 140) {
    const labelEn =
      input.game.inputMode === 'player_uid'
        ? 'Player UID / Character ID'
        : input.game.inputMode === 'mobile_recharge'
          ? 'Mobile Number to Recharge'
          : 'Mobile Number or Email for Redeem Code';
    const labelBn =
      input.game.inputMode === 'player_uid'
        ? 'প্লেয়ার UID / ক্যারেক্টার আইডি'
        : input.game.inputMode === 'mobile_recharge'
          ? 'রিচার্জ করার মোবাইল নম্বর'
          : 'রিডিম কোড পাওয়ার মোবাইল নম্বর বা ইমেইল';
    return {
      valid: false,
      errorEn: `Please enter a valid ${labelEn}.`,
      errorBn: `অনুগ্রহ করে সঠিক ${labelBn} লিখুন।`,
      cleanUtr,
      cleanTargetId,
      cleanPhone,
    };
  }

  if (!String(input.customerName || '').trim()) {
    return {
      valid: false,
      errorEn: 'Please enter your name.',
      errorBn: 'অনুগ্রহ করে আপনার নাম লিখুন।',
      cleanUtr,
      cleanTargetId,
      cleanPhone,
    };
  }

  const digitsPhone = cleanPhone.replace(/\D/g, '');
  if (digitsPhone.length < 10) {
    return {
      valid: false,
      errorEn: 'Please enter a valid 10-digit WhatsApp / Mobile number.',
      errorBn: 'অনুগ্রহ করে ১০ সংখ্যার সঠিক মোবাইল / হোয়াটসঅ্যাপ নম্বর লিখুন।',
      cleanUtr,
      cleanTargetId,
      cleanPhone,
    };
  }

  if (!isValidUtrNumber(cleanUtr)) {
    return {
      valid: false,
      errorEn: 'Enter the exact 12-digit UPI UTR / Transaction Reference Number after paying.',
      errorBn: 'UPI পেমেন্ট করার পর সঠিক ১২ সংখ্যার UTR / ট্রানজ্যাকশন আইডি লিখুন।',
      cleanUtr,
      cleanTargetId,
      cleanPhone,
    };
  }

  return {
    valid: true,
    cleanUtr,
    cleanTargetId,
    cleanPhone: digitsPhone.slice(-10),
  };
}

export function sortTopUpOrdersPendingFirst(orders: TopUpOrder[]): TopUpOrder[] {
  return [...orders].sort((a, b) => {
    const rankA = TOPUP_STATUS_ORDER[a.status] ?? 9;
    const rankB = TOPUP_STATUS_ORDER[b.status] ?? 9;
    if (rankA !== rankB) return rankA - rankB;
    return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
  });
}

export interface TopUpMetricsSummary {
  totalOrders: number;
  pendingCount: number;
  processingCount: number;
  completedCount: number;
  rejectedCount: number;
  completedRevenue: number;
  completedCost: number;
  completedProfit: number;
}

export function computeTopUpMetrics(orders: TopUpOrder[]): TopUpMetricsSummary {
  let pendingCount = 0;
  let processingCount = 0;
  let completedCount = 0;
  let rejectedCount = 0;
  let completedRevenue = 0;
  let completedCost = 0;
  let completedProfit = 0;

  for (const ord of orders) {
    if (ord.status === 'Pending Verification') pendingCount += 1;
    else if (ord.status === 'Processing') processingCount += 1;
    else if (ord.status === 'Completed') {
      completedCount += 1;
      completedRevenue += Number(ord.amount) || 0;
      completedCost += Number(ord.costPrice) || 0;
      completedProfit += Number(ord.profit) || 0;
    } else if (ord.status === 'Rejected') {
      rejectedCount += 1;
    }
  }

  return {
    totalOrders: orders.length,
    pendingCount,
    processingCount,
    completedCount,
    rejectedCount,
    completedRevenue: Number(completedRevenue.toFixed(2)),
    completedCost: Number(completedCost.toFixed(2)),
    completedProfit: Number(completedProfit.toFixed(2)),
  };
}

export function filterCustomerTopUpOrders(
  orders: TopUpOrder[],
  customerSession: CustomerSession | null,
  localOrderIds: string[],
  manualQuery = ''
): TopUpOrder[] {
  const cleanQuery = manualQuery.trim().toLowerCase();
  const cleanQueryDigits = cleanQuery.replace(/\D/g, '');
  const localIdSet = new Set(localOrderIds);
  const sessionDigits = (customerSession?.phone || '').replace(/\D/g, '').slice(-10);
  const sessionName = (customerSession?.name || '').trim().toLowerCase();

  const matched = orders.filter((ord) => {
    if (cleanQuery) {
      const ordPhoneDigits = ord.customerPhone.replace(/\D/g, '').slice(-10);
      return (
        ord.orderCode.toLowerCase().includes(cleanQuery) ||
        ord.targetId.toLowerCase().includes(cleanQuery) ||
        ord.utrNumber.includes(cleanQueryDigits || cleanQuery) ||
        (cleanQueryDigits.length >= 4 && ordPhoneDigits.includes(cleanQueryDigits))
      );
    }

    if (localIdSet.has(ord.id)) return true;

    if (customerSession) {
      const ordPhoneDigits = ord.customerPhone.replace(/\D/g, '').slice(-10);
      if (sessionDigits && ordPhoneDigits && sessionDigits === ordPhoneDigits) return true;
      if (sessionName && ord.customerName.trim().toLowerCase() === sessionName) return true;
    }

    return false;
  });

  return [...matched].sort(
    (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
  );
}

export function buildTopUpCustomerWhatsAppUrl(order: TopUpOrder, lang: Lang = 'en'): string {
  const digits = order.customerPhone.replace(/\D/g, '');
  const phoneWithCode = digits.length === 10 ? `91${digits}` : digits;
  const targetUrl = phoneWithCode ? `https://wa.me/${phoneWithCode}` : STORE_INFO.whatsappBaseUrl;

  const lines =
    lang === 'bn'
      ? [
          `*${STORE_INFO.nameBn}* — গেম টপ-আপ আপডেট`,
          `অর্ডার কোড: *${order.orderCode}*`,
          `সার্ভিস: ${order.gameNameBn} (${order.packNameBn})`,
          `ID / নম্বর: ${order.targetId}`,
          `মোট টাকা: ${formatINR(order.amount)} (UTR: ${order.utrNumber})`,
          `স্ট্যাটাস: *${order.status}*`,
          order.redeemCode ? `রিডিম কোড: *${order.redeemCode}*` : '',
          order.deliveryNote ? `নোট: ${order.deliveryNote}` : '',
          'ধন্যবাদ!',
        ].filter(Boolean)
      : [
          `*${STORE_INFO.name}* — Game Top-Up Update`,
          `Order Code: *${order.orderCode}*`,
          `Service: ${order.gameNameEn} (${order.packNameEn})`,
          `Target ID: ${order.targetId}`,
          `Amount: ${formatINR(order.amount)} (UTR: ${order.utrNumber})`,
          `Status: *${order.status}*`,
          order.redeemCode ? `Redeem Code: *${order.redeemCode}*` : '',
          order.deliveryNote ? `Note: ${order.deliveryNote}` : '',
          'Thank you for ordering with us!',
        ].filter(Boolean);

  return `${targetUrl}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildFirestoreTopUpGamePayload(game: TopUpGame): Record<string, unknown> {
  const cleanPacks = (Array.isArray(game.packs) ? game.packs : []).slice(0, 30).map((p, idx) => ({
    id: String(p.id || `pack-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `pack-${idx + 1}`,
    nameEn: String(p.nameEn || 'Pack').trim().slice(0, 100),
    nameBn: String(p.nameBn || p.nameEn || 'প্যাক').trim().slice(0, 100),
    price: Math.max(1, Number(p.price) || 1),
    costPrice: Math.max(0, Number(p.costPrice) || 0),
    enabled: Boolean(p.enabled),
    popular: Boolean(p.popular),
  }));

  return {
    id: String(game.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128),
    nameEn: String(game.nameEn).trim().slice(0, 120),
    nameBn: String(game.nameBn || game.nameEn).trim().slice(0, 120),
    currencyLabelEn: String(game.currencyLabelEn || '').trim().slice(0, 60),
    currencyLabelBn: String(game.currencyLabelBn || '').trim().slice(0, 60),
    subtitleEn: String(game.subtitleEn || '').trim().slice(0, 200),
    subtitleBn: String(game.subtitleBn || '').trim().slice(0, 200),
    inputMode:
      game.inputMode === 'redeem_contact' || game.inputMode === 'mobile_recharge'
        ? game.inputMode
        : 'player_uid',
    imageUrl: String(game.imageUrl || TOPUP_IMAGES.bannerHero).slice(0, 300),
    enabled: Boolean(game.enabled),
    priority: Math.max(0, Math.min(1000, Number(game.priority) || 0)),
    packs: cleanPacks,
    updatedAt: String(game.updatedAt || new Date().toISOString()).slice(0, 64),
  };
}

export function mapFirestoreDocToTopUpGame(raw: Record<string, unknown>): TopUpGame | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const nameEn = typeof raw.nameEn === 'string' && raw.nameEn.trim() ? raw.nameEn.trim() : '';
  if (!id || !nameEn) return null;

  const inputMode: TopUpInputMode =
    raw.inputMode === 'redeem_contact' || raw.inputMode === 'mobile_recharge'
      ? raw.inputMode
      : 'player_uid';

  const rawPacks = Array.isArray(raw.packs) ? raw.packs : [];
  const packs: TopUpPack[] = rawPacks
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 30)
    .map((p, idx) => ({
      id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `pack-${idx + 1}`,
      nameEn: typeof p.nameEn === 'string' && p.nameEn.trim() ? p.nameEn.trim() : `Pack ${idx + 1}`,
      nameBn:
        typeof p.nameBn === 'string' && p.nameBn.trim()
          ? p.nameBn.trim()
          : typeof p.nameEn === 'string'
            ? p.nameEn.trim()
            : `প্যাক ${idx + 1}`,
      price: Math.max(1, Number(p.price) || 1),
      costPrice: Math.max(0, Number(p.costPrice) || 0),
      enabled: p.enabled !== false,
      popular: Boolean(p.popular),
    }));

  return {
    id,
    nameEn,
    nameBn: typeof raw.nameBn === 'string' && raw.nameBn.trim() ? raw.nameBn.trim() : nameEn,
    currencyLabelEn: typeof raw.currencyLabelEn === 'string' ? raw.currencyLabelEn : 'Top-Up',
    currencyLabelBn: typeof raw.currencyLabelBn === 'string' ? raw.currencyLabelBn : 'টপ-আপ',
    subtitleEn: typeof raw.subtitleEn === 'string' ? raw.subtitleEn : '',
    subtitleBn: typeof raw.subtitleBn === 'string' ? raw.subtitleBn : '',
    inputMode,
    imageUrl:
      typeof raw.imageUrl === 'string' && raw.imageUrl.trim()
        ? raw.imageUrl.trim()
        : TOPUP_IMAGES.bannerHero,
    enabled: raw.enabled !== false,
    priority: Number.isFinite(Number(raw.priority)) ? Number(raw.priority) : 10,
    packs,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

export function buildFirestoreTopUpOrderPayload(order: TopUpOrder): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: String(order.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128),
    orderCode: String(order.orderCode).trim().slice(0, 40),
    gameId: String(order.gameId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128),
    gameNameEn: String(order.gameNameEn).trim().slice(0, 120),
    gameNameBn: String(order.gameNameBn || order.gameNameEn).trim().slice(0, 120),
    packId: String(order.packId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128),
    packNameEn: String(order.packNameEn).trim().slice(0, 120),
    packNameBn: String(order.packNameBn || order.packNameEn).trim().slice(0, 120),
    inputMode:
      order.inputMode === 'redeem_contact' || order.inputMode === 'mobile_recharge'
        ? order.inputMode
        : 'player_uid',
    targetId: String(order.targetId).trim().slice(0, 140),
    customerName: String(order.customerName).trim().slice(0, 120),
    customerPhone: String(order.customerPhone).trim().slice(0, 20),
    amount: Math.max(1, Number(order.amount) || 1),
    costPrice: Math.max(0, Number(order.costPrice) || 0),
    profit: Number(order.profit) || 0,
    paymentMethod: 'UPI',
    utrNumber: sanitizeUtrInput(order.utrNumber),
    status: order.status,
    createdAt: String(order.createdAt || new Date().toISOString()).slice(0, 64),
    updatedAt: String(order.updatedAt || new Date().toISOString()).slice(0, 64),
  };

  if (order.inGameName && order.inGameName.trim()) {
    payload.inGameName = order.inGameName.trim().slice(0, 100);
  }
  if (order.redeemCode && order.redeemCode.trim()) {
    payload.redeemCode = order.redeemCode.trim().slice(0, 160);
  }
  if (order.deliveryNote && order.deliveryNote.trim()) {
    payload.deliveryNote = order.deliveryNote.trim().slice(0, 300);
  }
  if (order.referralCode && order.referralCode.trim()) {
    payload.referralCode = order.referralCode.trim().toUpperCase().slice(0, 40);
  }
  if (order.ownerUid && order.ownerUid.trim()) {
    payload.ownerUid = order.ownerUid.trim().slice(0, 128);
  }
  if (order.verifiedBy && order.verifiedBy.trim()) {
    payload.verifiedBy = order.verifiedBy.trim().slice(0, 120);
  }
  return payload;
}

export function mapFirestoreDocToTopUpOrder(raw: Record<string, unknown>): TopUpOrder | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const orderCode = typeof raw.orderCode === 'string' && raw.orderCode.trim() ? raw.orderCode.trim() : '';
  const utrNumber = sanitizeUtrInput(String(raw.utrNumber || ''));
  const amount = Number(raw.amount);

  if (!id || !orderCode || !isValidUtrNumber(utrNumber) || !Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  const validStatuses: TopUpOrderStatus[] = [
    'Pending Verification',
    'Processing',
    'Completed',
    'Rejected',
  ];
  const status: TopUpOrderStatus = validStatuses.includes(raw.status as TopUpOrderStatus)
    ? (raw.status as TopUpOrderStatus)
    : 'Pending Verification';

  const costPrice = Number.isFinite(Number(raw.costPrice)) && Number(raw.costPrice) >= 0
    ? Number(raw.costPrice)
    : Number((amount * 0.92).toFixed(2));
  const profit = Number.isFinite(Number(raw.profit))
    ? Number(raw.profit)
    : Number((amount - costPrice).toFixed(2));

  return {
    id,
    orderCode,
    gameId: typeof raw.gameId === 'string' ? raw.gameId : 'game-custom',
    gameNameEn: typeof raw.gameNameEn === 'string' ? raw.gameNameEn : 'Game Top-Up',
    gameNameBn:
      typeof raw.gameNameBn === 'string'
        ? raw.gameNameBn
        : typeof raw.gameNameEn === 'string'
          ? raw.gameNameEn
          : 'গেম টপ-আপ',
    packId: typeof raw.packId === 'string' ? raw.packId : 'pack-custom',
    packNameEn: typeof raw.packNameEn === 'string' ? raw.packNameEn : 'Top-Up Pack',
    packNameBn:
      typeof raw.packNameBn === 'string'
        ? raw.packNameBn
        : typeof raw.packNameEn === 'string'
          ? raw.packNameEn
          : 'টপ-আপ প্যাক',
    inputMode:
      raw.inputMode === 'redeem_contact' || raw.inputMode === 'mobile_recharge'
        ? raw.inputMode
        : 'player_uid',
    targetId: typeof raw.targetId === 'string' ? raw.targetId : '',
    inGameName: typeof raw.inGameName === 'string' ? raw.inGameName : undefined,
    customerName: typeof raw.customerName === 'string' ? raw.customerName : 'Customer',
    customerPhone: typeof raw.customerPhone === 'string' ? raw.customerPhone : '',
    amount: Number(amount.toFixed(2)),
    costPrice: Number(costPrice.toFixed(2)),
    profit: Number(profit.toFixed(2)),
    paymentMethod: 'UPI',
    utrNumber,
    status,
    redeemCode: typeof raw.redeemCode === 'string' && raw.redeemCode.trim() ? raw.redeemCode.trim() : undefined,
    deliveryNote:
      typeof raw.deliveryNote === 'string' && raw.deliveryNote.trim()
        ? raw.deliveryNote.trim()
        : undefined,
    referralCode:
      typeof raw.referralCode === 'string' && raw.referralCode.trim()
        ? raw.referralCode.trim().toUpperCase()
        : undefined,
    ownerUid: typeof raw.ownerUid === 'string' ? raw.ownerUid : undefined,
    verifiedBy: typeof raw.verifiedBy === 'string' ? raw.verifiedBy : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    synced: true,
  };
}

export function mergeRemoteTopUpGamesWithLocal(
  localGames: TopUpGame[],
  remoteGames: TopUpGame[]
): TopUpGame[] {
  if (remoteGames.length === 0) return localGames;
  const byId = new Map<string, TopUpGame>();
  for (const g of localGames) byId.set(g.id, g);
  for (const r of remoteGames) {
    const existing = byId.get(r.id);
    if (!existing || (Date.parse(r.updatedAt) || 0) >= (Date.parse(existing.updatedAt) || 0)) {
      byId.set(r.id, r);
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.priority - b.priority);
}

export function mergeRemoteTopUpOrdersWithLocal(
  localOrders: TopUpOrder[],
  remoteOrders: TopUpOrder[]
): TopUpOrder[] {
  if (remoteOrders.length === 0) return localOrders;
  const byId = new Map<string, TopUpOrder>();
  for (const o of localOrders) byId.set(o.id, o);
  for (const r of remoteOrders) {
    const existing = byId.get(r.id);
    if (!existing || (Date.parse(r.updatedAt) || 0) >= (Date.parse(existing.updatedAt) || 0)) {
      byId.set(r.id, { ...r, synced: true });
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
  );
}
