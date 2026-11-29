import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gamepad2,
  MessageCircle,
  Search,
  ShieldCheck,
  Smartphone,
  Ticket,
  XCircle,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STORE_INFO } from '../../data/storeConfig';
import { TopUpOrder, TopUpOrderStatus } from '../../types/store';
import {
  TOPUP_IMAGES,
  filterCustomerTopUpOrders,
  isValidUtrNumber,
  sanitizeUtrInput,
  validateTopUpSubmission,
} from '../../utils/gameTopUpLogic';
import { formatINR } from '../../utils/storeLogic';
import { sanitizeReferralCode } from '../../utils/commissionLogic';
import { UpiQrCard } from '../shared/UpiQrCard';

function formatDateTime(iso: string, lang: 'bn' | 'en'): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString(lang === 'bn' ? 'bn-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getTopUpStatusLabel(status: TopUpOrderStatus, lang: 'bn' | 'en'): string {
  switch (status) {
    case 'Pending Verification':
      return lang === 'bn' ? 'যাচাই অপেক্ষমাণ' : 'Pending Verification';
    case 'Processing':
      return lang === 'bn' ? 'প্রসেসিং চলছে' : 'Processing';
    case 'Completed':
      return lang === 'bn' ? 'সম্পন্ন ✓' : 'Completed ✓';
    case 'Rejected':
      return lang === 'bn' ? 'বাতিল / রিফান্ড' : 'Rejected';
    default:
      return status;
  }
}

