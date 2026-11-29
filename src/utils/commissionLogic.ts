import { STORE_INFO } from '../data/storeConfig';
import {
  CommissionEntry,
  CommissionEntryStatus,
  CommissionMemberRole,
  CommissionPayout,
  CommissionPayoutMode,
  CommissionPayoutRequest,
  CommissionPayoutRequestStatus,
  CommissionRules,
  CommissionTriggerType,
  CustomerAccount,
  CustomerSession,
  DeliveryCommissionMode,
  Lang,
  MemberCommissionSummary,
  Order,
  RetailerAccount,
  StaffAccount,
  TopUpOrder,
} from '../types/store';
import { formatINR, toIstDateKey } from './storeLogic';

const NOW_ISO = new Date().toISOString();

export const DEFAULT_COMMISSION_RULES: CommissionRules = {
  id: 'commissionRules',
  deliveryMode: 'fixed',
  deliveryFixedAmount: 20,
  deliveryPercent: 3,
  deliveryBonusEnabled: true,
  deliveryBonusMinOrder: 500,
  deliveryBonusAmount: 10,
  pickerEnabled: true,
  pickerFixedAmount: 5,
  retailerGroceryPercent: 3,
  retailerTopUpPercent: 4,
  customerReferralEnabled: true,
  customerReferralAmount: 25,
  customerReferralMinOrder: 200,
  updatedBy: 'Sahajan Ali (Owner)',
  updatedAt: NOW_ISO,
};

export const SAMPLE_COMMISSION_ENTRIES: CommissionEntry[] = [
  {
    id: 'comm-delivery-ord-1001',
    triggerType: 'delivery_order',
    sourceOrderId: 'ord-1001',
    sourceOrderCode: 'ORD-1001',
    orderTotal: 645,
    beneficiaryId: 'staff-delivery',
    beneficiaryName: 'Imran Delivery',
    beneficiaryRole: 'delivery',
    beneficiaryPhone: '9647551208',
    rateLabel: '₹20 fixed + ₹10 bonus (≥ ₹500)',
    amount: 30,
    status: 'Pending',
    createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    synced: true,
  },
  {
    id: 'comm-picker-ord-1001',
    triggerType: 'picker_order',
    sourceOrderId: 'ord-1001',
    sourceOrderCode: 'ORD-1001',
    orderTotal: 645,
    beneficiaryId: 'staff-picker',
    beneficiaryName: 'Raju Picker',
    beneficiaryRole: 'picker',
    beneficiaryPhone: '9832114501',
    rateLabel: '₹5 per packed order',
    amount: 5,
    status: 'Pending',
    createdAt: new Date(Date.now() - 70 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 70 * 60 * 1000).toISOString(),
    synced: true,
  },
  {
    id: 'comm-topup-topup-2000',
    triggerType: 'retailer_topup_referral',
    sourceOrderId: 'topup-2000',
    sourceOrderCode: 'TOP-2000',
    orderTotal: 100,
    beneficiaryId: 'ret-1',
    beneficiaryName: 'Maa Kali Grocery',
    beneficiaryRole: 'retailer',
    beneficiaryPhone: '9733112200',
    referralCode: 'SHJ-RET-RET1',
    rateLabel: '4% Game Top-Up Agent',
    amount: 4,
    status: 'Pending',
    createdAt: new Date(Date.now() - 2.5 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 2.5 * 60 * 60 * 1000).toISOString(),
    synced: true,
  },
  {
    id: 'comm-delivery-ord-0998',
    triggerType: 'delivery_order',
    sourceOrderId: 'ord-0998',
    sourceOrderCode: 'ORD-0998',
    orderTotal: 420,
    beneficiaryId: 'staff-delivery',
    beneficiaryName: 'Imran Delivery',
    beneficiaryRole: 'delivery',
    beneficiaryPhone: '9647551208',
    rateLabel: '₹20 fixed per delivery',
    amount: 20,
    status: 'Paid',
    payoutId: 'cpay-1001',
    paidAt: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
    synced: true,
  },
];

export const SAMPLE_COMMISSION_PAYOUTS: CommissionPayout[] = [
  {
    id: 'cpay-1001',
    receiptNo: 'ECOM-1001',
    beneficiaryId: 'staff-delivery',
    beneficiaryName: 'Imran Delivery',
    beneficiaryRole: 'delivery',
    beneficiaryPhone: '9647551208',
    amount: 20,
    paymentMode: 'CASH',
    entryCount: 1,
    note: 'Previous day delivery commission settlement',
    settledBy: 'Sahajan Ali (Owner)',
    createdAt: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
    synced: true,
  },
];

export function sanitizeReferralCode(raw?: string | null): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 40);
}

/**
 * Generates a deterministic, easy-to-share referral/agent code for every
 * Delivery Rider, Picker, Retailer/Agent, or Customer.
 */
