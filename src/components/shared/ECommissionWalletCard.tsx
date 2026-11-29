import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  History,
  MessageCircle,
  Send,
  Wallet,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { CommissionMemberRole, CommissionPayoutMode } from '../../types/store';
import {
  buildReferralWhatsAppShareUrl,
  computeMemberWalletSummary,
  generateMemberReferralCode,
} from '../../utils/commissionLogic';
import { formatINR } from '../../utils/storeLogic';

interface ECommissionWalletCardProps {
  memberId: string;
  memberName: string;
  memberRole: CommissionMemberRole;
  memberPhone?: string;
  compact?: boolean;
}

export const ECommissionWalletCard: React.FC<ECommissionWalletCardProps> = ({
  memberId,
  memberName,
  memberRole,
  memberPhone,
  compact = false,
}) => {
  const {
    lang,
    commissionRules,
    commissionEntries,
    commissionPayouts,
    commissionPayoutRequests,
    requestCommissionPayout,
    notify,
  } = useStore();

  const [copiedCode, setCopiedCode] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [preferredMode, setPreferredMode] = useState<CommissionPayoutMode>('UPI');
  const [requestNote, setRequestNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(!compact);

  const referralCode = useMemo(
    () => generateMemberReferralCode(memberRole, memberId, memberName),
    [memberId, memberName, memberRole]
  );

  const wallet = useMemo(
    () =>
      computeMemberWalletSummary(
        memberId,
        commissionEntries,
        commissionPayouts,
        commissionPayoutRequests
      ),
    [commissionEntries, commissionPayoutRequests, commissionPayouts, memberId]
  );

  const roleHint = useMemo(() => {
    if (memberRole === 'delivery') {
      const base =
        commissionRules.deliveryMode === 'percentage'
          ? `${commissionRules.deliveryPercent}%`
          : formatINR(commissionRules.deliveryFixedAmount);
      const bonus =
        commissionRules.deliveryBonusEnabled && commissionRules.deliveryBonusAmount > 0
          ? lang === 'bn'
            ? ` + ${formatINR(commissionRules.deliveryBonusAmount)} বোনাস (≥ ${formatINR(commissionRules.deliveryBonusMinOrder)})`
            : ` + ${formatINR(commissionRules.deliveryBonusAmount)} bonus (≥ ${formatINR(commissionRules.deliveryBonusMinOrder)})`
          : '';
      return lang === 'bn'
        ? `প্রতি ডেলিভারি: ${base}${bonus}`
        : `Per delivery: ${base}${bonus}`;
    }
    if (memberRole === 'picker') {
      return commissionRules.pickerEnabled
        ? lang === 'bn'
          ? `প্রতি প্যাকড অর্ডার: ${formatINR(commissionRules.pickerFixedAmount)}`
          : `Per packed order: ${formatINR(commissionRules.pickerFixedAmount)}`
        : lang === 'bn'
          ? 'পিকার ইনসেন্টিভ বর্তমানে বন্ধ'
          : 'Picker incentive currently paused';
    }
    if (memberRole === 'retailer') {
      return lang === 'bn'
        ? `রেফার্ড গ্রোসারি ${commissionRules.retailerGroceryPercent}% · গেম টপ-আপ ${commissionRules.retailerTopUpPercent}%`
        : `Referred Grocery ${commissionRules.retailerGroceryPercent}% · Game Top-Up ${commissionRules.retailerTopUpPercent}%`;
    }
    return commissionRules.customerReferralEnabled
      ? lang === 'bn'
        ? `বন্ধুর প্রথম অর্ডারে (≥ ${formatINR(commissionRules.customerReferralMinOrder)}) পাবেন ${formatINR(commissionRules.customerReferralAmount)}`
        : `Earn ${formatINR(commissionRules.customerReferralAmount)} on friend's 1st order (≥ ${formatINR(commissionRules.customerReferralMinOrder)})`
      : lang === 'bn'
        ? 'রেফারেল প্রোগ্রাম বর্তমানে বন্ধ'
        : 'Referral program currently paused';
  }, [commissionRules, lang, memberRole]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(referralCode);
    } catch {
      // Fallback ignored quietly
    }
    setCopiedCode(true);
    notify(
      lang === 'bn' ? `কোড কপি হয়েছে: ${referralCode}` : `Referral code copied: ${referralCode}`,
      'success'
    );
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const whatsappUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
    return buildReferralWhatsAppShareUrl(referralCode, memberName, lang, origin);
  }, [lang, memberName, referralCode]);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const res = await requestCommissionPayout({
      memberId,
      memberName,
      memberRole,
      memberPhone,
      preferredMode,
      note: requestNote,
    });
    setSubmitting(false);
    if (res.ok) {
      setRequestOpen(false);
      setRequestNote('');
    } else if (res.error) {
      notify(res.error, 'warning');
    }
  };

  const formatTriggerLabel = (trigger: string) => {
    if (trigger === 'delivery_order') return lang === 'bn' ? 'ডেলিভারি কমিশন' : 'Delivery Commission';
    if (trigger === 'picker_order') return lang === 'bn' ? 'পিকার ইনসেন্টিভ' : 'Picker Incentive';
    if (trigger === 'retailer_topup_referral')
      return lang === 'bn' ? 'গেম টপ-আপ কমিশন' : 'Game Top-Up Agent';
    if (trigger === 'retailer_grocery_referral')
      return lang === 'bn' ? 'রেফার্ড অর্ডার কমিশন' : 'Referred Grocery';
    return lang === 'bn' ? 'কাস্টমার রেফারেল বোনাস' : 'Customer Referral';
  };

  return (
    <section
      data-testid={`ecommission-wallet-${memberRole}`}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {/* Top Header Strip */}
      <div className="px-4 py-3.5 bg-[#F0FDF4] border-b border-emerald-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#15803D] text-white flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#14532D] truncate">
              {lang === 'bn' ? 'আমার ই-কমিশন ওয়ালেট' : 'My E-Commission Wallet'}
            </h3>
            <p className="text-xs text-slate-600 truncate">
              {memberName} · {roleHint}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {wallet.openRequest ? (
            <span
              data-testid={`wallet-pending-request-status-${memberRole}`}
              className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg whitespace-nowrap"
            >
              {lang === 'bn'
                ? `রিকোয়েস্ট অপেক্ষমাণ (${formatINR(wallet.openRequest.amount)})`
                : `Payout Requested (${formatINR(wallet.openRequest.amount)})`}
            </span>
          ) : (
            <button
              type="button"
              data-testid={`wallet-request-payout-btn-${memberRole}`}
              disabled={wallet.pendingBalance <= 0}
              onClick={() => setRequestOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#15803D] text-white hover:bg-[#14532D] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {lang === 'bn' ? 'পেমেন্ট রিকোয়েস্ট' : 'Request Payout'}
            </button>
          )}
        </div>
      </div>

      {/* 3-Metric Tabular Wallet Grid */}
      <div className="grid grid-cols-3 divide-x divide-slate-200 border-b border-slate-200 bg-white">
        <div className="p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {lang === 'bn' ? 'বকেয়া ব্যালেন্স' : 'Pending Balance'}
          </p>
          <p
            data-testid={`wallet-pending-balance-${memberRole}`}
            className="text-lg sm:text-xl font-bold text-[#15803D] font-mono tabular-nums mt-0.5"
          >
            {formatINR(wallet.pendingBalance)}
          </p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {lang === 'bn' ? 'আজকের আয়' : "Today's Earnings"}
          </p>
          <p
            data-testid={`wallet-today-earnings-${memberRole}`}
            className="text-lg sm:text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5"
          >
            {formatINR(wallet.todaysEarnings)}
          </p>
        </div>
        <div className="p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {lang === 'bn' ? 'মোট প্রাপ্তি' : 'Total Paid Out'}
          </p>
          <p
            data-testid={`wallet-total-paid-${memberRole}`}
            className="text-lg sm:text-xl font-bold text-slate-900 font-mono tabular-nums mt-0.5"
          >
            {formatINR(wallet.totalPaidOut)}
          </p>
        </div>
      </div>

      {/* Inline Payout Request Form */}
      {requestOpen && !wallet.openRequest && wallet.pendingBalance > 0 && (
        <form
          onSubmit={handleSubmitRequest}
          className="p-4 bg-emerald-50/60 border-b border-emerald-200 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#14532D]">
              {lang === 'bn'
                ? `${formatINR(wallet.pendingBalance)} পেমেন্ট রিকোয়েস্ট পাঠান`
                : `Request payout of ${formatINR(wallet.pendingBalance)} from Store Owner`}
            </p>
            <div className="flex items-center gap-1.5">
              {(['UPI', 'CASH'] as CommissionPayoutMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPreferredMode(mode)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer ${
                    preferredMode === mode
                      ? 'bg-[#15803D] text-white border-[#15803D]'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400'
                  }`}
                >
                  {mode === 'UPI' ? 'UPI' : lang === 'bn' ? 'নগদ (CASH)' : 'CASH'}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={requestNote}
              onChange={(e) => setRequestNote(e.target.value)}
              maxLength={200}
              placeholder={
                preferredMode === 'UPI'
                  ? lang === 'bn'
                    ? 'আপনার UPI আইডি বা মোবাইল নম্বর (ঐচ্ছিক)'
                    : 'Your UPI ID or mobile number (optional)'
                  : lang === 'bn'
                    ? 'মালিকের জন্য নোট (ঐচ্ছিক)'
                    : 'Optional note for store owner'
              }
              className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={submitting}
                data-testid={`wallet-submit-payout-request-${memberRole}`}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#15803D] text-white hover:bg-[#14532D] whitespace-nowrap cursor-pointer"
              >
                {lang === 'bn' ? 'রিকোয়েস্ট নিশ্চিত করুন' : 'Send Request'}
              </button>
              <button
                type="button"
                onClick={() => setRequestOpen(false)}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Unique Referral / Agent Code & WhatsApp Share Strip */}
      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {memberRole === 'customer'
              ? lang === 'bn'
                ? 'আপনার ইউনিক রেফারেল কোড'
                : 'Your Unique Referral Code'
              : lang === 'bn'
                ? 'আপনার এজেন্ট / রেফারেল কোড'
                : 'Your Agent / Referral Code'}
          </p>
          <p
            data-testid={`wallet-referral-code-${memberRole}`}
            className="text-sm font-bold text-slate-900 font-mono tracking-wider mt-0.5"
          >
            {referralCode}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyCode}
            data-testid={`wallet-copy-code-${memberRole}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:border-emerald-500 hover:text-[#15803D] whitespace-nowrap cursor-pointer"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCode
              ? lang === 'bn'
                ? 'কপি হয়েছে'
                : 'Copied'
              : lang === 'bn'
                ? 'কপি কোড'
                : 'Copy Code'}
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`wallet-whatsapp-share-${memberRole}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#15803D] text-white hover:bg-[#14532D] whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            {lang === 'bn' ? 'হোয়াটসঅ্যাপ শেয়ার' : 'Share on WhatsApp'}
          </a>
        </div>
      </div>

      {/* Collapsible Recent Commission & Payout History */}
      <div>
        <button
          type="button"
          onClick={() => setHistoryOpen((prev) => !prev)}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-[#15803D]" />
            {lang === 'bn'
              ? `সাম্প্রতিক কমিশন ও পেমেন্ট হিস্ট্রি (${wallet.recentEntries.length})`
              : `Recent Commission & Payout History (${wallet.recentEntries.length})`}
          </span>
          {historyOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {historyOpen && (
          <div className="px-4 pb-3.5">
            {wallet.recentEntries.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center bg-slate-50 rounded-lg border border-dashed border-slate-200">
                {lang === 'bn'
                  ? 'এখনো কোনো কমিশন যোগ হয়নি। অর্ডার সম্পন্ন হলে বা রেফারেল কোড ব্যবহার হলে এখানে দেখাবে।'
                  : 'No commission earned yet. Earnings appear automatically as orders complete or referrals convert.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {wallet.recentEntries.slice(0, 6).map((entry) => (
                  <div
                    key={entry.id}
                    className="px-3 py-2.5 bg-white flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {entry.sourceOrderCode} · {formatTriggerLabel(entry.triggerType)}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {new Date(entry.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {entry.rateLabel ? ` · ${entry.rateLabel}` : ''}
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
            )}

            {wallet.recentPayouts.length > 0 && (
              <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  {lang === 'bn' ? 'সাম্প্রতিক পেমেন্ট রসিদ' : 'Recent Payout Receipts'}
                </p>
                {wallet.recentPayouts.slice(0, 3).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between text-xs text-slate-700 bg-[#F0FDF4] border border-emerald-100 rounded-lg px-3 py-2"
                  >
                    <span className="truncate">
                      <span className="font-mono font-bold text-[#14532D]">{p.receiptNo}</span> ·{' '}
                      {p.paymentMode} ·{' '}
                      {new Date(p.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                      })}
                    </span>
                    <span className="font-mono font-bold text-[#15803D] tabular-nums shrink-0">
                      {formatINR(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
