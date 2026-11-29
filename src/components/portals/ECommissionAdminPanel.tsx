import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Coins,
  Landmark,
  MessageCircle,
  ReceiptText,
  Save,
  Search,
  Settings2,
  Train,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  CommissionMemberRole,
  CommissionPayout,
  CommissionPayoutMode,
  DeliveryCommissionMode,
} from '../../types/store';
import {
  buildMemberCommissionSummaries,
  buildPayoutReceiptWhatsAppUrl,
  computeCommissionOverview,
} from '../../utils/commissionLogic';
import { calculateBankingLedgerBalances } from '../../utils/miniBankingLogic';
import { computeTrainBookingMetrics } from '../../utils/trainTicketLogic';
import { formatINR } from '../../utils/storeLogic';

export const ECommissionAdminPanel: React.FC = () => {
  const {
    lang,
    commissionRules,
    commissionEntries,
    commissionPayouts,
    commissionPayoutRequests,
    commissionMembers,
    trainBookings,
    bankingTransactions,
    bankingLedgerConfig,
    updateCommissionRules,
    settleMemberCommission,
    dismissPayoutRequest,
  } = useStore();

  const [subTab, setSubTab] = useState<'ledger' | 'rules'>('ledger');
  const [roleFilter, setRoleFilter] = useState<'all' | CommissionMemberRole>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Inline settlement state for a chosen member
  const [settlingMemberId, setSettlingMemberId] = useState<string | null>(null);
  const [settleMode, setSettleMode] = useState<CommissionPayoutMode>('CASH');
  const [settleNote, setSettleNote] = useState('');
  const [latestReceipt, setLatestReceipt] = useState<CommissionPayout | null>(null);

  // Rules form draft
  const [deliveryMode, setDeliveryMode] = useState<DeliveryCommissionMode>(
    commissionRules.deliveryMode
  );
  const [deliveryFixedAmount, setDeliveryFixedAmount] = useState(
    String(commissionRules.deliveryFixedAmount)
  );
  const [deliveryPercent, setDeliveryPercent] = useState(String(commissionRules.deliveryPercent));
  const [deliveryBonusEnabled, setDeliveryBonusEnabled] = useState(
    commissionRules.deliveryBonusEnabled
  );
  const [deliveryBonusMinOrder, setDeliveryBonusMinOrder] = useState(
    String(commissionRules.deliveryBonusMinOrder)
  );
  const [deliveryBonusAmount, setDeliveryBonusAmount] = useState(
    String(commissionRules.deliveryBonusAmount)
  );
  const [pickerEnabled, setPickerEnabled] = useState(commissionRules.pickerEnabled);
  const [pickerFixedAmount, setPickerFixedAmount] = useState(
    String(commissionRules.pickerFixedAmount)
  );
  const [retailerGroceryPercent, setRetailerGroceryPercent] = useState(
    String(commissionRules.retailerGroceryPercent)
  );
  const [retailerTopUpPercent, setRetailerTopUpPercent] = useState(
    String(commissionRules.retailerTopUpPercent)
  );
  const [customerReferralEnabled, setCustomerReferralEnabled] = useState(
    commissionRules.customerReferralEnabled
  );
  const [customerReferralAmount, setCustomerReferralAmount] = useState(
    String(commissionRules.customerReferralAmount)
  );
  const [customerReferralMinOrder, setCustomerReferralMinOrder] = useState(
    String(commissionRules.customerReferralMinOrder)
  );
  const [savingRules, setSavingRules] = useState(false);

  const overview = useMemo(
    () =>
      computeCommissionOverview(commissionEntries, commissionPayouts, commissionPayoutRequests),
    [commissionEntries, commissionPayoutRequests, commissionPayouts]
  );

  const bankingLedger = useMemo(
    () => calculateBankingLedgerBalances(bankingTransactions, bankingLedgerConfig),
    [bankingLedgerConfig, bankingTransactions]
  );

  const trainMetrics = useMemo(() => computeTrainBookingMetrics(trainBookings), [trainBookings]);

  const memberSummaries = useMemo(
    () =>
      buildMemberCommissionSummaries(
        commissionEntries,
        commissionPayouts,
        commissionPayoutRequests,
        commissionMembers
      ),
    [commissionEntries, commissionMembers, commissionPayoutRequests, commissionPayouts]
  );

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return memberSummaries.filter((m) => {
      if (roleFilter !== 'all' && m.memberRole !== roleFilter) return false;
      if (!q) return true;
      return (
        m.memberName.toLowerCase().includes(q) ||
        m.referralCode.toLowerCase().includes(q) ||
        (m.memberPhone || '').includes(q)
      );
    });
  }, [memberSummaries, roleFilter, searchQuery]);

  const openRequests = useMemo(
    () => commissionPayoutRequests.filter((r) => r.status === 'Pending'),
    [commissionPayoutRequests]
  );

  const roleLabel = (role: CommissionMemberRole) => {
    if (role === 'delivery') return lang === 'bn' ? 'ডেলিভারি রাইডার' : 'Delivery Rider';
    if (role === 'picker') return lang === 'bn' ? 'পিকার' : 'Picker';
    if (role === 'retailer') return lang === 'bn' ? 'রিটেইলার / এজেন্ট' : 'Retailer / Agent';
    return lang === 'bn' ? 'কাস্টমার রেফারেল' : 'Customer Referral';
  };

  const handleConfirmSettle = async (
    memberId: string,
    memberName: string,
    memberRole: CommissionMemberRole,
    memberPhone: string | undefined,
    mode: CommissionPayoutMode,
    note?: string,
    requestId?: string
  ) => {
    const res = await settleMemberCommission({
      memberId,
      memberName,
      memberRole,
      memberPhone,
      paymentMode: mode,
      note,
      requestId,
    });
    if (res.ok && res.payout) {
      setLatestReceipt(res.payout);
      setSettlingMemberId(null);
      setSettleNote('');
    }
  };

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    await updateCommissionRules({
      deliveryMode,
      deliveryFixedAmount: Math.max(0, Number(deliveryFixedAmount) || 0),
      deliveryPercent: Math.max(0, Math.min(50, Number(deliveryPercent) || 0)),
      deliveryBonusEnabled,
      deliveryBonusMinOrder: Math.max(0, Number(deliveryBonusMinOrder) || 0),
      deliveryBonusAmount: Math.max(0, Number(deliveryBonusAmount) || 0),
      pickerEnabled,
      pickerFixedAmount: Math.max(0, Number(pickerFixedAmount) || 0),
      retailerGroceryPercent: Math.max(0, Math.min(50, Number(retailerGroceryPercent) || 0)),
      retailerTopUpPercent: Math.max(0, Math.min(50, Number(retailerTopUpPercent) || 0)),
      customerReferralEnabled,
      customerReferralAmount: Math.max(0, Number(customerReferralAmount) || 0),
      customerReferralMinOrder: Math.max(0, Number(customerReferralMinOrder) || 0),
    });
    setSavingRules(false);
  };

  return (
    <div data-testid="ecommission-admin-panel" className="space-y-5">
      {/* Header & Sub-Tab Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {lang === 'bn'
              ? 'ই-কমিশন কন্ট্রোল, নিয়ম ও পেমেন্ট লেজার'
              : 'E-Commission Control, Rules & Payout Ledger'}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {lang === 'bn'
              ? 'ডেলিভারি রাইডার, পিকার, রিটেইলার/এজেন্ট ও কাস্টমার রেফারেল কমিশন স্বয়ংক্রিয় হিসাব এবং ১-ক্লিক সেটেলমেন্ট'
              : 'Automated commissions for Delivery Riders, Pickers, Retailers/Agents & Customer Referrals with 1-click settlement'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="ecommission-subtab-ledger"
            onClick={() => setSubTab('ledger')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'ledger'
                ? 'bg-[#15803D] text-white border-[#15803D]'
                : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'লেজার ও পেমেন্ট' : 'Ledger & Payouts'}
          </button>
          <button
            type="button"
            data-testid="ecommission-subtab-rules"
            onClick={() => setSubTab('rules')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'rules'
                ? 'bg-[#15803D] text-white border-[#15803D]'
                : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'কমিশন নিয়ম ও হার' : 'Commission Rules'}
          </button>
        </div>
      </div>

      {/* Synced Service Desk Commission Strip (Mini Banking + Train Tickets) */}
      <div
        data-testid="ecommission-service-desk-strip"
        className="rounded-xl border border-emerald-200 bg-[#F0FDF4] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
      >
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#14532D]">
            <Landmark className="w-4 h-4 text-[#15803D]" />
            <span>
              {lang === 'bn' ? 'মিনি ব্যাংকিং কমিশন:' : 'Mini Banking Profit:'}{' '}
              <strong className="font-mono text-[#15803D]">
                {formatINR(bankingLedger.totalServiceCharges)}
              </strong>{' '}
              ({lang === 'bn' ? 'আজ:' : 'Today:'}{' '}
              <span className="font-mono">{formatINR(bankingLedger.todayServiceCharges)}</span>)
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-bold text-[#14532D]">
            <Train className="w-4 h-4 text-[#15803D]" />
            <span>
              {lang === 'bn'
                ? 'টিকিট ডেস্ক কমিশন (ট্রেন•বাস•ফ্লাইট•সিনেমা):'
                : 'Ticket Desk Commission (Train•Bus•Flight•Movie):'}{' '}
              <strong className="font-mono text-[#15803D]">
                {formatINR(trainMetrics.totalServiceChargeEarned)}
              </strong>{' '}
              ({lang === 'bn' ? 'সংগ্রহ:' : 'Vol:'}{' '}
              <span className="font-mono">{formatINR(trainMetrics.totalCollectedAmount)}</span>)
            </span>
          </span>
        </div>
        <span className="font-mono font-bold text-[#14532D]">
          {lang === 'bn' ? 'মোট সার্ভিস আয়:' : 'Combined Service Desk:'}{' '}
          {formatINR(bankingLedger.totalServiceCharges + trainMetrics.totalServiceChargeEarned)}
        </span>
      </div>

      {/* 4-Column KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500">
            {lang === 'bn' ? 'মোট কমিশন তৈরি' : 'Total Commission Generated'}
          </p>
          <p
            data-testid="admin-ecommission-total-generated"
            className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1"
          >
            {formatINR(overview.totalGenerated)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {overview.totalEntriesCount} {lang === 'bn' ? 'টি অর্ডার এন্ট্রি' : 'ledger entries'}
          </p>
        </div>

        <div className="bg-[#F0FDF4] border border-emerald-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-[#14532D]">
            {lang === 'bn' ? 'বকেয়া পেমেন্ট (Pending)' : 'Pending Payouts'}
          </p>
          <p
            data-testid="admin-ecommission-pending-payouts"
            className="text-xl sm:text-2xl font-bold text-[#15803D] font-mono tabular-nums mt-1"
          >
            {formatINR(overview.pendingPayouts)}
          </p>
          <p className="text-[11px] text-emerald-800 mt-1">
            {lang === 'bn' ? 'সেটেল করার জন্য প্রস্তুত' : 'Ready to settle via Cash / UPI'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500">
            {lang === 'bn' ? 'মোট পরিশোধিত' : 'Total Paid Out'}
          </p>
          <p
            data-testid="admin-ecommission-total-paid"
            className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1"
          >
            {formatINR(overview.totalPaidOut)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {commissionPayouts.length} {lang === 'bn' ? 'টি পেমেন্ট রসিদ' : 'settled receipts'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500">
            {lang === 'bn' ? 'পেমেন্ট রিকোয়েস্ট' : 'Open Payout Requests'}
          </p>
          <p
            data-testid="admin-ecommission-open-requests"
            className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1 ${
              overview.openRequestsCount > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {overview.openRequestsCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
            {formatINR(overview.openRequestsAmount)}{' '}
            {lang === 'bn' ? 'রিকোয়েস্টেড' : 'requested'}
          </p>
        </div>
      </div>

      {/* Latest Settled Receipt Banner */}
      {latestReceipt && (
        <div
          data-testid="admin-ecommission-payout-receipt-banner"
          className="bg-[#F0FDF4] border border-emerald-300 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[#14532D]">
                {lang === 'bn'
                  ? `পেমেন্ট সম্পন্ন ও স্টোর খরচে লগ হয়েছে — রসিদ ${latestReceipt.receiptNo}`
                  : `Payout Settled & Logged in Store Expenses — Receipt ${latestReceipt.receiptNo}`}
              </p>
              <p className="text-xs text-slate-700 mt-0.5">
                {latestReceipt.beneficiaryName} ·{' '}
                <span className="font-mono font-bold">{formatINR(latestReceipt.amount)}</span> (
                {latestReceipt.paymentMode}) · {latestReceipt.entryCount}{' '}
                {lang === 'bn' ? 'টি এন্ট্রি সেটেলড' : 'entries settled'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={buildPayoutReceiptWhatsAppUrl(latestReceipt, lang)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#15803D] text-white hover:bg-[#14532D] whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'রসিদ পাঠান' : 'Share Receipt'}
            </a>
            <button
              type="button"
              onClick={() => setLatestReceipt(null)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-emerald-100 cursor-pointer"
              aria-label="Close receipt banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {subTab === 'ledger' ? (
        <div className="space-y-5">
          {/* Incoming Payout Requests Alert Queue */}
          {openRequests.length > 0 && (
            <div
              data-testid="admin-ecommission-requests-queue"
              className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-amber-900">
                <BellRing className="w-4 h-4 shrink-0" />
                <h3 className="text-sm font-bold">
                  {lang === 'bn'
                    ? `অপেক্ষমাণ পেমেন্ট রিকোয়েস্ট (${openRequests.length})`
                    : `Incoming Payout Requests (${openRequests.length})`}
                </h3>
              </div>
              <div className="divide-y divide-amber-200/70 bg-white border border-amber-200 rounded-lg overflow-hidden">
                {openRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">
                        {req.beneficiaryName} · {roleLabel(req.beneficiaryRole)}
                      </p>
                      <p className="text-slate-600 mt-0.5">
                        {lang === 'bn' ? 'পছন্দের মাধ্যম:' : 'Preferred:'}{' '}
                        <span className="font-semibold">{req.preferredMode}</span>
                        {req.note ? ` · ${req.note}` : ''} ·{' '}
                        {new Date(req.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-sm text-[#15803D] tabular-nums">
                        {formatINR(req.amount)}
                      </span>
                      <button
                        type="button"
                        data-testid={`approve-payout-request-${req.beneficiaryId}`}
                        onClick={() =>
                          handleConfirmSettle(
                            req.beneficiaryId,
                            req.beneficiaryName,
                            req.beneficiaryRole,
                            req.beneficiaryPhone,
                            req.preferredMode,
                            req.note,
                            req.id
                          )
                        }
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#15803D] text-white hover:bg-[#14532D] whitespace-nowrap cursor-pointer"
                      >
                        {lang === 'bn'
                          ? `পরিশোধ করুন (${req.preferredMode})`
                          : `Pay & Settle (${req.preferredMode})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => dismissPayoutRequest(req.id)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 whitespace-nowrap cursor-pointer"
                      >
                        {lang === 'bn' ? 'বাতিল' : 'Dismiss'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Member-Wise Breakdown Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === 'bn'
                    ? 'সদস্য-ভিত্তিক ই-কমিশন হিসাব ও পেমেন্ট'
                    : 'Member-Wise E-Commission Breakdown'}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'bn'
                    ? 'পেমেন্ট সেটেল করলে স্বয়ংক্রিয়ভাবে স্টোর অ্যাকাউন্টস/খরচে লগ হয়ে যাবে'
                    : 'Settling any payout automatically records an Expense entry in Store Accounts'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={lang === 'bn' ? 'নাম বা কোড খুঁজুন...' : 'Search name or code...'}
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 w-44"
                  />
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {(
                    [
                      ['all', lang === 'bn' ? 'সব' : 'All'],
                      ['delivery', lang === 'bn' ? 'ডেলিভারি' : 'Delivery'],
                      ['picker', lang === 'bn' ? 'পিকার' : 'Picker'],
                      ['retailer', lang === 'bn' ? 'রিটেইলার' : 'Retailer'],
                      ['customer', lang === 'bn' ? 'কাস্টমার' : 'Customer'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setRoleFilter(val)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                        roleFilter === val
                          ? 'bg-[#15803D] text-white border-[#15803D]'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">
                      {lang === 'bn' ? 'সদস্য ও ভূমিকা' : 'Member & Role'}
                    </th>
                    <th className="py-2.5 px-3 font-semibold">
                      {lang === 'bn' ? 'রেফারেল কোড' : 'Referral Code'}
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      {lang === 'bn' ? 'মোট আয়' : 'Total Earned'}
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      {lang === 'bn' ? 'পরিশোধিত' : 'Paid'}
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      {lang === 'bn' ? 'বকেয়া ব্যালেন্স' : 'Pending Balance'}
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      {lang === 'bn' ? 'অ্যাকশন' : 'Action'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMembers.map((member) => {
                    const isSettling = settlingMemberId === member.memberId;
                    return (
                      <React.Fragment key={member.memberId}>
                        <tr className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <p className="font-bold text-slate-900">{member.memberName}</p>
                            <p className="text-[11px] text-slate-500">
                              {roleLabel(member.memberRole)}
                              {member.memberPhone ? ` · ${member.memberPhone}` : ''}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-mono font-semibold text-slate-700">
                            {member.referralCode}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {formatINR(member.totalEarned)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                            {formatINR(member.paidAmount)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#15803D]">
                            {formatINR(member.pendingBalance)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {member.pendingBalance > 0 ? (
                              <button
                                type="button"
                                data-testid={`settle-commission-btn-${member.memberId}`}
                                onClick={() => {
                                  if (isSettling) {
                                    setSettlingMemberId(null);
                                  } else {
                                    setSettlingMemberId(member.memberId);
                                    setSettleMode(member.openRequest?.preferredMode || 'CASH');
                                    setSettleNote('');
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#15803D] text-white hover:bg-[#14532D] whitespace-nowrap cursor-pointer"
                              >
                                <Wallet className="w-3.5 h-3.5" />
                                {lang === 'bn' ? 'পে / সেটেল' : 'Pay / Settle'}
                              </button>
                            ) : (
                              <span className="text-[11px] font-semibold text-slate-400">
                                {lang === 'bn' ? 'সেটেলড' : 'Settled'}
                              </span>
                            )}
                          </td>
                        </tr>

                        {isSettling && (
                          <tr className="bg-[#F0FDF4]">
                            <td colSpan={6} className="px-4 py-3">
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-bold text-[#14532D]">
                                    {lang === 'bn'
                                      ? `${member.memberName}-কে ${formatINR(member.pendingBalance)} পেমেন্ট:`
                                      : `Settle ${formatINR(member.pendingBalance)} to ${member.memberName}:`}
                                  </span>
                                  {(['CASH', 'UPI'] as CommissionPayoutMode[]).map((mode) => (
                                    <button
                                      key={mode}
                                      type="button"
                                      data-testid={`settle-mode-${mode}`}
                                      onClick={() => setSettleMode(mode)}
                                      className={`px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer ${
                                        settleMode === mode
                                          ? 'bg-[#15803D] text-white border-[#15803D]'
                                          : 'bg-white text-slate-700 border-slate-300'
                                      }`}
                                    >
                                      {mode === 'CASH'
                                        ? lang === 'bn'
                                          ? 'নগদ (CASH)'
                                          : 'CASH'
                                        : 'UPI'}
                                    </button>
                                  ))}
                                  <input
                                    type="text"
                                    value={settleNote}
                                    onChange={(e) => setSettleNote(e.target.value)}
                                    placeholder={
                                      lang === 'bn'
                                        ? 'রসিদ নোট / UTR (ঐচ্ছিক)'
                                        : 'Receipt note / UTR (optional)'
                                    }
                                    className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600 w-52"
                                  />
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    data-testid={`confirm-settle-btn-${member.memberId}`}
                                    onClick={() =>
                                      handleConfirmSettle(
                                        member.memberId,
                                        member.memberName,
                                        member.memberRole,
                                        member.memberPhone,
                                        settleMode,
                                        settleNote,
                                        member.openRequest?.id
                                      )
                                    }
                                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#15803D] text-white hover:bg-[#14532D] whitespace-nowrap cursor-pointer"
                                  >
                                    {lang === 'bn'
                                      ? 'পেমেন্ট নিশ্চিত করুন'
                                      : 'Confirm Settlement'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSettlingMemberId(null)}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                                  >
                                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {filteredMembers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        {lang === 'bn' ? 'কোনো সদস্য পাওয়া যায়নি।' : 'No matching members found.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Two-Column Bottom: Recent Commission Ledger & Settled Payout Receipts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-[#15803D]" />
                  {lang === 'bn' ? 'সাম্প্রতিক কমিশন এন্ট্রি' : 'Recent Commission Ledger'}
                </h3>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {commissionEntries.length}
                </span>
              </div>
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {commissionEntries.slice(0, 15).map((entry) => (
                  <div
                    key={entry.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {entry.beneficiaryName} ·{' '}
                        <span className="font-mono text-slate-600">{entry.sourceOrderCode}</span>
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {entry.rateLabel || roleLabel(entry.beneficiaryRole)} ·{' '}
                        {new Date(entry.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-slate-900 font-mono tabular-nums">
                        +{formatINR(entry.amount)}
                      </p>
                      <p
                        className={`text-[11px] font-semibold ${
                          entry.status === 'Paid' ? 'text-[#15803D]' : 'text-amber-700'
                        }`}
                      >
                        {entry.status === 'Paid'
                          ? lang === 'bn'
                            ? 'পরিশোধিত'
                            : 'Paid'
                          : lang === 'bn'
                            ? 'বকেয়া'
                            : 'Pending'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                  <ReceiptText className="w-4 h-4 text-[#15803D]" />
                  {lang === 'bn' ? 'পেমেন্ট রসিদ হিস্ট্রি' : 'Payout Receipts History'}
                </h3>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {commissionPayouts.length}
                </span>
              </div>
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {commissionPayouts.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    {lang === 'bn'
                      ? 'এখনো কোনো পেমেন্ট সেটেল করা হয়নি।'
                      : 'No payout receipts recorded yet.'}
                  </p>
                ) : (
                  commissionPayouts.slice(0, 15).map((p) => (
                    <div
                      key={p.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">
                          <span className="font-mono text-[#15803D]">{p.receiptNo}</span> ·{' '}
                          {p.beneficiaryName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {p.paymentMode} · {p.entryCount}{' '}
                          {lang === 'bn' ? 'টি এন্ট্রি' : 'entries'} ·{' '}
                          {new Date(p.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-bold text-slate-900 tabular-nums">
                          {formatINR(p.amount)}
                        </span>
                        <a
                          href={buildPayoutReceiptWhatsAppUrl(p, lang)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={lang === 'bn' ? 'হোয়াটসঅ্যাপ রসিদ' : 'Share WhatsApp Receipt'}
                          className="p-1.5 rounded-lg border border-slate-200 text-[#15803D] hover:bg-emerald-50"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Commission Rules Configuration Form */
        <form onSubmit={handleSaveRules} className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* 1. Delivery Rider Commission */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === 'bn'
                    ? '১. ডেলিভারি রাইডার কমিশন'
                    : '1. Delivery Rider Commission'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === 'bn'
                    ? 'অর্ডার Delivered হলে স্বয়ংক্রিয়ভাবে রাইডারের ওয়ালেটে যোগ হবে'
                    : 'Auto-credited when a delivery order is marked Delivered'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="rule-delivery-mode-fixed"
                  onClick={() => setDeliveryMode('fixed')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                    deliveryMode === 'fixed'
                      ? 'bg-[#15803D] text-white border-[#15803D]'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {lang === 'bn' ? 'ফিক্সড টাকা (₹ / অর্ডার)' : 'Fixed Amount (₹ / order)'}
                </button>
                <button
                  type="button"
                  data-testid="rule-delivery-mode-percentage"
                  onClick={() => setDeliveryMode('percentage')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                    deliveryMode === 'percentage'
                      ? 'bg-[#15803D] text-white border-[#15803D]'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {lang === 'bn' ? 'শতাংশ (% অর্ডার মূল্যে)' : 'Percentage (% of order)'}
                </button>
              </div>

              {deliveryMode === 'fixed' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn'
                      ? 'প্রতি ডেলিভারি কমিশন (₹)'
                      : 'Fixed Commission per Delivered Order (₹)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    step="1"
                    data-testid="rule-delivery-fixed-input"
                    value={deliveryFixedAmount}
                    onChange={(e) => setDeliveryFixedAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn'
                      ? 'অর্ডার মোট টাকার শতাংশ (%)'
                      : 'Delivery Commission Rate (% of Order Total)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    data-testid="rule-delivery-percent-input"
                    value={deliveryPercent}
                    onChange={(e) => setDeliveryPercent(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 space-y-3">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-xs font-semibold text-slate-800">
                    {lang === 'bn'
                      ? 'বড় অর্ডার বোনাস চালু করুন (ঐচ্ছিক)'
                      : 'Enable High-Value Order Bonus (Optional)'}
                  </span>
                  <input
                    type="checkbox"
                    checked={deliveryBonusEnabled}
                    onChange={(e) => setDeliveryBonusEnabled(e.target.checked)}
                    className="w-4 h-4 accent-[#15803D]"
                  />
                </label>

                {deliveryBonusEnabled && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {lang === 'bn' ? 'সর্বনিম্ন অর্ডার (₹)' : 'Min Order Total (₹)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        value={deliveryBonusMinOrder}
                        onChange={(e) => setDeliveryBonusMinOrder(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        {lang === 'bn' ? 'অতিরিক্ত বোনাস (₹)' : 'Extra Bonus (₹)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        value={deliveryBonusAmount}
                        onChange={(e) => setDeliveryBonusAmount(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 2. Picker Commission */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {lang === 'bn' ? '২. পিকার ইনসেন্টিভ কমিশন' : '2. Picker Packing Commission'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === 'bn'
                      ? 'পিকার অর্ডার Ready মার্ক করলে স্বয়ংক্রিয়ভাবে ওয়ালেটে যোগ হবে'
                      : 'Optional fixed incentive auto-credited when order is marked Ready'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={pickerEnabled}
                  onChange={(e) => setPickerEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#15803D] mt-1"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn'
                    ? 'প্রতি প্যাকড অর্ডার ইনসেন্টিভ (₹)'
                    : 'Fixed Incentive per Packed Order (₹)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  step="1"
                  disabled={!pickerEnabled}
                  data-testid="rule-picker-fixed-input"
                  value={pickerFixedAmount}
                  onChange={(e) => setPickerFixedAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            {/* 3. Retailer / Agent Commission */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {lang === 'bn'
                    ? '৩. রিটেইলার / এজেন্ট কমিশন'
                    : '3. Retailer / Agent Commission'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === 'bn'
                    ? 'রিটেইলারের কোড ব্যবহার করে করা গ্রোসারি ও গেম টপ-আপ অর্ডারে শতাংশ কমিশন'
                    : 'Configurable percentage on referred grocery orders and Game Top-Up orders'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'রেফার্ড গ্রোসারি অর্ডার (%)' : 'Referred Grocery Orders (%)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    data-testid="rule-retailer-grocery-input"
                    value={retailerGroceryPercent}
                    onChange={(e) => setRetailerGroceryPercent(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'গেম টপ-আপ অর্ডার (%)' : 'Game Top-Up Orders (%)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step="0.5"
                    data-testid="rule-retailer-topup-input"
                    value={retailerTopUpPercent}
                    onChange={(e) => setRetailerTopUpPercent(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>
            </div>

            {/* 4. Customer Referral Commission */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {lang === 'bn'
                      ? '৪. কাস্টমার রেফারেল কমিশন'
                      : '4. Customer Referral Commission'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === 'bn'
                      ? 'রেফার করা বন্ধু প্রথম অর্ডার সম্পন্ন করলে রেফারারের ওয়ালেটে বোনাস যোগ হবে'
                      : "Credits referrer's wallet when a referred friend completes their 1st order"}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={customerReferralEnabled}
                  onChange={(e) => setCustomerReferralEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#15803D] mt-1"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'রেফারেল বোনাস (₹)' : 'First-Order Reward (₹)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    step="1"
                    disabled={!customerReferralEnabled}
                    data-testid="rule-customer-referral-amount"
                    value={customerReferralAmount}
                    onChange={(e) => setCustomerReferralAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'সর্বনিম্ন প্রথম অর্ডার (₹)' : 'Min First Order Total (₹)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    step="10"
                    disabled={!customerReferralEnabled}
                    value={customerReferralMinOrder}
                    onChange={(e) => setCustomerReferralMinOrder(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingRules}
              data-testid="save-commission-rules-btn"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold bg-[#15803D] text-white hover:bg-[#14532D] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingRules
                ? lang === 'bn'
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Saving...'
                : lang === 'bn'
                  ? 'ই-কমিশন নিয়ম সংরক্ষণ করুন'
                  : 'Save E-Commission Rules'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