export function generateMemberReferralCode(
  role: CommissionMemberRole,
  memberId: string,
  memberName?: string
): string {
  const prefix =
    role === 'delivery'
      ? 'SHJ-RDR'
      : role === 'picker'
        ? 'SHJ-PKR'
        : role === 'retailer'
          ? 'SHJ-RET'
          : 'SHJ-CUS';

  const cleanId = String(memberId || '')
    .replace(/^staff-?/i, '')
    .replace(/^cust-?/i, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();

  if (cleanId.length >= 2 && cleanId.length <= 8) {
    return `${prefix}-${cleanId}`;
  }

  // Deterministic compact hash suffix for longer IDs (e.g., timestamps or UIDs)
  const seed = `${role}:${memberId}:${memberName || ''}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const suffix = (hash >>> 0).toString(36).toUpperCase().slice(0, 5).padStart(5, '0');
  const nameTag = String(memberName || '')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 3);
  return `${prefix}-${nameTag || 'M'}${suffix}`.slice(0, 24);
}

export interface CommissionMemberCandidate {
  memberId: string;
  memberName: string;
  memberRole: CommissionMemberRole;
  memberPhone?: string;
  memberUid?: string;
  referralCode: string;
}

export function collectCommissionMembers(params: {
  staffAccounts: StaffAccount[];
  retailers: RetailerAccount[];
  customerAccounts: CustomerAccount[];
  customerSession: CustomerSession | null;
  entries?: CommissionEntry[];
}): CommissionMemberCandidate[] {
  const byId = new Map<string, CommissionMemberCandidate>();

  for (const staff of params.staffAccounts) {
    if (staff.role === 'delivery' || staff.role === 'picker') {
      byId.set(staff.id, {
        memberId: staff.id,
        memberName: staff.name,
        memberRole: staff.role,
        memberPhone: staff.phone,
        referralCode: generateMemberReferralCode(staff.role, staff.id, staff.name),
      });
    }
  }

  for (const ret of params.retailers) {
    byId.set(ret.uid, {
      memberId: ret.uid,
      memberName: ret.shopName || ret.ownerName,
      memberRole: 'retailer',
      memberPhone: ret.phone,
      referralCode: generateMemberReferralCode('retailer', ret.uid, ret.shopName || ret.ownerName),
    });
  }

  for (const cust of params.customerAccounts) {
    byId.set(cust.id, {
      memberId: cust.id,
      memberName: cust.name,
      memberRole: 'customer',
      memberPhone: cust.phone,
      referralCode: generateMemberReferralCode('customer', cust.id, cust.name),
    });
  }

  if (params.customerSession && !byId.has(params.customerSession.id)) {
    byId.set(params.customerSession.id, {
      memberId: params.customerSession.id,
      memberName: params.customerSession.name,
      memberRole: 'customer',
      memberPhone: params.customerSession.phone,
      referralCode: generateMemberReferralCode(
        'customer',
        params.customerSession.id,
        params.customerSession.name
      ),
    });
  }

  // Ensure any historical beneficiary in the ledger is always included
  for (const entry of params.entries || []) {
    if (!byId.has(entry.beneficiaryId)) {
      byId.set(entry.beneficiaryId, {
        memberId: entry.beneficiaryId,
        memberName: entry.beneficiaryName,
        memberRole: entry.beneficiaryRole,
        memberPhone: entry.beneficiaryPhone,
        memberUid: entry.beneficiaryUid,
        referralCode:
          entry.referralCode ||
          generateMemberReferralCode(
            entry.beneficiaryRole,
            entry.beneficiaryId,
            entry.beneficiaryName
          ),
      });
    }
  }

  return Array.from(byId.values());
}

export function resolveReferralCodeOwner(
  rawCode: string | undefined | null,
  members: CommissionMemberCandidate[]
): CommissionMemberCandidate | null {
  const clean = sanitizeReferralCode(rawCode);
  if (!clean) return null;
  return members.find((m) => sanitizeReferralCode(m.referralCode) === clean) || null;
}

export function buildDeterministicCommissionEntryId(
  triggerType: CommissionTriggerType,
  sourceOrderId: string,
  beneficiaryId: string
): string {
  const cleanOrder = String(sourceOrderId || 'ord').replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanBeneficiary = String(beneficiaryId || 'mem').replace(/[^a-zA-Z0-9_-]/g, '');
  const shortTrigger =
    triggerType === 'delivery_order'
      ? 'delivery'
      : triggerType === 'picker_order'
        ? 'picker'
        : triggerType === 'retailer_grocery_referral'
          ? 'retgroc'
          : triggerType === 'retailer_topup_referral'
            ? 'rettopup'
            : 'custref';

  return `comm-${shortTrigger}-${cleanOrder}-${cleanBeneficiary}`.slice(0, 128);
}

export function hasDuplicateCommissionForOrder(
  entries: CommissionEntry[],
  triggerType: CommissionTriggerType,
  sourceOrderId: string,
  beneficiaryId: string
): boolean {
  const detId = buildDeterministicCommissionEntryId(triggerType, sourceOrderId, beneficiaryId);
  return entries.some(
    (e) =>
      e.id === detId ||
      (e.triggerType === triggerType &&
        e.sourceOrderId === sourceOrderId &&
        e.beneficiaryId === beneficiaryId)
  );
}

export function calculateDeliveryCommission(
  orderTotal: number,
  rules: CommissionRules
): { amount: number; rateLabel: string } {
  const safeTotal = Math.max(0, Number(orderTotal) || 0);
  let baseAmount = 0;
  let label = '';

  if (rules.deliveryMode === 'percentage') {
    const pct = Math.max(0, Math.min(50, Number(rules.deliveryPercent) || 0));
    baseAmount = Number(((safeTotal * pct) / 100).toFixed(2));
    label = `${pct}% of ${formatINR(safeTotal)}`;
  } else {
    baseAmount = Math.max(0, Number(rules.deliveryFixedAmount) || 0);
    label = `${formatINR(baseAmount)} fixed`;
  }

  let bonus = 0;
  if (
    rules.deliveryBonusEnabled &&
    rules.deliveryBonusAmount > 0 &&
    safeTotal >= Math.max(0, Number(rules.deliveryBonusMinOrder) || 0)
  ) {
    bonus = Math.max(0, Number(rules.deliveryBonusAmount) || 0);
    label = `${label} + ${formatINR(bonus)} bonus (≥ ${formatINR(rules.deliveryBonusMinOrder)})`;
  }

  const totalAmount = Number((baseAmount + bonus).toFixed(2));
  return { amount: totalAmount, rateLabel: label };
}

export function calculatePickerCommission(
  rules: CommissionRules
): { amount: number; rateLabel: string } {
  if (!rules.pickerEnabled) return { amount: 0, rateLabel: 'Disabled' };
  const amount = Math.max(0, Number(rules.pickerFixedAmount) || 0);
  return {
    amount: Number(amount.toFixed(2)),
    rateLabel: `${formatINR(amount)} per packed order`,
  };
}

export function calculateRetailerOrderCommission(
  orderTotal: number,
  source: 'grocery' | 'topup',
  rules: CommissionRules
): { amount: number; rateLabel: string } {
  const safeTotal = Math.max(0, Number(orderTotal) || 0);
  const pct =
    source === 'topup'
      ? Math.max(0, Math.min(50, Number(rules.retailerTopUpPercent) || 0))
      : Math.max(0, Math.min(50, Number(rules.retailerGroceryPercent) || 0));
  const amount = Number(((safeTotal * pct) / 100).toFixed(2));
  const label =
    source === 'topup' ? `${pct}% Game Top-Up Agent` : `${pct}% Referred Grocery Order`;
  return { amount, rateLabel: label };
}

function normalizePhone10(phone?: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

/**
 * Checks whether a customer (by phone) already has an earlier Delivered grocery order
 * or Completed Top-Up order, ensuring Customer Referral rewards are credited strictly
 * on the referred friend's FIRST completed order (and not on self-referrals).
 */
export function isEligibleForFirstOrderCustomerReferral(params: {
  customerPhone: string;
  referrerPhone?: string;
  currentOrderId: string;
  orderTotal: number;
  rules: CommissionRules;
  allOrders: Order[];
  allTopUpOrders: TopUpOrder[];
}): boolean {
  if (!params.rules.customerReferralEnabled || params.rules.customerReferralAmount <= 0) {
    return false;
  }
  if (params.orderTotal < Math.max(0, Number(params.rules.customerReferralMinOrder) || 0)) {
    return false;
  }
  const custPhone10 = normalizePhone10(params.customerPhone);
  const refPhone10 = normalizePhone10(params.referrerPhone);
  if (custPhone10 && refPhone10 && custPhone10 === refPhone10) {
    // Prevent self-referral
    return false;
  }
  if (!custPhone10) return true;

  const hadPreviousGrocery = params.allOrders.some(
    (o) =>
      o.id !== params.currentOrderId &&
      o.status === 'Delivered' &&
      normalizePhone10(o.customerPhone) === custPhone10
  );
  if (hadPreviousGrocery) return false;

  const hadPreviousTopUp = params.allTopUpOrders.some(
    (t) =>
      t.id !== params.currentOrderId &&
      t.status === 'Completed' &&
      normalizePhone10(t.customerPhone) === custPhone10
  );
  return !hadPreviousTopUp;
}

export interface CommissionOverviewMetrics {
  totalGenerated: number;
  pendingPayouts: number;
  totalPaidOut: number;
  openRequestsCount: number;
  openRequestsAmount: number;
  totalEntriesCount: number;
}

export function computeCommissionOverview(
  entries: CommissionEntry[],
  payouts: CommissionPayout[],
  requests: CommissionPayoutRequest[]
): CommissionOverviewMetrics {
  let totalGenerated = 0;
  let pendingPayouts = 0;
  let entriesPaid = 0;

  for (const e of entries) {
    const amt = Math.max(0, Number(e.amount) || 0);
    totalGenerated += amt;
    if (e.status === 'Paid') entriesPaid += amt;
    else pendingPayouts += amt;
  }

  const payoutsSum = payouts.reduce((sum, p) => sum + Math.max(0, Number(p.amount) || 0), 0);
  const totalPaidOut = Math.max(entriesPaid, payoutsSum);

  const openRequests = requests.filter((r) => r.status === 'Pending');
  const openRequestsAmount = openRequests.reduce(
    (sum, r) => sum + Math.max(0, Number(r.amount) || 0),
    0
  );

  return {
    totalGenerated: Number(totalGenerated.toFixed(2)),
    pendingPayouts: Number(pendingPayouts.toFixed(2)),
    totalPaidOut: Number(totalPaidOut.toFixed(2)),
    openRequestsCount: openRequests.length,
    openRequestsAmount: Number(openRequestsAmount.toFixed(2)),
    totalEntriesCount: entries.length,
  };
}

export function buildMemberCommissionSummaries(
  entries: CommissionEntry[],
  payouts: CommissionPayout[],
  requests: CommissionPayoutRequest[],
  members: CommissionMemberCandidate[]
): MemberCommissionSummary[] {
  const map = new Map<string, MemberCommissionSummary>();

  for (const m of members) {
    map.set(m.memberId, {
      memberId: m.memberId,
      memberName: m.memberName,
      memberRole: m.memberRole,
      memberPhone: m.memberPhone,
      referralCode: m.referralCode,
      totalEarned: 0,
      paidAmount: 0,
      pendingBalance: 0,
      pendingEntriesCount: 0,
      totalEntriesCount: 0,
    });
  }

  for (const entry of entries) {
    let row = map.get(entry.beneficiaryId);
    if (!row) {
      row = {
        memberId: entry.beneficiaryId,
        memberName: entry.beneficiaryName,
        memberRole: entry.beneficiaryRole,
        memberPhone: entry.beneficiaryPhone,
        referralCode:
          entry.referralCode ||
          generateMemberReferralCode(
            entry.beneficiaryRole,
            entry.beneficiaryId,
            entry.beneficiaryName
          ),
        totalEarned: 0,
        paidAmount: 0,
        pendingBalance: 0,
        pendingEntriesCount: 0,
        totalEntriesCount: 0,
      };
      map.set(entry.beneficiaryId, row);
    }

    const amt = Math.max(0, Number(entry.amount) || 0);
    row.totalEarned = Number((row.totalEarned + amt).toFixed(2));
    row.totalEntriesCount += 1;
    if (entry.status === 'Paid') {
      row.paidAmount = Number((row.paidAmount + amt).toFixed(2));
    } else {
      row.pendingBalance = Number((row.pendingBalance + amt).toFixed(2));
      row.pendingEntriesCount += 1;
    }
  }

  // Ensure payouts are reflected even if entries were pruned
  const payoutByMember = new Map<string, number>();
  for (const p of payouts) {
    payoutByMember.set(
      p.beneficiaryId,
      Number(((payoutByMember.get(p.beneficiaryId) || 0) + (Number(p.amount) || 0)).toFixed(2))
    );
  }
  for (const [memberId, paidSum] of payoutByMember.entries()) {
    const row = map.get(memberId);
    if (row && paidSum > row.paidAmount) {
      row.paidAmount = paidSum;
    }
  }

  for (const req of requests) {
    if (req.status !== 'Pending') continue;
    const row = map.get(req.beneficiaryId);
    if (row && !row.openRequest) {
      row.openRequest = req;
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (Boolean(b.openRequest) !== Boolean(a.openRequest)) {
      return Number(Boolean(b.openRequest)) - Number(Boolean(a.openRequest));
    }
    if (b.pendingBalance !== a.pendingBalance) return b.pendingBalance - a.pendingBalance;
    return b.totalEarned - a.totalEarned;
  });
}

export interface MemberWalletSummary {
  pendingBalance: number;
  todaysEarnings: number;
  totalPaidOut: number;
  totalEarned: number;
  recentEntries: CommissionEntry[];
  recentPayouts: CommissionPayout[];
  openRequest: CommissionPayoutRequest | null;
}

export function computeMemberWalletSummary(
  memberId: string,
  entries: CommissionEntry[],
  payouts: CommissionPayout[],
  requests: CommissionPayoutRequest[],
  todayIst: string = toIstDateKey(new Date().toISOString())
): MemberWalletSummary {
  const memberEntries = entries
    .filter((e) => e.beneficiaryId === memberId)
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));

  const memberPayouts = payouts
    .filter((p) => p.beneficiaryId === memberId)
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));

  let pendingBalance = 0;
  let todaysEarnings = 0;
  let totalEarned = 0;
  let entriesPaid = 0;

  for (const e of memberEntries) {
    const amt = Math.max(0, Number(e.amount) || 0);
    totalEarned += amt;
    if (e.status === 'Pending') pendingBalance += amt;
    else entriesPaid += amt;
    if (toIstDateKey(e.createdAt) === todayIst) {
      todaysEarnings += amt;
    }
  }

  const payoutsTotal = memberPayouts.reduce((sum, p) => sum + Math.max(0, Number(p.amount) || 0), 0);
  const totalPaidOut = Math.max(entriesPaid, payoutsTotal);
  const openRequest =
    requests.find((r) => r.beneficiaryId === memberId && r.status === 'Pending') || null;

  return {
    pendingBalance: Number(pendingBalance.toFixed(2)),
    todaysEarnings: Number(todaysEarnings.toFixed(2)),
    totalPaidOut: Number(totalPaidOut.toFixed(2)),
    totalEarned: Number(totalEarned.toFixed(2)),
    recentEntries: memberEntries,
    recentPayouts: memberPayouts,
    openRequest,
  };
}

export function buildReferralWhatsAppShareUrl(
  referralCode: string,
  memberName: string,
  lang: Lang = 'bn',
  originUrl?: string
): string {
  const cleanCode = sanitizeReferralCode(referralCode);
  const link = originUrl ? `${originUrl}?ref=${encodeURIComponent(cleanCode)}` : '';

  const text =
    lang === 'bn'
      ? [
          `*${STORE_INFO.nameBn}* (${STORE_INFO.locationBn}) থেকে তাজা মুদি ও গেম টপ-আপ অর্ডার করুন!`,
          `আমার রেফারেল / এজেন্ট কোড: *${cleanCode}*`,
          `অর্ডার করার সময় চেকআউটে এই কোডটি ব্যবহার করুন।`,
          link ? `শপ লিংক: ${link}` : '',
          `— ${memberName}`,
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `Order fresh groceries & instant Game Top-Up from *${STORE_INFO.name}* (${STORE_INFO.location})!`,
          `Use my Referral / Agent Code: *${cleanCode}* at checkout.`,
          link ? `Shop link: ${link}` : '',
          `— ${memberName}`,
        ]
          .filter(Boolean)
          .join('\n');

  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildPayoutReceiptWhatsAppUrl(
  payout: CommissionPayout,
  lang: Lang = 'bn'
): string {
  const digits = String(payout.beneficiaryPhone || '').replace(/\D/g, '');
  const phone10 = digits.length >= 10 ? digits.slice(-10) : '';
  const target = phone10 ? `https://wa.me/91${phone10}` : STORE_INFO.whatsappBaseUrl;

  const lines =
    lang === 'bn'
      ? [
          `*${STORE_INFO.nameBn}* — ই-কমিশন পেমেন্ট রসিদ`,
          `রসিদ নম্বর: *${payout.receiptNo}*`,
          `প্রাপক: ${payout.beneficiaryName}`,
          `মোট পরিশোধ: *${formatINR(payout.amount)}* (${payout.paymentMode})`,
          `সেটেল করা এন্ট্রি: ${payout.entryCount}টি`,
          payout.note ? `নোট: ${payout.note}` : '',
          `ধন্যবাদ!`,
        ].filter(Boolean)
      : [
          `*${STORE_INFO.name}* — E-Commission Payout Receipt`,
          `Receipt No: *${payout.receiptNo}*`,
          `Paid To: ${payout.beneficiaryName}`,
          `Amount Settled: *${formatINR(payout.amount)}* (${payout.paymentMode})`,
          `Entries Settled: ${payout.entryCount}`,
          payout.note ? `Note: ${payout.note}` : '',
          `Thank you!`,
        ].filter(Boolean);

  return `${target}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function normalizeCommissionRules(raw: unknown): CommissionRules {
  const now = new Date().toISOString();
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_COMMISSION_RULES, updatedAt: now };
  }
  const rec = raw as Record<string, unknown>;
  const deliveryMode: DeliveryCommissionMode =
    rec.deliveryMode === 'percentage' ? 'percentage' : 'fixed';

  const clampNum = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Number(Math.max(min, Math.min(max, n)).toFixed(2));
  };

  return {
    id: 'commissionRules',
    deliveryMode,
    deliveryFixedAmount: clampNum(
      rec.deliveryFixedAmount,
      DEFAULT_COMMISSION_RULES.deliveryFixedAmount,
      0,
      10000
    ),
    deliveryPercent: clampNum(
      rec.deliveryPercent,
      DEFAULT_COMMISSION_RULES.deliveryPercent,
      0,
      50
    ),
    deliveryBonusEnabled:
      typeof rec.deliveryBonusEnabled === 'boolean'
        ? rec.deliveryBonusEnabled
        : DEFAULT_COMMISSION_RULES.deliveryBonusEnabled,
    deliveryBonusMinOrder: clampNum(
      rec.deliveryBonusMinOrder,
      DEFAULT_COMMISSION_RULES.deliveryBonusMinOrder,
      0,
      100000
    ),
    deliveryBonusAmount: clampNum(
      rec.deliveryBonusAmount,
      DEFAULT_COMMISSION_RULES.deliveryBonusAmount,
      0,
      5000
    ),
    pickerEnabled:
      typeof rec.pickerEnabled === 'boolean'
        ? rec.pickerEnabled
        : DEFAULT_COMMISSION_RULES.pickerEnabled,
    pickerFixedAmount: clampNum(
      rec.pickerFixedAmount,
      DEFAULT_COMMISSION_RULES.pickerFixedAmount,
      0,
      5000
    ),
    retailerGroceryPercent: clampNum(
      rec.retailerGroceryPercent,
      DEFAULT_COMMISSION_RULES.retailerGroceryPercent,
      0,
      50
    ),
    retailerTopUpPercent: clampNum(
      rec.retailerTopUpPercent,
      DEFAULT_COMMISSION_RULES.retailerTopUpPercent,
      0,
      50
    ),
    customerReferralEnabled:
      typeof rec.customerReferralEnabled === 'boolean'
        ? rec.customerReferralEnabled
        : DEFAULT_COMMISSION_RULES.customerReferralEnabled,
    customerReferralAmount: clampNum(
      rec.customerReferralAmount,
      DEFAULT_COMMISSION_RULES.customerReferralAmount,
      0,
      5000
    ),
    customerReferralMinOrder: clampNum(
      rec.customerReferralMinOrder,
      DEFAULT_COMMISSION_RULES.customerReferralMinOrder,
      0,
      100000
    ),
    updatedBy: typeof rec.updatedBy === 'string' ? rec.updatedBy.slice(0, 120) : undefined,
    updatedAt: typeof rec.updatedAt === 'string' && rec.updatedAt ? rec.updatedAt.slice(0, 64) : now,
  };
}

export function buildFirestoreCommissionRulesPayload(
  rules: CommissionRules
): Record<string, unknown> {
  const n = normalizeCommissionRules(rules);
  const payload: Record<string, unknown> = {
    id: 'commissionRules',
    deliveryMode: n.deliveryMode,
    deliveryFixedAmount: n.deliveryFixedAmount,
    deliveryPercent: n.deliveryPercent,
    deliveryBonusEnabled: n.deliveryBonusEnabled,
    deliveryBonusMinOrder: n.deliveryBonusMinOrder,
    deliveryBonusAmount: n.deliveryBonusAmount,
    pickerEnabled: n.pickerEnabled,
    pickerFixedAmount: n.pickerFixedAmount,
    retailerGroceryPercent: n.retailerGroceryPercent,
    retailerTopUpPercent: n.retailerTopUpPercent,
    customerReferralEnabled: n.customerReferralEnabled,
    customerReferralAmount: n.customerReferralAmount,
    customerReferralMinOrder: n.customerReferralMinOrder,
    updatedAt: n.updatedAt,
  };
  if (n.updatedBy && n.updatedBy.trim()) {
    payload.updatedBy = n.updatedBy.trim().slice(0, 120);
  }
  return payload;
}

export function buildFirestoreCommissionEntryPayload(
  entry: CommissionEntry
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: String(entry.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128),
    triggerType: entry.triggerType,
    sourceOrderId: String(entry.sourceOrderId).trim().slice(0, 128),
    sourceOrderCode: String(entry.sourceOrderCode).trim().slice(0, 40),
    orderTotal: Math.max(0, Number(entry.orderTotal) || 0),
    beneficiaryId: String(entry.beneficiaryId).trim().slice(0, 128),
    beneficiaryName: String(entry.beneficiaryName).trim().slice(0, 120),
    beneficiaryRole: entry.beneficiaryRole,
    amount: Math.max(0.01, Number(entry.amount) || 0.01),
    status: entry.status === 'Paid' ? 'Paid' : 'Pending',
    createdAt: String(entry.createdAt || new Date().toISOString()).slice(0, 64),
    updatedAt: String(entry.updatedAt || new Date().toISOString()).slice(0, 64),
  };
  if (entry.beneficiaryPhone?.trim()) {
    payload.beneficiaryPhone = entry.beneficiaryPhone.trim().slice(0, 20);
  }
  if (entry.beneficiaryUid?.trim()) {
    payload.beneficiaryUid = entry.beneficiaryUid.trim().slice(0, 128);
  }
  if (entry.referralCode?.trim()) {
    payload.referralCode = sanitizeReferralCode(entry.referralCode);
  }
  if (entry.rateLabel?.trim()) {
    payload.rateLabel = entry.rateLabel.trim().slice(0, 120);
  }
  if (entry.payoutId?.trim()) {
    payload.payoutId = entry.payoutId.trim().slice(0, 128);
  }
  if (entry.paidAt?.trim()) {
    payload.paidAt = entry.paidAt.trim().slice(0, 64);
  }
  return payload;
}

export function mapFirestoreDocToCommissionEntry(
  raw: Record<string, unknown>
): CommissionEntry | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const beneficiaryId =
    typeof raw.beneficiaryId === 'string' && raw.beneficiaryId.trim()
      ? raw.beneficiaryId.trim()
      : '';
  const amount = Number(raw.amount);
  if (!id || !beneficiaryId || !Number.isFinite(amount) || amount <= 0) return null;

  const validRoles: CommissionMemberRole[] = ['delivery', 'picker', 'retailer', 'customer'];
  const role: CommissionMemberRole = validRoles.includes(raw.beneficiaryRole as CommissionMemberRole)
    ? (raw.beneficiaryRole as CommissionMemberRole)
    : 'delivery';

  const validTriggers: CommissionTriggerType[] = [
    'delivery_order',
    'picker_order',
    'retailer_grocery_referral',
    'retailer_topup_referral',
    'customer_referral',
  ];
  const triggerType: CommissionTriggerType = validTriggers.includes(
    raw.triggerType as CommissionTriggerType
  )
    ? (raw.triggerType as CommissionTriggerType)
    : 'delivery_order';

  const status: CommissionEntryStatus = raw.status === 'Paid' ? 'Paid' : 'Pending';

  return {
    id,
    triggerType,
    sourceOrderId: typeof raw.sourceOrderId === 'string' ? raw.sourceOrderId : id,
    sourceOrderCode: typeof raw.sourceOrderCode === 'string' ? raw.sourceOrderCode : 'ORD',
    orderTotal: Math.max(0, Number(raw.orderTotal) || 0),
    beneficiaryId,
    beneficiaryName: typeof raw.beneficiaryName === 'string' ? raw.beneficiaryName : 'Member',
    beneficiaryRole: role,
    beneficiaryPhone: typeof raw.beneficiaryPhone === 'string' ? raw.beneficiaryPhone : undefined,
    beneficiaryUid: typeof raw.beneficiaryUid === 'string' ? raw.beneficiaryUid : undefined,
    referralCode: typeof raw.referralCode === 'string' ? raw.referralCode : undefined,
    rateLabel: typeof raw.rateLabel === 'string' ? raw.rateLabel : undefined,
    amount: Number(amount.toFixed(2)),
    status,
    payoutId: typeof raw.payoutId === 'string' ? raw.payoutId : undefined,
    paidAt: typeof raw.paidAt === 'string' ? raw.paidAt : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    synced: true,
  };
}

export function buildFirestoreCommissionPayoutPayload(
  payout: CommissionPayout
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: String(payout.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128),
    receiptNo: String(payout.receiptNo).trim().slice(0, 40),
    beneficiaryId: String(payout.beneficiaryId).trim().slice(0, 128),
    beneficiaryName: String(payout.beneficiaryName).trim().slice(0, 120),
    beneficiaryRole: payout.beneficiaryRole,
    amount: Math.max(0.01, Number(payout.amount) || 0.01),
    paymentMode: payout.paymentMode === 'UPI' ? 'UPI' : 'CASH',
    entryCount: Math.max(0, Math.floor(Number(payout.entryCount) || 0)),
    createdAt: String(payout.createdAt || new Date().toISOString()).slice(0, 64),
  };
  if (payout.beneficiaryPhone?.trim()) {
    payload.beneficiaryPhone = payout.beneficiaryPhone.trim().slice(0, 20);
  }
  if (payout.beneficiaryUid?.trim()) {
    payload.beneficiaryUid = payout.beneficiaryUid.trim().slice(0, 128);
  }
  if (payout.expenseId?.trim()) {
    payload.expenseId = payout.expenseId.trim().slice(0, 128);
  }
  if (payout.note?.trim()) {
    payload.note = payout.note.trim().slice(0, 240);
  }
  if (payout.settledBy?.trim()) {
    payload.settledBy = payout.settledBy.trim().slice(0, 120);
  }
  return payload;
}

export function mapFirestoreDocToCommissionPayout(
  raw: Record<string, unknown>
): CommissionPayout | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const receiptNo =
    typeof raw.receiptNo === 'string' && raw.receiptNo.trim() ? raw.receiptNo.trim() : '';
  const amount = Number(raw.amount);
  if (!id || !receiptNo || !Number.isFinite(amount) || amount <= 0) return null;

  const validRoles: CommissionMemberRole[] = ['delivery', 'picker', 'retailer', 'customer'];
  const role: CommissionMemberRole = validRoles.includes(raw.beneficiaryRole as CommissionMemberRole)
    ? (raw.beneficiaryRole as CommissionMemberRole)
    : 'delivery';

  const mode: CommissionPayoutMode = raw.paymentMode === 'UPI' ? 'UPI' : 'CASH';

  return {
    id,
    receiptNo,
    beneficiaryId: typeof raw.beneficiaryId === 'string' ? raw.beneficiaryId : '',
    beneficiaryName: typeof raw.beneficiaryName === 'string' ? raw.beneficiaryName : 'Member',
    beneficiaryRole: role,
    beneficiaryPhone: typeof raw.beneficiaryPhone === 'string' ? raw.beneficiaryPhone : undefined,
    beneficiaryUid: typeof raw.beneficiaryUid === 'string' ? raw.beneficiaryUid : undefined,
    amount: Number(amount.toFixed(2)),
    paymentMode: mode,
    entryCount: Math.max(0, Math.floor(Number(raw.entryCount) || 0)),
    expenseId: typeof raw.expenseId === 'string' ? raw.expenseId : undefined,
    note: typeof raw.note === 'string' ? raw.note : undefined,
    settledBy: typeof raw.settledBy === 'string' ? raw.settledBy : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    synced: true,
  };
}

export function buildFirestoreCommissionPayoutRequestPayload(
  req: CommissionPayoutRequest
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: String(req.id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128),
    beneficiaryId: String(req.beneficiaryId).trim().slice(0, 128),
    beneficiaryName: String(req.beneficiaryName).trim().slice(0, 120),
    beneficiaryRole: req.beneficiaryRole,
    amount: Math.max(0.01, Number(req.amount) || 0.01),
    preferredMode: req.preferredMode === 'UPI' ? 'UPI' : 'CASH',
    status: req.status,
    createdAt: String(req.createdAt || new Date().toISOString()).slice(0, 64),
    updatedAt: String(req.updatedAt || new Date().toISOString()).slice(0, 64),
  };
  if (req.beneficiaryPhone?.trim()) {
    payload.beneficiaryPhone = req.beneficiaryPhone.trim().slice(0, 20);
  }
  if (req.beneficiaryUid?.trim()) {
    payload.beneficiaryUid = req.beneficiaryUid.trim().slice(0, 128);
  }
  if (req.note?.trim()) {
    payload.note = req.note.trim().slice(0, 240);
  }
  if (req.payoutId?.trim()) {
    payload.payoutId = req.payoutId.trim().slice(0, 128);
  }
  return payload;
}

export function mapFirestoreDocToCommissionPayoutRequest(
  raw: Record<string, unknown>
): CommissionPayoutRequest | null {
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  const beneficiaryId =
    typeof raw.beneficiaryId === 'string' && raw.beneficiaryId.trim()
      ? raw.beneficiaryId.trim()
      : '';
  const amount = Number(raw.amount);
  if (!id || !beneficiaryId || !Number.isFinite(amount) || amount <= 0) return null;

  const validRoles: CommissionMemberRole[] = ['delivery', 'picker', 'retailer', 'customer'];
  const role: CommissionMemberRole = validRoles.includes(raw.beneficiaryRole as CommissionMemberRole)
    ? (raw.beneficiaryRole as CommissionMemberRole)
    : 'delivery';

  const validStatuses: CommissionPayoutRequestStatus[] = ['Pending', 'Paid', 'Dismissed'];
  const status: CommissionPayoutRequestStatus = validStatuses.includes(
    raw.status as CommissionPayoutRequestStatus
  )
    ? (raw.status as CommissionPayoutRequestStatus)
    : 'Pending';

  return {
    id,
    beneficiaryId,
    beneficiaryName: typeof raw.beneficiaryName === 'string' ? raw.beneficiaryName : 'Member',
    beneficiaryRole: role,
    beneficiaryPhone: typeof raw.beneficiaryPhone === 'string' ? raw.beneficiaryPhone : undefined,
    beneficiaryUid: typeof raw.beneficiaryUid === 'string' ? raw.beneficiaryUid : undefined,
    amount: Number(amount.toFixed(2)),
    preferredMode: raw.preferredMode === 'UPI' ? 'UPI' : 'CASH',
    note: typeof raw.note === 'string' ? raw.note : undefined,
    status,
    payoutId: typeof raw.payoutId === 'string' ? raw.payoutId : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    synced: true,
  };
}

export function mergeRemoteCommissionEntries(
  local: CommissionEntry[],
  remote: CommissionEntry[]
): CommissionEntry[] {
  if (remote.length === 0) return local;
  const byId = new Map<string, CommissionEntry>();
  for (const item of local) byId.set(item.id, item);
  for (const r of remote) {
    const existing = byId.get(r.id);
    if (!existing || (Date.parse(r.updatedAt) || 0) >= (Date.parse(existing.updatedAt) || 0)) {
      byId.set(r.id, { ...r, synced: true });
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
  );
}

export function mergeRemoteCommissionPayouts(
  local: CommissionPayout[],
  remote: CommissionPayout[]
): CommissionPayout[] {
  if (remote.length === 0) return local;
  const byId = new Map<string, CommissionPayout>();
  for (const item of local) byId.set(item.id, item);
  for (const r of remote) {
    byId.set(r.id, { ...r, synced: true });
  }
  return Array.from(byId.values()).sort(
    (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
  );
}

export function mergeRemoteCommissionPayoutRequests(
  local: CommissionPayoutRequest[],
  remote: CommissionPayoutRequest[]
): CommissionPayoutRequest[] {
  if (remote.length === 0) return local;
  const byId = new Map<string, CommissionPayoutRequest>();
  for (const item of local) byId.set(item.id, item);
  for (const r of remote) {
    const existing = byId.get(r.id);
    if (!existing || (Date.parse(r.updatedAt) || 0) >= (Date.parse(existing.updatedAt) || 0)) {
      byId.set(r.id, { ...r, synced: true });
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
  );
}
