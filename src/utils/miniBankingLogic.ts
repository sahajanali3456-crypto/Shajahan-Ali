import { STORE_INFO } from '../data/storeConfig';
import {
  BankingLedgerConfig,
  BankingMethod,
  BankingServiceMode,
  BankingTransaction,
  BankingTxStatus,
  BankingTxType,
  CustomerSession,
  Lang,
} from '../types/store';
import { buildPdfFromJpegBytes } from './invoiceLogic';
import { toIstDateKey } from './storeLogic';

export const POPULAR_INDIAN_BANKS: string[] = [
  'State Bank of India (SBI)',
  'Punjab National Bank (PNB)',
  'Bangiya Gramin Vikash Bank (BGVB)',
  'Bank of Baroda (BOB)',
  'Canara Bank',
  'Union Bank of India',
  'UCO Bank',
  'Indian Bank',
  'HDFC Bank',
  'Axis Bank',
  'ICICI Bank',
  'India Post Payments Bank (IPPB)',
  'Airtel Payments Bank',
  'Paytm Payments Bank',
];

export const WITHDRAWAL_METHODS: { value: BankingMethod; labelEn: string; labelBn: string }[] = [
  { value: 'AEPS', labelEn: 'AEPS / Fingerprint at Shop', labelBn: 'AEPS / ফিঙ্গারপ্রিন্ট (দোকানে)' },
  { value: 'Micro-ATM', labelEn: 'Micro-ATM (Debit Card)', labelBn: 'মাইক্রো-এটিএম (কার্ড)' },
  { value: 'UPI-to-Cash', labelEn: 'UPI-to-Cash', labelBn: 'UPI থেকে নগদ টাকা' },
];

export const DEPOSIT_METHODS: { value: BankingMethod; labelEn: string; labelBn: string }[] = [
  { value: 'Money Transfer', labelEn: 'Cash Deposit / Money Transfer (DMT)', labelBn: 'টাকা জমা / মানি ট্রান্সফার (DMT)' },
  { value: 'AEPS', labelEn: 'AEPS Cash Deposit', labelBn: 'AEPS টাকা জমা' },
];

export const DEFAULT_BANKING_LEDGER_CONFIG: BankingLedgerConfig = {
  id: 'bankingConfig',
  openingCashInHand: 25000,
  openingBankWalletBalance: 40000,
  defaultWithdrawalFee: 10,
  defaultDepositFee: 20,
};

