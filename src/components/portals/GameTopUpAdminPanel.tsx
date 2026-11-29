import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Gamepad2,
  MessageCircle,
  Play,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  TopUpGame,
  TopUpInputMode,
  TopUpOrder,
  TopUpOrderStatus,
  TopUpPack,
} from '../../types/store';
import {
  TOPUP_IMAGES,
  TOPUP_IMAGE_PRESETS,
  buildTopUpCustomerWhatsAppUrl,
  computePackProfit,
  computeTopUpMetrics,
  sortTopUpOrdersPendingFirst,
} from '../../utils/gameTopUpLogic';
import { formatINR } from '../../utils/storeLogic';

type SubTab = 'orders' | 'games';
type StatusFilter = 'ALL' | TopUpOrderStatus;

function formatTime(iso: string, lang: 'bn' | 'en'): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString(lang === 'bn' ? 'bn-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusTextClass(status: TopUpOrderStatus): string {
  switch (status) {
    case 'Completed':
      return 'text-[#15803D]';
    case 'Processing':
      return 'text-sky-700';
    case 'Rejected':
      return 'text-[#DC2626]';
    case 'Pending Verification':
    default:
      return 'text-[#EA580C]';
  }
}

export const GameTopUpAdminPanel: React.FC = () => {
  const {
    lang,
    topUpGames,
    topUpOrders,
    saveTopUpGame,
    deleteTopUpGame,
    updateTopUpOrderStatus,
    notify,
  } = useStore();

  const [subTab, setSubTab] = useState<SubTab>('orders');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Inline copy state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Inline Complete / Reject panel state (no window.prompt / window.confirm)
  const [activeActionOrderId, setActiveActionOrderId] = useState<string | null>(null);
  const [activeActionType, setActiveActionType] = useState<'complete' | 'reject' | null>(null);
  const [actionRedeemCode, setActionRedeemCode] = useState('');
  const [actionDeliveryNote, setActionDeliveryNote] = useState('');

  // Game & Packs Editor state
  const [editingGame, setEditingGame] = useState<TopUpGame | null>(null);
  const [confirmDeleteGameId, setConfirmDeleteGameId] = useState<string | null>(null);

  const metrics = useMemo(() => computeTopUpMetrics(topUpOrders), [topUpOrders]);

  const filteredOrders = useMemo(() => {
    const sorted = sortTopUpOrdersPendingFirst(topUpOrders);
    const q = searchQuery.trim().toLowerCase();
    return sorted.filter((ord) => {
      if (statusFilter !== 'ALL' && ord.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ord.orderCode.toLowerCase().includes(q) ||
        ord.utrNumber.toLowerCase().includes(q) ||
        ord.targetId.toLowerCase().includes(q) ||
        ord.customerPhone.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.gameNameEn.toLowerCase().includes(q) ||
        ord.packNameEn.toLowerCase().includes(q)
      );
    });
  }, [topUpOrders, statusFilter, searchQuery]);

  const sortedGames = useMemo(
    () => [...topUpGames].sort((a, b) => a.priority - b.priority),
    [topUpGames]
  );

  const handleCopy = (key: string, text: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    notify(`${label}: ${text}`, 'success');
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const openActionBox = (order: TopUpOrder, type: 'complete' | 'reject') => {
    setActiveActionOrderId(order.id);
    setActiveActionType(type);
    setActionRedeemCode(order.redeemCode || '');
    setActionDeliveryNote(order.deliveryNote || '');
  };

  const closeActionBox = () => {
    setActiveActionOrderId(null);
    setActiveActionType(null);
    setActionRedeemCode('');
    setActionDeliveryNote('');
  };

  const handleConfirmComplete = async (order: TopUpOrder) => {
    await updateTopUpOrderStatus(order.id, {
      status: 'Completed',
      redeemCode: actionRedeemCode.trim() || undefined,
      deliveryNote: actionDeliveryNote.trim() || undefined,
    });
    closeActionBox();
  };

  const handleConfirmReject = async (order: TopUpOrder) => {
    await updateTopUpOrderStatus(order.id, {
      status: 'Rejected',
      deliveryNote:
        actionDeliveryNote.trim() ||
        (lang === 'bn'
          ? 'UTR যাচাই করা যায়নি বা পেমেন্ট রিফান্ড করা হয়েছে।'
          : 'Payment UTR could not be verified or refund initiated.'),
    });
    closeActionBox();
  };

  const openNewGameForm = () => {
    const nextPriority =
      topUpGames.reduce((max, g) => Math.max(max, g.priority || 0), 0) + 1;
    setEditingGame({
      id: `game-${Date.now()}`,
      nameEn: '',
      nameBn: '',
      currencyLabelEn: 'Top-Up Credits',
      currencyLabelBn: 'টপ-আপ ক্রেডিট',
      subtitleEn: '',
      subtitleBn: '',
      inputMode: 'player_uid',
      imageUrl: TOPUP_IMAGES.bannerHero,
      enabled: true,
      priority: nextPriority,
      packs: [
        {
          id: `pack-${Date.now()}-1`,
          nameEn: 'Starter Pack',
          nameBn: 'স্টার্টার প্যাক',
          price: 100,
          costPrice: 92,
          enabled: true,
          popular: true,
        },
      ],
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddPackRow = () => {
    if (!editingGame) return;
    const newPack: TopUpPack = {
      id: `pack-${Date.now()}-${editingGame.packs.length + 1}`,
      nameEn: '',
      nameBn: '',
      price: 100,
      costPrice: 92,
      enabled: true,
      popular: false,
    };
    setEditingGame({
      ...editingGame,
      packs: [...editingGame.packs, newPack],
    });
  };

  const handleUpdatePackRow = (packId: string, patch: Partial<TopUpPack>) => {
    if (!editingGame) return;
    setEditingGame({
      ...editingGame,
      packs: editingGame.packs.map((p) => (p.id === packId ? { ...p, ...patch } : p)),
    });
  };

  const handleRemovePackRow = (packId: string) => {
    if (!editingGame || editingGame.packs.length <= 1) return;
    setEditingGame({
      ...editingGame,
      packs: editingGame.packs.filter((p) => p.id !== packId),
    });
  };

  const handleSaveGameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGame || !editingGame.nameEn.trim()) return;

    const sanitizedPacks = editingGame.packs
      .filter((p) => p.nameEn.trim() && Number(p.price) > 0)
      .map((p) => ({
        ...p,
        nameEn: p.nameEn.trim(),
        nameBn: p.nameBn.trim() || p.nameEn.trim(),
        price: Math.max(1, Number(p.price) || 1),
        costPrice: Math.max(0, Number(p.costPrice) || 0),
      }));

    if (sanitizedPacks.length === 0) {
      notify(
        lang === 'bn'
          ? 'কমপক্ষে ১টি সঠিক প্যাক যোগ করুন।'
          : 'Add at least one valid pack with name and price.',
        'error'
      );
      return;
    }

    await saveTopUpGame({
      ...editingGame,
      nameEn: editingGame.nameEn.trim(),
      nameBn: editingGame.nameBn.trim() || editingGame.nameEn.trim(),
      currencyLabelEn: editingGame.currencyLabelEn.trim() || 'Top-Up',
      currencyLabelBn:
        editingGame.currencyLabelBn.trim() || editingGame.currencyLabelEn.trim() || 'টপ-আপ',
      subtitleEn: editingGame.subtitleEn.trim(),
      subtitleBn: editingGame.subtitleBn.trim() || editingGame.subtitleEn.trim(),
      packs: sanitizedPacks,
      updatedAt: new Date().toISOString(),
    });
    setEditingGame(null);
  };

  return (
    <div data-testid="admin-game-topup-panel" className="space-y-6">
      {/* Header & Sub-Tab Switcher */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F0FDF4] border border-emerald-200 text-[#15803D] flex items-center justify-center shrink-0">
            <Gamepad2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#14532D]">
              {lang === 'bn' ? 'গেম টপ-আপ ও ভাউচার ম্যানেজার' : 'Game Top-Up & Vouchers Manager'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'bn'
                ? 'UPI UTR যাচাই করে টপ-আপ ডেলিভারি করুন এবং গেম, প্যাকের দাম ও লাভের মার্জিন পরিচালনা করুন'
                : 'Verify prepaid UPI UTR requests, deliver Redeem Codes, and manage games, pack prices & profit margins'}
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Game Top-Up Manager Views"
          className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'orders'}
            data-testid="admin-topup-subtab-orders"
            onClick={() => setSubTab('orders')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              subTab === 'orders'
                ? 'bg-[#15803D] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'bn'
              ? `টপ-আপ অর্ডার (${topUpOrders.length})`
              : `Top-Up Orders Queue (${topUpOrders.length})`}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'games'}
            data-testid="admin-topup-subtab-games"
            onClick={() => setSubTab('games')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              subTab === 'games'
                ? 'bg-[#15803D] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'bn'
              ? `গেম ও প্যাক (${topUpGames.length})`
              : `Manage Games & Packs (${topUpGames.length})`}
          </button>
        </div>
      </div>

      {/* 4-Column Tabular KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">
            {lang === 'bn' ? 'যাচাই অপেক্ষমাণ' : 'Pending Verification'}
          </div>
          <div
            data-testid="admin-topup-kpi-pending"
            className={`mt-1 text-xl font-extrabold font-mono tabular-nums ${
              metrics.pendingCount > 0 ? 'text-[#EA580C]' : 'text-slate-900'
            }`}
          >
            {metrics.pendingCount}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">
            {lang === 'bn' ? 'প্রসেসিং চলছে' : 'Processing'}
          </div>
          <div className="mt-1 text-xl font-extrabold font-mono tabular-nums text-sky-700">
            {metrics.processingCount}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">
            {lang === 'bn' ? 'সম্পন্ন টপ-আপ বিক্রি' : 'Completed Top-Up Sales'}
          </div>
          <div
            data-testid="admin-topup-kpi-revenue"
            className="mt-1 text-xl font-extrabold font-mono tabular-nums text-[#14532D]"
          >
            {formatINR(metrics.completedRevenue)}
          </div>
        </div>
        <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-4">
          <div className="text-xs text-[#14532D] font-semibold">
            {lang === 'bn' ? 'টপ-আপ নিট লাভ' : 'Completed Top-Up Profit'}
          </div>
          <div
            data-testid="admin-topup-kpi-profit"
            className="mt-1 text-xl font-extrabold font-mono tabular-nums text-[#15803D]"
          >
            {formatINR(metrics.completedProfit)}
          </div>
        </div>
      </div>

      {/* SUB-TAB 1: TOP-UP ORDERS QUEUE */}
      {subTab === 'orders' && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          {/* Filters & Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', en: 'All', bn: 'সব' },
                  {
                    id: 'Pending Verification',
                    en: `Pending (${metrics.pendingCount})`,
                    bn: `অপেক্ষমাণ (${metrics.pendingCount})`,
                  },
                  {
                    id: 'Processing',
                    en: `Processing (${metrics.processingCount})`,
                    bn: `প্রসেসিং (${metrics.processingCount})`,
                  },
                  {
                    id: 'Completed',
                    en: `Completed (${metrics.completedCount})`,
                    bn: `সম্পন্ন (${metrics.completedCount})`,
                  },
                  {
                    id: 'Rejected',
                    en: `Rejected (${metrics.rejectedCount})`,
                    bn: `বাতিল (${metrics.rejectedCount})`,
                  },
                ] as { id: StatusFilter; en: string; bn: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    statusFilter === f.id
                      ? 'bg-[#14532D] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {lang === 'bn' ? f.bn : f.en}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'অর্ডার, UTR, প্লেয়ার UID বা মোবাইল...'
                    : 'Search Order, UTR, UID, Phone...'
                }
                className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none"
              />
            </div>
          </div>

          {/* Orders List */}
          {filteredOrders.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {lang === 'bn'
                ? 'এই ফিল্টারে কোনো টপ-আপ অর্ডার নেই।'
                : 'No top-up orders match this filter.'}
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredOrders.map((order) => {
                const isActionOpen = activeActionOrderId === order.id;

                return (
                  <article
                    key={order.id}
                    data-testid={`admin-topup-order-${order.orderCode}`}
                    className={`rounded-xl border p-4 space-y-3 ${
                      order.status === 'Pending Verification'
                        ? 'border-amber-300 bg-amber-50/30'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    {/* Top Row */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-mono font-extrabold text-[#14532D]">
                            {order.orderCode}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-500">
                            {formatTime(order.createdAt, lang)}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className={`font-extrabold ${getStatusTextClass(order.status)}`}>
                            {order.status}
                          </span>
                        </div>
                        <div className="text-sm sm:text-base font-extrabold text-slate-900">
                          {lang === 'bn' ? order.gameNameBn : order.gameNameEn} —{' '}
                          <span className="text-[#14532D]">
                            {lang === 'bn' ? order.packNameBn : order.packNameEn}
                          </span>
                        </div>
                      </div>

                      <div className="text-right font-mono tabular-nums">
                        <div className="text-base font-extrabold text-[#14532D]">
                          {formatINR(order.amount)}
                        </div>
                        <div className="text-[11px] font-bold text-[#15803D]">
                          {lang === 'bn' ? 'লাভ' : 'Profit'}: +{formatINR(order.profit)}
                        </div>
                      </div>
                    </div>

                    {/* Key Verification Grid: Player UID, UTR, Customer WhatsApp */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      {/* Target ID + 1-Tap Copy UID */}
                      <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold uppercase text-slate-500">
                            {order.inputMode === 'player_uid'
                              ? lang === 'bn'
                                ? 'প্লেয়ার UID'
                                : 'Player UID'
                              : order.inputMode === 'mobile_recharge'
                                ? lang === 'bn'
                                  ? 'রিচার্জ নম্বর'
                                  : 'Recharge Mobile'
                                : lang === 'bn'
                                  ? 'ক্রেতার মোবাইল/ইমেইল'
                                  : 'Delivery Contact'}
                          </div>
                          <div className="font-mono font-bold text-slate-900 truncate">
                            {order.targetId}
                          </div>
                          {order.inGameName && (
                            <div className="text-[11px] text-slate-500 truncate">
                              {order.inGameName}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          data-testid={`admin-copy-uid-${order.orderCode}`}
                          onClick={() =>
                            handleCopy(
                              `uid-${order.id}`,
                              order.targetId,
                              lang === 'bn' ? 'UID কপি হয়েছে' : 'Copied UID'
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-[#15803D] hover:text-[#15803D] transition-colors shrink-0 whitespace-nowrap"
                        >
                          {copiedKey === `uid-${order.id}` ? (
                            <Check className="w-3 h-3 text-[#15803D]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>
                            {copiedKey === `uid-${order.id}`
                              ? lang === 'bn'
                                ? 'কপি'
                                : 'Copied'
                              : lang === 'bn'
                                ? 'UID কপি'
                                : 'Copy UID'}
                          </span>
                        </button>
                      </div>

                      {/* 12-Digit UTR + 1-Tap Copy */}
                      <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold uppercase text-slate-500">
                            {lang === 'bn' ? '১২ সংখ্যার UPI UTR' : '12-Digit UPI UTR'}
                          </div>
                          <div className="font-mono font-extrabold text-[#14532D] tracking-wide truncate">
                            {order.utrNumber}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`admin-copy-utr-${order.orderCode}`}
                          onClick={() =>
                            handleCopy(
                              `utr-${order.id}`,
                              order.utrNumber,
                              lang === 'bn' ? 'UTR কপি হয়েছে' : 'Copied UTR'
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:border-[#15803D] hover:text-[#15803D] transition-colors shrink-0 whitespace-nowrap"
                        >
                          {copiedKey === `utr-${order.id}` ? (
                            <Check className="w-3 h-3 text-[#15803D]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>UTR</span>
                        </button>
                      </div>

                      {/* Customer Mobile + WhatsApp Button */}
                      <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold uppercase text-slate-500">
                            {lang === 'bn' ? 'ক্রেতা ও মোবাইল' : 'Customer & Mobile'}
                          </div>
                          <div className="font-bold text-slate-900 truncate">
                            {order.customerName}
                          </div>
                          <div className="font-mono text-[11px] text-slate-600 truncate">
                            {order.customerPhone}
                          </div>
                        </div>
                        <a
                          href={buildTopUpCustomerWhatsAppUrl(order, lang)}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid={`admin-topup-whatsapp-${order.orderCode}`}
                          className="inline-flex items-center gap-1 rounded-md bg-[#15803D] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#14532D] transition-colors shrink-0 whitespace-nowrap"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    </div>

                    {/* Existing Redeem Code or Delivery Note */}
                    {(order.redeemCode || order.deliveryNote) && (
                      <div className="rounded-lg bg-[#F0FDF4] border border-emerald-200 px-3 py-2 text-xs space-y-1">
                        {order.redeemCode && (
                          <div>
                            <span className="font-bold text-[#14532D]">
                              {lang === 'bn' ? 'রিডিম কোড: ' : 'Redeem Code: '}
                            </span>
                            <span className="font-mono font-extrabold text-slate-900">
                              {order.redeemCode}
                            </span>
                          </div>
                        )}
                        {order.deliveryNote && (
                          <div className="text-slate-600">
                            <span className="font-semibold text-slate-800">
                              {lang === 'bn' ? 'নোট: ' : 'Note: '}
                            </span>
                            {order.deliveryNote}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 1-Tap Action Bar */}
                    {(order.status === 'Pending Verification' ||
                      order.status === 'Processing') && (
                      <div className="pt-2 border-t border-slate-100 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {order.status === 'Pending Verification' && (
                            <button
                              type="button"
                              data-testid={`admin-topup-process-${order.orderCode}`}
                              onClick={() =>
                                updateTopUpOrderStatus(order.id, { status: 'Processing' })
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100 transition-colors whitespace-nowrap"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>
                                {lang === 'bn' ? 'প্রসেসিং শুরু করুন' : 'Start Processing'}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            data-testid={`admin-topup-complete-open-${order.orderCode}`}
                            onClick={() =>
                              isActionOpen && activeActionType === 'complete'
                                ? closeActionBox()
                                : openActionBox(order, 'complete')
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {lang === 'bn'
                                ? 'যাচাই ও সম্পন্ন করুন'
                                : 'Verify & Mark Completed'}
                            </span>
                          </button>

                          <button
                            type="button"
                            data-testid={`admin-topup-reject-open-${order.orderCode}`}
                            onClick={() =>
                              isActionOpen && activeActionType === 'reject'
                                ? closeActionBox()
                                : openActionBox(order, 'reject')
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 transition-colors whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'বাতিল / রিফান্ড' : 'Reject / Refund'}</span>
                          </button>
                        </div>

                        {/* Inline Complete Form */}
                        {isActionOpen && activeActionType === 'complete' && (
                          <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3.5 space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[11px] font-bold text-[#14532D] mb-1">
                                  {lang === 'bn'
                                    ? 'রিডিম কোড (ঐচ্ছিক — Play Store ভাউচারের জন্য)'
                                    : 'Redeem Code (Optional — for Play Store / Vouchers)'}
                                </label>
                                <input
                                  type="text"
                                  data-testid={`admin-topup-redeem-input-${order.orderCode}`}
                                  value={actionRedeemCode}
                                  onChange={(e) => setActionRedeemCode(e.target.value)}
                                  placeholder="e.g. GPLY-XXXX-XXXX-XXXX"
                                  className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-bold text-[#14532D] mb-1">
                                  {lang === 'bn'
                                    ? 'ডেলিভারি নোট (ঐচ্ছিক)'
                                    : 'Delivery Note (Optional)'}
                                </label>
                                <input
                                  type="text"
                                  data-testid={`admin-topup-note-input-${order.orderCode}`}
                                  value={actionDeliveryNote}
                                  onChange={(e) => setActionDeliveryNote(e.target.value)}
                                  placeholder={
                                    lang === 'bn'
                                      ? 'যেমন: UC সরাসরি UID-তে পাঠানো হয়েছে'
                                      : 'e.g. Credited directly to Player UID'
                                  }
                                  className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803D] focus:outline-none"
                                />
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                data-testid={`admin-topup-complete-confirm-${order.orderCode}`}
                                onClick={() => handleConfirmComplete(order)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>
                                  {lang === 'bn'
                                    ? 'নিশ্চিত ও সম্পন্ন করুন ✓'
                                    : 'Confirm & Mark Completed ✓'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={closeActionBox}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>{lang === 'bn' ? 'বাতিল' : 'Cancel'}</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Inline Reject / Refund Form */}
                        {isActionOpen && activeActionType === 'reject' && (
                          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 space-y-3">
                            <div>
                              <label className="block text-[11px] font-bold text-rose-800 mb-1">
                                {lang === 'bn'
                                  ? 'বাতিল / রিফান্ডের কারণ (ঐচ্ছিক)'
                                  : 'Rejection / Refund Reason (Optional)'}
                              </label>
                              <input
                                type="text"
                                data-testid={`admin-topup-reject-note-${order.orderCode}`}
                                value={actionDeliveryNote}
                                onChange={(e) => setActionDeliveryNote(e.target.value)}
                                placeholder={
                                  lang === 'bn'
                                    ? 'যেমন: ভুল UTR নম্বর — ক্রেতাকে রিফান্ড করা হয়েছে'
                                    : 'e.g. Invalid UTR number or refunded to sender UPI'
                                }
                                className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-rose-500 focus:outline-none"
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                data-testid={`admin-topup-reject-confirm-${order.orderCode}`}
                                onClick={() => handleConfirmReject(order)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-bold text-white hover:bg-red-700"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>
                                  {lang === 'bn'
                                    ? 'বাতিল / রিফান্ড নিশ্চিত করুন'
                                    : 'Confirm Reject / Refund'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={closeActionBox}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                              >
                                <span>{lang === 'bn' ? 'ফিরে যান' : 'Cancel'}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: MANAGE GAMES & PACKS */}
      {subTab === 'games' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[#14532D]">
                  {lang === 'bn'
                    ? `গেম ও রিচার্জ ক্যাটালগ (${sortedGames.length})`
                    : `Games, Vouchers & Pack Pricing (${sortedGames.length})`}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'bn'
                    ? 'গেম চালু/বন্ধ করুন, নতুন প্যাক যোগ করুন এবং বিক্রয় মূল্য ও কেনা দাম (লাভের মার্জিন) সেট করুন'
                    : 'Enable or disable games, add new top-up services, and adjust selling prices & profit margins'}
                </p>
              </div>
              <button
                type="button"
                data-testid="admin-add-topup-game-btn"
                onClick={openNewGameForm}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {lang === 'bn' ? 'নতুন গেম / সার্ভিস যোগ করুন' : 'Add Game / Service'}
                </span>
              </button>
            </div>

            {/* Inline Game & Packs Form */}
            {editingGame && (
              <form
                onSubmit={handleSaveGameSubmit}
                data-testid="admin-topup-game-form"
                className="rounded-2xl border-2 border-[#15803D] bg-[#F0FDF4]/50 p-4 sm:p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2 border-b border-emerald-200 pb-3">
                  <h4 className="text-sm font-extrabold text-[#14532D]">
                    {topUpGames.some((g) => g.id === editingGame.id)
                      ? lang === 'bn'
                        ? 'গেম ও প্যাক এডিট করুন'
                        : 'Edit Game & Packs'
                      : lang === 'bn'
                        ? 'নতুন গেম / সার্ভিস তৈরি করুন'
                        : 'Add New Game / Service'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setEditingGame(null)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Game / Service Name (EN) *
                    </label>
                    <input
                      type="text"
                      required
                      data-testid="admin-game-name-en"
                      value={editingGame.nameEn}
                      onChange={(e) =>
                        setEditingGame({ ...editingGame, nameEn: e.target.value })
                      }
                      placeholder="e.g. Valorant Points (VP)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Game / Service Name (বাংলা)
                    </label>
                    <input
                      type="text"
                      value={editingGame.nameBn}
                      onChange={(e) =>
                        setEditingGame({ ...editingGame, nameBn: e.target.value })
                      }
                      placeholder="যেমন: ভ্যালোরেন্ট পয়েন্টস"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Input Mode
                    </label>
                    <select
                      value={editingGame.inputMode}
                      onChange={(e) =>
                        setEditingGame({
                          ...editingGame,
                          inputMode: e.target.value as TopUpInputMode,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803D] focus:outline-none"
                    >
                      <option value="player_uid">Player UID / Character ID + IGN</option>
                      <option value="redeem_contact">Redeem Code (Mobile / Email)</option>
                      <option value="mobile_recharge">Mobile Recharge (10-digit SIM)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Currency Label (EN)
                    </label>
                    <input
                      type="text"
                      value={editingGame.currencyLabelEn}
                      onChange={(e) =>
                        setEditingGame({ ...editingGame, currencyLabelEn: e.target.value })
                      }
                      placeholder="e.g. Unknown Cash (UC)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Currency Label (বাংলা)
                    </label>
                    <input
                      type="text"
                      value={editingGame.currencyLabelBn}
                      onChange={(e) =>
                        setEditingGame({ ...editingGame, currencyLabelBn: e.target.value })
                      }
                      placeholder="যেমন: ইউসি (UC)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Priority</label>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={editingGame.priority}
                        onChange={(e) =>
                          setEditingGame({
                            ...editingGame,
                            priority: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingGame.enabled}
                          onChange={(e) =>
                            setEditingGame({ ...editingGame, enabled: e.target.checked })
                          }
                          className="rounded border-slate-300 text-[#15803D]"
                        />
                        <span>{lang === 'bn' ? 'সক্রিয়' : 'Enabled'}</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Artwork Preset Selector */}
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">
                    {lang === 'bn' ? 'কার্ডের ছবি নির্বাচন করুন' : 'Select Card Artwork'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {TOPUP_IMAGE_PRESETS.map((preset) => {
                      const active = editingGame.imageUrl === preset.url;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            setEditingGame({ ...editingGame, imageUrl: preset.url })
                          }
                          className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                            active
                              ? 'border-[#15803D] bg-white text-[#14532D]'
                              : 'border-slate-200 bg-white/70 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          <img
                            src={preset.url}
                            alt={preset.labelEn}
                            className="w-6 h-5 rounded object-cover"
                          />
                          <span>{lang === 'bn' ? preset.labelBn : preset.labelEn}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Packs Editor */}
                <div className="space-y-2.5 pt-2 border-t border-emerald-200">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-[#14532D]">
                      {lang === 'bn'
                        ? `টপ-আপ প্যাক ও লাভের মার্জিন (${editingGame.packs.length})`
                        : `Top-Up Packs & Profit Margins (${editingGame.packs.length})`}
                    </div>
                    <button
                      type="button"
                      data-testid="admin-add-pack-row-btn"
                      onClick={handleAddPackRow}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#15803D] hover:bg-emerald-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'প্যাক যোগ করুন' : 'Add Pack'}</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {editingGame.packs.map((pack, idx) => {
                      const { profit, marginPercent } = computePackProfit(
                        pack.price,
                        pack.costPrice
                      );
                      return (
                        <div
                          key={pack.id}
                          className="rounded-xl bg-white border border-slate-200 p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-end text-xs"
                        >
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              Pack Name (EN)
                            </label>
                            <input
                              type="text"
                              required
                              data-testid={`admin-pack-name-en-${idx}`}
                              value={pack.nameEn}
                              onChange={(e) =>
                                handleUpdatePackRow(pack.id, { nameEn: e.target.value })
                              }
                              placeholder="e.g. 60 UC"
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              Pack Name (বাংলা)
                            </label>
                            <input
                              type="text"
                              value={pack.nameBn}
                              onChange={(e) =>
                                handleUpdatePackRow(pack.id, { nameBn: e.target.value })
                              }
                              placeholder="৬০ UC"
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              Sell Price (₹)
                            </label>
                            <input
                              type="number"
                              min={1}
                              data-testid={`admin-pack-price-${idx}`}
                              value={pack.price}
                              onChange={(e) =>
                                handleUpdatePackRow(pack.id, {
                                  price: Math.max(1, Number(e.target.value) || 0),
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                              Cost Price (₹)
                            </label>
                            <input
                              type="number"
                              min={0}
                              data-testid={`admin-pack-cost-${idx}`}
                              value={pack.costPrice}
                              onChange={(e) =>
                                handleUpdatePackRow(pack.id, {
                                  costPrice: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                            />
                          </div>
                          <div className="sm:col-span-2 flex flex-col justify-center pb-1">
                            <span className="text-[10px] text-slate-500">Profit / Margin</span>
                            <span
                              className={`font-mono tabular-nums font-bold ${
                                profit >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                              }`}
                            >
                              {formatINR(profit)} ({marginPercent}%)
                            </span>
                          </div>
                          <div className="sm:col-span-1 flex items-center justify-end gap-1.5 pb-1">
                            <input
                              type="checkbox"
                              title="Enabled"
                              checked={pack.enabled}
                              onChange={(e) =>
                                handleUpdatePackRow(pack.id, { enabled: e.target.checked })
                              }
                              className="rounded border-slate-300"
                            />
                            {editingGame.packs.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemovePackRow(pack.id)}
                                aria-label="Remove pack"
                                className="p-1 text-slate-400 hover:text-[#DC2626]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="submit"
                    data-testid="admin-save-topup-game-btn"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
                  >
                    <Check className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'গেম ও প্যাক সংরক্ষণ করুন' : 'Save Game & Packs'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingGame(null)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                  </button>
                </div>
              </form>
            )}

            {/* Existing Games Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortedGames.map((game) => {
                const enabledCount = game.packs.filter((p) => p.enabled).length;
                return (
                  <div
                    key={game.id}
                    data-testid={`admin-game-card-${game.id}`}
                    className={`rounded-xl border p-4 space-y-3 ${
                      game.enabled ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-80'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={game.imageUrl || TOPUP_IMAGES.bannerHero}
                        alt={game.nameEn}
                        referrerPolicy="no-referrer"
                        className="w-16 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-extrabold text-slate-900 truncate">
                            {lang === 'bn' ? game.nameBn : game.nameEn}
                          </h4>
                          <span
                            className={`text-[11px] font-bold ${
                              game.enabled ? 'text-[#15803D]' : 'text-slate-500'
                            }`}
                          >
                            {game.enabled
                              ? lang === 'bn'
                                ? 'চালু'
                                : 'Active'
                              : lang === 'bn'
                                ? 'বন্ধ'
                                : 'Disabled'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {lang === 'bn' ? game.currencyLabelBn : game.currencyLabelEn} ·{' '}
                          {enabledCount}/{game.packs.length}{' '}
                          {lang === 'bn' ? 'প্যাক চালু' : 'packs active'}
                        </div>
                      </div>
                    </div>

                    {/* Pack Price & Profit Preview */}
                    <div className="divide-y divide-slate-100 border-t border-slate-100 text-xs">
                      {game.packs.slice(0, 4).map((p) => {
                        const { profit } = computePackProfit(p.price, p.costPrice);
                        return (
                          <div
                            key={p.id}
                            className="py-1.5 flex items-center justify-between gap-2"
                          >
                            <span
                              className={
                                p.enabled ? 'text-slate-800 font-medium' : 'text-slate-400 line-through'
                              }
                            >
                              {lang === 'bn' ? p.nameBn : p.nameEn}
                            </span>
                            <span className="font-mono tabular-nums text-[11px]">
                              <span className="font-bold text-slate-900">{formatINR(p.price)}</span>
                              <span className="text-slate-400"> · </span>
                              <span className="font-semibold text-[#15803D]">
                                +{formatINR(profit)}
                              </span>
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Card Actions */}
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          data-testid={`admin-edit-game-${game.id}`}
                          onClick={() => setEditingGame({ ...game, packs: [...game.packs] })}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'এডিট' : 'Edit Packs'}</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`admin-toggle-game-${game.id}`}
                          onClick={() =>
                            saveTopUpGame({
                              ...game,
                              enabled: !game.enabled,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {game.enabled
                            ? lang === 'bn'
                              ? 'বন্ধ করুন'
                              : 'Disable'
                            : lang === 'bn'
                              ? 'চালু করুন'
                              : 'Enable'}
                        </button>
                      </div>

                      {confirmDeleteGameId === game.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteTopUpGame(game.id);
                              setConfirmDeleteGameId(null);
                            }}
                            className="rounded-lg bg-[#DC2626] px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            {lang === 'bn' ? 'হ্যাঁ, মুছুন' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteGameId(null)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600"
                          >
                            {lang === 'bn' ? 'না' : 'No'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteGameId(game.id)}
                          aria-label={`Delete ${game.nameEn}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
