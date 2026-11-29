import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STORE_INFO } from '../../data/storeConfig';
import { UdharPaymentMode, UdharTransactionType } from '../../types/store';
import {
  buildUdharWhatsAppReminderUrl,
  computeUdharSummary,
  formatINR,
  getInitials,
  toIstDateKey,
} from '../../utils/storeLogic';

export const UdharKhataPanel: React.FC = () => {
  const {
    lang,
    udharAccounts,
    addUdharCustomer,
    recordUdharTransaction,
    deleteUdharCustomer,
  } = useStore();

  const todayKey = toIstDateKey(new Date().toISOString());

  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'due' | 'clear'>('all');
  const [selectedId, setSelectedId] = useState<string>(() => udharAccounts[0]?.id || '');

  // Add Customer form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newVillage, setNewVillage] = useState('');
  const [newOpeningDue, setNewOpeningDue] = useState('');
  const [addError, setAddError] = useState('');
  const [addingCustomer, setAddingCustomer] = useState(false);

  // Transaction form state
  const [txType, setTxType] = useState<UdharTransactionType>('DUE');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(todayKey);
  const [txMode, setTxMode] = useState<UdharPaymentMode>('CASH');
  const [txNote, setTxNote] = useState('');
  const [txError, setTxError] = useState('');
  const [submittingTx, setSubmittingTx] = useState(false);

  const summary = useMemo(
    () => computeUdharSummary(udharAccounts, todayKey),
    [todayKey, udharAccounts]
  );

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return udharAccounts.filter((acc) => {
      if (filterMode === 'due' && acc.currentDue <= 0) return false;
      if (filterMode === 'clear' && acc.currentDue > 0) return false;
      if (!q) return true;
      return (
        acc.name.toLowerCase().includes(q) ||
        acc.phone.includes(q) ||
        acc.village.toLowerCase().includes(q)
      );
    });
  }, [filterMode, search, udharAccounts]);

  const selectedCustomer = useMemo(() => {
    return (
      udharAccounts.find((c) => c.id === selectedId) ||
      filteredAccounts[0] ||
      udharAccounts[0] ||
      null
    );
  }, [filteredAccounts, selectedId, udharAccounts]);

  const handleAddCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    setAddingCustomer(true);
    try {
      const res = await addUdharCustomer({
        name: newName,
        phone: newPhone,
        village: newVillage,
        openingDue: Number(newOpeningDue) || 0,
      });
      if (!res.ok) {
        setAddError(res.error || 'Could not add customer.');
      } else {
        if (res.customer) setSelectedId(res.customer.id);
        setNewName('');
        setNewPhone('');
        setNewVillage('');
        setNewOpeningDue('');
        setShowAddForm(false);
      }
    } finally {
      setAddingCustomer(false);
    }
  };

  const handleRecordTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    setTxError('');
    setSubmittingTx(true);
    try {
      const res = await recordUdharTransaction(selectedCustomer.id, {
        type: txType,
        amount: Number(txAmount),
        date: txDate || todayKey,
        paymentMode: txType === 'PAYMENT' ? txMode : undefined,
        note: txNote,
      });
      if (!res.ok) {
        setTxError(res.error || 'Invalid amount.');
      } else {
        setTxAmount('');
        setTxNote('');
      }
    } finally {
      setSubmittingTx(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="udhar-khata-panel">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#14532D] tracking-tight">
            {lang === 'bn' ? 'বাকি খাতা (Udhar Khata)' : 'Udhar Khata (বাকি খাতা)'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'bn'
              ? 'ক্রেতাদের বাকি হিসাব, জমা আদায় এবং ১-ক্লিকে হোয়াটসঅ্যাপ রিমাইন্ডার — ১০০% অফলাইন প্রস্তুত'
              : 'Customer credit ledger, due collections, and 1-click WhatsApp reminders — 100% offline-ready'}
          </p>
        </div>

        <button
          type="button"
          data-testid="udhar-open-add-customer"
          onClick={() => {
            setAddError('');
            setShowAddForm((prev) => !prev);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap shrink-0"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
          <span>
            {showAddForm
              ? lang === 'bn'
                ? 'ফর্ম বন্ধ করুন'
                : 'Close Form'
              : lang === 'bn'
                ? '+ নতুন ক্রেতা যোগ করুন'
                : '+ Add Customer'}
          </span>
        </button>
      </div>

      {/* 3 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" data-testid="udhar-summary-cards">
        <div className="rounded-2xl bg-white border border-emerald-100 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">
              {lang === 'bn' ? 'মোট বাকি (Total Market Due)' : 'Total Market Due (মোট বাকি)'}
            </p>
            <p
              className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#EA580C]"
              data-testid="udhar-total-market-due"
            >
              {formatINR(summary.totalMarketDue)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#EA580C] flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-emerald-100 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">
              {lang === 'bn' ? 'আজকের আদায় (Today’s Collection)' : 'Today’s Collection (আজকের আদায়)'}
            </p>
            <p
              className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#15803D]"
              data-testid="udhar-todays-collection"
            >
              {formatINR(summary.todaysCollection)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-emerald-100 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">
              {lang === 'bn' ? 'বাকি থাকা ক্রেতা' : 'Customers with Due'}
            </p>
            <p
              className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#14532D]"
              data-testid="udhar-customers-with-due"
            >
              {summary.customersWithDueCount}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#F0FDF4] text-[#14532D] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Collapsible Add Customer Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddCustomerSubmit}
          data-testid="udhar-add-customer-form"
          className="rounded-2xl bg-[#F0FDF4] border border-emerald-200 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#14532D]">
              {lang === 'bn' ? 'নতুন বাকি খাতার ক্রেতা যুক্ত করুন' : 'Add New Customer to Udhar Khata'}
            </h3>
          </div>

          {addError && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {addError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="udhar-new-name" className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'ক্রেতার নাম *' : 'Customer Name *'}
              </label>
              <input
                id="udhar-new-name"
                data-testid="udhar-new-name"
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: কামাল হোসেন' : 'e.g. Kamal Hossain'}
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="udhar-new-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
              </label>
              <input
                id="udhar-new-phone"
                data-testid="udhar-new-phone"
                type="tel"
                required
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="udhar-new-village" className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'গ্রাম / ঠিকানা' : 'Village / Address'}
              </label>
              <input
                id="udhar-new-village"
                data-testid="udhar-new-village"
                type="text"
                value={newVillage}
                onChange={(e) => setNewVillage(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: জাঠিগ্রাম' : 'e.g. Jathigram'}
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="udhar-new-opening" className="block text-xs font-semibold text-slate-700 mb-1">
                {lang === 'bn' ? 'প্রারম্ভিক বাকি (₹)' : 'Opening Due (₹)'}
              </label>
              <input
                id="udhar-new-opening"
                data-testid="udhar-new-opening"
                type="number"
                min="0"
                step="0.01"
                value={newOpeningDue}
                onChange={(e) => setNewOpeningDue(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2.5 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={addingCustomer}
              data-testid="udhar-add-customer-submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-5 py-2 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              {lang === 'bn' ? 'খাতায় যোগ করুন' : 'Save Customer'}
            </button>
          </div>
        </form>
      )}

      {/* Main Split View: Customer Ledger List + Selected Customer Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="p-3.5 border-b border-slate-100 space-y-2.5 bg-slate-50/60">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'নাম, মোবাইল বা গ্রাম খুঁজুন...'
                    : 'Search name, mobile, or village...'
                }
                aria-label="Search Udhar customers"
                className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
              {(['all', 'due', 'clear'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFilterMode(mode)}
                  className={`py-1.5 rounded-md transition-colors whitespace-nowrap ${
                    filterMode === mode
                      ? 'bg-white text-[#14532D] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'all'
                    ? lang === 'bn'
                      ? `সব (${udharAccounts.length})`
                      : `All (${udharAccounts.length})`
                    : mode === 'due'
                      ? lang === 'bn'
                        ? 'বাকি আছে'
                        : 'With Due'
                      : lang === 'bn'
                        ? 'পরিশোধিত'
                        : 'Clear'}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
            {filteredAccounts.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {lang === 'bn'
                  ? 'কোনো ক্রেতা পাওয়া যায়নি।'
                  : 'No matching customers in Udhar Khata.'}
              </div>
            ) : (
              filteredAccounts.map((acc) => {
                const isSelected = selectedCustomer?.id === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    data-testid={`udhar-customer-row-${acc.phone}`}
                    onClick={() => setSelectedId(acc.id)}
                    className={`w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-[#F0FDF4]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        aria-hidden="true"
                        className={`w-9 h-9 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-[#15803D] text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {getInitials(acc.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{acc.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          <span className="font-mono">{acc.phone}</span>
                          {acc.village ? ` · ${acc.village}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-sm font-extrabold tabular-nums ${
                          acc.currentDue > 0 ? 'text-[#EA580C]' : 'text-[#15803D]'
                        }`}
                      >
                        {formatINR(acc.currentDue)}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {acc.currentDue > 0
                          ? lang === 'bn'
                            ? 'বাকি'
                            : 'Due'
                          : lang === 'bn'
                            ? 'পরিশোধিত'
                            : 'Clear'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Detail & Transaction Controls */}
        <div className="lg:col-span-7 space-y-5">
          {!selectedCustomer ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-500">
              {lang === 'bn'
                ? 'বিস্তারিত দেখতে বাম পাশ থেকে একজন ক্রেতা নির্বাচন করুন অথবা নতুন ক্রেতা যোগ করুন।'
                : 'Select a customer from the ledger or add a new customer to record dues and payments.'}
            </div>
          ) : (
            <div
              className="rounded-2xl bg-white border border-slate-200 overflow-hidden"
              data-testid="udhar-customer-detail"
            >
              {/* Customer Detail Header */}
              <div className="p-5 bg-[#F0FDF4] border-b border-emerald-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <h3 className="text-lg font-extrabold text-[#14532D] truncate">
                    {selectedCustomer.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Phone className="w-3.5 h-3.5 text-[#15803D]" />
                      {selectedCustomer.phone}
                    </span>
                    {selectedCustomer.village && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#15803D]" />
                        {selectedCustomer.village}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 sm:text-right">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500">
                      {lang === 'bn' ? 'বর্তমান বাকি' : 'Current Balance Due'}
                    </p>
                    <p
                      className={`text-2xl font-extrabold font-mono tabular-nums ${
                        selectedCustomer.currentDue > 0 ? 'text-[#EA580C]' : 'text-[#15803D]'
                      }`}
                      data-testid="udhar-selected-due"
                    >
                      {formatINR(selectedCustomer.currentDue)}
                    </p>
                  </div>
                </div>
              </div>

              {/* 1-Click WhatsApp Reminder + Delete Bar */}
              <div className="px-5 py-3 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                <a
                  href={buildUdharWhatsAppReminderUrl(selectedCustomer, lang)}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="udhar-whatsapp-reminder-btn"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>
                    {lang === 'bn'
                      ? '১-ক্লিক হোয়াটসঅ্যাপ রিমাইন্ডার পাঠান'
                      : 'Send 1-Click WhatsApp Reminder'}
                  </span>
                </a>

                <div className="flex items-center gap-3 text-[11px] text-slate-500">
                  <span>
                    UPI: <strong className="font-mono text-slate-700">{STORE_INFO.upiId}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteUdharCustomer(selectedCustomer.id)}
                    aria-label={`Delete ${selectedCustomer.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'মুছুন' : 'Delete'}</span>
                  </button>
                </div>
              </div>

              {/* Quick Transaction Controls: + Add Due / - Receive Payment */}
              <form
                onSubmit={handleRecordTx}
                data-testid="udhar-tx-form"
                className="p-5 border-b border-slate-100 space-y-4 bg-slate-50/50"
              >
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="udhar-mode-due"
                    onClick={() => {
                      setTxType('DUE');
                      setTxError('');
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      txType === 'DUE'
                        ? 'bg-[#EA580C] border-[#EA580C] text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-orange-50'
                    }`}
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>{lang === 'bn' ? '+ বাকি যোগ (Add Due)' : '+ Add Due (বাকি যোগ)'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="udhar-mode-payment"
                    onClick={() => {
                      setTxType('PAYMENT');
                      setTxError('');
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      txType === 'PAYMENT'
                        ? 'bg-[#15803D] border-[#15803D] text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-[#F0FDF4]'
                    }`}
                  >
                    <ArrowDownLeft className="w-4 h-4" />
                    <span>
                      {lang === 'bn' ? '- জমা নিন (Receive Payment)' : '- Receive Payment (জমা নিন)'}
                    </span>
                  </button>
                </div>

                {txError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {txError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="udhar-tx-amount" className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'bn' ? 'টাকার পরিমাণ (₹) *' : 'Amount (₹) *'}
                    </label>
                    <input
                      id="udhar-tx-amount"
                      data-testid="udhar-tx-amount"
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      placeholder="e.g. 250"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="udhar-tx-date" className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'bn' ? 'তারিখ' : 'Date'}
                    </label>
                    <input
                      id="udhar-tx-date"
                      data-testid="udhar-tx-date"
                      type="date"
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>

                  {txType === 'PAYMENT' ? (
                    <div>
                      <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {lang === 'bn' ? 'পেমেন্ট মাধ্যম' : 'Payment Mode'}
                      </span>
                      <div className="grid grid-cols-2 rounded-xl border border-slate-300 bg-white p-0.5">
                        {(['CASH', 'UPI'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            data-testid={`udhar-paymode-${m}`}
                            onClick={() => setTxMode(m)}
                            className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                              txMode === m
                                ? 'bg-[#15803D] text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {m === 'CASH' ? (lang === 'bn' ? 'নগদ (Cash)' : 'Cash') : 'UPI'}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="udhar-tx-note-due" className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {lang === 'bn' ? 'বিবরণ / নোট' : 'Note / Items'}
                      </label>
                      <input
                        id="udhar-tx-note-due"
                        data-testid="udhar-tx-note"
                        type="text"
                        value={txNote}
                        onChange={(e) => setTxNote(e.target.value)}
                        placeholder={lang === 'bn' ? 'যেমন: চাল ও তেল' : 'e.g. Rice & Oil'}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {txType === 'PAYMENT' && (
                  <div>
                    <label htmlFor="udhar-tx-note-pay" className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'bn' ? 'নোট (ঐচ্ছিক)' : 'Note (Optional)'}
                    </label>
                    <input
                      id="udhar-tx-note-pay"
                      data-testid="udhar-tx-note"
                      type="text"
                      value={txNote}
                      onChange={(e) => setTxNote(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: আংশিক পরিশোধ' : 'e.g. Part payment received'}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingTx}
                    data-testid="udhar-tx-submit"
                    className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white transition-colors disabled:opacity-60 ${
                      txType === 'DUE'
                        ? 'bg-[#EA580C] hover:bg-orange-700'
                        : 'bg-[#15803D] hover:bg-[#14532D]'
                    }`}
                  >
                    {txType === 'DUE'
                      ? lang === 'bn'
                        ? 'বাকি এন্ট্রি সেভ করুন'
                        : 'Save Due Entry'
                      : lang === 'bn'
                        ? 'জমা এন্ট্রি সেভ করুন'
                        : 'Save Payment Entry'}
                  </button>
                </div>
              </form>

              {/* Transaction History */}
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {lang === 'bn' ? 'লেনদেনের বিবরণ (Ledger History)' : 'Ledger History'}
                  </h4>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {selectedCustomer.transactions.length}{' '}
                    {lang === 'bn' ? 'টি এন্ট্রি' : 'entries'}
                  </span>
                </div>

                {selectedCustomer.transactions.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    {lang === 'bn' ? 'এখনো কোনো লেনদেন নেই।' : 'No transactions recorded yet.'}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {selectedCustomer.transactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`font-bold ${
                                tx.type === 'DUE' ? 'text-[#EA580C]' : 'text-[#15803D]'
                              }`}
                            >
                              {tx.type === 'DUE'
                                ? lang === 'bn'
                                  ? 'বাকি যোগ'
                                  : 'Due Added'
                                : lang === 'bn'
                                  ? 'জমা আদায়'
                                  : 'Payment Received'}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="font-mono text-slate-500">{tx.date}</span>
                            {tx.paymentMode && (
                              <>
                                <span className="text-slate-300">·</span>
                                <span className="font-mono font-semibold text-slate-700">
                                  {tx.paymentMode}
                                </span>
                              </>
                            )}
                          </div>
                          {tx.note && (
                            <p className="text-slate-600 mt-0.5 truncate">{tx.note}</p>
                          )}
                        </div>

                        <p
                          className={`font-mono text-sm font-extrabold tabular-nums shrink-0 ${
                            tx.type === 'DUE' ? 'text-[#EA580C]' : 'text-[#15803D]'
                          }`}
                        >
                          {tx.type === 'DUE' ? '+' : '-'}
                          {formatINR(tx.amount)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
