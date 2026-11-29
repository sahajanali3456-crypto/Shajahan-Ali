import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  MessageCircle,
  Minus,
  PackagePlus,
  Plus,
  Printer,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  LOW_STOCK_THRESHOLD_PRESETS,
  LowStockAlertItem,
  LowStockSeverity,
  MAX_LOW_STOCK_THRESHOLD,
  MIN_LOW_STOCK_THRESHOLD,
  buildReorderWhatsAppMessage,
  buildReorderWhatsAppUrl,
  buildRestockListCsv,
  clampLowStockThreshold,
  computeLowStockSummary,
  resolveRestockQuantity,
} from '../../utils/lowStockLogic';
import { doesProductMatchCategory, sortProductCategories } from '../../utils/categoryLogic';
import { formatINR } from '../../utils/storeLogic';

function downloadCsvFile(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const LowStockRestockPanel: React.FC = () => {
  const {
    lang,
    products,
    productCategories,
    lowStockSettings,
    updateLowStockSettings,
    applyGlobalThresholdToAllProducts,
    adjustProductStock,
    saveProduct,
    notify,
  } = useStore();

  const [thresholdDraft, setThresholdDraft] = useState<string>(
    String(lowStockSettings.globalThreshold)
  );
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState<'all' | LowStockSeverity>('all');
  const [customQtyById, setCustomQtyById] = useState<Record<string, number>>({});
  const [deselectedIds, setDeselectedIds] = useState<Record<string, boolean>>({});
  const [restockingId, setRestockingId] = useState<string | null>(null);
  const [bulkRestocking, setBulkRestocking] = useState(false);
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const [applyingAll, setApplyingAll] = useState(false);

  useEffect(() => {
    setThresholdDraft(String(lowStockSettings.globalThreshold));
  }, [lowStockSettings.globalThreshold]);

  const summary = useMemo(
    () => computeLowStockSummary(products, lowStockSettings),
    [lowStockSettings, products]
  );

  const orderedCategories = useMemo(
    () => sortProductCategories(productCategories),
    [productCategories]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summary.items.filter((item) => {
      if (!doesProductMatchCategory(item.product, categoryFilter, productCategories)) {
        return false;
      }
      if (severityFilter !== 'all' && item.severity !== severityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.product.nameEn.toLowerCase().includes(q) ||
        item.product.nameBn.toLowerCase().includes(q) ||
        item.product.sku.toLowerCase().includes(q) ||
        item.product.brand.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, productCategories, search, severityFilter, summary.items]);

  const selectedItems = useMemo(
    () => filteredItems.filter((item) => !deselectedIds[item.product.id]),
    [deselectedIds, filteredItems]
  );

  const activeListTotals = useMemo(() => {
    const list = selectedItems.length > 0 ? selectedItems : filteredItems;
    let totalUnits = 0;
    let totalCost = 0;
    for (const item of list) {
      const qty = resolveRestockQuantity(item, customQtyById);
      totalUnits += qty;
      totalCost += qty * Math.max(0, Number(item.product.purchaseCost) || 0);
    }
    return {
      itemCount: list.length,
      totalUnits,
      totalCost: Number(totalCost.toFixed(2)),
    };
  }, [customQtyById, filteredItems, selectedItems]);

  const allFilteredSelected =
    filteredItems.length > 0 && selectedItems.length === filteredItems.length;

  const commitGlobalThreshold = (nextVal: number) => {
    const clamped = clampLowStockThreshold(nextVal, lowStockSettings.globalThreshold);
    setThresholdDraft(String(clamped));
    if (clamped !== lowStockSettings.globalThreshold || lowStockSettings.mode !== 'global') {
      void updateLowStockSettings({ mode: 'global', globalThreshold: clamped });
    }
  };

  const handleThresholdInputChange = (raw: string) => {
    setThresholdDraft(raw);
    const parsed = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(parsed) && parsed >= MIN_LOW_STOCK_THRESHOLD) {
      const clamped = clampLowStockThreshold(parsed);
      void updateLowStockSettings({ mode: 'global', globalThreshold: clamped });
    }
  };

  const handleToggleSelectAll = () => {
    if (allFilteredSelected) {
      const next: Record<string, boolean> = { ...deselectedIds };
      for (const item of filteredItems) next[item.product.id] = true;
      setDeselectedIds(next);
    } else {
      const next: Record<string, boolean> = { ...deselectedIds };
      for (const item of filteredItems) delete next[item.product.id];
      setDeselectedIds(next);
    }
  };

  const handleToggleItem = (productId: string) => {
    setDeselectedIds((prev) => {
      const next = { ...prev };
      if (next[productId]) {
        delete next[productId];
      } else {
        next[productId] = true;
      }
      return next;
    });
  };

  const handleQuickRestock = async (item: LowStockAlertItem) => {
    if (restockingId || bulkRestocking) return;
    const qty = resolveRestockQuantity(item, customQtyById);
    setRestockingId(item.product.id);
    try {
      await adjustProductStock(
        item.product.id,
        'ADD',
        qty,
        `Manager Restock List (+${qty})`
      );
      const name = lang === 'bn' ? item.product.nameBn : item.product.nameEn;
      notify(
        lang === 'bn'
          ? `${name}: +${qty} স্টক যোগ হয়েছে`
          : `Restocked ${name} (+${qty} units)`,
        'success'
      );
    } finally {
      setRestockingId(null);
    }
  };

  const handleBulkRestock = async () => {
    if (selectedItems.length === 0 || bulkRestocking) return;
    setBulkRestocking(true);
    try {
      for (const item of selectedItems) {
        const qty = resolveRestockQuantity(item, customQtyById);
        await adjustProductStock(
          item.product.id,
          'ADD',
          qty,
          `Bulk Restock List (+${qty})`
        );
      }
      notify(
        lang === 'bn'
          ? `${selectedItems.length}টি পণ্য সফলভাবে রিস্টক করা হয়েছে`
          : `Restocked ${selectedItems.length} selected product(s)`,
        'success'
      );
      setConfirmBulkOpen(false);
    } finally {
      setBulkRestocking(false);
    }
  };

  const handleApplyToAllProducts = async () => {
    if (applyingAll) return;
    setApplyingAll(true);
    try {
      await applyGlobalThresholdToAllProducts(lowStockSettings.globalThreshold);
    } finally {
      setApplyingAll(false);
    }
  };

  const exportTargetItems = selectedItems.length > 0 ? selectedItems : filteredItems;

  const handleExportCsv = () => {
    if (exportTargetItems.length === 0) return;
    const todayStr = new Date().toISOString().slice(0, 10);
    const csv = buildRestockListCsv(exportTargetItems, customQtyById);
    downloadCsvFile(`shajahan-restock-list-${todayStr}.csv`, csv);
    notify(
      lang === 'bn'
        ? `রিস্টক তালিকা CSV ডাউনলোড হয়েছে (${exportTargetItems.length}টি পণ্য)`
        : `Restocking list CSV exported (${exportTargetItems.length} items)`,
      'success'
    );
  };

  const handleCopyList = async () => {
    if (exportTargetItems.length === 0) return;
    const message = buildReorderWhatsAppMessage(exportTargetItems, lang, customQtyById);
    try {
      await navigator.clipboard.writeText(message);
      notify(
        lang === 'bn'
          ? 'রিস্টক তালিকা ক্লিপবোর্ডে কপি হয়েছে'
          : 'Restocking list copied to clipboard',
        'success'
      );
    } catch {
      notify(
        lang === 'bn'
          ? 'কপি করা যায়নি — CSV বা হোয়াটসঅ্যাপ ব্যবহার করুন'
          : 'Clipboard unavailable — use CSV export or WhatsApp share',
        'warning'
      );
    }
  };

  const handlePrintSheet = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const whatsappUrl = useMemo(
    () =>
      exportTargetItems.length > 0
        ? buildReorderWhatsAppUrl(exportTargetItems, lang, undefined, customQtyById)
        : '',
    [customQtyById, exportTargetItems, lang]
  );

  return (
    <section
      aria-label={lang === 'bn' ? 'লো-স্টক সতর্কতা ও রিস্টক তালিকা' : 'Low-Stock Alerts & Restocking List'}
      data-testid="lowstock-restock-panel"
      className="space-y-5"
    >
      {/* Configurable Threshold Toolbar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#15803D] shrink-0" />
              <h2 className="text-lg font-extrabold text-[#14532D] tracking-tight">
                {lang === 'bn'
                  ? 'লো-স্টক সতর্কতা ও রিস্টক তালিকা'
                  : 'Low-Stock Alerts & Restocking List'}
              </h2>
            </div>
            <p className="text-xs text-slate-600 max-w-2xl">
              {lang === 'bn'
                ? 'নির্ধারিত স্টক সীমার নিচে থাকা পণ্যগুলো স্বয়ংক্রিয়ভাবে হাইলাইট হবে যাতে দ্রুত সাপ্লায়ারের জন্য রিস্টক তালিকা তৈরি করা যায়।'
                : 'Highlight products at or below your configured quantity threshold, customize restock quantities, and export supplier restocking lists.'}
            </p>
          </div>

          {/* Threshold Mode Segmented Control */}
          <div
            role="group"
            aria-label={lang === 'bn' ? 'থ্রেশহোল্ড মোড' : 'Threshold Mode'}
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 shrink-0"
          >
            <button
              type="button"
              data-testid="lowstock-mode-global"
              onClick={() => void updateLowStockSettings({ mode: 'global' })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                lowStockSettings.mode === 'global'
                  ? 'bg-white text-[#14532D] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'bn' ? 'বৈশ্বিক সীমা' : 'Global Threshold'}
            </button>
            <button
              type="button"
              data-testid="lowstock-mode-per-product"
              onClick={() => void updateLowStockSettings({ mode: 'per_product' })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                lowStockSettings.mode === 'per_product'
                  ? 'bg-white text-[#14532D] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'bn' ? 'পণ্যভিত্তিক সীমা' : 'Per-Product Limits'}
            </button>
          </div>
        </div>

        {/* Threshold Numeric Stepper + Quick Presets */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="portal-lowstock-threshold-input"
              className="text-xs font-bold text-slate-800 whitespace-nowrap"
            >
              {lowStockSettings.mode === 'global'
                ? lang === 'bn'
                  ? 'সতর্কতা সীমা (স্টক ≤):'
                  : 'Alert Threshold (Qty ≤):'
                : lang === 'bn'
                  ? 'ডিফল্ট ফলব্যাক সীমা:'
                  : 'Default Fallback Limit:'}
            </label>

            <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white overflow-hidden">
              <button
                type="button"
                data-testid="lowstock-threshold-dec"
                aria-label={lang === 'bn' ? 'সীমা কমান' : 'Decrease threshold'}
                onClick={() => commitGlobalThreshold(lowStockSettings.globalThreshold - 1)}
                disabled={lowStockSettings.globalThreshold <= MIN_LOW_STOCK_THRESHOLD}
                className="w-9 h-9 inline-flex items-center justify-center text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                id="portal-lowstock-threshold-input"
                data-testid="lowstock-threshold-input"
                type="number"
                min={MIN_LOW_STOCK_THRESHOLD}
                max={MAX_LOW_STOCK_THRESHOLD}
                value={thresholdDraft}
                onChange={(e) => handleThresholdInputChange(e.target.value)}
                onBlur={() => commitGlobalThreshold(Number(thresholdDraft))}
                className="w-16 h-9 text-center font-mono tabular-nums text-sm font-extrabold text-[#14532D] border-x border-slate-200 focus:outline-none focus:bg-[#F0FDF4]"
              />
              <button
                type="button"
                data-testid="lowstock-threshold-inc"
                aria-label={lang === 'bn' ? 'সীমা বাড়ান' : 'Increase threshold'}
                onClick={() => commitGlobalThreshold(lowStockSettings.globalThreshold + 1)}
                disabled={lowStockSettings.globalThreshold >= MAX_LOW_STOCK_THRESHOLD}
                className="w-9 h-9 inline-flex items-center justify-center text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quick threshold presets">
              {LOW_STOCK_THRESHOLD_PRESETS.map((preset) => {
                const active =
                  lowStockSettings.mode === 'global' &&
                  lowStockSettings.globalThreshold === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    data-testid={`lowstock-preset-${preset}`}
                    onClick={() => commitGlobalThreshold(preset)}
                    className={`px-2.5 py-1.5 rounded-lg font-mono tabular-nums text-xs font-bold border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#15803D] border-[#15803D] text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300 hover:text-[#14532D]'
                    }`}
                  >
                    ≤ {preset}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            data-testid="lowstock-apply-all-btn"
            disabled={applyingAll}
            onClick={() => void handleApplyToAllProducts()}
            className="rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {applyingAll
              ? lang === 'bn'
                ? 'আপডেট হচ্ছে...'
                : 'Applying...'
              : lang === 'bn'
                ? `সব পণ্যে সীমা (${lowStockSettings.globalThreshold}) সেভ করুন`
                : `Save ${lowStockSettings.globalThreshold} to All Products`}
          </button>
        </div>
      </div>

      {/* 4-Column KPI Summary Strip (Single Elevation, Tabular Figures) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          data-testid="lowstock-kpi-count"
          className="rounded-xl bg-white border border-slate-200 p-4"
        >
          <div className="text-xs text-slate-500">
            {lang === 'bn' ? 'লো-স্টক পণ্য' : 'Low-Stock Items'}
          </div>
          <div
            className={`mt-1 text-2xl font-extrabold font-mono tabular-nums ${
              summary.totalCount > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'
            }`}
          >
            {summary.totalCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            {lowStockSettings.mode === 'global'
              ? lang === 'bn'
                ? `সীমা ≤ ${lowStockSettings.globalThreshold} ইউনিট`
                : `Threshold ≤ ${lowStockSettings.globalThreshold} units`
              : lang === 'bn'
                ? 'প্রতিটি পণ্যের নিজস্ব সীমা'
                : 'Using per-product limits'}
          </div>
        </div>

        <div
          data-testid="lowstock-kpi-oos"
          className="rounded-xl bg-white border border-slate-200 p-4"
        >
          <div className="text-xs text-slate-500">
            {lang === 'bn' ? 'স্টক শেষ / জরুরি' : 'Out of Stock / Critical'}
          </div>
          <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-slate-900">
            <span className={summary.outOfStockCount > 0 ? 'text-[#DC2626]' : ''}>
              {summary.outOfStockCount}
            </span>
            <span className="text-slate-300 mx-1">/</span>
            <span className={summary.criticalCount > 0 ? 'text-rose-700' : ''}>
              {summary.criticalCount}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {lang === 'bn'
              ? `সাধারণ কম স্টক: ${summary.lowCount}`
              : `Standard low stock: ${summary.lowCount}`}
          </div>
        </div>

        <div
          data-testid="lowstock-kpi-units"
          className="rounded-xl bg-white border border-slate-200 p-4"
        >
          <div className="text-xs text-slate-500">
            {lang === 'bn' ? 'রিস্টক তালিকায় ইউনিট' : 'Restock List Units'}
          </div>
          <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#14532D]">
            +{activeListTotals.totalUnits}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
            {lang === 'bn'
              ? `${activeListTotals.itemCount}টি পণ্য নির্বাচিত`
              : `${activeListTotals.itemCount} item(s) in list`}
          </div>
        </div>

        <div
          data-testid="lowstock-kpi-cost"
          className="rounded-xl bg-white border border-slate-200 p-4"
        >
          <div className="text-xs text-slate-500">
            {lang === 'bn' ? 'আনুমানিক ক্রয় খরচ' : 'Est. Restock Budget'}
          </div>
          <div className="mt-1 text-2xl font-extrabold font-mono tabular-nums text-[#15803D]">
            {formatINR(activeListTotals.totalCost)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {lang === 'bn' ? 'পাইকারি ক্রয়মূল্য অনুযায়ী' : 'Based on unit purchase cost'}
          </div>
        </div>
      </div>

      {/* Filter, Export & Restocking Table Container */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        {/* Table Toolbar: Search + Severity Filter + Export Actions */}
        <div className="p-4 border-b border-slate-200 space-y-3 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    lang === 'bn' ? 'পণ্য বা SKU খুঁজুন...' : 'Search item or SKU...'
                  }
                  aria-label="Search low-stock products"
                  className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter restock list by category"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#15803D] focus:outline-none"
              >
                <option value="All">
                  {lang === 'bn' ? 'সব পণ্য' : 'All Products'}
                </option>
                {orderedCategories.map((c) => (
                  <option key={c.id} value={c.nameEn}>
                    {lang === 'bn' ? c.nameBn : c.nameEn}
                  </option>
                ))}
              </select>
            </div>

            {/* Export & Restock Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="restock-export-csv-btn"
                disabled={exportTargetItems.length === 0}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-45 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#15803D]" />
                <span>{lang === 'bn' ? 'CSV ডাউনলোড' : 'Export CSV'}</span>
              </button>

              <button
                type="button"
                data-testid="restock-copy-btn"
                disabled={exportTargetItems.length === 0}
                onClick={() => void handleCopyList()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-45 transition-colors whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5 text-slate-600" />
                <span>{lang === 'bn' ? 'তালিকা কপি' : 'Copy List'}</span>
              </button>

              <button
                type="button"
                data-testid="restock-print-btn"
                disabled={exportTargetItems.length === 0}
                onClick={handlePrintSheet}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-45 transition-colors whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                <span>{lang === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
              </button>

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="restock-whatsapp-btn"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'হোয়াটসঅ্যাপ অর্ডার' : 'WhatsApp Order'}</span>
                </a>
              )}
            </div>
          </div>

          {/* Severity Segmented Filter + Bulk Restock Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100">
              {(
                [
                  { id: 'all', labelEn: `All Low (${summary.totalCount})`, labelBn: `সব (${summary.totalCount})` },
                  { id: 'out_of_stock', labelEn: `Out of Stock (${summary.outOfStockCount})`, labelBn: `স্টক শেষ (${summary.outOfStockCount})` },
                  { id: 'critical', labelEn: `Critical (${summary.criticalCount})`, labelBn: `জরুরি (${summary.criticalCount})` },
                  { id: 'low', labelEn: `Low Stock (${summary.lowCount})`, labelBn: `কম স্টক (${summary.lowCount})` },
                ] as { id: 'all' | LowStockSeverity; labelEn: string; labelBn: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`lowstock-filter-${opt.id}`}
                  onClick={() => setSeverityFilter(opt.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    severityFilter === opt.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang === 'bn' ? opt.labelBn : opt.labelEn}
                </button>
              ))}
            </div>

            {selectedItems.length > 0 && (
              <div className="flex items-center gap-2">
                {confirmBulkOpen ? (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-[#F0FDF4] px-3 py-1.5 text-xs">
                    <span className="font-bold text-[#14532D]">
                      {lang === 'bn'
                        ? `${selectedItems.length}টি পণ্য (+${activeListTotals.totalUnits} ইউনিট) যোগ করবেন?`
                        : `Add stock for ${selectedItems.length} items (+${activeListTotals.totalUnits} units)?`}
                    </span>
                    <button
                      type="button"
                      disabled={bulkRestocking}
                      data-testid="restock-bulk-confirm-btn"
                      onClick={() => void handleBulkRestock()}
                      className="rounded-lg bg-[#15803D] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-50"
                    >
                      {bulkRestocking ? '...' : lang === 'bn' ? 'নিশ্চিত' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmBulkOpen(false)}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
                    >
                      {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="restock-bulk-btn"
                    onClick={() => setConfirmBulkOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <PackagePlus className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'bn'
                        ? `নির্বাচিত রিস্টক করুন (${selectedItems.length})`
                        : `Restock Selected (${selectedItems.length})`}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Restocking Data Table */}
        {filteredItems.length === 0 ? (
          <div
            data-testid="lowstock-empty-state"
            className="p-10 text-center space-y-2.5"
          >
            <CheckCircle2 className="w-8 h-8 text-[#15803D] mx-auto" />
            <div className="text-sm font-extrabold text-slate-900">
              {summary.totalCount === 0
                ? lang === 'bn'
                  ? `সব পণ্যের স্টক সীমার (${lowStockSettings.globalThreshold}) উপরে আছে`
                  : `All products are above your threshold (${
                      lowStockSettings.mode === 'global'
                        ? `≤ ${lowStockSettings.globalThreshold}`
                        : 'per-product limits'
                    })`
                : lang === 'bn'
                  ? 'এই ফিল্টারে কোনো লো-স্টক পণ্য নেই'
                  : 'No low-stock products match this filter'}
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {summary.totalCount === 0
                ? lang === 'bn'
                  ? 'আগাম রিস্টক পরিকল্পনা করতে উপরের সতর্কতা সীমা বাড়িয়ে পরীক্ষা করুন।'
                  : 'Raise the threshold above to preview items approaching restock levels.'
                : lang === 'bn'
                  ? 'অন্য ক্যাটাগরি বা সব লো-স্টক ফিল্টার নির্বাচন করুন।'
                  : 'Clear the search or switch back to All Low to inspect the full restocking list.'}
            </p>
            {summary.totalCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('All');
                  setSeverityFilter('all');
                }}
                className="inline-flex items-center rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
              >
                {lang === 'bn' ? 'ফিল্টার রিসেট করুন' : 'Reset Filters'}
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs" data-testid="lowstock-restock-table">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                  <th className="py-2.5 pl-4 pr-2 text-left w-10 no-print">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={handleToggleSelectAll}
                      aria-label={lang === 'bn' ? 'সব নির্বাচন করুন' : 'Select all low-stock items'}
                      className="rounded border-slate-300 text-[#15803D] focus:ring-[#15803D]"
                    />
                  </th>
                  <th className="py-2.5 px-2 text-left font-semibold">
                    {lang === 'bn' ? 'পণ্য ও ক্যাটাগরি' : 'Product'}
                  </th>
                  <th className="py-2.5 px-2 text-left font-semibold">
                    {lang === 'bn' ? 'অবস্থা' : 'Alert Status'}
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold">
                    {lang === 'bn' ? 'বর্তমান স্টক' : 'Stock'}
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold">
                    {lang === 'bn' ? 'সীমা' : 'Threshold'}
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold">
                    {lang === 'bn' ? 'রিস্টক পরিমাণ' : 'Restock Qty'}
                  </th>
                  <th className="py-2.5 px-2 text-right font-semibold">
                    {lang === 'bn' ? 'আনুমানিক খরচ' : 'Est. Cost'}
                  </th>
                  <th className="py-2.5 pl-2 pr-4 text-right font-semibold no-print">
                    {lang === 'bn' ? 'দ্রুত অ্যাকশন' : 'Action'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {filteredItems.map((item) => {
                  const isChecked = !deselectedIds[item.product.id];
                  const restockQty = resolveRestockQuantity(item, customQtyById);
                  const rowEstCost = Number(
                    (restockQty * Math.max(0, Number(item.product.purchaseCost) || 0)).toFixed(2)
                  );

                  const rowTint =
                    item.severity === 'out_of_stock'
                      ? 'bg-red-50/75 hover:bg-red-50'
                      : item.severity === 'critical'
                        ? 'bg-rose-50/50 hover:bg-rose-50/80'
                        : 'bg-amber-50/55 hover:bg-amber-50/85';

                  const statusText =
                    item.severity === 'out_of_stock'
                      ? lang === 'bn'
                        ? 'স্টক শেষ'
                        : 'Out of Stock'
                      : item.severity === 'critical'
                        ? lang === 'bn'
                          ? 'জরুরি কম'
                          : 'Critical'
                        : lang === 'bn'
                          ? 'কম স্টক'
                          : 'Low Stock';

                  const statusColor =
                    item.severity === 'out_of_stock'
                      ? 'text-[#DC2626]'
                      : item.severity === 'critical'
                        ? 'text-rose-700'
                        : 'text-amber-800';

                  return (
                    <tr
                      key={item.product.id}
                      data-testid={`lowstock-row-${item.product.id}`}
                      data-severity={item.severity}
                      className={`transition-colors ${rowTint}`}
                    >
                      <td className="py-3 pl-4 pr-2 align-middle no-print">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleItem(item.product.id)}
                          aria-label={`Include ${item.product.nameEn} in restocking list`}
                          className="rounded border-slate-300 text-[#15803D] focus:ring-[#15803D]"
                        />
                      </td>

                      <td className="py-3 px-2 align-middle">
                        <div className="font-bold text-slate-900">
                          {lang === 'bn' ? item.product.nameBn : item.product.nameEn}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          <span className="font-mono">{item.product.sku}</span>
                          {' · '}
                          <span>{item.product.category}</span>
                          {' · '}
                          <span>{item.product.unit}</span>
                        </div>
                      </td>

                      <td className="py-3 px-2 align-middle whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 font-extrabold ${statusColor}`}>
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{statusText}</span>
                        </span>
                      </td>

                      <td className="py-3 px-2 text-right align-middle font-mono tabular-nums font-extrabold">
                        <span className={statusColor}>{item.currentStock}</span>
                      </td>

                      <td className="py-3 px-2 text-right align-middle font-mono tabular-nums">
                        {lowStockSettings.mode === 'per_product' ? (
                          <input
                            type="number"
                            min={1}
                            max={MAX_LOW_STOCK_THRESHOLD}
                            defaultValue={item.product.lowStockThreshold}
                            aria-label={`Threshold for ${item.product.nameEn}`}
                            onBlur={(e) => {
                              const nextVal = clampLowStockThreshold(
                                e.target.value,
                                item.product.lowStockThreshold
                              );
                              if (nextVal !== item.product.lowStockThreshold) {
                                void saveProduct({
                                  ...item.product,
                                  lowStockThreshold: nextVal,
                                });
                              }
                            }}
                            className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-right font-mono tabular-nums font-bold text-slate-800 focus:border-[#15803D] focus:outline-none"
                          />
                        ) : (
                          <span className="text-slate-600 font-semibold">≤ {item.threshold}</span>
                        )}
                      </td>

                      <td className="py-3 px-2 text-right align-middle">
                        <input
                          type="number"
                          min={1}
                          max={5000}
                          data-testid={`restock-qty-${item.product.id}`}
                          aria-label={`Restock quantity for ${item.product.nameEn}`}
                          value={restockQty}
                          onChange={(e) => {
                            const val = Math.max(1, Math.floor(Number(e.target.value) || 1));
                            setCustomQtyById((prev) => ({ ...prev, [item.product.id]: val }));
                          }}
                          className="w-20 rounded-lg border border-emerald-300 bg-white px-2 py-1 text-right font-mono tabular-nums font-extrabold text-[#14532D] focus:border-[#15803D] focus:outline-none"
                        />
                      </td>

                      <td className="py-3 px-2 text-right align-middle font-mono tabular-nums font-bold text-slate-800 whitespace-nowrap">
                        {formatINR(rowEstCost)}
                      </td>

                      <td className="py-3 pl-2 pr-4 text-right align-middle whitespace-nowrap no-print">
                        <button
                          type="button"
                          disabled={restockingId === item.product.id || bulkRestocking}
                          data-testid={`restock-now-${item.product.id}`}
                          onClick={() => void handleQuickRestock(item)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#14532D] disabled:opacity-50 transition-colors"
                        >
                          {restockingId === item.product.id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <PackagePlus className="w-3.5 h-3.5" />
                          )}
                          <span>+{restockQty}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
