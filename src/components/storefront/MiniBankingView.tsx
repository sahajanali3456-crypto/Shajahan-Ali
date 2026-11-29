import React, { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowLeft,
  ArrowUpCircle,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  FileImage,
  Home,
  Landmark,
  Lock,
  MessageCircle,
  Search,
  ShieldAlert,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  BankingMethod,
  BankingServiceMode,
  BankingTransaction,
  BankingTxStatus,
  BankingTxType,
} from '../../types/store';
import {
  DEPOSIT_METHODS,
  POPULAR_INDIAN_BANKS,
  WITHDRAWAL_METHODS,
  buildBankingReceiptWhatsAppUrl,
  containsAadhaarNumberPattern,
  downloadBankingReceiptPdf,
  downloadBankingReceiptPng,
  filterCustomerBankingTransactions,
  getBankingStatusLabel,
  getBankingTxTypeLabel,
  sanitizeBankingMobile,
} from '../../utils/miniBankingLogic';
import { formatINR } from '../../utils/storeLogic';

const QUICK_AMOUNTS = [500, 1000, 2000, 5000, 10000];

const PREFERRED_SLOTS = [
  'Morning (9 AM - 12 PM)',
  'Afternoon (12 PM - 4 PM)',
  'Evening (4 PM - 8 PM)',
  'Urgent / As Soon As Possible',
];