export function normalizeBankingLedgerConfig(
  raw?: Partial<BankingLedgerConfig> | null
): BankingLedgerConfig {
  const openingCash = Number(raw?.openingCashInHand);
  const openingWallet = Number(raw?.openingBankWalletBalance);
  const wFee = Number(raw?.defaultWithdrawalFee);
  const dFee = Number(raw?.defaultDepositFee);
  return {
    id: 'bankingConfig',
    openingCashInHand: Number.isFinite(openingCash) && openingCash >= 0 ? openingCash : 25000,
    openingBankWalletBalance:
      Number.isFinite(openingWallet) && openingWallet >= 0 ? openingWallet : 40000,
    defaultWithdrawalFee: Number.isFinite(wFee) && wFee >= 0 ? wFee : 10,
    defaultDepositFee: Number.isFinite(dFee) && dFee >= 0 ? dFee : 20,
    updatedBy: typeof raw?.updatedBy === 'string' ? raw.updatedBy : undefined,
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

export function sanitizeBankingMobile(raw: string): string {
  return raw.replace(/\D/g, '').slice(-10);
}

/**
 * Privacy Guard: Detects accidental entry of a 12-digit Aadhaar number (e.g. "1234 5678 9012" or "123456789012")
 * in free-text note/address fields so full 12-digit Aadhaar numbers are NEVER saved in the database.
 */
export function containsAadhaarNumberPattern(raw: string): boolean {
  if (!raw) return false;
  return /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(raw);
}

export function generateBankingTxCode(existing: BankingTransaction[]): string {
  let maxNum = 1000;
  for (const tx of existing) {
    const m = /^BNK-(\d+)$/i.exec((tx.txCode || '').trim());
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `BNK-${maxNum + 1}`;
}

export function getBankingStatusLabel(status: BankingTxStatus, lang: Lang): string {
  if (lang === 'bn') {
    switch (status) {
      case 'Pending':
        return 'অপেক্ষমান';
      case 'Processing':
        return 'প্রসেসিং চলছে';
      case 'Completed':
        return 'সম্পন্ন ✓';
      case 'Rejected':
        return 'বাতিল';
    }
  }
  return status === 'Completed' ? 'Completed ✓' : status;
}

export function getBankingTxTypeLabel(txType: BankingTxType, lang: Lang): string {
  if (lang === 'bn') {
    return txType === 'Withdrawal' ? 'টাকা তোলা (Withdrawal)' : 'টাকা জমা / ট্রান্সফার (Deposit)';
  }
  return txType === 'Withdrawal' ? 'Cash Withdrawal' : 'Cash Deposit / DMT';
}

export interface BankingInputValidationParams {
  customerName: string;
  customerMobile: string;
  txType: BankingTxType;
  method: BankingMethod;
  bankName: string;
  amount: number;
  serviceCharge?: number;
  beneficiaryName?: string;
  accountOrUpi?: string;
  ifscCode?: string;
  rrnNumber?: string;
  addressNote?: string;
  requireRrn?: boolean;
}

export interface BankingValidationResult {
  valid: boolean;
  cleanMobile: string;
  errorEn?: string;
  errorBn?: string;
}

export function validateBankingTransactionInput(
  input: BankingInputValidationParams
): BankingValidationResult {
  const cleanMobile = sanitizeBankingMobile(input.customerMobile);
  const name = input.customerName.trim();
  const bank = input.bankName.trim();
  const amount = Number(input.amount);
  const charge = Number(input.serviceCharge ?? 0);

  if (name.length < 2) {
    return {
      valid: false,
      cleanMobile,
      errorEn: 'Please enter the Customer Name.',
      errorBn: 'অনুগ্রহ করে গ্রাহকের নাম লিখুন।',
    };
  }
  if (cleanMobile.length !== 10) {
    return {
      valid: false,
      cleanMobile,
      errorEn: 'Please enter a valid 10-digit Mobile Number.',
      errorBn: 'অনুগ্রহ করে সঠিক ১০ সংখ্যার মোবাইল নম্বর লিখুন।',
    };
  }
  if (bank.length < 2) {
    return {
      valid: false,
      cleanMobile,
      errorEn: 'Please select or enter the Bank Name.',
      errorBn: 'অনুগ্রহ করে ব্যাংকের নাম নির্বাচন বা লিখুন।',
    };
  }
  if (!Number.isFinite(amount) || amount < 10 || amount > 500000) {
    return {
      valid: false,
      cleanMobile,
      errorEn: 'Enter a valid Amount between ₹10 and ₹5,00,000.',
      errorBn: 'অনুগ্রহ করে ₹১০ থেকে ₹৫,০০,০০০-এর মধ্যে সঠিক পরিমাণ লিখুন।',
    };
  }
  if (!Number.isFinite(charge) || charge < 0 || charge > 10000) {
    return {
      valid: false,
      cleanMobile,
      errorEn: 'Service Charge must be between ₹0 and ₹10,000.',
      errorBn: 'সার্ভিস চার্জ ₹০ থেকে ₹১০,০০০-এর মধ্যে হতে হবে।',
    };
  }
  // Privacy rule: block 12-digit Aadhaar numbers entered into notes/address/customerName
  if (
    containsAadhaarNumberPattern(input.addressNote || '') ||
    containsAadhaarNumberPattern(input.customerName || '')
  ) {
    return {
      valid: false,
      cleanMobile,
      errorEn:
        'Privacy Rule: Never enter 12-digit Aadhaar numbers here. Only Bank Name, Mobile, Amount, and RRN are stored.',
      errorBn:
        'প্রাইভেসি নিয়ম: এখানে কখনো ১২ সংখ্যার আধার নম্বর লিখবেন না। শুধুমাত্র ব্যাংক, মোবাইল, টাকা ও RRN সংরক্ষিত হয়।',
    };
  }

  if (input.txType === 'Deposit' && input.method === 'Money Transfer') {
    const ben = (input.beneficiaryName || '').trim();
    const acc = (input.accountOrUpi || '').trim();
    const ifsc = (input.ifscCode || '').trim().toUpperCase();
    if (ben.length < 2) {
      return {
        valid: false,
        cleanMobile,
        errorEn: 'Enter Beneficiary Name for Cash Deposit / Money Transfer.',
        errorBn: 'টাকা জমা / মানি ট্রান্সফারের জন্য প্রাপকের (Beneficiary) নাম লিখুন।',
      };
    }
    if (acc.length < 5) {
      return {
        valid: false,
        cleanMobile,
        errorEn: 'Enter Beneficiary Account Number or Mobile/UPI ID.',
        errorBn: 'প্রাপকের অ্যাকাউন্ট নম্বর অথবা মোবাইল/UPI আইডি লিখুন।',
      };
    }
    if (ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      return {
        valid: false,
        cleanMobile,
        errorEn: 'IFSC Code must be 11 characters (e.g. SBIN0001234).',
        errorBn: 'IFSC কোড ১১ অক্ষরের হতে হবে (যেমন SBIN0001234)।',
      };
    }
  }

  if (input.requireRrn && (!input.rrnNumber || input.rrnNumber.trim().length < 6)) {
    return {
      valid: false,
      cleanMobile,
      errorEn: 'Enter Bank Reference / RRN Number (minimum 6 characters).',
      errorBn: 'ব্যাংক রেফারেন্স / RRN নম্বর লিখুন (কমপক্ষে ৬ অক্ষর)।',
    };
  }

  return { valid: true, cleanMobile };
}

export interface BankingLedgerSummary {
  openingCashInHand: number;
  openingBankWalletBalance: number;
  currentCashInHand: number;
  currentBankWalletBalance: number;
  deltaCashFromOpening: number;
  deltaWalletFromOpening: number;
  todayWithdrawals: number;
  todayDeposits: number;
  todayWithdrawalCount: number;
  todayDepositCount: number;
  todayServiceCharges: number;
  todayTxCount: number;
  totalWithdrawals: number;
  totalDeposits: number;
  totalServiceCharges: number;
  pendingRequestsCount: number;
  processingRequestsCount: number;
  completedCount: number;
}

/**
 * Automatic Cash vs Bank/Wallet Balance Calculator:
 * - Cash Withdrawal (টাকা তোলা): Deduct Amount from Shop Cash-in-Hand, Add Amount to Bank/AEPS Wallet Balance, Add Service Charge to Banking Profit.
 * - Cash Deposit (টাকা জমা): Add Amount to Shop Cash-in-Hand, Deduct Amount from Bank/AEPS Wallet Balance, Add Service Charge to Banking Profit.
 */
export function calculateBankingLedgerBalances(
  transactions: BankingTransaction[],
  config: BankingLedgerConfig = DEFAULT_BANKING_LEDGER_CONFIG,
  todayIst = toIstDateKey(new Date())
): BankingLedgerSummary {
  const safeCfg = normalizeBankingLedgerConfig(config);
  let totalWithdrawals = 0;
  let totalDeposits = 0;
  let totalServiceCharges = 0;
  let todayWithdrawals = 0;
  let todayDeposits = 0;
  let todayWithdrawalCount = 0;
  let todayDepositCount = 0;
  let todayServiceCharges = 0;
  let todayTxCount = 0;
  let pendingRequestsCount = 0;
  let processingRequestsCount = 0;
  let completedCount = 0;

  for (const tx of transactions) {
    if (tx.status === 'Pending') {
      pendingRequestsCount += 1;
      continue;
    }
    if (tx.status === 'Processing') {
      processingRequestsCount += 1;
      continue;
    }
    if (tx.status !== 'Completed') continue;

    completedCount += 1;
    const amt = Math.max(0, Number(tx.amount) || 0);
    const fee = Math.max(0, Number(tx.serviceCharge) || 0);
    const isToday = toIstDateKey(tx.updatedAt || tx.createdAt) === todayIst;

    if (tx.txType === 'Withdrawal') {
      totalWithdrawals += amt;
      if (isToday) {
        todayWithdrawals += amt;
        todayWithdrawalCount += 1;
      }
    } else {
      totalDeposits += amt;
      if (isToday) {
        todayDeposits += amt;
        todayDepositCount += 1;
      }
    }

    totalServiceCharges += fee;
    if (isToday) {
      todayServiceCharges += fee;
      todayTxCount += 1;
    }
  }

  const deltaCashFromOpening = totalDeposits - totalWithdrawals;
  const deltaWalletFromOpening = totalWithdrawals - totalDeposits;
  const currentCashInHand = safeCfg.openingCashInHand + deltaCashFromOpening;
  const currentBankWalletBalance = safeCfg.openingBankWalletBalance + deltaWalletFromOpening;

  return {
    openingCashInHand: safeCfg.openingCashInHand,
    openingBankWalletBalance: safeCfg.openingBankWalletBalance,
    currentCashInHand,
    currentBankWalletBalance,
    deltaCashFromOpening,
    deltaWalletFromOpening,
    todayWithdrawals,
    todayDeposits,
    todayWithdrawalCount,
    todayDepositCount,
    todayServiceCharges,
    todayTxCount,
    totalWithdrawals,
    totalDeposits,
    totalServiceCharges,
    pendingRequestsCount,
    processingRequestsCount,
    completedCount,
  };
}

const BANKING_STATUS_WEIGHT: Record<BankingTxStatus, number> = {
  Pending: 0,
  Processing: 1,
  Completed: 2,
  Rejected: 3,
};

export function sortBankingTransactionsQueue(
  transactions: BankingTransaction[]
): BankingTransaction[] {
  return [...transactions].sort((a, b) => {
    const wDiff = (BANKING_STATUS_WEIGHT[a.status] ?? 9) - (BANKING_STATUS_WEIGHT[b.status] ?? 9);
    if (wDiff !== 0) return wDiff;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function filterCustomerBankingTransactions(
  transactions: BankingTransaction[],
  customerSession: CustomerSession | null,
  localTxCodes: string[],
  search = ''
): BankingTransaction[] {
  const q = search.trim().toLowerCase();
  const cleanPhone = customerSession?.phone ? sanitizeBankingMobile(customerSession.phone) : '';
  const codeSet = new Set(localTxCodes.map((c) => c.trim().toUpperCase()));

  const base = transactions.filter((tx) => {
    if (q) {
      const matchCode = tx.txCode.toLowerCase().includes(q);
      const matchPhone = sanitizeBankingMobile(tx.customerMobile).includes(
        q.replace(/\D/g, '') || q
      );
      const matchRrn = (tx.rrnNumber || '').toLowerCase().includes(q);
      const matchBank = tx.bankName.toLowerCase().includes(q);
      return matchCode || matchPhone || matchRrn || matchBank;
    }
    const phoneMatch =
      cleanPhone.length === 10 && sanitizeBankingMobile(tx.customerMobile) === cleanPhone;
    const localMatch = codeSet.has(tx.txCode.trim().toUpperCase());
    return phoneMatch || localMatch;
  });

  return base.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function buildBankingReceiptWhatsAppUrl(tx: BankingTransaction, lang: Lang): string {
  const phone = sanitizeBankingMobile(tx.customerMobile);
  const dt = new Date(tx.updatedAt || tx.createdAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const text =
    lang === 'bn'
      ? [
          `*${STORE_INFO.name}, জাঠিগ্রাম*`,
          `মিনি ব্যাংকিং রসিদ — *${tx.status === 'Completed' ? 'SUCCESS ✓' : getBankingStatusLabel(tx.status, 'bn')}*`,
          `ট্রানজ্যাকশন আইডি: *${tx.txCode}*`,
          tx.rrnNumber ? `RRN / রেফারেন্স: *${tx.rrnNumber}*` : '',
          `ধরন: ${getBankingTxTypeLabel(tx.txType, 'bn')} (${tx.method})`,
          `ব্যাংক: ${tx.bankName}`,
          `গ্রাহক: ${tx.customerName} (${tx.customerMobile})`,
          tx.beneficiaryName ? `প্রাপক: ${tx.beneficiaryName}` : '',
          `পরিমাণ: *₹${tx.amount.toLocaleString('en-IN')}*`,
          tx.serviceCharge > 0 ? `সার্ভিস চার্জ: ₹${tx.serviceCharge}` : '',
          `তারিখ ও সময়: ${dt}`,
          `ধন্যবাদ! যোগাযোগ: ${STORE_INFO.phone}`,
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `*${STORE_INFO.name}, Jathigram*`,
          `Mini Banking Receipt — *${tx.status === 'Completed' ? 'SUCCESS ✓' : tx.status}*`,
          `Transaction ID: *${tx.txCode}*`,
          tx.rrnNumber ? `RRN / Bank Ref: *${tx.rrnNumber}*` : '',
          `Type: ${getBankingTxTypeLabel(tx.txType, 'en')} (${tx.method})`,
          `Bank: ${tx.bankName}`,
          `Customer: ${tx.customerName} (${tx.customerMobile})`,
          tx.beneficiaryName ? `Beneficiary: ${tx.beneficiaryName}` : '',
          `Amount: *₹${tx.amount.toLocaleString('en-IN')}*`,
          tx.serviceCharge > 0 ? `Service Charge: ₹${tx.serviceCharge}` : '',
          `Date & Time: ${dt}`,
          `Thank you! Helpline: ${STORE_INFO.phone}`,
        ]
          .filter(Boolean)
          .join('\n');

  const target = phone.length === 10 ? `91${phone}` : '';
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}

function escapeHtml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildBankingReceiptHtml(tx: BankingTransaction, lang: Lang): string {
  const dt = new Date(tx.updatedAt || tx.createdAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const stampText = tx.status === 'Completed' ? 'SUCCESS ✓' : tx.status.toUpperCase();
  const stampColor = tx.status === 'Completed' ? '#15803D' : '#EA580C';

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(tx.txCode)} — ${STORE_INFO.name} Banking Receipt</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; background: #F0FDF4; margin: 0; padding: 24px; color: #0F172A; }
  .card { max-width: 440px; margin: 0 auto; background: #FFFFFF; border: 1px solid #BBF7D0; border-radius: 16px; padding: 24px; }
  .hdr { text-align: center; border-bottom: 1px dashed #CBD5E1; padding-bottom: 14px; margin-bottom: 14px; }
  .hdr h1 { margin: 0; font-size: 17px; color: #14532D; letter-spacing: 0.02em; }
  .hdr p { margin: 4px 0 0; font-size: 12px; color: #475569; }
  .stamp { display: inline-block; margin-top: 10px; border: 2px solid ${stampColor}; color: ${stampColor}; font-weight: 800; font-size: 13px; padding: 4px 12px; border-radius: 8px; letter-spacing: 0.08em; }
  .amount-box { background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 12px; padding: 12px; text-align: center; margin-bottom: 14px; }
  .amount-box .lbl { font-size: 11px; color: #15803D; font-weight: 700; text-transform: uppercase; }
  .amount-box .val { font-size: 28px; font-weight: 800; color: #14532D; font-family: ui-monospace, monospace; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  td { padding: 6px 0; border-bottom: 1px solid #F1F5F9; }
  td.k { color: #64748B; }
  td.v { text-align: right; font-weight: 700; color: #0F172A; font-family: ui-monospace, monospace; }
  .ftr { margin-top: 14px; font-size: 11px; color: #64748B; text-align: center; }
  @media print { body { background: #FFFFFF; padding: 0; } .card { border: 1px solid #000; } }
</style>
</head>
<body>
  <div class="card">
    <div class="hdr">
      <h1>SHAJAHAN MINI SUPER STORE, Jathigram</h1>
      <p>Mini Banking &amp; CSP Counter · Ph: ${STORE_INFO.phone}</p>
      <div class="stamp">${escapeHtml(stampText)}</div>
    </div>
    <div class="amount-box">
      <div class="lbl">${escapeHtml(getBankingTxTypeLabel(tx.txType, lang))}</div>
      <div class="val">₹${tx.amount.toLocaleString('en-IN')}</div>
    </div>
    <table>
      <tr><td class="k">Transaction ID</td><td class="v">${escapeHtml(tx.txCode)}</td></tr>
      <tr><td class="k">RRN / Bank Ref</td><td class="v">${escapeHtml(tx.rrnNumber || 'Pending')}</td></tr>
      <tr><td class="k">Method</td><td class="v">${escapeHtml(tx.method)}</td></tr>
      <tr><td class="k">Bank Name</td><td class="v">${escapeHtml(tx.bankName)}</td></tr>
      <tr><td class="k">Customer</td><td class="v">${escapeHtml(tx.customerName)}</td></tr>
      <tr><td class="k">Mobile</td><td class="v">${escapeHtml(tx.customerMobile)}</td></tr>
      ${tx.beneficiaryName ? `<tr><td class="k">Beneficiary</td><td class="v">${escapeHtml(tx.beneficiaryName)}</td></tr>` : ''}
      ${tx.accountOrUpi ? `<tr><td class="k">Account / UPI</td><td class="v">${escapeHtml(tx.accountOrUpi)}</td></tr>` : ''}
      ${tx.ifscCode ? `<tr><td class="k">IFSC</td><td class="v">${escapeHtml(tx.ifscCode)}</td></tr>` : ''}
      <tr><td class="k">Service Charge</td><td class="v">₹${tx.serviceCharge}</td></tr>
      <tr><td class="k">Date &amp; Time</td><td class="v">${escapeHtml(dt)}</td></tr>
    </table>
    <div class="ftr">
      Computer-generated Mini Banking Receipt · No Aadhaar stored.<br/>
      Thank you for banking with SHAJAHAN MINI SUPER STORE.
    </div>
  </div>
</body>
</html>`;
}

/**
 * Pure Offline Canvas Renderer for Downloadable PNG & PDF Banking Receipts (zero external libraries).
 */
export function renderBankingReceiptToCanvas(tx: BankingTransaction, lang: Lang): HTMLCanvasElement {
  const width = 900;
  const height = 1180;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Top Green Header Band
  ctx.fillStyle = '#14532D';
  ctx.fillRect(0, 0, width, 195);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.fillText('SHAJAHAN MINI SUPER STORE', width / 2, 72);

  ctx.font = '600 21px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#DCFCE7';
  ctx.fillText(`Jathigram, West Bengal · Ph: ${STORE_INFO.phone}`, width / 2, 114);
  ctx.fillText('MINI BANKING TRANSACTION RECEIPT', width / 2, 152);

  // SUCCESS Stamp
  const isDone = tx.status === 'Completed';
  const stampText = isDone ? 'SUCCESS ✓' : tx.status.toUpperCase();
  ctx.strokeStyle = isDone ? '#15803D' : '#EA580C';
  ctx.lineWidth = 4;
  ctx.strokeRect(width / 2 - 140, 224, 280, 56);
  ctx.fillStyle = isDone ? '#F0FDF4' : '#FFF7ED';
  ctx.fillRect(width / 2 - 138, 226, 276, 52);
  ctx.fillStyle = isDone ? '#15803D' : '#EA580C';
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(stampText, width / 2, 262);

  // Amount Highlight Card
  ctx.fillStyle = '#F0FDF4';
  ctx.fillRect(72, 306, width - 144, 130);
  ctx.strokeStyle = '#BBF7D0';
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 306, width - 144, 130);

  ctx.fillStyle = '#15803D';
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(getBankingTxTypeLabel(tx.txType, lang).toUpperCase(), width / 2, 348);

  ctx.fillStyle = '#14532D';
  ctx.font = 'bold 54px ui-monospace, monospace';
  ctx.fillText(`₹${tx.amount.toLocaleString('en-IN')}`, width / 2, 412);

  // Detail Rows
  const dt = new Date(tx.updatedAt || tx.createdAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const rows: [string, string][] = [
    ['Transaction ID', tx.txCode],
    ['RRN / Bank Ref', tx.rrnNumber || 'Pending'],
    ['Transaction Type', tx.txType === 'Withdrawal' ? 'Cash Withdrawal' : 'Cash Deposit / DMT'],
    ['Service Method', tx.method],
    ['Bank Name', tx.bankName],
    ['Customer Name', tx.customerName],
    ['Mobile Number', tx.customerMobile],
  ];
  if (tx.beneficiaryName) rows.push(['Beneficiary', tx.beneficiaryName]);
  if (tx.accountOrUpi) rows.push(['Account / UPI', tx.accountOrUpi]);
  if (tx.ifscCode) rows.push(['IFSC Code', tx.ifscCode]);
  rows.push(['Service Charge', `₹${tx.serviceCharge}`]);
  rows.push(['Date & Time', dt]);

  let y = 492;
  for (const [label, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, 84, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 22px ui-monospace, monospace';
    ctx.fillText(value.slice(0, 34), width - 84, y);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(84, y + 16);
    ctx.lineTo(width - 84, y + 16);
    ctx.stroke();

    y += 50;
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('Official Mini Banking Receipt · No Aadhaar Number Stored', width / 2, height - 76);
  ctx.fillStyle = '#15803D';
  ctx.font = 'bold 19px system-ui, -apple-system, sans-serif';
  ctx.fillText(`SHAJAHAN MINI SUPER STORE · Jathigram · UPI: ${STORE_INFO.upiId}`, width / 2, height - 42);

  return canvas;
}

export function downloadBankingReceiptPng(tx: BankingTransaction, lang: Lang): void {
  const canvas = renderBankingReceiptToCanvas(tx, lang);
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `Shajahan_Banking_Receipt_${tx.txCode}.png`;
  a.click();
}

export function downloadBankingReceiptPdf(tx: BankingTransaction, lang: Lang): void {
  const canvas = renderBankingReceiptToCanvas(tx, lang);
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const base64 = jpegDataUrl.split(',')[1] || '';
  const binStr = atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i += 1) {
    bytes[i] = binStr.charCodeAt(i);
  }
  const pdfBytes = buildPdfFromJpegBytes(bytes, canvas.width, canvas.height);
  const blob = new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Shajahan_Banking_Receipt_${tx.txCode}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

export function buildSampleBankingTransactions(): BankingTransaction[] {
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  const threeHoursAgo = new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString();
  const twentyMinsAgo = new Date(now.getTime() - 20 * 60 * 1000).toISOString();

  return [
    {
      id: 'bnk-sample-1',
      txCode: 'BNK-1001',
      source: 'shop_walkin',
      serviceMode: 'walkin_counter',
      customerName: 'Kamal Hossain',
      customerMobile: '9832551100',
      txType: 'Withdrawal',
      method: 'AEPS',
      bankName: 'State Bank of India (SBI)',
      amount: 2000,
      serviceCharge: 20,
      rrnNumber: '433219880412',
      status: 'Completed',
      processedBy: 'Sahajan Ali (Owner)',
      createdAt: threeHoursAgo,
      updatedAt: threeHoursAgo,
      synced: true,
    },
    {
      id: 'bnk-sample-2',
      txCode: 'BNK-1002',
      source: 'shop_walkin',
      serviceMode: 'walkin_counter',
      customerName: 'Rina Begum',
      customerMobile: '9733448899',
      txType: 'Deposit',
      method: 'Money Transfer',
      bankName: 'Punjab National Bank (PNB)',
      amount: 3500,
      serviceCharge: 30,
      rrnNumber: '433219991245',
      beneficiaryName: 'Sajidul Islam',
      accountOrUpi: 'XXXXXX4590',
      ifscCode: 'PUNB0041200',
      status: 'Completed',
      processedBy: 'Sahajan Ali (Owner)',
      createdAt: oneHourAgo,
      updatedAt: oneHourAgo,
      synced: true,
    },
    {
      id: 'bnk-sample-3',
      txCode: 'BNK-1003',
      source: 'customer_request',
      serviceMode: 'shop_visit',
      customerName: 'Subrata Mondal',
      customerMobile: '9832445511',
      txType: 'Withdrawal',
      method: 'UPI-to-Cash',
      bankName: 'Bangiya Gramin Vikash Bank (BGVB)',
      amount: 1500,
      serviceCharge: 15,
      preferredSlot: 'Today Evening (5 PM - 7 PM)',
      addressNote: 'Coming to shop counter at Jathigram Bazar',
      status: 'Pending',
      createdAt: twentyMinsAgo,
      updatedAt: twentyMinsAgo,
      synced: true,
    },
  ];
}

export function buildFirestoreBankingTxPayload(tx: BankingTransaction): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: tx.id,
    txCode: tx.txCode.slice(0, 32),
    source: tx.source,
    serviceMode: tx.serviceMode,
    customerName: tx.customerName.trim().slice(0, 120),
    customerMobile: sanitizeBankingMobile(tx.customerMobile) || tx.customerMobile.slice(0, 20),
    txType: tx.txType,
    method: tx.method,
    bankName: tx.bankName.trim().slice(0, 120),
    amount: Math.max(1, Number(tx.amount) || 1),
    serviceCharge: Math.max(0, Number(tx.serviceCharge) || 0),
    status: tx.status,
    createdAt: tx.createdAt,
    updatedAt: tx.updatedAt,
  };

  if (tx.rrnNumber && tx.rrnNumber.trim()) {
    payload.rrnNumber = tx.rrnNumber.trim().slice(0, 64);
  }
  if (tx.beneficiaryName && tx.beneficiaryName.trim()) {
    payload.beneficiaryName = tx.beneficiaryName.trim().slice(0, 120);
  }
  if (tx.accountOrUpi && tx.accountOrUpi.trim()) {
    payload.accountOrUpi = tx.accountOrUpi.trim().slice(0, 80);
  }
  if (tx.ifscCode && tx.ifscCode.trim()) {
    payload.ifscCode = tx.ifscCode.trim().toUpperCase().slice(0, 20);
  }
  if (tx.preferredSlot && tx.preferredSlot.trim()) {
    payload.preferredSlot = tx.preferredSlot.trim().slice(0, 80);
  }
  if (tx.addressNote && tx.addressNote.trim() && !containsAadhaarNumberPattern(tx.addressNote)) {
    payload.addressNote = tx.addressNote.trim().slice(0, 240);
  }
  if (tx.ownerNote && tx.ownerNote.trim()) {
    payload.ownerNote = tx.ownerNote.trim().slice(0, 300);
  }
  if (tx.ownerUid) payload.ownerUid = tx.ownerUid.slice(0, 128);
  if (tx.processedBy) payload.processedBy = tx.processedBy.slice(0, 120);

  return payload;
}

export function mapFirestoreDocToBankingTx(
  docId: string,
  data: Record<string, unknown>
): BankingTransaction | null {
  const txCode = typeof data.txCode === 'string' ? data.txCode : '';
  const customerName = typeof data.customerName === 'string' ? data.customerName : '';
  const bankName = typeof data.bankName === 'string' ? data.bankName : '';
  const amount = Number(data.amount);
  if (!txCode || !customerName || !bankName || !Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  const nowIso = new Date().toISOString();
  return {
    id: typeof data.id === 'string' ? data.id : docId,
    txCode,
    source: data.source === 'shop_walkin' ? 'shop_walkin' : 'customer_request',
    serviceMode: (['shop_visit', 'home_service', 'walkin_counter'].includes(
      String(data.serviceMode)
    )
      ? String(data.serviceMode)
      : 'shop_visit') as BankingServiceMode,
    customerName,
    customerMobile: typeof data.customerMobile === 'string' ? data.customerMobile : '',
    txType: data.txType === 'Deposit' ? 'Deposit' : 'Withdrawal',
    method: (['AEPS', 'Micro-ATM', 'UPI-to-Cash', 'Money Transfer'].includes(String(data.method))
      ? String(data.method)
      : 'AEPS') as BankingMethod,
    bankName,
    amount,
    serviceCharge: Math.max(0, Number(data.serviceCharge) || 0),
    rrnNumber: typeof data.rrnNumber === 'string' ? data.rrnNumber : undefined,
    beneficiaryName: typeof data.beneficiaryName === 'string' ? data.beneficiaryName : undefined,
    accountOrUpi: typeof data.accountOrUpi === 'string' ? data.accountOrUpi : undefined,
    ifscCode: typeof data.ifscCode === 'string' ? data.ifscCode : undefined,
    preferredSlot: typeof data.preferredSlot === 'string' ? data.preferredSlot : undefined,
    addressNote: typeof data.addressNote === 'string' ? data.addressNote : undefined,
    status: (['Pending', 'Processing', 'Completed', 'Rejected'].includes(String(data.status))
      ? String(data.status)
      : 'Pending') as BankingTxStatus,
    ownerNote: typeof data.ownerNote === 'string' ? data.ownerNote : undefined,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    processedBy: typeof data.processedBy === 'string' ? data.processedBy : undefined,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : nowIso,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : nowIso,
    synced: true,
  };
}

export function buildFirestoreBankingLedgerConfigPayload(
  config: BankingLedgerConfig
): Record<string, unknown> {
  const normalized = normalizeBankingLedgerConfig(config);
  const payload: Record<string, unknown> = {
    id: 'bankingConfig',
    openingCashInHand: normalized.openingCashInHand,
    openingBankWalletBalance: normalized.openingBankWalletBalance,
    defaultWithdrawalFee: normalized.defaultWithdrawalFee,
    defaultDepositFee: normalized.defaultDepositFee,
    updatedAt: normalized.updatedAt || new Date().toISOString(),
  };
  if (normalized.updatedBy && normalized.updatedBy.trim()) {
    payload.updatedBy = normalized.updatedBy.trim().slice(0, 120);
  }
  return payload;
}

export function mergeRemoteBankingTransactionsWithLocal(
  remote: BankingTransaction[],
  local: BankingTransaction[]
): BankingTransaction[] {
  const byId = new Map<string, BankingTransaction>();
  for (const tx of local) {
    byId.set(tx.id, tx);
  }
  for (const r of remote) {
    const existing = byId.get(r.id);
    if (!existing) {
      byId.set(r.id, r);
      continue;
    }
    const existingTs = existing.updatedAt || existing.createdAt || '';
    const remoteTs = r.updatedAt || r.createdAt || '';
    if (existing.synced === false && existingTs > remoteTs) {
      byId.set(r.id, existing);
    } else {
      byId.set(r.id, r);
    }
  }
  return Array.from(byId.values()).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

