import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Filter,
  MessageCircle,
  PackagePlus,
  RefreshCw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  LowStockAlertItem,
  MAX_LOW_STOCK_THRESHOLD,
  MIN_LOW_STOCK_THRESHOLD,
  buildReorderWhatsAppMessage,
  buildReorderWhatsAppUrl,
  buildRestockListCsv,
  clampLowStockThreshold,
  computeLowStockSummary,
  detectNewlyTriggeredLowStock,
} from '../../utils/lowStockLogic';
import { formatINR } from '../../utils/storeLogic';

interface PosLowStockMonitorProps {
  reorderOnly: boolean;
  onToggleReorderOnly: () => void;
}

const SOUND_PREF_KEY = 'shajahan_pos_lowstock_sound_v1';

function playLowStockChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(520, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Ignore autoplay restrictions safely
  }
}

export const PosLowStockMonitor: React.FC<PosLowStockMonitorProps> = ({
  reorderOnly,
  onToggleReorderOnly,
}) => {
  const {
    lang,
    products,
    lowStockSettings,
    updateLowStockSettings,
    adjustProductStock,
    notify,
    isRealtimeInventoryConnected,
    inventoryLastCheckedAt,
  } = useStore();

  const [expanded, setExpanded] = useState(false);
  const [restockingId, setRestockingId] = useState<string | null>(null);
  const [recentTriggers, setRecentTriggers] = useState<LowStockAlertItem[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(SOUND_PREF_KEY);
      return saved !== 'false';
    } catch {
      return true;
    }
  });

  const prevProductsRef = useRef(products);
  const hasMountedWithProductsRef = useRef(false);

  const summary = useMemo(
    () => computeLowStockSummary(products, lowStockSettings),
    [lowStockSettings, products]
  );

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SOUND_PREF_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  // Automatically detect when any product drops to/below its reorder threshold
  // (via real-time Firestore snapshot updates, POS checkout, or Quick Stock)
  useEffect(() => {
    if (products.length === 0) return;
    if (!hasMountedWithProductsRef.current) {
      hasMountedWithProductsRef.current = true;
      prevProductsRef.current = products;
      return;
    }

    const newlyTriggered = detectNewlyTriggeredLowStock(
      prevProductsRef.current,
      products,
      lowStockSettings
    );
    prevProductsRef.current = products;

    if (newlyTriggered.length > 0) {
      setRecentTriggers((prev) => {
        const byId = new Map<string, LowStockAlertItem>();
        for (const item of newlyTriggered) byId.set(item.product.id, item);
        for (const item of prev) {
          if (!byId.has(item.product.id)) {
            const latest = summary.items.find((s) => s.product.id === item.product.id);
            if (latest) byId.set(item.product.id, latest);
          }
        }
        return Array.from(byId.values()).slice(0, 6);
      });

      const first = newlyTriggered[0];
      const firstName = lang === 'bn' ? first.product.nameBn : first.product.nameEn;
      const moreCount = newlyTriggered.length - 1;

      const msg =
        first.severity === 'out_of_stock'
          ? lang === 'bn'
            ? `স্টক শেষ: ${firstName}${moreCount > 0 ? ` (+${moreCount}টি)` : ''} — দ্রুত রিস্টক করুন`
            : `Out of Stock: ${firstName}${moreCount > 0 ? ` (+${moreCount} more)` : ''} — reorder required`
          : lang === 'bn'
            ? `লো-স্টক সতর্কতা: ${firstName} (${first.currentStock}/${first.threshold})${moreCount > 0 ? ` (+${moreCount}টি)` : ''}`
            : `Low-Stock Alert: ${firstName} (${first.currentStock}/${first.threshold})${moreCount > 0 ? ` (+${moreCount} more)` : ''}`;

      notify(msg, 'warning');
      if (soundEnabled) {
        playLowStockChime();
      }
    }
  }, [lang, lowStockSettings, notify, products, soundEnabled, summary.items]);

  // Clear acknowledged trigger entries automatically once restocked
  useEffect(() => {
    setRecentTriggers((prev) => {
      if (prev.length === 0) return prev;
      const activeIds = new Set(summary.items.map((i) => i.product.id));
      const filtered = prev.filter((item) => activeIds.has(item.product.id));
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [summary.items]);

  const handleQuickRestock = async (item: LowStockAlertItem) => {
    if (restockingId) return;
    setRestockingId(item.product.id);
    try {
      await adjustProductStock(
        item.product.id,
        'ADD',
        item.suggestedReorderQty,
        `POS Automated Reorder (+${item.suggestedReorderQty})`
      );
      const name = lang === 'bn' ? item.product.nameBn : item.product.nameEn;
      notify(
        lang === 'bn'
          ? `${name}: +${item.suggestedReorderQty} স্টক যোগ হয়েছে`
          : `Restocked ${name} (+${item.suggestedReorderQty} units)`,
        'success'
      );
    } finally {
      setRestockingId(null);
    }
  };

  const handleCopyReorderList = async () => {
    if (summary.items.length === 0) return;
    const text = buildReorderWhatsAppMessage(summary.items, lang);
    try {
      await navigator.clipboard.writeText(text);
      notify(
        lang === 'bn' ? 'রিস্টক তালিকা কপি হয়েছে' : 'Reorder list copied to clipboard',
        'success'
      );
    } catch {
      notify(
        lang === 'bn' ? 'কপি করা যায়নি, হোয়াটসঅ্যাপ বাটন ব্যবহার করুন' : 'Could not copy — use WhatsApp share',
        'warning'
      );
    }
  };

  const handleExportReorderCsv = () => {
    if (summary.items.length === 0) return;
    const csv = buildRestockListCsv(summary.items);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `shajahan-restock-list-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify(
      lang === 'bn' ? 'রিস্টক তালিকা CSV ডাউনলোড হয়েছে' : 'Restocking list CSV downloaded',
      'success'
    );
  };

  const whatsappUrl = useMemo(
    () => (summary.items.length > 0 ? buildReorderWhatsAppUrl(summary.items, lang) : ''),
    [lang, summary.items]
  );

  const lastCheckedLabel = useMemo(() => {
    if (!inventoryLastCheckedAt) return null;
    try {
      return new Date(inventoryLastCheckedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return null;
    }
  }, [inventoryLastCheckedAt]);

  if (summary.totalCount === 0) {
    return (
      <div
        data-testid="pos-lowstock-monitor"
        data-alert-count="0"
        className="rounded-2xl bg-[#F0FDF4] border border-emerald-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
      >
        <div className="flex items-center gap-2 text-[#14532D] font-semibold">
          <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
          <span>
            {lang === 'bn'
              ? 'ইনভেন্টরি স্টক ভালো আছে — কোনো পণ্যে রিস্টক সতর্কতা নেই'
              : 'All inventory levels are healthy — no items currently require reorder'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-emerald-800">
          <label className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2 py-1 font-semibold text-[#14532D]">
            <span>{lang === 'bn' ? 'সীমা ≤' : 'Alert ≤'}</span>
            <input
              type="number"
              min={MIN_LOW_STOCK_THRESHOLD}
              max={MAX_LOW_STOCK_THRESHOLD}
              data-testid="pos-lowstock-threshold-input"
              aria-label="POS low-stock alert threshold"
              value={lowStockSettings.globalThreshold}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (Number.isFinite(val) && val >= MIN_LOW_STOCK_THRESHOLD) {
                  void updateLowStockSettings({
                    mode: 'global',
                    globalThreshold: clampLowStockThreshold(val),
                  });
                }
              }}
              className="w-12 rounded border border-emerald-200 bg-[#F0FDF4] px-1 py-0.5 text-center font-mono tabular-nums font-extrabold text-[#14532D] focus:border-[#15803D] focus:outline-none"
            />
          </label>
          <span
            className="inline-flex items-center gap-1 font-medium"
            data-testid="pos-inventory-sync-status"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isRealtimeInventoryConnected ? 'bg-[#15803D]' : 'bg-amber-500'
              }`}
            />
            {isRealtimeInventoryConnected
              ? lang === 'bn'
                ? 'Firestore লাইভ মনিটর'
                : 'Firestore Live Monitor'
              : lang === 'bn'
                ? 'লোকাল ইনভেন্টরি মনিটর'
                : 'Local Inventory Monitor'}
          </span>
          {reorderOnly && (
            <button
              type="button"
              onClick={onToggleReorderOnly}
              className="rounded-lg bg-white border border-emerald-300 px-2.5 py-1 font-bold text-[#14532D] hover:bg-emerald-50"
            >
              {lang === 'bn' ? 'সব পণ্য দেখুন' : 'Show All Products'}
            </button>
          )}
        </div>
      </div>
    );
  }

  const hasUrgent = summary.outOfStockCount > 0 || summary.criticalCount > 0;

  return (
    <section
      aria-label={lang === 'bn' ? 'স্বয়ংক্রিয় লো-স্টক মনিটর' : 'Automated Low-Stock Monitor'}
      data-testid="pos-lowstock-monitor"
      data-alert-count={summary.totalCount}
      className={`rounded-2xl border overflow-hidden transition-colors ${
        hasUrgent
          ? 'bg-red-50/70 border-red-200'
          : 'bg-amber-50/75 border-amber-200'
      }`}
    >
      {/* Compact Always-Visible POS Low-Stock Alert Strip */}
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <span
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              hasUrgent
                ? 'bg-red-100 text-[#DC2626]'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                className={`text-sm font-extrabold tracking-tight ${
                  hasUrgent ? 'text-red-950' : 'text-amber-950'
                }`}
              >
                {lang === 'bn'
                  ? `স্বয়ংক্রিয় লো-স্টক সতর্কতা: ${summary.totalCount}টি পণ্য রিস্টক প্রয়োজন`
                  : `Automated Reorder Alert: ${summary.totalCount} Item${
                      summary.totalCount === 1 ? '' : 's'
                    } Low on Stock`}
              </h2>

              <span
                data-testid="pos-inventory-sync-status"
                className="inline-flex items-center gap-1.5 rounded-md bg-white/90 border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isRealtimeInventoryConnected ? 'bg-[#15803D]' : 'bg-amber-500'
                  }`}
                />
                {isRealtimeInventoryConnected
                  ? lang === 'bn'
                    ? 'Firestore লাইভ'
                    : 'Firestore Live'
                  : lang === 'bn'
                    ? 'লোকাল সিঙ্ক'
                    : 'Local Sync'}
                {lastCheckedLabel && (
                  <span className="text-slate-400 font-mono">· {lastCheckedLabel}</span>
                )}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium">
              {summary.outOfStockCount > 0 && (
                <span
                  data-testid="pos-oos-count"
                  className="text-[#DC2626] font-bold"
                >
                  {lang === 'bn'
                    ? `স্টক শেষ: ${summary.outOfStockCount}`
                    : `Out of Stock: ${summary.outOfStockCount}`}
                </span>
              )}
              {summary.criticalCount > 0 && (
                <span
                  data-testid="pos-critical-count"
                  className="text-rose-700 font-bold"
                >
                  {lang === 'bn'
                    ? `জরুরি কম: ${summary.criticalCount}`
                    : `Critical: ${summary.criticalCount}`}
                </span>
              )}
              {summary.lowCount > 0 && (
                <span
                  data-testid="pos-low-count"
                  className="text-amber-800 font-semibold"
                >
                  {lang === 'bn'
                    ? `কম স্টক: ${summary.lowCount}`
                    : `Low Stock: ${summary.lowCount}`}
                </span>
              )}
              <span className="text-slate-600 font-mono tabular-nums">
                {lang === 'bn' ? 'আনুমানিক রিস্টক:' : 'Est. Reorder:'}{' '}
                {formatINR(summary.totalEstimatedReorderCost)}
              </span>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleReorderOnly}
            aria-pressed={reorderOnly}
            data-testid="pos-filter-reorder-btn"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold border transition-colors ${
              reorderOnly
                ? 'bg-[#15803D] border-[#15803D] text-white'
                : 'bg-white border-slate-300 text-slate-800 hover:border-[#15803D] hover:text-[#14532D]'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>
              {reorderOnly
                ? lang === 'bn'
                  ? 'শুধু রিস্টক চালু'
                  : 'Reorder Filter ON'
                : lang === 'bn'
                  ? 'রিস্টক পণ্য ফিল্টার'
                  : 'Filter Reorder'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            data-testid="pos-toggle-reorder-drawer-btn"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
          >
            <span>
              {expanded
                ? lang === 'bn'
                  ? 'তালিকা লুকান'
                  : 'Hide List'
                : lang === 'bn'
                  ? `রিস্টক তালিকা (${summary.totalCount})`
                  : `Reorder List (${summary.totalCount})`}
            </span>
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={toggleSound}
            data-testid="pos-lowstock-sound-btn"
            aria-label={
              soundEnabled
                ? lang === 'bn'
                  ? 'লো-স্টক সাউন্ড বন্ধ করুন'
                  : 'Mute low-stock alert sound'
                : lang === 'bn'
                  ? 'লো-স্টক সাউন্ড চালু করুন'
                  : 'Enable low-stock alert sound'
            }
            title={
              soundEnabled
                ? lang === 'bn'
                  ? 'সাউন্ড চালু'
                  : 'Alert Sound ON'
                : lang === 'bn'
                  ? 'সাউন্ড বন্ধ'
                  : 'Alert Sound OFF'
            }
            className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-[#15803D]" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>
        </div>
      </div>

      {/* Live Newly-Triggered Alert Callout (appears automatically when stock drops during POS or Firestore update) */}
      {recentTriggers.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          data-testid="pos-recent-lowstock-trigger"
          className="mx-4 mb-3 rounded-xl bg-white border border-red-200 px-3 py-2 flex items-center justify-between gap-2 text-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center rounded bg-[#DC2626] px-1.5 py-0.5 text-[10px] font-extrabold text-white shrink-0">
              {lang === 'bn' ? 'নতুন' : 'LIVE'}
            </span>
            <span className="font-semibold text-slate-800 truncate">
              {lang === 'bn' ? 'স্টক সীমার নিচে নেমেছে:' : 'Just crossed reorder threshold:'}{' '}
              {recentTriggers
                .map(
                  (t) =>
                    `${lang === 'bn' ? t.product.nameBn : t.product.nameEn} (${t.currentStock}/${t.threshold})`
                )
                .join(', ')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRecentTriggers([])}
            aria-label="Dismiss live low-stock notice"
            className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Expandable Reorder Queue Panel */}
      {expanded && (
        <div
          data-testid="pos-reorder-panel"
          className="border-t border-slate-200/80 bg-white px-4 py-3.5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700">
                <span>{lang === 'bn' ? 'সতর্কতা সীমা ≤' : 'Alert Threshold ≤'}</span>
                <input
                  type="number"
                  min={MIN_LOW_STOCK_THRESHOLD}
                  max={MAX_LOW_STOCK_THRESHOLD}
                  data-testid="pos-lowstock-threshold-input"
                  aria-label="POS low-stock alert threshold"
                  value={lowStockSettings.globalThreshold}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (Number.isFinite(val) && val >= MIN_LOW_STOCK_THRESHOLD) {
                      void updateLowStockSettings({
                        mode: 'global',
                        globalThreshold: clampLowStockThreshold(val),
                      });
                    }
                  }}
                  className="w-14 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-center font-mono tabular-nums font-extrabold text-[#14532D] focus:border-[#15803D] focus:outline-none"
                />
              </label>
              <span>
                {lang === 'bn'
                  ? 'জরুরি অগ্রাধিকার অনুযায়ী সাজানো হয়েছে।'
                  : 'Sorted by urgency (Out of Stock → Critical → Low).'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportReorderCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Download className="w-3.5 h-3.5 text-[#15803D]" />
                <span>{lang === 'bn' ? 'CSV' : 'CSV'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyReorderList}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'তালিকা কপি' : 'Copy List'}</span>
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'হোয়াটসঅ্যাপ রিস্টক অর্ডার' : 'WhatsApp Reorder'}</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {summary.items.map((item) => {
              const pct =
                item.threshold > 0
                  ? Math.min(100, Math.round((item.currentStock / item.threshold) * 100))
                  : 0;
              const badgeClasses =
                item.severity === 'out_of_stock'
                  ? 'bg-red-100 text-[#DC2626] border-red-200'
                  : item.severity === 'critical'
                    ? 'bg-rose-100 text-rose-800 border-rose-200'
                    : 'bg-amber-100 text-amber-900 border-amber-200';
              const barColor =
                item.severity === 'out_of_stock' || item.severity === 'critical'
                  ? 'bg-[#DC2626]'
                  : 'bg-amber-500';
              const severityLabel =
                item.severity === 'out_of_stock'
                  ? lang === 'bn'
                    ? 'স্টক শেষ'
                    : 'OUT OF STOCK'
                  : item.severity === 'critical'
                    ? lang === 'bn'
                      ? 'জরুরি'
                      : 'CRITICAL'
                    : lang === 'bn'
                      ? 'কম স্টক'
                      : 'LOW STOCK';

              return (
                <div
                  key={item.product.id}
                  data-testid={`pos-reorder-item-${item.product.id}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-slate-500">
                        {item.product.sku} · {item.product.unit}
                      </span>
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold ${badgeClasses}`}
                      >
                        {severityLabel}
                      </span>
                    </div>

                    <div className="mt-1 text-xs font-extrabold text-slate-900 line-clamp-1">
                      {lang === 'bn' ? item.product.nameBn : item.product.nameEn}
                    </div>

                    <div className="mt-2 space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="font-bold text-slate-800">
                          {lang === 'bn' ? 'বর্তমান:' : 'Stock:'} {item.currentStock}
                        </span>
                        <span className="text-slate-500">
                          {lang === 'bn' ? 'সর্বনিম্ন:' : 'Min:'} {item.threshold}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${Math.max(item.currentStock > 0 ? 8 : 0, pct)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2">
                    <div className="text-[11px] leading-tight">
                      <div className="font-bold text-[#14532D] font-mono tabular-nums">
                        {lang === 'bn' ? 'প্রস্তাবিত:' : 'Order:'} +{item.suggestedReorderQty}
                      </div>
                      <div className="text-slate-500 font-mono tabular-nums">
                        ≈ {formatINR(item.estimatedReorderCost)}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={restockingId === item.product.id}
                      onClick={() => handleQuickRestock(item)}
                      data-testid={`pos-quick-restock-${item.product.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#14532D] disabled:opacity-50 transition-colors shrink-0"
                    >
                      {restockingId === item.product.id ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <PackagePlus className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {lang === 'bn'
                          ? `+${item.suggestedReorderQty} রিস্টক`
                          : `Restock +${item.suggestedReorderQty}`}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