function getBankingStatusClass(status: BankingTxStatus): string {
  switch (status) {
    case 'Completed':
      return 'bg-emerald-100 text-[#14532D] border-emerald-200';
    case 'Processing':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'Rejected':
      return 'bg-rose-100 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export const MiniBankingView: React.FC = () => {
  const {
    lang,
    setPage,
    customerSession,
    bankingTransactions,
    localBankingTxCodes,
    bankingLedgerConfig,
    submitCustomerBankingRequest,
  } = useStore();

  const [txType, setTxType] = useState<BankingTxType>('Withdrawal');
  const [method, setMethod] = useState<BankingMethod>('AEPS');
  const [serviceMode, setServiceMode] = useState<Exclude<BankingServiceMode, 'walkin_counter'>>(
    'shop_visit'
  );
  const [customerName, setCustomerName] = useState(customerSession?.name || '');
  const [customerMobile, setCustomerMobile] = useState(customerSession?.phone || '');
  const [bankName, setBankName] = useState('State Bank of India (SBI)');
  const [amount, setAmount] = useState<string>('2000');
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [accountOrUpi, setAccountOrUpi] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [preferredSlot, setPreferredSlot] = useState(PREFERRED_SLOTS[0]);
  const [addressNote, setAddressNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedTx, setConfirmedTx] = useState<BankingTransaction | null>(null);
  const [trackerSearch, setTrackerSearch] = useState('');

  const activeMethods = txType === 'Withdrawal' ? WITHDRAWAL_METHODS : DEPOSIT_METHODS;

  const handleSelectTxType = (nextType: BankingTxType) => {
    setTxType(nextType);
    setMethod(nextType === 'Withdrawal' ? 'AEPS' : 'Money Transfer');
  };

  const hasAadhaarWarning =
    containsAadhaarNumberPattern(addressNote) || containsAadhaarNumberPattern(customerName);

  const myTransactions = useMemo(
    () =>
      filterCustomerBankingTransactions(
        bankingTransactions,
        customerSession,
        localBankingTxCodes,
        trackerSearch
      ),
    [bankingTransactions, customerSession, localBankingTxCodes, trackerSearch]
  );

  const estimatedFee =
    txType === 'Withdrawal'
      ? bankingLedgerConfig.defaultWithdrawalFee
      : bankingLedgerConfig.defaultDepositFee;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await submitCustomerBankingRequest({
        txType,
        method,
        serviceMode,
        customerName,
        customerMobile,
        bankName,
        amount: Number(amount),
        beneficiaryName: txType === 'Deposit' ? beneficiaryName : undefined,
        accountOrUpi: txType === 'Deposit' ? accountOrUpi : undefined,
        ifscCode: txType === 'Deposit' ? ifscCode : undefined,
        preferredSlot,
        addressNote,
      });
      if (res.ok && res.transaction) {
        setConfirmedTx(res.transaction);
        setAddressNote('');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div data-testid="mini-banking-view" className="min-h-screen bg-[#F0FDF4]/60 pb-20">
      {/* Header */}
      <div className="bg-[#14532D] text-white">
        <div className="max-w-5xl mx-auto px-4 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPage('home')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'হোমে ফিরুন' : 'Back to Home'}</span>
            </button>

            <button
              type="button"
              onClick={() => setPage('account')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white text-[#14532D] hover:bg-emerald-50 px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Landmark className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'আমার ব্যাংকিং রসিদ' : 'My Banking Receipts'}</span>
            </button>
          </div>

          <div className="mt-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 uppercase tracking-wider">
              <Landmark className="w-4 h-4" />
              <span>
                {lang === 'bn'
                  ? 'মিনি ব্যাংকিং ও সিএসপি কাউন্টার — জাঠিগ্রাম'
                  : 'Mini Banking & CSP Counter — Jathigram'}
              </span>
            </div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {lang === 'bn'
                ? 'টাকা তোলা ও জমা করা (Mini Banking)'
                : 'Cash Withdrawal & Deposit (Mini Banking)'}
            </h1>
            <p className="mt-1 text-sm text-emerald-100 max-w-2xl">
              {lang === 'bn'
                ? 'আধার ফিঙ্গারপ্রিন্ট (AEPS), মাইক্রো-এটিএম, UPI থেকে নগদ টাকা তোলা বা যেকোনো ব্যাংকে টাকা জমা / মানি ট্রান্সফারের জন্য স্লট বুক করুন।'
                : 'Book a quick counter slot or home visit for AEPS Fingerprint Cash Withdrawal, Micro-ATM, UPI-to-Cash, or Instant Bank Deposit / DMT.'}
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 mt-5 space-y-6">
        {/* Strict Privacy Notice */}
        <div
          data-testid="banking-privacy-notice"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 flex items-start gap-3"
        >
          <Lock className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
          <div className="text-xs text-[#14532D]">
            <div className="font-bold">
              {lang === 'bn'
                ? 'গোপনীয়তা সুরক্ষা (কখনো ১২ সংখ্যার আধার নম্বর এখানে লিখবেন না)'
                : 'Strict Privacy Protection — Never Enter Full 12-Digit Aadhaar Numbers Here'}
            </div>
            <p className="mt-0.5 text-emerald-900/90">
              {lang === 'bn'
                ? 'এই অ্যাপে কখনোই আপনার ১২ সংখ্যার আধার নম্বর সংরক্ষণ করা হয় না। শুধুমাত্র ব্যাংকের নাম, মোবাইল নম্বর, টাকার পরিমাণ ও লেনদেনের RRN নম্বর সেভ হয়। AEPS ফিঙ্গারপ্রিন্ট যাচাই সরাসরি কাউন্টারের বায়োমেট্রিক মেশিনে করা হয়।'
                : 'We NEVER ask for or store full 12-digit Aadhaar numbers in this database. Only your Bank Name, Mobile, Amount, and Bank RRN are stored. Biometric AEPS verification happens securely in person on our CSP scanner.'}
            </p>
          </div>
        </div>

        {/* Confirmation Card */}
        {confirmedTx && (
          <div
            data-testid="banking-request-confirmation"
            className="rounded-2xl border-2 border-[#15803D] bg-white p-5 shadow-sm"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#15803D] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#15803D]">
                    {lang === 'bn' ? 'ব্যাংকিং অনুরোধ নথিভুক্ত হয়েছে' : 'Banking Request Logged'}
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                    {lang === 'bn' ? 'ট্রানজ্যাকশন আইডি:' : 'Transaction ID:'}{' '}
                    <span
                      data-testid="banking-confirmed-tx-code"
                      className="font-mono tabular-nums text-[#15803D]"
                    >
                      {confirmedTx.txCode}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    {getBankingTxTypeLabel(confirmedTx.txType, lang)} ({confirmedTx.method}) ·{' '}
                    {confirmedTx.bankName} ·{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {formatINR(confirmedTx.amount)}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setConfirmedTx(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {lang === 'bn' ? 'নতুন অনুরোধ করুন' : 'New Request'}
              </button>
            </div>
          </div>
        )}

        {/* Service Selector + Form */}
        <form
          onSubmit={handleSubmit}
          data-testid="banking-request-form"
          className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6 shadow-sm space-y-6"
        >
          {/* Toggle: Cash Withdrawal vs Cash Deposit / DMT */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="banking-type-withdrawal"
              onClick={() => handleSelectTxType('Withdrawal')}
              className={`rounded-xl border-2 p-4 text-left transition-all flex items-start gap-3 ${
                txType === 'Withdrawal'
                  ? 'border-[#15803D] bg-[#F0FDF4]'
                  : 'border-slate-200 bg-white hover:border-emerald-300'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  txType === 'Withdrawal'
                    ? 'bg-[#15803D] text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <ArrowUpCircle className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-slate-900">
                  {lang === 'bn' ? 'টাকা তোলা (Cash Withdrawal)' : 'Cash Withdrawal (টাকা তোলা)'}
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {lang === 'bn'
                    ? 'AEPS ফিঙ্গারপ্রিন্ট, মাইক্রো-এটিএম বা UPI থেকে নগদ টাকা'
                    : 'AEPS Fingerprint at Shop, Micro-ATM, or UPI-to-Cash'}
                </div>
              </div>
            </button>

            <button
              type="button"
              data-testid="banking-type-deposit"
              onClick={() => handleSelectTxType('Deposit')}
              className={`rounded-xl border-2 p-4 text-left transition-all flex items-start gap-3 ${
                txType === 'Deposit'
                  ? 'border-[#15803D] bg-[#F0FDF4]'
                  : 'border-slate-200 bg-white hover:border-emerald-300'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                  txType === 'Deposit'
                    ? 'bg-[#15803D] text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <ArrowDownCircle className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-slate-900">
                  {lang === 'bn'
                    ? 'টাকা জমা / মানি ট্রান্সফার (DMT)'
                    : 'Cash Deposit / Money Transfer (DMT)'}
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {lang === 'bn'
                    ? 'যেকোনো ব্যাংক অ্যাকাউন্ট বা UPI-তে দ্রুত টাকা পাঠান'
                    : 'Deposit cash to any bank account via Account+IFSC or UPI'}
                </div>
              </div>
            </button>
          </div>

          {/* Method Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              {lang === 'bn' ? 'সার্ভিসের ধরন বেছে নিন' : 'Select Service Method'}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {activeMethods.map((m) => {
                const active = method === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    data-testid={`banking-method-${m.value.toLowerCase().replace(/\s+/g, '-')}`}
                    onClick={() => setMethod(m.value)}
                    className={`rounded-lg border px-3 py-2.5 text-xs font-bold text-left transition-colors ${
                      active
                        ? 'border-[#15803D] bg-[#15803D] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-[#F0FDF4]'
                    }`}
                  >
                    {lang === 'bn' ? m.labelBn : m.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          <datalist id="popular-indian-banks">
            {POPULAR_INDIAN_BANKS.map((bank) => (
              <option key={bank} value={bank} />
            ))}
          </datalist>

          {/* Core Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'গ্রাহকের নাম *' : 'Customer Name *'}
              </label>
              <input
                type="text"
                required
                data-testid="banking-customer-name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={lang === 'bn' ? 'আপনার পূর্ণ নাম' : 'Your full name'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'মোবাইল নম্বর (১০ সংখ্যা) *' : 'Mobile Number (10 digits) *'}
              </label>
              <input
                type="tel"
                required
                maxLength={10}
                data-testid="banking-customer-mobile"
                value={customerMobile}
                onChange={(e) => setCustomerMobile(sanitizeBankingMobile(e.target.value))}
                placeholder="9832XXXXXX"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                <Building2 className="w-3.5 h-3.5 inline mr-1 text-[#15803D]" />
                {lang === 'bn' ? 'ব্যাংকের নাম *' : 'Bank Name *'}
              </label>
              <input
                type="text"
                list="popular-indian-banks"
                required
                data-testid="banking-bank-name"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="State Bank of India (SBI)"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'টাকার পরিমাণ (₹) *' : 'Amount (₹) *'}
              </label>
              <input
                type="number"
                min={10}
                max={200000}
                required
                data-testid="banking-amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono font-bold text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmount(String(amt))}
                    className="rounded-md border border-emerald-200 bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-mono font-bold text-[#14532D] hover:bg-emerald-100"
                  >
                    ₹{amt.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Deposit / DMT Specific Fields */}
          {txType === 'Deposit' && (
            <div className="rounded-xl border border-emerald-200 bg-[#F0FDF4]/70 p-4 space-y-3">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn'
                  ? 'প্রাপকের ব্যাংক / UPI বিবরণ (টাকা জমার জন্য)'
                  : 'Beneficiary Bank / UPI Details (For Cash Deposit / DMT)'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'প্রাপকের নাম (Beneficiary) *' : 'Beneficiary Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    data-testid="banking-beneficiary-name"
                    value={beneficiaryName}
                    onChange={(e) => setBeneficiaryName(e.target.value)}
                    placeholder={lang === 'bn' ? 'যাঁর অ্যাকাউন্টে যাবে' : 'Account Holder Name'}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'অ্যাকাউন্ট নম্বর বা মোবাইল/UPI *' : 'Account No. or Mobile/UPI *'}
                  </label>
                  <input
                    type="text"
                    required
                    data-testid="banking-account-upi"
                    value={accountOrUpi}
                    onChange={(e) => setAccountOrUpi(e.target.value)}
                    placeholder="e.g. 30918273645 or name@upi"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'IFSC কোড (অ্যাকাউন্ট হলে)' : 'IFSC Code (if bank A/C)'}
                  </label>
                  <input
                    type="text"
                    maxLength={11}
                    data-testid="banking-ifsc"
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                    placeholder="e.g. SBIN0001234"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono uppercase text-slate-900 focus:border-[#15803D] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Service Mode & Slot */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {lang === 'bn' ? 'কোথায় সার্ভিস নেবেন?' : 'Service Preference'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setServiceMode('shop_visit')}
                  className={`rounded-lg border px-3 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    serviceMode === 'shop_visit'
                      ? 'border-[#15803D] bg-[#15803D] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-[#F0FDF4]'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'দোকানে আসবো' : 'Book Shop Slot'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setServiceMode('home_service')}
                  className={`rounded-lg border px-3 py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    serviceMode === 'home_service'
                      ? 'border-[#15803D] bg-[#15803D] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-[#F0FDF4]'
                  }`}
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'হোম সার্ভিস' : 'Home Service'}</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                <Clock className="w-3.5 h-3.5 inline mr-1 text-[#15803D]" />
                {lang === 'bn' ? 'পছন্দের সময় (Time Slot)' : 'Preferred Time Slot'}
              </label>
              <select
                value={preferredSlot}
                onChange={(e) => setPreferredSlot(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
              >
                {PREFERRED_SLOTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {lang === 'bn'
                ? 'ঠিকানা / অতিরিক্ত নোট (আধার নম্বর লিখবেন না)'
                : 'Address / Optional Note (Do NOT enter Aadhaar number)'}
            </label>
            <input
              type="text"
              data-testid="banking-address-note"
              value={addressNote}
              onChange={(e) => setAddressNote(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'যেমন: জাঠিগ্রাম পশ্চিম পাড়া / দোকানে বিকেলে আসবো'
                  : 'e.g. Jathigram Paschim Para or visiting counter at 5 PM'
              }
              className={`w-full rounded-lg border px-3 py-2.5 text-sm text-slate-900 focus:outline-none ${
                hasAadhaarWarning
                  ? 'border-rose-500 bg-rose-50 focus:border-rose-600'
                  : 'border-slate-300 focus:border-[#15803D]'
              }`}
            />
            {hasAadhaarWarning && (
              <div
                data-testid="banking-aadhaar-warning"
                className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-rose-600"
              >
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? 'সতর্কতা: ১২ সংখ্যার আধার নম্বর শনাক্ত হয়েছে! অনুগ্রহ করে আধার নম্বর মুছে ফেলুন।'
                    : 'Privacy Alert: 12-digit Aadhaar pattern detected. Remove Aadhaar numbers before submitting.'}
                </span>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-600 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" />
              <span>
                {lang === 'bn'
                  ? `আনুমানিক সার্ভিস চার্জ: ₹${estimatedFee} (কাউন্টারে নিশ্চিত করা হবে)`
                  : `Standard service charge: ₹${estimatedFee} (confirmed at counter)`}
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting || hasAadhaarWarning}
              data-testid="banking-submit-btn"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] hover:bg-[#14532D] px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Landmark className="w-4 h-4" />
              <span>
                {submitting
                  ? lang === 'bn'
                    ? 'জমা হচ্ছে...'
                    : 'Submitting...'
                  : lang === 'bn'
                    ? 'ব্যাংকিং অনুরোধ পাঠান'
                    : 'Submit Banking Request'}
              </span>
            </button>
          </div>
        </form>

        {/* Customer Live Banking Tracker & Receipts */}
        <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {lang === 'bn' ? 'আমার ব্যাংকিং লেনদেন ও রসিদ' : 'My Banking Requests & Receipts'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'bn'
                  ? 'ট্রানজ্যাকশন আইডি (BNK-1001), RRN বা মোবাইল নম্বর দিয়ে খুঁজুন'
                  : 'Track status (Pending → Processing → Completed ✓) & download receipts'}
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={trackerSearch}
                onChange={(e) => setTrackerSearch(e.target.value)}
                placeholder={lang === 'bn' ? 'BNK-1001 / RRN / মোবাইল...' : 'BNK-1001 / RRN / Mobile...'}
                className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-[#15803D] focus:outline-none"
              />
            </div>
          </div>

          {myTransactions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              {lang === 'bn'
                ? 'এখনো কোনো ব্যাংকিং লেনদেন পাওয়া যায়নি।'
                : 'No banking transactions found yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {myTransactions.map((tx) => (
                <div
                  key={tx.id}
                  data-testid={`customer-banking-card-${tx.txCode}`}
                  className="rounded-xl border border-slate-200 p-4 hover:border-emerald-300 transition-colors"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-extrabold text-sm text-[#14532D]">
                          {tx.txCode}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${getBankingStatusClass(
                            tx.status
                          )}`}
                        >
                          {getBankingStatusLabel(tx.status, lang)}
                        </span>
                        <span className="text-xs font-semibold text-slate-600">
                          {getBankingTxTypeLabel(tx.txType, lang)} · {tx.method}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-bold text-slate-900">{tx.bankName}</div>
                      <div className="mt-0.5 text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                        {tx.rrnNumber && (
                          <span className="font-mono font-semibold text-[#15803D]">
                            RRN: {tx.rrnNumber}
                          </span>
                        )}
                        {tx.beneficiaryName && (
                          <span>
                            {lang === 'bn' ? 'প্রাপক:' : 'To:'} {tx.beneficiaryName}
                          </span>
                        )}
                        {tx.preferredSlot && <span>{tx.preferredSlot}</span>}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-mono tabular-nums text-lg font-extrabold text-[#14532D]">
                        {formatINR(tx.amount)}
                      </div>
                      {tx.serviceCharge > 0 && (
                        <div className="text-[11px] text-slate-500 font-mono">
                          {lang === 'bn' ? 'চার্জ:' : 'Fee:'} {formatINR(tx.serviceCharge)}
                        </div>
                      )}
                    </div>
                  </div>

                  {tx.status === 'Completed' && (
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => downloadBankingReceiptPdf(tx, lang)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] hover:bg-[#14532D] px-3 py-1.5 text-xs font-bold text-white transition-colors whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'PDF রসিদ' : 'Download PDF'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadBankingReceiptPng(tx, lang)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#F0FDF4] hover:bg-emerald-100 px-3 py-1.5 text-xs font-bold text-[#14532D] transition-colors whitespace-nowrap"
                      >
                        <FileImage className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'PNG রসিদ' : 'Download PNG'}</span>
                      </button>
                      <a
                        href={buildBankingReceiptWhatsAppUrl(tx, lang)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#15803D]" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