export const TopUpView: React.FC = () => {
  const {
    lang,
    topUpGames,
    topUpOrders,
    localTopUpOrderIds,
    customerSession,
    submitTopUpOrder,
    setPage,
    notify,
  } = useStore();

  const activeGames = useMemo(
    () =>
      [...topUpGames]
        .filter((g) => g.enabled && g.packs.some((p) => p.enabled))
        .sort((a, b) => a.priority - b.priority),
    [topUpGames]
  );

  const [selectedGameId, setSelectedGameId] = useState<string>(() => activeGames[0]?.id || '');
  const selectedGame = useMemo(
    () => activeGames.find((g) => g.id === selectedGameId) || activeGames[0] || null,
    [activeGames, selectedGameId]
  );

  const activePacks = useMemo(
    () => (selectedGame ? selectedGame.packs.filter((p) => p.enabled) : []),
    [selectedGame]
  );

  const [selectedPackId, setSelectedPackId] = useState<string>(() => activePacks[0]?.id || '');
  const selectedPack = useMemo(
    () => activePacks.find((p) => p.id === selectedPackId) || activePacks[0] || null,
    [activePacks, selectedPackId]
  );

  useEffect(() => {
    if (selectedGame && selectedGame.id !== selectedGameId) {
      setSelectedGameId(selectedGame.id);
    }
  }, [selectedGame, selectedGameId]);

  useEffect(() => {
    if (selectedGame) {
      const firstEnabled = selectedGame.packs.find((p) => p.enabled);
      if (firstEnabled && !activePacks.some((p) => p.id === selectedPackId)) {
        setSelectedPackId(firstEnabled.id);
      }
    }
  }, [selectedGame, activePacks, selectedPackId]);

  // Form fields
  const [targetId, setTargetId] = useState('');
  const [inGameName, setInGameName] = useState('');
  const [customerName, setCustomerName] = useState(customerSession?.name || '');
  const [customerPhone, setCustomerPhone] = useState(customerSession?.phone || '');
  const [referralCode, setReferralCode] = useState(() => {
    if (typeof window === 'undefined') return '';
    const ref = new URLSearchParams(window.location.search).get('ref') || '';
    return sanitizeReferralCode(ref);
  });
  const [utrNumber, setUtrNumber] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmittedOrder, setLastSubmittedOrder] = useState<TopUpOrder | null>(null);

  // History lookup & copy feedback
  const [historyQuery, setHistoryQuery] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  useEffect(() => {
    if (customerSession) {
      if (!customerName && customerSession.name) setCustomerName(customerSession.name);
      if (!customerPhone && customerSession.phone) setCustomerPhone(customerSession.phone);
    }
  }, [customerSession, customerName, customerPhone]);

  const customerHistory = useMemo(
    () =>
      filterCustomerTopUpOrders(
        topUpOrders,
        customerSession,
        localTopUpOrderIds,
        historyQuery
      ),
    [topUpOrders, customerSession, localTopUpOrderIds, historyQuery]
  );

  const previewRef = useMemo(() => {
    const code = (selectedGame?.id || 'topup').replace(/^game-/, '').toUpperCase().slice(0, 6);
    const pricePart = selectedPack ? Math.round(selectedPack.price) : 0;
    return `TOP-${code}-${pricePart}`;
  }, [selectedGame, selectedPack]);

  const handleCopyRedeemCode = (orderId: string, code: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCodeId(orderId);
    notify(
      lang === 'bn' ? `রিডিম কোড কপি হয়েছে: ${code}` : `Redeem code copied: ${code}`,
      'success'
    );
    window.setTimeout(() => {
      setCopiedCodeId((prev) => (prev === orderId ? null : prev));
    }, 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const check = validateTopUpSubmission({
      game: selectedGame,
      pack: selectedPack,
      targetId,
      customerName,
      customerPhone,
      utrNumber,
    });

    if (!check.valid) {
      setFormError(lang === 'bn' ? check.errorBn || check.errorEn || '' : check.errorEn || '');
      return;
    }

    if (!selectedGame || !selectedPack) return;

    setSubmitting(true);
    try {
      const res = await submitTopUpOrder({
        gameId: selectedGame.id,
        packId: selectedPack.id,
        targetId: check.cleanTargetId,
        inGameName: inGameName.trim() || undefined,
        customerName: customerName.trim(),
        customerPhone: check.cleanPhone,
        utrNumber: check.cleanUtr,
        referralCode: sanitizeReferralCode(referralCode) || undefined,
      });

      if (!res.ok) {
        setFormError(
          res.error ||
            (lang === 'bn' ? 'অর্ডার জমা দেওয়া যায়নি।' : 'Could not submit top-up order.')
        );
        return;
      }

      if (res.order) {
        setLastSubmittedOrder(res.order);
      }
      setUtrNumber('');
      setTargetId('');
      setInGameName('');
    } finally {
      setSubmitting(false);
    }
  };

  const inputMode = selectedGame?.inputMode || 'player_uid';
  const utrValid = isValidUtrNumber(utrNumber);

  const renderTargetFieldLabel = () => {
    if (inputMode === 'player_uid') {
      return lang === 'bn' ? 'প্লেয়ার UID / ক্যারেক্টার আইডি *' : 'Player UID / Character ID *';
    }
    if (inputMode === 'mobile_recharge') {
      return lang === 'bn' ? 'রিচার্জ করার ১০ সংখ্যার মোবাইল নম্বর *' : '10-Digit Mobile Number to Recharge *';
    }
    return lang === 'bn'
      ? 'রিডিম কোড পাঠানোর মোবাইল নম্বর বা ইমেইল *'
      : 'Mobile Number or Email for Redeem Code *';
  };

  const renderTargetPlaceholder = () => {
    if (inputMode === 'player_uid') {
      return lang === 'bn' ? 'যেমন: 5194820341' : 'e.g. 5194820341';
    }
    if (inputMode === 'mobile_recharge') {
      return lang === 'bn' ? 'যেমন: 9832451120 (Jio/Airtel/Vi)' : 'e.g. 9832451120';
    }
    return lang === 'bn'
      ? 'যেমন: 9832451120 বা you@email.com'
      : 'e.g. 9832451120 or you@email.com';
  };

  return (
    <div data-testid="game-topup-page" className="pb-16 space-y-8">
      {/* Compact Hero Banner */}
      <section className="relative overflow-hidden bg-[#14532D] text-white border-b border-emerald-900">
        <img
          src={TOPUP_IMAGES.bannerHero}
          alt={lang === 'bn' ? 'গেম টপ-আপ ও ডিজিটাল ভাউচার' : 'Game Top-Up and Digital Vouchers'}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#14532D] via-[#14532D]/90 to-[#14532D]/65" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <button
              type="button"
              onClick={() => {
                setPage('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-100 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'হোম পেজে ফিরুন' : 'Back to Store Home'}</span>
            </button>

            <a
              href="#topup-order-history"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? `আমার টপ-আপ অর্ডার (${customerHistory.length})`
                  : `My Top-Up Orders (${customerHistory.length})`}
              </span>
            </a>
          </div>

          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-emerald-200">
              <span className="inline-flex items-center gap-1">
                <Gamepad2 className="w-4 h-4" />
                <span>{lang === 'bn' ? 'ডিজিটাল সার্ভিস কাউন্টার' : 'Digital Top-Up Counter'}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {lang === 'bn'
                  ? 'শুধুমাত্র UPI প্রিপেইড (COD নেই)'
                  : 'UPI Prepaid Only · No COD'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              {lang === 'bn'
                ? 'গেম টপ-আপ, রিডিম কোড ও মোবাইল রিচার্জ'
                : 'Game Top-Up, Redeem Codes & Recharge'}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/95 leading-relaxed">
              {lang === 'bn'
                ? 'BGMI UC, Free Fire Diamonds, Google Play রিডিম কোড এবং প্রিপেইড মোবাইল রিচার্জ — UPI-তে পেমেন্ট করে ১২ সংখ্যার UTR জমা দিন, দোকান মালিক যাচাই করে দ্রুত ডেলিভারি করবেন।'
                : 'Instant BGMI UC, Free Fire Diamonds, Google Play Redeem Codes, and Mobile Recharge. Pay the exact pack price via UPI and submit your 12-digit UTR for fast store-owner verification.'}
            </p>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {activeGames.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
            <Gamepad2 className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-800">
              {lang === 'bn'
                ? 'বর্তমানে কোনো টপ-আপ সার্ভিস চালু নেই।'
                : 'No top-up services are currently enabled.'}
            </p>
            <p className="text-xs text-slate-500">
              {lang === 'bn'
                ? 'অনুগ্রহ করে পরে আবার চেষ্টা করুন অথবা দোকানে যোগাযোগ করুন।'
                : 'Please check back shortly or contact SHAJAHAN MINI SUPER STORE.'}
            </p>
          </div>
        ) : (
          <>
            {/* STEP 1: GAME SELECTOR CARDS */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#15803D]">
                    {lang === 'bn' ? 'ধাপ ১ · সার্ভিস নির্বাচন করুন' : 'Step 1 · Select Game or Voucher'}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                    {lang === 'bn' ? 'আপনার পছন্দের গেম বা সার্ভিস বেছে নিন' : 'Choose Your Game or Service'}
                  </h2>
                </div>
                <span className="text-xs text-slate-500 font-medium">
                  {activeGames.length} {lang === 'bn' ? 'টি সার্ভিস উপলব্ধ' : 'services available'}
                </span>
              </div>

              <div
                data-testid="topup-game-selector"
                className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4"
              >
                {activeGames.map((game) => {
                  const isSelected = selectedGame?.id === game.id;
                  const enabledPacks = game.packs.filter((p) => p.enabled);
                  const minPrice = enabledPacks.reduce(
                    (min, p) => (p.price < min ? p.price : min),
                    enabledPacks[0]?.price || 0
                  );

                  return (
                    <button
                      key={game.id}
                      type="button"
                      data-testid={`topup-game-card-${game.id}`}
                      onClick={() => {
                        setSelectedGameId(game.id);
                        const firstPack = game.packs.find((p) => p.enabled);
                        if (firstPack) setSelectedPackId(firstPack.id);
                        setFormError('');
                      }}
                      className={`group rounded-2xl bg-white overflow-hidden text-left transition-all border-2 flex flex-col ${
                        isSelected
                          ? 'border-[#15803D] ring-2 ring-[#15803D]/20 shadow-sm'
                          : 'border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
                        <img
                          src={game.imageUrl || TOPUP_IMAGES.bannerHero}
                          alt={lang === 'bn' ? game.nameBn : game.nameEn}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        {isSelected && (
                          <div className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#15803D] text-white flex items-center justify-center shadow-sm">
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>

                      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-[#15803D] truncate">
                            {lang === 'bn' ? game.currencyLabelBn : game.currencyLabelEn}
                          </div>
                          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 leading-snug">
                            {lang === 'bn' ? game.nameBn : game.nameEn}
                          </h3>
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                            {lang === 'bn' ? game.subtitleBn : game.subtitleEn}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-500">
                            {lang === 'bn' ? 'শুরু' : 'From'}
                          </span>
                          <span className="font-mono tabular-nums font-extrabold text-[#14532D]">
                            {formatINR(minPrice)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* STEP 2: PACKAGE SELECTION GRID */}
            {selectedGame && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#15803D]">
                      {lang === 'bn' ? 'ধাপ ২ · প্যাক নির্বাচন করুন' : 'Step 2 · Choose Top-Up Pack'}
                    </p>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                      {lang === 'bn' ? selectedGame.nameBn : selectedGame.nameEn}
                    </h2>
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    {lang === 'bn' ? selectedGame.currencyLabelBn : selectedGame.currencyLabelEn}
                  </span>
                </div>

                <div
                  data-testid="topup-pack-grid"
                  className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4"
                >
                  {activePacks.map((pack) => {
                    const isPackSelected = selectedPack?.id === pack.id;
                    return (
                      <button
                        key={pack.id}
                        type="button"
                        data-testid={`topup-pack-card-${pack.id}`}
                        onClick={() => {
                          setSelectedPackId(pack.id);
                          setFormError('');
                        }}
                        className={`rounded-2xl p-4 text-left transition-all border-2 flex flex-col justify-between gap-3 ${
                          isPackSelected
                            ? 'bg-[#F0FDF4] border-[#15803D] shadow-xs'
                            : 'bg-white border-slate-200 hover:border-emerald-300'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                            {lang === 'bn' ? pack.nameBn : pack.nameEn}
                          </div>
                          {isPackSelected && (
                            <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                          )}
                        </div>

                        <div className="flex items-end justify-between gap-2 pt-2 border-t border-slate-200/70">
                          <span className="font-mono tabular-nums text-lg sm:text-xl font-extrabold text-[#14532D]">
                            {formatINR(pack.price)}
                          </span>
                          {pack.popular && (
                            <span className="text-[11px] font-bold text-[#EA580C]">
                              ★ {lang === 'bn' ? 'জনপ্রিয়' : 'Popular'}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* STEP 3: PLAYER DETAILS + UPI PREPAID PAYMENT */}
            {selectedGame && selectedPack && (
              <section className="space-y-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#15803D]">
                    {lang === 'bn'
                      ? 'ধাপ ৩ · প্লেয়ারের তথ্য ও UPI প্রিপেইড পেমেন্ট'
                      : 'Step 3 · Player Details & UPI Prepaid Payment'}
                  </p>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5">
                    {lang === 'bn'
                      ? 'পেমেন্ট সম্পন্ন করে ১২ সংখ্যার UTR জমা দিন'
                      : 'Pay via UPI & Submit 12-Digit UTR'}
                  </h2>
                </div>

                {lastSubmittedOrder && (
                  <div
                    data-testid="topup-order-confirmation"
                    className="rounded-2xl bg-white border-2 border-[#15803D] p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-[#15803D]">
                            {lang === 'bn'
                              ? 'টপ-আপ অর্ডার সফলভাবে জমা হয়েছে!'
                              : 'Top-Up Order Submitted Successfully!'}
                          </div>
                          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
                            <span className="font-mono">{lastSubmittedOrder.orderCode}</span> ·{' '}
                            {lang === 'bn'
                              ? lastSubmittedOrder.packNameBn
                              : lastSubmittedOrder.packNameEn}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1">
                            {lang === 'bn'
                              ? `স্ট্যাটাস: যাচাই অপেক্ষমাণ · UTR: ${lastSubmittedOrder.utrNumber} · পরিমাণ: ${formatINR(lastSubmittedOrder.amount)}`
                              : `Status: Pending Verification · UTR: ${lastSubmittedOrder.utrNumber} · Amount: ${formatINR(lastSubmittedOrder.amount)}`}
                          </p>
                        </div>
                      </div>

                      <a
                        href={`${STORE_INFO.whatsappBaseUrl}?text=${encodeURIComponent(
                          `Hello ${STORE_INFO.name}, I submitted Game Top-Up Order ${lastSubmittedOrder.orderCode} (${lastSubmittedOrder.gameNameEn} - ${lastSubmittedOrder.packNameEn}) for Target ID ${lastSubmittedOrder.targetId}. Paid ${formatINR(lastSubmittedOrder.amount)} via UPI, UTR: ${lastSubmittedOrder.utrNumber}. Please verify.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>
                          {lang === 'bn' ? 'হোয়াটসঅ্যাপে জানান' : 'Notify Owner on WhatsApp'}
                        </span>
                      </a>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left: Player Details & UTR Form */}
                  <form
                    onSubmit={handleSubmit}
                    data-testid="topup-order-form"
                    className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4"
                  >
                    {/* Selected Pack Summary Strip */}
                    <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-600">
                          {lang === 'bn' ? selectedGame.nameBn : selectedGame.nameEn}
                        </div>
                        <div className="text-sm sm:text-base font-extrabold text-[#14532D]">
                          {lang === 'bn' ? selectedPack.nameBn : selectedPack.nameEn}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-slate-500">
                          {lang === 'bn' ? 'প্রিপেইড মূল্য' : 'Prepaid Payable'}
                        </div>
                        <div className="font-mono tabular-nums text-lg font-extrabold text-[#15803D]">
                          {formatINR(selectedPack.price)}
                        </div>
                      </div>
                    </div>

                    {formError && (
                      <div
                        role="alert"
                        data-testid="topup-form-error"
                        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs sm:text-sm font-medium text-rose-700"
                      >
                        {formError}
                      </div>
                    )}

                    {/* Target ID (UID / Mobile / Email) */}
                    <div>
                      <label
                        htmlFor="topup-target-id"
                        className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5"
                      >
                        {renderTargetFieldLabel()}
                      </label>
                      <input
                        id="topup-target-id"
                        data-testid="topup-target-input"
                        type="text"
                        required
                        value={targetId}
                        onChange={(e) => setTargetId(e.target.value)}
                        placeholder={renderTargetPlaceholder()}
                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>

                    {/* Optional In-Game Name or Operator Note */}
                    {inputMode !== 'redeem_contact' && (
                      <div>
                        <label
                          htmlFor="topup-ign"
                          className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5"
                        >
                          {inputMode === 'player_uid'
                            ? lang === 'bn'
                              ? 'ইন-গেম নাম / IGN (ঐচ্ছিক)'
                              : 'In-Game Name / IGN (Optional)'
                            : lang === 'bn'
                              ? 'অপারেটর / সিমের নাম (ঐচ্ছিক)'
                              : 'SIM Operator / Circle (Optional)'}
                        </label>
                        <input
                          id="topup-ign"
                          data-testid="topup-ign-input"
                          type="text"
                          value={inGameName}
                          onChange={(e) => setInGameName(e.target.value)}
                          placeholder={
                            inputMode === 'player_uid'
                              ? lang === 'bn'
                                ? 'যেমন: BengalSniper'
                                : 'e.g. BengalSniper'
                              : lang === 'bn'
                                ? 'যেমন: Jio West Bengal / Airtel'
                                : 'e.g. Jio West Bengal / Airtel'
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                      </div>
                    )}

                    {/* Customer Name & Mobile */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="topup-customer-name"
                          className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5"
                        >
                          {lang === 'bn' ? 'আপনার নাম *' : 'Your Name *'}
                        </label>
                        <input
                          id="topup-customer-name"
                          data-testid="topup-customer-name"
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder={lang === 'bn' ? 'যেমন: অর্জুন রায়' : 'e.g. Arjun Roy'}
                          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="topup-customer-phone"
                          className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5"
                        >
                          {lang === 'bn' ? 'মোবাইল / হোয়াটসঅ্যাপ নম্বর *' : 'Mobile / WhatsApp Number *'}
                        </label>
                        <input
                          id="topup-customer-phone"
                          data-testid="topup-customer-phone"
                          type="tel"
                          required
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="10-digit mobile number"
                          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                      </div>
                    </div>

                    {/* Optional Agent / Referral Code */}
                    <div>
                      <label
                        htmlFor="topup-referral-code"
                        className="block text-xs sm:text-sm font-semibold text-slate-700 mb-1.5"
                      >
                        {lang === 'bn'
                          ? 'এজেন্ট / রেফারেল কোড (ঐচ্ছিক)'
                          : 'Agent / Referral Code (Optional)'}
                      </label>
                      <input
                        id="topup-referral-code"
                        data-testid="topup-referral-code-input"
                        type="text"
                        maxLength={24}
                        value={referralCode}
                        onChange={(e) => setReferralCode(sanitizeReferralCode(e.target.value))}
                        placeholder={
                          lang === 'bn'
                            ? 'যেমন: SHJ-RET-RET1 (রিটেইলার / এজেন্ট কমিশনের জন্য)'
                            : 'e.g. SHJ-RET-RET1 (for Retailer / Agent commission credit)'
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-mono uppercase text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>

                    {/* 12-Digit UTR Input */}
                    <div className="pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label
                          htmlFor="topup-utr-number"
                          className="text-xs sm:text-sm font-bold text-slate-900"
                        >
                          {lang === 'bn'
                            ? '১২ সংখ্যার UPI UTR / ট্রানজ্যাকশন আইডি *'
                            : '12-Digit UPI UTR / Transaction ID *'}
                        </label>
                        <span
                          className={`font-mono tabular-nums text-xs font-bold ${
                            utrValid ? 'text-[#15803D]' : 'text-slate-500'
                          }`}
                        >
                          {utrNumber.length} / 12
                        </span>
                      </div>
                      <input
                        id="topup-utr-number"
                        data-testid="topup-utr-input"
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        required
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(sanitizeUtrInput(e.target.value))}
                        placeholder={
                          lang === 'bn'
                            ? 'UPI পেমেন্টের পর ১২ সংখ্যার UTR লিখুন (যেমন: 633194820115)'
                            : 'Enter 12-digit UTR from PhonePe / GPay / Paytm (e.g. 633194820115)'
                        }
                        className={`w-full rounded-xl border px-4 py-3 text-base font-mono tracking-wider text-slate-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                          utrValid
                            ? 'border-[#15803D] bg-[#F0FDF4]/40 focus:ring-emerald-500/20'
                            : 'border-slate-300 bg-white focus:border-[#15803D] focus:ring-emerald-500/20'
                        }`}
                      />
                      <p className="text-[11px] text-slate-500 mt-1.5">
                        {lang === 'bn'
                          ? 'ক্যাশ অন ডেলিভারি (COD) উপলব্ধ নয়। ডানদিকের QR কোডে সঠিক টাকা পেমেন্ট করে ১২ সংখ্যার UTR নম্বর এখানে দিন।'
                          : 'Cash on Delivery (COD) is not available for digital top-ups. Pay the exact amount via the UPI QR and paste the 12-digit UTR reference.'}
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      data-testid="topup-submit-btn"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-3.5 text-sm font-extrabold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>
                        {submitting
                          ? lang === 'bn'
                            ? 'অর্ডার জমা হচ্ছে...'
                            : 'Submitting Top-Up Order...'
                          : lang === 'bn'
                            ? `প্রিপেইড টপ-আপ অর্ডার জমা দিন (${formatINR(selectedPack.price)})`
                            : `Submit Prepaid Top-Up Order (${formatINR(selectedPack.price)})`}
                      </span>
                    </button>
                  </form>

                  {/* Right: Strict UPI Prepaid Dynamic QR Card */}
                  <div className="lg:col-span-5 space-y-4">
                    <div className="rounded-2xl bg-white border border-emerald-200 p-4 sm:p-5 space-y-4">
                      <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                        <div>
                          <div className="text-xs font-extrabold uppercase tracking-wider text-[#EA580C]">
                            {lang === 'bn'
                              ? 'শুধুমাত্র UPI প্রিপেইড · COD নেই'
                              : 'Strict UPI Prepaid Only · No COD'}
                          </div>
                          <h3 className="text-base font-extrabold text-[#14532D] mt-0.5">
                            {lang === 'bn'
                              ? 'সঠিক প্যাকের টাকা UPI-তে পেমেন্ট করুন'
                              : 'Pay Exact Pack Amount via UPI'}
                          </h3>
                        </div>
                        <Smartphone className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
                      </div>

                      <UpiQrCard
                        amount={selectedPack.price}
                        billNo={previewRef}
                        lang={lang}
                      />

                      <ol className="space-y-2 text-xs text-slate-600 pt-1">
                        <li className="flex items-start gap-2">
                          <span className="font-mono font-bold text-[#15803D] shrink-0">1.</span>
                          <span>
                            {lang === 'bn'
                              ? `উপরের QR কোড স্ক্যান করুন অথবা "Pay Now with UPI App" বাটনে ক্লিক করে ঠিক ${formatINR(selectedPack.price)} পেমেন্ট করুন।`
                              : `Scan the QR code above or tap "Pay Now with UPI App" to pay exactly ${formatINR(selectedPack.price)}.`}
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="font-mono font-bold text-[#15803D] shrink-0">2.</span>
                          <span>
                            {lang === 'bn'
                              ? 'পেমেন্ট সফল হলে PhonePe / GPay / Paytm থেকে ১২ সংখ্যার UTR / Ref No. কপি করুন।'
                              : 'Copy the 12-digit UTR / Reference Number from your UPI payment receipt.'}
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="font-mono font-bold text-[#15803D] shrink-0">3.</span>
                          <span>
                            {lang === 'bn'
                              ? 'ফর্মে UTR নম্বর বসিয়ে অর্ডার জমা দিন — মালিক যাচাই করার সাথে সাথে আপনার প্রোফাইলে স্ট্যাটাস আপডেট হবে।'
                              : 'Paste the UTR in the form and submit. Track live status and copy Redeem Codes below or in My Profile.'}
                          </span>
                        </li>
                      </ol>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        {/* STEP 4: ORDER STATUS & TOP-UP HISTORY */}
        <section
          id="topup-order-history"
          data-testid="topup-history-section"
          className="rounded-2xl bg-white border border-emerald-200/80 overflow-hidden"
        >
          <div className="px-5 py-4 bg-[#F0FDF4] border-b border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#14532D]">
                {lang === 'bn'
                  ? 'টপ-আপ অর্ডার স্ট্যাটাস ও ইতিহাস'
                  : 'Top-Up Order Status & History'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {lang === 'bn'
                  ? 'অর্ডার কোড, মোবাইল নম্বর, প্লেয়ার UID বা UTR দিয়ে আপনার অর্ডার খুঁজুন'
                  : 'Track status progression and copy delivered Redeem Codes — search by Order Code, Phone, UID, or UTR'}
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                data-testid="topup-history-search"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'কোড / মোবাইল / UID / UTR খুঁজুন...'
                    : 'Search Order Code, Phone, UID, UTR...'
                }
                className="w-full rounded-xl border border-emerald-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none"
              />
            </div>
          </div>

          <div className="p-5">
            {customerHistory.length === 0 ? (
              <div className="text-center py-8 space-y-2">
                <Ticket className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  {historyQuery.trim()
                    ? lang === 'bn'
                      ? 'এই অনুসন্ধানে কোনো টপ-আপ অর্ডার পাওয়া যায়নি।'
                      : 'No top-up orders matched your search.'
                    : lang === 'bn'
                      ? 'এখনো কোনো টপ-আপ অর্ডার নেই। উপরে আপনার প্রথম টপ-আপ অর্ডার করুন অথবা মোবাইল নম্বর দিয়ে খুঁজুন।'
                      : 'No top-up orders linked yet. Place a top-up above or search by your Order Code / Mobile number.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {customerHistory.map((order) => {
                  const isRejected = order.status === 'Rejected';
                  const stepIndex =
                    order.status === 'Completed'
                      ? 2
                      : order.status === 'Processing'
                        ? 1
                        : 0;

                  return (
                    <article
                      key={order.id}
                      data-testid={`topup-history-card-${order.orderCode}`}
                      className="rounded-xl border border-slate-200 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            <span className="font-mono font-extrabold text-[#14532D]">
                              {order.orderCode}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="text-slate-500">
                              {formatDateTime(order.createdAt, lang)}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="font-mono text-slate-600">
                              UTR {order.utrNumber}
                            </span>
                          </div>
                          <div className="text-sm sm:text-base font-extrabold text-slate-900 mt-1">
                            {lang === 'bn' ? order.gameNameBn : order.gameNameEn} —{' '}
                            {lang === 'bn' ? order.packNameBn : order.packNameEn}
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">
                            {order.inputMode === 'player_uid'
                              ? lang === 'bn'
                                ? 'প্লেয়ার UID:'
                                : 'Player UID:'
                              : lang === 'bn'
                                ? 'নম্বর / ইমেইল:'
                                : 'Target:'}{' '}
                            <span className="font-mono font-semibold text-slate-900">
                              {order.targetId}
                            </span>
                            {order.inGameName && (
                              <span className="text-slate-500"> ({order.inGameName})</span>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums text-base font-extrabold text-[#14532D]">
                            {formatINR(order.amount)}
                          </div>
                          <div
                            data-testid={`topup-order-status-${order.orderCode}`}
                            className={`text-xs font-extrabold mt-0.5 ${
                              order.status === 'Completed'
                                ? 'text-[#15803D]'
                                : order.status === 'Rejected'
                                  ? 'text-[#DC2626]'
                                  : order.status === 'Processing'
                                    ? 'text-sky-700'
                                    : 'text-[#EA580C]'
                            }`}
                          >
                            {getTopUpStatusLabel(order.status, lang)}
                          </div>
                        </div>
                      </div>

                      {/* Visual Status Progression */}
                      {isRejected ? (
                        <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-rose-700">
                          <XCircle className="w-4 h-4 shrink-0" />
                          <span>
                            {lang === 'bn'
                              ? 'অর্ডারটি বাতিল / রিফান্ড হিসেবে চিহ্নিত হয়েছে।'
                              : 'Order Rejected / Refunded by Store Owner.'}
                          </span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-semibold">
                          {[
                            {
                              idx: 0,
                              label:
                                lang === 'bn' ? '১. যাচাই অপেক্ষমাণ' : '1. Pending Verification',
                            },
                            {
                              idx: 1,
                              label: lang === 'bn' ? '২. প্রসেসিং' : '2. Processing',
                            },
                            {
                              idx: 2,
                              label: lang === 'bn' ? '৩. সম্পন্ন ✓' : '3. Completed ✓',
                            },
                          ].map((st) => {
                            const reached = stepIndex >= st.idx;
                            return (
                              <div
                                key={st.idx}
                                className={`rounded-lg px-2.5 py-1.5 border text-center truncate ${
                                  reached
                                    ? 'bg-[#F0FDF4] border-emerald-200 text-[#14532D]'
                                    : 'bg-slate-50 border-slate-200 text-slate-400'
                                }`}
                              >
                                {st.label}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Delivered Redeem Code Box with 1-Tap Copy */}
                      {order.redeemCode && (
                        <div className="rounded-xl bg-[#F0FDF4] border border-emerald-300 px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803D]">
                              {lang === 'bn' ? 'আপনার রিডিম কোড' : 'Delivered Redeem Code'}
                            </div>
                            <div
                              data-testid={`topup-redeem-code-${order.orderCode}`}
                              className="font-mono text-sm sm:text-base font-extrabold text-[#14532D] tracking-wider break-all mt-0.5"
                            >
                              {order.redeemCode}
                            </div>
                          </div>
                          <button
                            type="button"
                            data-testid={`topup-copy-code-${order.orderCode}`}
                            onClick={() => handleCopyRedeemCode(order.id, order.redeemCode!)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap shrink-0"
                          >
                            {copiedCodeId === order.id ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {copiedCodeId === order.id
                                ? lang === 'bn'
                                  ? 'কপি হয়েছে ✓'
                                  : 'Copied ✓'
                                : lang === 'bn'
                                  ? 'কোড কপি করুন'
                                  : 'Copy Code'}
                            </span>
                          </button>
                        </div>
                      )}

                      {order.deliveryNote && (
                        <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                          <span className="font-bold text-slate-800">
                            {lang === 'bn' ? 'স্টোর নোট: ' : 'Delivery Note: '}
                          </span>
                          {order.deliveryNote}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
