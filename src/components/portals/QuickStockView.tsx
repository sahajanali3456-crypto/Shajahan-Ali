import React, { useMemo, useState } from 'react';
import { AlertTriangle, History, Minus, Plus, Search } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Product, StockActionType } from '../../types/store';
import {
  MAX_LOW_STOCK_THRESHOLD,
  MIN_LOW_STOCK_THRESHOLD,
  clampLowStockThreshold,
  classifyProductStockSeverity,
  computeLowStockSummary,
  resolveEffectiveThreshold,
} from '../../utils/lowStockLogic';
import {
  doesProductMatchCategory,
  resolveProductCategoryName,
  sortProductCategories,
} from '../../utils/categoryLogic';

export const QuickStockView: React.FC = () => {
  const {
    lang,
    products,
    productCategories,
    stockMovements,
    lowStockSettings,
    updateLowStockSettings,
    adjustProductStock,
    notify,
  } = useStore();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    product: Product;
    action: StockActionType;
    quantity: number;
    note: string;
  } | null>(null);

  const lowStockSummary = useMemo(
    () => computeLowStockSummary(products, lowStockSettings),
    [lowStockSettings, products]
  );

  const orderedCategories = useMemo(
    () => sortProductCategories(productCategories),
    [productCategories]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!doesProductMatchCategory(p, categoryFilter, productCategories)) return false;
      if (lowStockOnly) {
        const threshold = resolveEffectiveThreshold(p, lowStockSettings);
        if (classifyProductStockSeverity(p.stock, threshold) === null) return false;
      }
      if (!q) return true;
      return (
        p.nameEn.toLowerCase().includes(q) ||
        p.nameBn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, lowStockOnly, lowStockSettings, productCategories, products, search]);

  const handleConfirm = async () => {
    if (!confirmAction) return;
    await adjustProductStock(
      confirmAction.product.id,
      confirmAction.action,
      confirmAction.quantity,
      confirmAction.note
    );
    notify(
      `${confirmAction.action} ${confirmAction.quantity} × ${confirmAction.product.nameEn} logged`,
      confirmAction.action === 'DAMAGE' ? 'warning' : 'success'
    );
    setConfirmAction(null);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#14532D]">
              {lang === 'bn' ? 'মোবাইল কুইক স্টক শর্টকাট' : 'Mobile Quick Stock Shortcut'}
            </h2>
            <p className="text-xs text-slate-500">
              {lang === 'bn'
                ? 'এক ট্যাপে SELL, + ADD ও Damage আপডেট এবং লো-স্টক সতর্কতা সীমা নিয়ন্ত্রণ।'
                : 'One-tap SELL, + ADD, and Damage with configurable low-stock highlighting & audit log.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700">
              <span>{lang === 'bn' ? 'সীমা ≤' : 'Alert ≤'}</span>
              <input
                type="number"
                min={MIN_LOW_STOCK_THRESHOLD}
                max={MAX_LOW_STOCK_THRESHOLD}
                data-testid="quickstock-threshold-input"
                aria-label="Quick stock low-stock alert threshold"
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
                className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-mono tabular-nums text-xs font-extrabold text-[#14532D] focus:border-[#15803D] focus:outline-none"
              />
            </label>

            <button
              type="button"
              data-testid="quickstock-lowstock-filter-btn"
              aria-pressed={lowStockOnly}
              onClick={() => setLowStockOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold border transition-colors whitespace-nowrap ${
                lowStockOnly
                  ? 'bg-[#DC2626] border-[#DC2626] text-white'
                  : lowStockSummary.totalCount > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? `লো-স্টক (${lowStockSummary.totalCount})`
                  : `Low Stock (${lowStockSummary.totalCount})`}
              </span>
            </button>

            <select
              data-testid="quickstock-category-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter quick stock by category"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#15803D] focus:outline-none max-w-[200px]"
            >
              <option value="All">
                {lang === 'bn' ? 'সব ক্যাটাগরি' : 'All Categories'}
              </option>
              {orderedCategories.map((c) => (
                <option key={c.id} value={c.nameEn}>
                  {lang === 'bn' ? c.nameBn : c.nameEn}
                </option>
              ))}
            </select>

            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={lang === 'bn' ? 'পণ্য বা SKU খুঁজুন...' : 'Search item or SKU...'}
                aria-label="Search quick stock items"
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-8 text-center text-xs text-slate-600">
            {lowStockOnly
              ? lang === 'bn'
                ? 'বর্তমান সীমার নিচে কোনো পণ্য নেই।'
                : 'No products are currently below the configured low-stock threshold.'
              : lang === 'bn'
                ? 'কোনো পণ্য পাওয়া যায়নি।'
                : 'No matching products found.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="quickstock-product-grid">
            {filtered.map((product) => {
              const effectiveThreshold = resolveEffectiveThreshold(product, lowStockSettings);
              const severity = classifyProductStockSeverity(product.stock, effectiveThreshold);
              const isLow = severity !== null;
              const cardStyle =
                severity === 'out_of_stock'
                  ? 'border-red-300 bg-red-50/70'
                  : severity === 'critical'
                    ? 'border-rose-300 bg-rose-50/60'
                    : severity === 'low'
                      ? 'border-amber-300 bg-amber-50/65'
                      : 'border-slate-200 bg-slate-50/50';
              const statusLabel =
                severity === 'out_of_stock'
                  ? lang === 'bn'
                    ? 'স্টক শেষ'
                    : 'OUT OF STOCK'
                  : severity === 'critical'
                    ? lang === 'bn'
                      ? 'জরুরি কম'
                      : 'CRITICAL'
                    : severity === 'low'
                      ? lang === 'bn'
                        ? 'কম স্টক'
                        : 'LOW STOCK'
                      : lang === 'bn'
                        ? 'স্টক ভালো'
                        : 'IN STOCK';
              const qtyColor =
                severity === 'out_of_stock' || severity === 'critical'
                  ? 'text-[#DC2626]'
                  : severity === 'low'
                    ? 'text-amber-800'
                    : 'text-[#15803D]';

              return (
                <div
                  key={product.id}
                  data-testid={`quickstock-card-${product.id}`}
                  data-low-stock-severity={severity ?? 'healthy'}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${cardStyle}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {lang === 'bn' ? product.nameBn : product.nameEn}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {resolveProductCategoryName(product, productCategories)}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {product.sku} · {product.unit} · Min ≤ {effectiveThreshold}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`text-xl font-extrabold font-mono tabular-nums ${qtyColor}`}>
                        {product.stock}
                      </div>
                      <div
                        className={`text-[10px] font-extrabold ${
                          isLow ? qtyColor : 'text-slate-500'
                        }`}
                      >
                        {statusLabel}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() =>
                        setConfirmAction({
                          product,
                          action: 'SELL',
                          quantity: 1,
                          note: 'Counter quick sale',
                        })
                      }
                      className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-2 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-40"
                    >
                      <Minus className="w-3.5 h-3.5" />
                      <span>SELL</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          product,
                          action: 'ADD',
                          quantity: 5,
                          note: 'Quick stock restock',
                        })
                      }
                      className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl bg-[#15803D] px-2 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ ADD</span>
                    </button>

                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() =>
                        setConfirmAction({
                          product,
                          action: 'DAMAGE',
                          quantity: 1,
                          note: 'Damaged / expired pack',
                        })
                      }
                      className="min-h-[44px] inline-flex items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2 py-2 text-xs font-bold text-[#DC2626] hover:bg-red-100 disabled:opacity-40"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Damage</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Stock History Audit Log */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <History className="w-4 h-4 text-[#15803D]" />
          <span>Stock History Audit Log ({stockMovements.length})</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 text-left font-medium">Time</th>
                <th className="py-2 text-left font-medium">Product</th>
                <th className="py-2 text-left font-medium">Action</th>
                <th className="py-2 text-right font-medium">Qty</th>
                <th className="py-2 text-right font-medium">Stock Change</th>
                <th className="py-2 text-left pl-4 font-medium">Note / Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stockMovements.slice(0, 20).map((mov) => (
                <tr key={mov.id} className="hover:bg-slate-50">
                  <td className="py-2.5 font-mono text-slate-500 whitespace-nowrap">
                    {new Date(mov.createdAt).toLocaleTimeString()}
                  </td>
                  <td className="py-2.5 font-semibold text-slate-900">{mov.productName}</td>
                  <td className="py-2.5 font-mono font-bold">
                    <span
                      className={
                        mov.action === 'ADD'
                          ? 'text-[#15803D]'
                          : mov.action === 'DAMAGE'
                            ? 'text-[#DC2626]'
                            : 'text-[#EA580C]'
                      }
                    >
                      {mov.action}
                    </span>
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums font-bold">
                    {mov.action === 'ADD' ? `+${mov.quantity}` : `-${mov.quantity}`}
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {mov.previousStock} → {mov.newStock}
                  </td>
                  <td className="py-2.5 pl-4 text-slate-600">
                    {mov.note} · <span className="text-slate-400">{mov.actor}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Confirmation Dialog */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm stock update"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-extrabold text-slate-900">
              Confirm Stock {confirmAction.action}
            </h3>
            <p className="text-xs text-slate-600">
              Product: <strong className="text-slate-900">{confirmAction.product.nameEn}</strong>{' '}
              (Current stock: {confirmAction.product.stock})
            </p>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700">
                Quantity
                <input
                  type="number"
                  min={1}
                  max={confirmAction.action === 'ADD' ? 500 : confirmAction.product.stock}
                  value={confirmAction.quantity}
                  onChange={(e) =>
                    setConfirmAction({
                      ...confirmAction,
                      quantity: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Audit Note
                <input
                  type="text"
                  value={confirmAction.note}
                  onChange={(e) =>
                    setConfirmAction({ ...confirmAction, note: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className={`flex-1 rounded-xl py-2.5 text-xs font-bold text-white ${
                  confirmAction.action === 'DAMAGE'
                    ? 'bg-[#DC2626] hover:bg-red-700'
                    : 'bg-[#15803D] hover:bg-[#14532D]'
                }`}
              >
                Confirm {confirmAction.action}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
