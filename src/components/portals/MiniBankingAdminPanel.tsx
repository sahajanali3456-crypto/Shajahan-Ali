import React, { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Banknote,
  CheckCircle2,
  Download,
  FileImage,
  Landmark,
  Lock,
  MessageCircle,
  Plus,
  Printer,
  Receipt,
  Search,
  Settings,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BankingMethod, BankingTransaction, BankingTxType } from '../../types/store';
import {
  POPULAR_INDIAN_BANKS,
  buildBankingReceiptHtml,
  buildBankingReceiptWhatsAppUrl,
  calculateBankingLedgerBalances,
  downloadBankingReceiptPdf,
  downloadBankingReceiptPng,
  getBankingStatusLabel,
  getBankingTxTypeLabel,
  sanitizeBankingMobile,
  sortBankingTransactionsQueue,
} from '../../utils/miniBankingLogic';
import { formatINR, toIstDateKey } from '../../utils/storeLogic';

const ALL_COUNTER_METHODS: BankingMethod[] = [
  'AEPS',
  'Money Transfer',
  'UPI-to-Cash',
  'Micro-ATM',
];

export const MiniBankingAdminPanel: React.FC = () => {
  const {
    lang,
    bankingTransactions,
    bankingLedgerConfig,
    logWalkinBankingTransaction,
    updateBankingTransaction,
    saveBankingLedgerConfig,
  } = useStore();

  // Opening balance settings panel
  const [showBalanceSettings, setShowBalanceSettings] = useState(false);
  const [openingCashInput, setOpeningCashInput] = useState(
    String(bankingLedgerConfig.openingCashInHand)
  );
  const [openingWalletInput, setOpeningWalletInput] = useState(
    String(bankingLedgerConfig.openingBankWalletBalance)
  );
  const [defaultWFeeInput, setDefaultWFeeInput] = useState(
    String(bankingLedgerConfig.defaultWithdrawalFee)
  );
  const [defaultDFeeInput, setDefaultDFeeInput] = useState(
    String(bankingLedgerConfig.defaultDepositFee)
  );

  // Fast Walk-in Entry form state
  const [txType, setTxType] = useState<BankingTxType>('Withdrawal');
  const [method, setMethod] = useState<BankingMethod>('AEPS');
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [bankName, setBankName] = useState('State Bank of India (SBI)');
  const [amount, setAmount] = useState('');
  const [serviceCharge, setServiceCharge] = useState(
    String(bankingLedgerConfig.defaultWithdrawalFee)
  );
  const [rrnNumber, setRrnNumber] = useState('');
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [accountOrUpi, setAccountOrUpi] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [submittingWalkin, setSubmittingWalkin] = useState(false);

  // Ledger filters & inline request completion
  const [filterMode, setFilterMode] = useState<'ALL' | 'PENDING' | 'WITHDRAWAL' | 'DEPOSIT' | 'TODAY'>(
    'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [inlineRrnMap, setInlineRrnMap] = useState<Record<string, string>>({});
  const [inlineFeeMap, setInlineFeeMap] = useState<Record<string, string>>({});

  // Instant Receipt Modal
  const [receiptTx, setReceiptTx] = useState<BankingTransaction | null>(null);

  const ledger = useMemo(
    () => calculateBankingLedgerBalances(bankingTransactions, bankingLedgerConfig),
    [bankingTransactions, bankingLedgerConfig]
  );

  const todayKey = toIstDateKey(new Date().toISOString());

  const filteredTransactions = useMemo(() => {
    const sorted = sortBankingTransactionsQueue(bankingTransactions);
    const q = searchQuery.trim().toLowerCase();
    return sorted.filter((tx) => {
      if (filterMode === 'PENDING' && tx.status !== 'Pending' && tx.status !== 'Processing') {
        return false;
      }
      if (filterMode === 'WITHDRAWAL' && tx.txType !== 'Withdrawal') return false;
      if (filterMode === 'DEPOSIT' && tx.txType !== 'Deposit') return false;
      if (filterMode === 'TODAY' && toIstDateKey(tx.updatedAt || tx.createdAt) !== todayKey) {
        return false;
      }
      if (!q) return true;
      return (
        tx.txCode.toLowerCase().includes(q) ||
        tx.customerName.toLowerCase().includes(q) ||
        tx.customerMobile.includes(q) ||
        tx.bankName.toLowerCase().includes(q) ||
        (tx.rrnNumber || '').toLowerCase().includes(q)
      );
    });
  }, [bankingTransactions, filterMode, searchQuery, todayKey]);

  const handleTxTypeSwitch = (next: BankingTxType) => {
    setTxType(next);
    setMethod(next === 'Withdrawal' ? 'AEPS' : 'Money Transfer');
    setServiceCharge(
      String(
        next === 'Withdrawal'
          ? bankingLedgerConfig.defaultWithdrawalFee
          : bankingLedgerConfig.defaultDepositFee
      )
    );
  };

  const handleSaveOpeningBalances = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveBankingLedgerConfig({
      openingCashInHand: Math.max(0, Number(openingCashInput) || 0),
      openingBankWalletBalance: Math.max(0, Number(openingWalletInput) || 0),
      defaultWithdrawalFee: Math.max(0, Number(defaultWFeeInput) || 0),
      defaultDepositFee: Math.max(0, Number(defaultDFeeInput) || 0),
    });
    setShowBalanceSettings(false);
  };

  const handleLogWalkin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingWalkin(true);
    try {
      const res = await logWalkinBankingTransaction({
        txType,
        method,
        customerName,
        customerMobile,
        bankName,
        amount: Number(amount),
        serviceCharge: Number(serviceCharge) || 0,
        rrnNumber,
        beneficiaryName: txType === 'Deposit' ? beneficiaryName : undefined,
        accountOrUpi: txType === 'Deposit' ? accountOrUpi : undefined,
        ifscCode: txType === 'Deposit' ? ifscCode : undefined,
      });
      if (res.ok && res.transaction) {
        setReceiptTx(res.transaction);
        setCustomerName('');
        setCustomerMobile('');
        setAmount('');
        setRrnNumber('');
        setBeneficiaryName('');
        setAccountOrUpi('');
        setIfscCode('');
      }
    } finally {
      setSubmittingWalkin(false);
    }
  };

  const handlePrintReceipt = (tx: BankingTransaction) => {
    const html = buildBankingReceiptHtml(tx, lang);
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1000);
      }, 250);
    }
  };

  const previewAmount = Math.max(0, Number(amount) || 0);
  const previewFee = Math.max(0, Number(serviceCharge) || 0);

  return (
    <div data-testid="banking-admin-panel" className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Landmark className="w-5 h-5 text-[#15803D]" />
            <span>
              {lang === 'bn'
                ? 'মিনি ব্যাংকিং ডেস্ক ও অটো ক্যাশ/ওয়ালেট খাতা'
                : 'Mini Banking Desk & Automatic Cash/Wallet Ledger'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
            <Lock className="w-3.5 h-3.5 text-[#15803D]" />
            <span>
              {lang === 'bn'
                ? 'কখনো ১২ সংখ্যার আধার নম্বর সংরক্ষণ করা হয় না — শুধুমাত্র ব্যাংক, মোবাইল, পরিমাণ ও RRN।'
                : 'Zero Aadhaar storage enforced — records only Bank Name, Mobile, Amount, and Bank RRN.'}
            </span>
          </p>
        </div>

        <button
          type="button"
          data-testid="banking-toggle-balance-settings"
          onClick={() => {
            setOpeningCashInput(String(bankingLedgerConfig.openingCashInHand));
            setOpeningWalletInput(String(bankingLedgerConfig.openingBankWalletBalance));
            setDefaultWFeeInput(String(bankingLedgerConfig.defaultWithdrawalFee));
            setDefaultDFeeInput(String(bankingLedgerConfig.defaultDepositFee));
            setShowBalanceSettings((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#F0FDF4] hover:bg-emerald-100 px-3 py-2 text-xs font-bold text-[#14532D] transition-colors whitespace-nowrap"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>{lang === 'bn' ? 'ওপেনিং ব্যালেন্স সেট করুন' : 'Edit Opening Balances'}</span>
        </button>
      </div>

      {/* Collapsible Opening Balance Settings */}
      {showBalanceSettings && (
        <form
          onSubmit={handleSaveOpeningBalances}
          className="rounded-xl border border-emerald-300 bg-[#F0FDF4] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-bold text-[#14532D] mb-1">
              {lang === 'bn' ? 'ওপেনিং ক্যাশ-ইন-হ্যান্ড (₹)' : 'Opening Cash-in-Hand (₹)'}
            </label>
            <input
              type="number"
              min={0}
              value={openingCashInput}
              onChange={(e) => setOpeningCashInput(e.target.value)}
              className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-mono font-bold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#14532D] mb-1">
              {lang === 'bn' ? 'ওপেনিং ব্যাংক/AEPS ওয়ালেট (₹)' : 'Opening Bank/AEPS Wallet (₹)'}
            </label>
            <input
              type="number"
              min={0}
              value={openingWalletInput}
              onChange={(e) => setOpeningWalletInput(e.target.value)}
              className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-mono font-bold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#14532D] mb-1">
              {lang === 'bn' ? 'ডিফল্ট টাকা তোলা ফি (₹)' : 'Default Withdrawal Fee (₹)'}
            </label>
            <input
              type="number"
              min={0}
              value={defaultWFeeInput}
              onChange={(e) => setDefaultWFeeInput(e.target.value)}
              className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-mono font-bold"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#14532D] mb-1">
              {lang === 'bn' ? 'ডিফল্ট টাকা জমা ফি (₹)' : 'Default Deposit Fee (₹)'}
            </label>
            <input
              type="number"
              min={0}
              value={defaultDFeeInput}
              onChange={(e) => setDefaultDFeeInput(e.target.value)}
              className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-mono font-bold"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#15803D] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white h-[38px]"
          >
            {lang === 'bn' ? 'ব্যালেন্স সেভ করুন' : 'Save Balances'}
          </button>
        </form>
      )}

      {/* Automatic Cash vs Bank/Wallet Balance KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border-2 border-[#15803D] bg-[#F0FDF4] p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#15803D]">
            <span>{lang === 'bn' ? 'দোকানে নগদ ক্যাশ' : 'Shop Cash-in-Hand'}</span>
            <Banknote className="w-4 h-4" />
          </div>
          <div
            data-testid="banking-current-cash"
            className="mt-1.5 text-xl font-extrabold font-mono tabular-nums text-[#14532D]"
          >
            {formatINR(ledger.currentCashInHand)}
          </div>
          <div className="text-[10px] text-emerald-800 mt-0.5">
            {lang === 'bn' ? 'জমায় বাড়ে, তোলায় কমে' : '+Deposits / -Withdrawals'}
          </div>
        </div>

        <div className="rounded-xl border-2 border-emerald-300 bg-white p-4">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
            <span>{lang === 'bn' ? 'ব্যাংক / AEPS ওয়ালেট' : 'Bank / AEPS Wallet'}</span>
            <Wallet className="w-4 h-4 text-[#15803D]" />
          </div>
          <div
            data-testid="banking-current-wallet"
            className="mt-1.5 text-xl font-extrabold font-mono tabular-nums text-slate-900"
          >
            {formatINR(ledger.currentBankWalletBalance)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {lang === 'bn' ? 'তোলায় বাড়ে, জমায় কমে' : '+Withdrawals / -Deposits'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold text-slate-500">
            {lang === 'bn' ? 'আজকের টাকা তোলা' : "Today's Withdrawals"}
          </div>
          <div
            data-testid="banking-today-withdrawals"
            className="mt-1.5 text-xl font-extrabold font-mono tabular-nums text-slate-900"
          >
            {formatINR(ledger.todayWithdrawals)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {ledger.todayWithdrawalCount} {lang === 'bn' ? 'টি লেনদেন' : 'txns today'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold text-slate-500">
            {lang === 'bn' ? 'আজকের টাকা জমা' : "Today's Deposits"}
          </div>
          <div
            data-testid="banking-today-deposits"
            className="mt-1.5 text-xl font-extrabold font-mono tabular-nums text-slate-900"
          >
            {formatINR(ledger.todayDeposits)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {ledger.todayDepositCount} {lang === 'bn' ? 'টি লেনদেন' : 'txns today'}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-[#F0FDF4] p-4 col-span-2 lg:col-span-1">
          <div className="text-[11px] font-bold text-[#15803D]">
            {lang === 'bn' ? 'আজকের ব্যাংকিং লাভ' : "Today's Banking Profit"}
          </div>
          <div
            data-testid="banking-today-profit"
            className="mt-1.5 text-xl font-extrabold font-mono tabular-nums text-[#14532D]"
          >
            {formatINR(ledger.todayServiceCharges)}
          </div>
          <div className="text-[10px] text-emerald-800 mt-0.5">
            {lang === 'bn'
              ? `মোট লাভ: ${formatINR(ledger.totalServiceCharges)}`
              : `All-time: ${formatINR(ledger.totalServiceCharges)}`}
          </div>
        </div>
      </div>

      {/* Fast Shop Walk-In Counter Entry Form */}
      <form
        onSubmit={handleLogWalkin}
        data-testid="banking-walkin-form"
        className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-3">
          <div className="text-sm font-extrabold text-[#14532D] flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#15803D]" />
            <span>
              {lang === 'bn'
                ? 'ফাস্ট ওয়াক-ইন কাউন্টার এন্ট্রি (কয়েক সেকেন্ডে লগ করুন)'
                : 'Fast Walk-In Shop Counter Entry'}
            </span>
          </div>

          <div className="flex rounded-lg border border-emerald-200 p-0.5 bg-[#F0FDF4]">
            <button
              type="button"
              data-testid="walkin-type-withdrawal"
              onClick={() => handleTxTypeSwitch('Withdrawal')}
              className={`rounded-md px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 transition-colors ${
                txType === 'Withdrawal'
                  ? 'bg-[#15803D] text-white'
                  : 'text-[#14532D] hover:bg-emerald-100'
              }`}
            >
              <ArrowUpCircle className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'টাকা তোলা' : 'Withdrawal'}</span>
            </button>
            <button
              type="button"
              data-testid="walkin-type-deposit"
              onClick={() => handleTxTypeSwitch('Deposit')}
              className={`rounded-md px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 transition-colors ${
                txType === 'Deposit'
                  ? 'bg-[#15803D] text-white'
                  : 'text-[#14532D] hover:bg-emerald-100'
              }`}
            >
              <ArrowDownCircle className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'টাকা জমা' : 'Deposit'}</span>
            </button>
          </div>
        </div>

        <datalist id="admin-indian-banks">
          {POPULAR_INDIAN_BANKS.map((bank) => (
            <option key={bank} value={bank} />
          ))}
        </datalist>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {lang === 'bn' ? 'গ্রাহকের নাম *' : 'Customer Name *'}
            </label>
            <input
              type="text"
              required
              data-testid="walkin-customer-name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Kamal Sk"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#15803D] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {lang === 'bn' ? 'মোবাইল নম্বর *' : 'Mobile (10 digits) *'}
            </label>
            <input
              type="tel"
              required
              maxLength={10}
              data-testid="walkin-customer-mobile"
              value={customerMobile}
              onChange={(e) => setCustomerMobile(sanitizeBankingMobile(e.target.value))}
              placeholder="9832XXXXXX"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#15803D] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {lang === 'bn' ? 'মাধ্যম (Method)' : 'Method'}
            </label>
            <select
              data-testid="walkin-method-select"
              value={method}
              onChange={(e) => setMethod(e.target.value as BankingMethod)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold focus:border-[#15803D] focus:outline-none"
            >
              {ALL_COUNTER_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {lang === 'bn' ? 'ব্যাংকের নাম *' : 'Bank Name *'}
            </label>
            <input
              type="text"
              list="admin-indian-banks"
              required
              data-testid="walkin-bank-name"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="SBI / PNB / BGVB"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#15803D] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {lang === 'bn' ? 'টাকার পরিমাণ (₹) *' : 'Amount (₹) *'}
            </label>
            <input
              type="number"
              min={1}
              required
              data-testid="walkin-amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="5000"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono font-bold focus:border-[#15803D] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {lang === 'bn' ? 'সার্ভিস চার্জ / কমিশন (₹)' : 'Service Charge / Fee (₹)'}
            </label>
            <input
              type="number"
              min={0}
              data-testid="walkin-service-charge"
              value={serviceCharge}
              onChange={(e) => setServiceCharge(e.target.value)}
              placeholder="20"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono font-bold focus:border-[#15803D] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              {lang === 'bn' ? 'ব্যাংক রেফারেন্স / RRN নম্বর' : 'Bank Reference / RRN Number'}
            </label>
            <input
              type="text"
              data-testid="walkin-rrn"
              value={rrnNumber}
              onChange={(e) => setRrnNumber(e.target.value)}
              placeholder="e.g. 432188990011"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#15803D] focus:outline-none"
            />
          </div>
        </div>

        {txType === 'Deposit' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <input
              type="text"
              value={beneficiaryName}
              onChange={(e) => setBeneficiaryName(e.target.value)}
              placeholder={lang === 'bn' ? 'প্রাপকের নাম (ঐচ্ছিক)' : 'Beneficiary Name (optional)'}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
            />
            <input
              type="text"
              value={accountOrUpi}
              onChange={(e) => setAccountOrUpi(e.target.value)}
              placeholder={lang === 'bn' ? 'অ্যাকাউন্ট / UPI (ঐচ্ছিক)' : 'Account / UPI (optional)'}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono focus:border-[#15803D] focus:outline-none"
            />
            <input
              type="text"
              value={ifscCode}
              onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
              placeholder="IFSC Code (optional)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono uppercase focus:border-[#15803D] focus:outline-none"
            />
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="text-xs font-medium text-slate-700">
            {previewAmount > 0 ? (
              <span className="inline-flex flex-wrap items-center gap-2 rounded-lg bg-[#F0FDF4] border border-emerald-200 px-3 py-1.5 text-[#14532D] font-mono">
                {txType === 'Withdrawal' ? (
                  <>
                    <span>Cash -{formatINR(previewAmount)}</span>
                    <span>·</span>
                    <span>Wallet +{formatINR(previewAmount)}</span>
                    <span>·</span>
                    <span className="font-bold">Profit +{formatINR(previewFee)}</span>
                  </>
                ) : (
                  <>
                    <span>Cash +{formatINR(previewAmount)}</span>
                    <span>·</span>
                    <span>Wallet -{formatINR(previewAmount)}</span>
                    <span>·</span>
                    <span className="font-bold">Profit +{formatINR(previewFee)}</span>
                  </>
                )}
              </span>
            ) : (
              <span className="text-slate-500">
                {lang === 'bn'
                  ? 'সেভ করলেই অটোমেটিক ক্যাশ ও ওয়ালেট ব্যালেন্স আপডেট ও রসিদ তৈরি হবে।'
                  : 'Automatically updates Shop Cash-in-Hand & Bank/AEPS Wallet and opens instant receipt.'}
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={submittingWalkin}
            data-testid="walkin-submit-btn"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] hover:bg-[#14532D] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <Receipt className="w-4 h-4" />
            <span>
              {submittingWalkin
                ? lang === 'bn'
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : lang === 'bn'
                  ? 'সেভ করুন ও রসিদ দেখুন'
                  : 'Log Transaction & Open Receipt'}
            </span>
          </button>
        </div>
      </form>

      {/* Filter & Search Ledger */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ALL', en: 'All Transactions', bn: 'সব লেনদেন' },
              {
                id: 'PENDING',
                en: `Pending (${ledger.pendingRequestsCount + ledger.processingRequestsCount})`,
                bn: `অপেক্ষমান (${ledger.pendingRequestsCount + ledger.processingRequestsCount})`,
              },
              { id: 'TODAY', en: 'Today', bn: 'আজকের' },
              { id: 'WITHDRAWAL', en: 'Withdrawals', bn: 'টাকা তোলা' },
              { id: 'DEPOSIT', en: 'Deposits', bn: 'টাকা জমা' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition-colors whitespace-nowrap ${
                filterMode === tab.id
                  ? 'border-[#15803D] bg-[#15803D] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {lang === 'bn' ? tab.bn : tab.en}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'bn' ? 'BNK ID, RRN, নাম, ব্যাংক...' : 'Search BNK ID, RRN, customer, bank...'}
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-[#15803D] focus:outline-none"
          />
        </div>
      </div>

      {/* Transactions Ledger List */}
      <div className="space-y-3">
        {filteredTransactions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            {lang === 'bn' ? 'কোনো ব্যাংকিং লেনদেন পাওয়া যায়নি।' : 'No banking transactions found.'}
          </div>
        ) : (
          filteredTransactions.map((tx) => {
            const isPending = tx.status === 'Pending' || tx.status === 'Processing';
            const rrnVal = inlineRrnMap[tx.id] ?? tx.rrnNumber ?? '';
            const feeVal = inlineFeeMap[tx.id] ?? String(tx.serviceCharge);

            return (
              <div
                key={tx.id}
                data-testid={`admin-banking-row-${tx.txCode}`}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-[#14532D]">
                        {tx.txCode}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                          tx.status === 'Completed'
                            ? 'bg-emerald-100 text-[#14532D] border-emerald-200'
                            : tx.status === 'Processing'
                              ? 'bg-amber-100 text-amber-800 border-amber-200'
                              : tx.status === 'Rejected'
                                ? 'bg-rose-100 text-rose-700 border-rose-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {getBankingStatusLabel(tx.status, lang)}
                      </span>
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-[#15803D]">
                        {getBankingTxTypeLabel(tx.txType, lang)} · {tx.method}
                      </span>
                      {tx.source === 'customer_request' && (
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          {tx.serviceMode === 'home_service' ? 'Home Request' : 'Online Slot'}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 text-sm font-bold text-slate-900">
                      {tx.customerName}{' '}
                      <span className="font-mono text-xs font-normal text-slate-500">
                        ({tx.customerMobile})
                      </span>{' '}
                      · <span className="text-[#14532D]">{tx.bankName}</span>
                    </div>

                    <div className="mt-0.5 text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                      {tx.rrnNumber && (
                        <span className="font-mono font-bold text-[#15803D]">
                          RRN: {tx.rrnNumber}
                        </span>
                      )}
                      {tx.beneficiaryName && (
                        <span>
                          Beneficiary: <strong>{tx.beneficiaryName}</strong>
                          {tx.accountOrUpi ? ` (${tx.accountOrUpi})` : ''}
                          {tx.ifscCode ? ` · ${tx.ifscCode}` : ''}
                        </span>
                      )}
                      {tx.preferredSlot && <span>Slot: {tx.preferredSlot}</span>}
                      {tx.addressNote && <span>Note: {tx.addressNote}</span>}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-2 shrink-0">
                    <div className="text-left lg:text-right">
                      <div className="font-mono tabular-nums text-lg font-extrabold text-[#14532D]">
                        {formatINR(tx.amount)}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {lang === 'bn' ? 'চার্জ:' : 'Fee:'} {formatINR(tx.serviceCharge)}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        data-testid={`admin-banking-receipt-btn-${tx.txCode}`}
                        onClick={() => setReceiptTx(tx)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#F0FDF4] hover:bg-emerald-100 px-3 py-1.5 text-xs font-bold text-[#14532D] whitespace-nowrap"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'রসিদ' : 'Receipt'}</span>
                      </button>

                      <a
                        href={buildBankingReceiptWhatsAppUrl(tx, lang)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#15803D]" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Inline Action Bar for Pending / Processing Customer Requests */}
                {isPending && (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={rrnVal}
                      onChange={(e) =>
                        setInlineRrnMap((prev) => ({ ...prev, [tx.id]: e.target.value }))
                      }
                      placeholder={lang === 'bn' ? 'RRN / রেফারেন্স নম্বর' : 'Enter RRN / Bank Ref'}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono w-44 focus:border-[#15803D] focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      value={feeVal}
                      onChange={(e) =>
                        setInlineFeeMap((prev) => ({ ...prev, [tx.id]: e.target.value }))
                      }
                      placeholder="Fee ₹"
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono w-24 focus:border-[#15803D] focus:outline-none"
                    />
                    {tx.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateBankingTransaction(tx.id, {
                            status: 'Processing',
                            rrnNumber: rrnVal,
                            serviceCharge: Number(feeVal) || 0,
                          })
                        }
                        className="rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800 whitespace-nowrap"
                      >
                        {lang === 'bn' ? 'প্রক্রিয়া শুরু' : 'Start Processing'}
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid={`admin-banking-complete-${tx.txCode}`}
                      onClick={() =>
                        updateBankingTransaction(tx.id, {
                          status: 'Completed',
                          rrnNumber: rrnVal,
                          serviceCharge: Number(feeVal) || 0,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] hover:bg-[#14532D] px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'সম্পন্ন ✓' : 'Complete ✓'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateBankingTransaction(tx.id, {
                          status: 'Rejected',
                        })
                      }
                      className="rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-700 whitespace-nowrap"
                    >
                      {lang === 'bn' ? 'বাতিল' : 'Reject'}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Instant Banking Receipt Modal */}
      {receiptTx && (
        <div
          data-testid="banking-receipt-modal"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-emerald-200 shadow-2xl overflow-hidden">
            {/* Store Header */}
            <div className="bg-[#14532D] text-white px-5 py-4 text-center relative">
              <button
                type="button"
                data-testid="banking-receipt-close"
                onClick={() => setReceiptTx(null)}
                className="absolute right-3 top-3 rounded-lg p-1.5 text-emerald-100 hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="text-sm font-extrabold tracking-wide">
                SHAJAHAN MINI SUPER STORE, Jathigram
              </div>
              <div className="text-[11px] text-emerald-200 mt-0.5">
                {lang === 'bn'
                  ? 'মিনি ব্যাংকিং ট্রানজ্যাকশন রসিদ'
                  : 'Mini Banking Customer Transaction Receipt'}
              </div>
            </div>

            <div className="p-5 space-y-4">
              {/* Stamp & Amount */}
              <div className="text-center space-y-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border-2 px-3 py-1 text-xs font-extrabold tracking-wider ${
                    receiptTx.status === 'Completed'
                      ? 'border-[#15803D] bg-[#F0FDF4] text-[#15803D]'
                      : 'border-amber-500 bg-amber-50 text-amber-800'
                  }`}
                >
                  {receiptTx.status === 'Completed' ? 'SUCCESS ✓' : receiptTx.status.toUpperCase()}
                </span>
                <div className="rounded-xl border border-emerald-200 bg-[#F0FDF4] py-3 px-4">
                  <div className="text-[11px] font-bold uppercase text-[#15803D]">
                    {getBankingTxTypeLabel(receiptTx.txType, lang)} ({receiptTx.method})
                  </div>
                  <div className="font-mono tabular-nums text-3xl font-extrabold text-[#14532D] mt-0.5">
                    {formatINR(receiptTx.amount)}
                  </div>
                </div>
              </div>

              {/* Detail Table */}
              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-1.5 flex justify-between">
                  <span className="text-slate-500">Transaction ID</span>
                  <span className="font-mono font-bold text-slate-900">{receiptTx.txCode}</span>
                </div>
                <div className="py-1.5 flex justify-between">
                  <span className="text-slate-500">RRN / Bank Ref</span>
                  <span className="font-mono font-bold text-[#15803D]">
                    {receiptTx.rrnNumber || 'Pending'}
                  </span>
                </div>
                <div className="py-1.5 flex justify-between">
                  <span className="text-slate-500">Bank Name</span>
                  <span className="font-bold text-slate-900">{receiptTx.bankName}</span>
                </div>
                <div className="py-1.5 flex justify-between">
                  <span className="text-slate-500">Customer</span>
                  <span className="font-bold text-slate-900">
                    {receiptTx.customerName} ({receiptTx.customerMobile})
                  </span>
                </div>
                {receiptTx.beneficiaryName && (
                  <div className="py-1.5 flex justify-between">
                    <span className="text-slate-500">Beneficiary</span>
                    <span className="font-bold text-slate-900">{receiptTx.beneficiaryName}</span>
                  </div>
                )}
                <div className="py-1.5 flex justify-between">
                  <span className="text-slate-500">Service Charge</span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatINR(receiptTx.serviceCharge)}
                  </span>
                </div>
                <div className="py-1.5 flex justify-between">
                  <span className="text-slate-500">Date & Time</span>
                  <span className="font-mono text-slate-700">
                    {new Date(receiptTx.updatedAt || receiptTx.createdAt).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  data-testid="banking-receipt-print"
                  onClick={() => handlePrintReceipt(receiptTx)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
                </button>
                <button
                  type="button"
                  data-testid="banking-receipt-pdf"
                  onClick={() => downloadBankingReceiptPdf(receiptTx, lang)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#15803D] hover:bg-[#14532D] px-3 py-2 text-xs font-bold text-white"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'PDF ডাউনলোড' : 'Download PDF'}</span>
                </button>
                <button
                  type="button"
                  data-testid="banking-receipt-png"
                  onClick={() => downloadBankingReceiptPng(receiptTx, lang)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-[#F0FDF4] hover:bg-emerald-100 px-3 py-2 text-xs font-bold text-[#14532D]"
                >
                  <FileImage className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'PNG ডাউনলোড' : 'Download PNG'}</span>
                </button>
                <a
                  href={buildBankingReceiptWhatsAppUrl(receiptTx, lang)}
                  target="_blank"
                  rel="noreferrer"
                  data-testid="banking-receipt-whatsapp"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-white hover:bg-emerald-50 px-3 py-2 text-xs font-bold text-[#15803D]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'WhatsApp শেয়ার' : 'Share WhatsApp'}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
