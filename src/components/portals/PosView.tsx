import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  CheckCircle2,
  Minus,
  Plus,
  Printer,
  QrCode,
  Receipt,
  ScanBarcode,
  Search,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PosBill, PosBillItem, PosPaymentMethod, Product } from '../../types/store';
import { evaluatePosScanResult, formatINR } from '../../utils/storeLogic';
import {
  calculateSplitPaymentAmounts,
  formatPosPaymentLabel,
  resolvePosBillPaymentAmounts,
  roundCurrency,
  validateSplitPayment,
} from '../../utils/posAnalyticsLogic';
import {
  classifyProductStockSeverity,
  resolveEffectiveThreshold,
} from '../../utils/lowStockLogic';
import {
  countProductsByCategory,
  doesProductMatchCategory,
  getActiveProductCategories,
} from '../../utils/categoryLogic';
import { UpiQrCard } from '../shared/UpiQrCard';
import { CategoryFilterBar } from '../shared/CategoryFilterBar';
import { ReceiptModal, ReceiptPayload } from '../shared/ReceiptModal';
import { BarcodeScannerModal, ScanFeedback } from './BarcodeScannerModal';
import { PosLowStockMonitor } from './PosLowStockMonitor';
import { PosSalesDashboard } from './PosSalesDashboard';

const MemoPosSalesDashboard = React.memo(PosSalesDashboard);

export const PosView: React.FC = () => {
  const {
    lang,
    products,
    productCategories,
    orders,
    posBills,
    createPosBill,
    notify,
    isOnline,
    isRealtimeOrdersConnected,
    isRealtimeInventoryConnected,
    lowStockSettings,
    pendingPosProductId,
    clearPendingPosProduct,
  } = useStore();
  const searchRef = useRef<HTMLInputElement>(null);
  const billCounterRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [reorderOnly, setReorderOnly] = useState(false);
  const [billItems, setBillItems] = useState<PosBillItem[]>([]);
  const [discount, setDiscount] = useState<number>(0);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>('UPI');
  const [splitCashInput, setSplitCashInput] = useState<string>('');
  const [splitUpiInput, setSplitUpiInput] = useState<string>('');
  const [splitLastEdited, setSplitLastEdited] = useState<'cash' | 'upi'>('cash');
  const [mobilePane, setMobilePane] = useState<'items' | 'bill' | 'history' | 'analytics'>('items');
  const [activeReceipt, setActiveReceipt] = useState<ReceiptPayload | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [lastScannedNote, setLastScannedNote] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [quickAddToast, setQuickAddToast] = useState<{
    id: number;
    message: string;
    isLimit?: boolean;
  } | null>(null);

  const billItemsRef = useRef<PosBillItem[]>(billItems);
  billItemsRef.current = billItems;

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const activeCategories = useMemo(
    () => getActiveProductCategories(productCategories),
    [productCategories]
  );

  const categoryCounts = useMemo(
    () => countProductsByCategory(products, productCategories),
    [productCategories, products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!doesProductMatchCategory(p, category, productCategories)) return false;
      if (
        reorderOnly &&
        classifyProductStockSeverity(p.stock, resolveEffectiveThreshold(p, lowStockSettings)) === null
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.nameEn.toLowerCase().includes(q) ||
        p.nameBn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
      );
    });
  }, [category, lowStockSettings, productCategories, products, reorderOnly, search]);

  const subtotal = useMemo(
    () => billItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
    [billItems]
  );
  const totalBillUnits = useMemo(
    () => billItems.reduce((sum, i) => sum + i.quantity, 0),
    [billItems]
  );
  const billQtyByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of billItems) {
      map.set(item.productId, item.quantity);
    }
    return map;
  }, [billItems]);
  const safeDiscount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const total = Number((subtotal - safeDiscount).toFixed(2));
  const nextBillNo = `SMS-${9001 + posBills.length}`;

  // Keep linked CASH + UPI split inputs synchronized whenever Grand Total changes or CASH_UPI is selected
  useEffect(() => {
    if (paymentMethod !== 'CASH_UPI') return;
    if (total <= 0) {
      setSplitCashInput('');
      setSplitUpiInput('');
      return;
    }
    if (splitLastEdited === 'upi') {
      const parsedUpi = splitUpiInput === '' ? total : Number(splitUpiInput);
      if (Number.isFinite(parsedUpi)) {
        const clampedUpi = Math.min(total, Math.max(0, roundCurrency(parsedUpi)));
        const nextCash = roundCurrency(total - clampedUpi);
        setSplitUpiInput(String(clampedUpi));
        setSplitCashInput(String(nextCash));
      } else {
        setSplitCashInput('0');
        setSplitUpiInput(String(total));
      }
    } else {
      const parsedCash = splitCashInput === '' ? 0 : Number(splitCashInput);
      if (Number.isFinite(parsedCash)) {
        const clampedCash = Math.min(total, Math.max(0, roundCurrency(parsedCash)));
        const nextUpi = roundCurrency(total - clampedCash);
        setSplitCashInput(String(clampedCash));
        setSplitUpiInput(String(nextUpi));
      } else {
        setSplitCashInput('0');
        setSplitUpiInput(String(total));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentMethod, total]);

  const handleSplitCashChange = (raw: string) => {
    setSplitLastEdited('cash');
    setSplitCashInput(raw);
    if (raw.trim() === '') {
      setSplitUpiInput(total > 0 ? String(total) : '0');
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      return;
    }
    const next = calculateSplitPaymentAmounts(total, 'cash', parsed);
    setSplitUpiInput(String(next.upiAmount));
  };

  const handleSplitUpiChange = (raw: string) => {
    setSplitLastEdited('upi');
    setSplitUpiInput(raw);
    if (raw.trim() === '') {
      setSplitCashInput(total > 0 ? String(total) : '0');
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      return;
    }
    const next = calculateSplitPaymentAmounts(total, 'upi', parsed);
    setSplitCashInput(String(next.cashAmount));
  };

  const parsedSplitCash = splitCashInput.trim() === '' ? 0 : Number(splitCashInput);
  const parsedSplitUpi = splitUpiInput.trim() === '' ? 0 : Number(splitUpiInput);
  const splitValidation = useMemo(
    () => validateSplitPayment(total, parsedSplitCash, parsedSplitUpi),
    [parsedSplitCash, parsedSplitUpi, total]
  );

  const showQuickAddToast = useCallback((message: string, isLimit = false) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setQuickAddToast({ id: Date.now(), message, isLimit });
    toastTimerRef.current = window.setTimeout(() => {
      setQuickAddToast(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  const addProductToBill = useCallback((product: Product, qtyDelta = 1) => {
    if (product.stock <= 0) return;
    const safeDelta = Math.max(1, Math.floor(qtyDelta));
    setBillItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        const nextQty = Math.min(product.stock, existing.quantity + safeDelta);
        return prev.map((i) =>
          i.productId === product.id ? { ...i, quantity: nextQty } : i
        );
      }
      const initialQty = Math.min(product.stock, safeDelta);
      return [
        ...prev,
        {
          productId: product.id,
          nameEn: product.nameEn,
          nameBn: product.nameBn,
          unit: product.unit,
          quantity: initialQty,
          mrp: product.mrp,
          unitPrice: product.salePrice,
          purchaseCost: product.purchaseCost,
        },
      ];
    });
  }, []);

  const handleTapAddProduct = useCallback(
    (product: Product) => {
      const productLabel = lang === 'bn' ? product.nameBn : product.nameEn;
      if (product.stock <= 0) {
        showQuickAddToast(
          lang === 'bn'
            ? `${productLabel} স্টক শেষ`
            : `${productLabel} is out of stock`,
          true
        );
        return;
      }
      const currentQty = billItemsRef.current.find((i) => i.productId === product.id)?.quantity || 0;
      if (currentQty >= product.stock) {
        showQuickAddToast(
          lang === 'bn'
            ? `${productLabel} সর্বোচ্চ স্টক (${product.stock}) যুক্ত হয়েছে`
            : `Max stock reached for ${productLabel} (${product.stock})`,
          true
        );
        return;
      }
      addProductToBill(product, 1);
      const nextQty = currentQty + 1;
      showQuickAddToast(
        lang === 'bn'
          ? `${productLabel} POS বিলে যোগ হয়েছে${nextQty > 1 ? ` (×${nextQty})` : ''}`
          : `Added ${productLabel} to POS Bill${nextQty > 1 ? ` (×${nextQty})` : ''}`
      );
    },
    [addProductToBill, lang, showQuickAddToast]
  );

  const handleOpenBillFromStickyBar = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setQuickAddToast(null);
    setMobilePane('bill');
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      billCounterRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  useEffect(() => {
    if (!pendingPosProductId) return;
    const matched = products.find((p) => p.id === pendingPosProductId);
    if (matched) {
      addProductToBill(matched, 1);
      setMobilePane('bill');
      notify(
        lang === 'bn'
          ? `${matched.nameBn} POS বিলে যুক্ত হয়েছে`
          : `Added ${matched.nameEn} to POS bill`,
        'success'
      );
    }
    clearPendingPosProduct();
  }, [addProductToBill, clearPendingPosProduct, lang, notify, pendingPosProductId, products]);

  const handleBarcodeDetected = useCallback(
    (rawBarcode: string, qtyMultiplier = 1): ScanFeedback => {
      const outcome = evaluatePosScanResult(
        rawBarcode,
        products,
        billItemsRef.current,
        qtyMultiplier
      );

      if (outcome.status === 'empty') {
        return {
          type: 'warning',
          code: '',
          message: lang === 'bn' ? 'খালি বারকোড পাওয়া গেছে' : 'Empty barcode received',
        };
      }

      if (outcome.status === 'not_found') {
        return {
          type: 'error',
          code: outcome.code,
          message:
            lang === 'bn'
              ? 'এই বারকোডের কোনো পণ্য ইনভেন্টরিতে পাওয়া যায়নি'
              : 'Barcode not found in store inventory',
          detail:
            lang === 'bn'
              ? 'Admin → Products থেকে SKU/Barcode যোগ করুন'
              : 'Assign barcode in Admin → Products',
        };
      }

      if (outcome.status === 'out_of_stock') {
        const name = lang === 'bn' ? outcome.product.nameBn : outcome.product.nameEn;
        return {
          type: 'error',
          code: outcome.product.sku,
          message: lang === 'bn' ? `${name} — স্টক শেষ` : `${name} is out of stock`,
        };
      }

      if (outcome.status === 'max_stock_reached') {
        const name = lang === 'bn' ? outcome.product.nameBn : outcome.product.nameEn;
        return {
          type: 'warning',
          code: outcome.product.sku,
          message:
            lang === 'bn'
              ? `${name} — সর্বোচ্চ স্টক (${outcome.maxStock}) বিলে যুক্ত হয়েছে`
              : `${name} — max available stock (${outcome.maxStock}) already in bill`,
        };
      }

      addProductToBill(outcome.product, outcome.addedQty);
      const name = lang === 'bn' ? outcome.product.nameBn : outcome.product.nameEn;
      const summary = `${name} ×${outcome.nextQty} (${formatINR(outcome.product.salePrice)})`;
      setLastScannedNote(summary);
      return {
        type: 'success',
        code: outcome.product.sku,
        message:
          outcome.addedQty > 1
            ? lang === 'bn'
              ? `বিলে +${outcome.addedQty}টি যোগ হয়েছে: ${name}`
              : `Added +${outcome.addedQty} to bill: ${name}`
            : lang === 'bn'
            ? `বিলে যোগ হয়েছে: ${name}`
            : `Added to bill: ${name}`,
        detail: outcome.clampedToStock
          ? lang === 'bn'
            ? `মোট ${outcome.nextQty} (সর্বোচ্চ স্টক সীমা) · ${formatINR(outcome.product.salePrice)}`
            : `Qty ${outcome.nextQty} (capped at stock) · ${formatINR(outcome.product.salePrice)}`
          : `Qty ${outcome.nextQty} · ${formatINR(outcome.product.salePrice)} · ${outcome.product.unit}`,
      };
    },
    [addProductToBill, lang, products]
  );

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const trimmed = search.trim();
    if (!trimmed) return;
    const res = handleBarcodeDetected(trimmed);
    if (res.type === 'success') {
      e.preventDefault();
      setSearch('');
      notify(res.message);
    } else if (res.type === 'warning' || (res.type === 'error' && filteredProducts.length === 0)) {
      e.preventDefault();
      notify(res.message);
    }
  };

  const updateItemQty = (productId: string, delta: number) => {
    const prod = products.find((p) => p.id === productId);
    const maxStock = prod?.stock ?? 999;
    setBillItems((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const next = Math.min(maxStock, item.quantity + delta);
          return next <= 0 ? null : { ...item, quantity: next };
        })
        .filter((x): x is PosBillItem => x !== null)
    );
  };

  const openBillReceipt = (bill: PosBill) => {
    const resolvedSplit =
      bill.paymentMethod === 'CASH_UPI' ? resolvePosBillPaymentAmounts(bill) : null;
    setActiveReceipt({
      billNo: bill.billNo,
      dateIso: bill.createdAt,
      customerName: bill.customerName,
      customerPhone: bill.customerPhone,
      paymentMethod: bill.paymentMethod,
      cashAmount: resolvedSplit ? resolvedSplit.cash : bill.cashAmount,
      upiAmount: resolvedSplit ? resolvedSplit.upi : bill.upiAmount,
      items: bill.items.map((i) => ({
        name: i.nameEn,
        unit: i.unit,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
      subtotal: bill.subtotal,
      discount: bill.discount,
      total: bill.total,
    });
  };

  const handleCheckoutBill = useCallback(
    async (overrideMethod?: PosPaymentMethod) => {
      if (billItems.length === 0 || saving) return;
      const method = overrideMethod || paymentMethod;
      if (method === 'CASH_UPI' && !splitValidation.valid) {
        notify(
          lang === 'bn'
            ? `ক্যাশ ও ইউপিআই-এর যোগফল ${formatINR(total)} হতে হবে এবং ঋণাত্মক হতে পারবে না`
            : `Cash + UPI must equal ${formatINR(total)} and cannot be negative`,
          'error'
        );
        return;
      }
      setSaving(true);
      try {
        const bill = await createPosBill({
          items: billItems,
          discount: safeDiscount,
          paymentMethod: method,
          cashAmount: method === 'CASH_UPI' ? splitValidation.cashAmount : undefined,
          upiAmount: method === 'CASH_UPI' ? splitValidation.upiAmount : undefined,
          customerName,
          customerPhone,
        });
        setBillItems([]);
        setDiscount(0);
        setCustomerName('');
        setCustomerPhone('');
        setSplitCashInput('');
        setSplitUpiInput('');
        openBillReceipt(bill);
      } finally {
        setSaving(false);
      }
    },
    [
      billItems,
      createPosBill,
      customerName,
      customerPhone,
      lang,
      notify,
      paymentMethod,
      safeDiscount,
      saving,
      splitValidation.cashAmount,
      splitValidation.upiAmount,
      splitValidation.valid,
      total,
    ]
  );

  // PC Keyboard Shortcuts: F2 Search, F4 Barcode Scanner, F8 Cash Bill, F9 UPI Bill, Esc Close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        setScannerOpen((prev) => !prev);
      } else if (e.key === 'F8' && billItems.length > 0 && !scannerOpen) {
        e.preventDefault();
        handleCheckoutBill('CASH');
      } else if (e.key === 'F9' && billItems.length > 0 && !scannerOpen) {
        e.preventDefault();
        handleCheckoutBill('UPI');
      } else if (e.key === 'Escape' && activeReceipt) {
        setActiveReceipt(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeReceipt, billItems.length, handleCheckoutBill, scannerOpen]);

  return (
    <div className={`space-y-4 ${totalBillUnits > 0 ? 'pb-24 lg:pb-0' : ''}`}>
      {/* Automated Firestore Low-Stock Monitor & Reorder Alert Center */}
      <PosLowStockMonitor
        reorderOnly={reorderOnly}
        onToggleReorderOnly={() => setReorderOnly((prev) => !prev)}
      />

      {/* Mobile POS Pane Switcher + 1-Tap Camera Scan */}
      <div className="lg:hidden flex items-center gap-2">
        <div className="flex-1 grid grid-cols-4 gap-1 p-1 rounded-xl bg-white border border-slate-200">
          <button
            type="button"
            data-testid="pos-mobile-items-tab"
            onClick={() => setMobilePane('items')}
            className={`py-2 text-[11px] font-bold rounded-lg touch-manipulation ${
              mobilePane === 'items' ? 'bg-[#15803D] text-white' : 'text-slate-600'
            }`}
          >
            {lang === 'bn' ? 'পণ্য' : 'Items'}
          </button>
          <button
            type="button"
            data-testid="pos-mobile-bill-tab"
            onClick={() => setMobilePane('bill')}
            className={`py-2 text-[11px] font-bold rounded-lg touch-manipulation ${
              mobilePane === 'bill' ? 'bg-[#15803D] text-white' : 'text-slate-600'
            }`}
          >
            {lang === 'bn' ? 'বিল' : 'Bill'} ({totalBillUnits})
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('history')}
            className={`py-2 text-[11px] font-bold rounded-lg ${
              mobilePane === 'history' ? 'bg-[#15803D] text-white' : 'text-slate-600'
            }`}
          >
            {lang === 'bn' ? 'রসিদ' : 'Bills'}
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('analytics')}
            data-testid="pos-mobile-sales-tab"
            className={`py-2 text-[11px] font-bold rounded-lg ${
              mobilePane === 'analytics' ? 'bg-[#15803D] text-white' : 'text-slate-600'
            }`}
          >
            {lang === 'bn' ? 'বিক্রি' : 'Sales'}
          </button>
        </div>
        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          aria-label="Open Mobile Camera Barcode Scanner"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#14532D] active:scale-[0.98] transition shrink-0"
        >
          <ScanBarcode className="w-4 h-4" />
          <span>{lang === 'bn' ? 'স্ক্যান' : 'Scan'}</span>
        </button>
      </div>

      {/* Multi-Column PC POS Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Product Quick-Tap Grid */}
        <div
          className={`lg:col-span-7 space-y-4 ${
            mobilePane !== 'items' ? 'hidden lg:block' : ''
          }`}
        >
          <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchRef}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={
                    lang === 'bn'
                      ? 'বারকোড / SKU স্ক্যান বা পণ্য খুঁজুন (F2)...'
                      : 'Scan barcode / SKU or search item (F2)...'
                  }
                  aria-label="Search POS items"
                  className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                aria-label="Open Barcode Scanner"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#14532D] active:scale-[0.99] transition shrink-0"
              >
                <ScanBarcode className="w-4 h-4" />
                <span>{lang === 'bn' ? 'বারকোড স্ক্যান' : 'Scan Barcode'}</span>
                <span className="hidden sm:inline text-[10px] font-mono opacity-80">(F4)</span>
              </button>
              <div className="hidden xl:flex items-center gap-2 text-[11px] font-mono text-slate-500">
                <span>F2 Search</span>
                <span>·</span>
                <span>F4 Scan</span>
                <span>·</span>
                <span>F8 Cash</span>
                <span>·</span>
                <span>F9 UPI</span>
              </div>
            </div>

            <CategoryFilterBar
              categories={activeCategories}
              selectedCategory={category}
              onSelectCategory={setCategory}
              lang={lang}
              totalProductCount={products.length}
              countsByCategory={categoryCounts}
              testIdPrefix="pos-cat"
              compact
            />
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-2">
              <div className="text-sm font-bold text-slate-700">
                {reorderOnly
                  ? lang === 'bn'
                    ? 'এই ক্যাটাগরিতে কোনো লো-স্টক পণ্য নেই'
                    : 'No items requiring reorder match this filter'
                  : lang === 'bn'
                    ? 'কোনো পণ্য পাওয়া যায়নি'
                    : 'No matching products found'}
              </div>
              {reorderOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setReorderOnly(false);
                    setCategory('All');
                    setSearch('');
                  }}
                  className="inline-flex items-center rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
                >
                  {lang === 'bn' ? 'সব পণ্য দেখুন' : 'Show All Products'}
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3" data-testid="pos-product-grid">
              {filteredProducts.map((product) => {
                const effectiveThreshold = resolveEffectiveThreshold(product, lowStockSettings);
                const severity = classifyProductStockSeverity(
                  product.stock,
                  effectiveThreshold
                );
                const outOfStock = severity === 'out_of_stock';
                const inBillQty = billQtyByProductId.get(product.id) || 0;
                const isInBill = inBillQty > 0;
                const productLabel = lang === 'bn' ? product.nameBn : product.nameEn;

                const cardBorder = isInBill
                  ? 'border-2 border-[#15803D] bg-[#F0FDF4]/90 ring-1 ring-[#15803D]/20 shadow-xs'
                  : severity === 'out_of_stock'
                    ? 'border border-red-300 bg-red-50/45'
                    : severity === 'critical'
                      ? 'border border-rose-300 bg-rose-50/35 hover:border-rose-500'
                      : severity === 'low'
                        ? 'border border-amber-300 bg-amber-50/40 hover:border-amber-500'
                        : 'border border-slate-200 bg-white hover:border-[#15803D]';
                const reorderTag =
                  severity === 'out_of_stock'
                    ? {
                        label: lang === 'bn' ? 'স্টক শেষ · রিস্টক' : 'OUT OF STOCK · Reorder',
                        cls: 'bg-red-100 text-[#DC2626] border-red-200',
                      }
                    : severity === 'critical'
                      ? {
                          label: lang === 'bn' ? 'জরুরি কম · রিস্টক' : 'CRITICAL · Reorder',
                          cls: 'bg-rose-100 text-rose-800 border-rose-200',
                        }
                      : severity === 'low'
                        ? {
                            label: lang === 'bn' ? 'কম স্টক · রিস্টক' : 'LOW · Reorder',
                            cls: 'bg-amber-100 text-amber-900 border-amber-200',
                          }
                        : null;

                return (
                  <article
                    key={product.id}
                    data-testid={`pos-product-card-${product.id}`}
                    data-low-stock-severity={severity ?? 'healthy'}
                    data-in-bill-qty={inBillQty}
                    className={`rounded-xl p-3 sm:p-3.5 transition flex flex-col justify-between min-h-[158px] select-none touch-manipulation ${
                      outOfStock ? 'opacity-70' : ''
                    } ${cardBorder}`}
                  >
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => handleTapAddProduct(product)}
                      className="w-full text-left touch-manipulation select-none disabled:cursor-not-allowed focus:outline-none"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                        <span>{product.sku}</span>
                        <span
                          className={
                            severity
                              ? severity === 'low'
                                ? 'text-amber-800 font-bold'
                                : 'text-[#DC2626] font-bold'
                              : 'text-[#15803D]'
                          }
                        >
                          Qty {product.stock}
                        </span>
                      </div>
                      {reorderTag && (
                        <div className="mt-1">
                          <span
                            className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-extrabold leading-none ${reorderTag.cls}`}
                          >
                            {reorderTag.label}
                          </span>
                        </div>
                      )}
                      <div className="mt-1 text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                        {productLabel}
                      </div>
                      <div className="mt-0.5 flex items-baseline justify-between gap-2">
                        <span className="text-[11px] text-slate-500">{product.unit}</span>
                        <span className="font-mono tabular-nums font-extrabold text-[#14532D] text-sm">
                          {formatINR(product.salePrice)}
                        </span>
                      </div>
                    </button>

                    <div className="mt-2.5 pt-2 border-t border-slate-200/70">
                      {outOfStock ? (
                        <div className="w-full min-h-[44px] rounded-xl bg-red-100/80 border border-red-200 px-3 flex items-center justify-center text-xs font-bold text-[#DC2626]">
                          {lang === 'bn' ? 'স্টক নেই' : 'Out of stock'}
                        </div>
                      ) : isInBill ? (
                        <div
                          data-testid={`pos-card-stepper-${product.id}`}
                          className="w-full min-h-[44px] rounded-xl bg-[#15803D] text-white grid grid-cols-3 items-center overflow-hidden shadow-xs"
                        >
                          <button
                            type="button"
                            data-testid={`pos-card-dec-${product.id}`}
                            aria-label={`Decrease ${productLabel} quantity in POS bill`}
                            onClick={() => updateItemQty(product.id, -1)}
                            className="h-full min-h-[44px] inline-flex items-center justify-center hover:bg-[#14532D] active:bg-[#14532D] transition-colors touch-manipulation select-none"
                          >
                            <Minus className="w-4 h-4 stroke-[2.5]" />
                          </button>
                          <span
                            data-testid={`pos-card-qty-${product.id}`}
                            className="text-center font-mono tabular-nums text-sm font-extrabold select-none"
                          >
                            {inBillQty}
                          </span>
                          <button
                            type="button"
                            data-testid={`pos-card-inc-${product.id}`}
                            disabled={inBillQty >= product.stock}
                            aria-label={`Increase ${productLabel} quantity in POS bill`}
                            onClick={() => handleTapAddProduct(product)}
                            className="h-full min-h-[44px] inline-flex items-center justify-center hover:bg-[#14532D] active:bg-[#14532D] disabled:opacity-45 transition-colors touch-manipulation select-none"
                          >
                            <Plus className="w-4 h-4 stroke-[2.5]" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid={`pos-card-add-${product.id}`}
                          aria-label={`Add ${productLabel} to POS bill`}
                          onClick={() => handleTapAddProduct(product)}
                          className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-[#14532D] active:scale-[0.98] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1 transition touch-manipulation select-none shadow-xs"
                        >
                          <span>{lang === 'bn' ? '+ যোগ করুন' : '+ Add'}</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Recent Bills (PC below catalog) */}
          <div className="hidden lg:block rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
            <h2 className="text-xs font-bold text-slate-700">Recent POS Bills (Offline IndexedDB)</h2>
            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {posBills.slice(0, 6).map((b) => (
                <div key={b.billId} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-mono font-bold text-slate-900">
                      {b.billNo}{' '}
                      <span className="font-sans font-normal text-slate-500">
                        · {b.customerName} · {formatPosPaymentLabel(b, lang)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(b.createdAt).toLocaleString()} ·{' '}
                      <span className={b.synced ? 'text-[#15803D]' : 'text-[#EA580C]'}>
                        {b.synced ? 'Synced' : 'Pending Sync'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono tabular-nums font-bold text-[#14532D]">
                      {formatINR(b.total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openBillReceipt(b)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Receipt</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Active Billing Cart + Dynamic UPI QR */}
        <div
          ref={billCounterRef}
          data-testid="pos-bill-counter"
          className={`lg:col-span-5 rounded-2xl bg-white border border-emerald-200 p-5 space-y-4 ${
            mobilePane !== 'bill' ? 'hidden lg:block' : ''
          }`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Receipt className="w-5 h-5 text-[#15803D]" />
              <div>
                <h2 className="text-sm font-extrabold text-[#14532D]">POS Billing Counter</h2>
                <div className="text-[11px] font-mono text-slate-500">Next Bill: {nextBillNo}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                aria-label="Scan barcode into bill"
                className="lg:hidden inline-flex items-center gap-1 rounded-lg bg-[#F0FDF4] border border-emerald-200 px-2.5 py-1.5 text-[11px] font-bold text-[#14532D]"
              >
                <ScanBarcode className="w-3.5 h-3.5 text-[#15803D]" />
                <span>{lang === 'bn' ? 'স্ক্যান' : 'Scan'}</span>
              </button>
              {billItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setBillItems([]);
                    setLastScannedNote('');
                  }}
                  className="text-xs font-semibold text-[#DC2626] hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {lastScannedNote && (
            <div
              data-testid="pos-last-scanned"
              className="rounded-xl bg-[#F0FDF4] border border-emerald-200 px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-[#14532D]"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <ScanBarcode className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                <span className="font-semibold truncate">
                  {lang === 'bn' ? 'স্ক্যান করা হয়েছে:' : 'Last scanned:'} {lastScannedNote}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLastScannedNote('')}
                className="text-emerald-700 hover:text-emerald-950 font-bold shrink-0"
                aria-label="Dismiss last scanned notice"
              >
                ×
              </button>
            </div>
          )}

          {/* Optional walk-in customer fields */}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Customer Name (optional)"
              aria-label="POS Customer Name"
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
            />
            <input
              type="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Phone (optional)"
              aria-label="POS Customer Phone"
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono focus:border-[#15803D] focus:outline-none"
            />
          </div>

          {/* Line Items */}
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto border-y border-slate-100">
            {billItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Tap products on the left to add items to this bill.
              </div>
            ) : (
              billItems.map((item) => (
                <div key={item.productId} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-900 truncate">{item.nameEn}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {formatINR(item.unitPrice)} × {item.quantity}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateItemQty(item.productId, -1)}
                      aria-label={`Decrease ${item.nameEn}`}
                      className="w-7 h-7 rounded-md border border-slate-200 inline-flex items-center justify-center hover:bg-slate-50"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono font-bold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateItemQty(item.productId, 1)}
                      aria-label={`Increase ${item.nameEn}`}
                      className="w-7 h-7 rounded-md border border-slate-200 inline-flex items-center justify-center hover:bg-slate-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateItemQty(item.productId, -item.quantity)}
                      aria-label={`Remove ${item.nameEn}`}
                      className="p-1 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="w-16 text-right font-mono tabular-nums font-bold text-slate-900">
                    {formatINR(item.unitPrice * item.quantity)}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Discount & Totals */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-mono tabular-nums font-semibold">{formatINR(subtotal)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="pos-discount" className="text-slate-600">
                Extra Discount (₹)
              </label>
              <input
                id="pos-discount"
                type="number"
                min={0}
                max={subtotal}
                value={discount || ''}
                onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                placeholder="0"
                className="w-24 rounded-lg border border-slate-200 px-2.5 py-1 text-right font-mono tabular-nums"
              />
            </div>
            <div className="flex items-center justify-between text-lg font-extrabold text-[#14532D] pt-2 border-t border-slate-200">
              <span>Grand Total</span>
              <span className="font-mono tabular-nums">{formatINR(total)}</span>
            </div>
          </div>

          {/* Payment Mode Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="POS payment mode">
            {(
              [
                { id: 'UPI', labelEn: 'UPI', labelBn: 'ইউপিআই' },
                { id: 'CASH', labelEn: 'CASH', labelBn: 'ক্যাশ' },
                { id: 'CASH_UPI', labelEn: 'CASH + UPI', labelBn: 'ক্যাশ + ইউপিআই' },
                { id: 'DUE', labelEn: 'DUE', labelBn: 'বাকি' },
              ] as { id: PosPaymentMethod; labelEn: string; labelBn: string }[]
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                data-testid={`pos-pay-mode-${mode.id}`}
                onClick={() => setPaymentMethod(mode.id)}
                className={`py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-bold border transition-colors touch-manipulation whitespace-nowrap ${
                  paymentMethod === mode.id
                    ? 'bg-[#15803D] border-[#15803D] text-white shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300'
                }`}
              >
                {lang === 'bn' ? mode.labelBn : mode.labelEn}
              </button>
            ))}
          </div>

          {/* Linked CASH + UPI Split Payment Calculator */}
          {paymentMethod === 'CASH_UPI' && (
            <div
              data-testid="pos-split-payment-panel"
              className="rounded-xl border border-emerald-200 bg-[#F0FDF4]/80 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#14532D]">
                  {lang === 'bn'
                    ? 'স্প্লিট পেমেন্ট (ক্যাশ + ইউপিআই)'
                    : 'Split Payment (Cash + UPI)'}
                </span>
                <span className="text-[11px] font-mono tabular-nums font-bold text-slate-600">
                  {lang === 'bn' ? 'মোট:' : 'Total:'} {formatINR(total)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="block text-[11px] font-bold text-slate-700">
                    {lang === 'bn' ? 'ক্যাশ পরিমাণ (₹)' : 'Cash Amount (₹)'}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={total}
                    step="any"
                    data-testid="pos-split-cash-input"
                    aria-label={lang === 'bn' ? 'ক্যাশ পরিমাণ' : 'Cash Amount'}
                    value={splitCashInput}
                    onChange={(e) => handleSplitCashChange(e.target.value)}
                    placeholder="0"
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm font-mono tabular-nums font-bold text-slate-900 focus:outline-none ${
                      !splitValidation.valid && total > 0
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-emerald-300 focus:border-[#15803D]'
                    }`}
                  />
                </label>

                <label className="space-y-1">
                  <span className="block text-[11px] font-bold text-slate-700">
                    {lang === 'bn' ? 'ইউপিআই পরিমাণ (₹)' : 'UPI Amount (₹)'}
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={total}
                    step="any"
                    data-testid="pos-split-upi-input"
                    aria-label={lang === 'bn' ? 'ইউপিআই পরিমাণ' : 'UPI Amount'}
                    value={splitUpiInput}
                    onChange={(e) => handleSplitUpiChange(e.target.value)}
                    placeholder="0"
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm font-mono tabular-nums font-bold text-[#14532D] focus:outline-none ${
                      !splitValidation.valid && total > 0
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-emerald-300 focus:border-[#15803D]'
                    }`}
                  />
                </label>
              </div>

              {total > 0 && !splitValidation.valid ? (
                <div
                  role="alert"
                  data-testid="pos-split-validation-error"
                  className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-[11px] font-bold text-[#DC2626]"
                >
                  {splitValidation.reason === 'negative'
                    ? lang === 'bn'
                      ? `ক্যাশ বা ইউপিআই পরিমাণ ঋণাত্মক হতে পারবে না (সর্বোচ্চ ${formatINR(total)})`
                      : `Cash and UPI amounts cannot be negative (must stay between ₹0 and ${formatINR(total)})`
                    : lang === 'bn'
                      ? `ক্যাশ + ইউপিআই-এর যোগফল ঠিক ${formatINR(total)} হতে হবে`
                      : `Cash + UPI must equal Grand Total (${formatINR(total)})`}
                </div>
              ) : total > 0 ? (
                <div
                  data-testid="pos-split-summary-badge"
                  className="flex items-center justify-between text-[11px] font-semibold text-[#14532D] bg-white/90 border border-emerald-200/80 rounded-lg px-2.5 py-1.5"
                >
                  <span>
                    {lang === 'bn'
                      ? `পেমেন্ট: ক্যাশ ${formatINR(splitValidation.cashAmount)} + ইউপিআই ${formatINR(splitValidation.upiAmount)}`
                      : `Payment: Cash ${formatINR(splitValidation.cashAmount)} + UPI ${formatINR(splitValidation.upiAmount)}`}
                  </span>
                  <span className="font-mono text-[#15803D] font-extrabold">✓</span>
                </div>
              ) : (
                <div className="text-[11px] text-slate-500">
                  {lang === 'bn'
                    ? 'স্প্লিট হিসাব দেখতে বিলে পণ্য যোগ করুন।'
                    : 'Add items to the bill to calculate Cash + UPI split.'}
                </div>
              )}
            </div>
          )}

          {/* Live Dynamic UPI QR Preview (Full Total for UPI, or strictly UPI Portion for CASH + UPI) */}
          {paymentMethod === 'UPI' && total > 0 && (
            <UpiQrCard amount={total} billNo={nextBillNo} lang={lang} compact />
          )}
          {paymentMethod === 'CASH_UPI' &&
            total > 0 &&
            splitValidation.valid &&
            splitValidation.upiAmount > 0 && (
              <UpiQrCard
                amount={splitValidation.upiAmount}
                billNo={nextBillNo}
                lang={lang}
                compact
                splitCashAmount={splitValidation.cashAmount}
              />
            )}

          {/* Primary Complete Bill Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={billItems.length === 0 || saving}
              onClick={() => handleCheckoutBill('CASH')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-900 px-4 py-3 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-45"
            >
              <Banknote className="w-4 h-4" />
              <span>{lang === 'bn' ? 'ক্যাশ বিল (F8)' : 'Cash Bill (F8)'}</span>
            </button>
            <button
              type="button"
              data-testid="pos-complete-bill-btn"
              disabled={
                billItems.length === 0 ||
                saving ||
                (paymentMethod === 'CASH_UPI' && !splitValidation.valid)
              }
              onClick={() => handleCheckoutBill(paymentMethod)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-3 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-45"
            >
              <QrCode className="w-4 h-4" />
              <span>{lang === 'bn' ? 'সম্পন্ন ও প্রিন্ট (F9)' : 'Complete & Print (F9)'}</span>
            </button>
          </div>
        </div>

        {/* Mobile History Pane */}
        <div
          className={`lg:hidden rounded-2xl bg-white border border-slate-200 p-4 space-y-3 ${
            mobilePane !== 'history' ? 'hidden' : ''
          }`}
        >
          <h2 className="text-sm font-bold text-slate-800">
            {lang === 'bn' ? 'সাম্প্রতিক POS বিল' : 'Recent POS Bills'}
          </h2>
          <div className="divide-y divide-slate-100">
            {posBills.map((b) => (
              <div key={b.billId} className="py-3 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-mono font-bold text-slate-900">{b.billNo}</div>
                  <div className="text-slate-500">
                    {b.customerName} ·{' '}
                    <span className={b.paymentMethod === 'CASH_UPI' ? 'font-semibold text-[#14532D]' : ''}>
                      {formatPosPaymentLabel(b, lang)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openBillReceipt(b)}
                  className="rounded-lg bg-[#F0FDF4] border border-emerald-200 px-3 py-1.5 font-mono font-bold text-[#14532D] shrink-0"
                >
                  {formatINR(b.total)} · View
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* POS Daily Sales Performance Bar Chart Dashboard (Desktop always visible; Mobile via Sales tab) */}
      <div className={mobilePane === 'analytics' ? 'block' : 'hidden lg:block'}>
        <MemoPosSalesDashboard
          orders={orders}
          posBills={posBills}
          lang={lang}
          isFirestoreLive={isRealtimeOrdersConnected || isRealtimeInventoryConnected}
        />
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        lang={lang}
        mode="pos"
        isOnline={isOnline}
        catalogCount={products.length}
        catalogProducts={products}
        scannedCartItems={billItems}
        onAdjustItemQty={updateItemQty}
        onDetected={handleBarcodeDetected}
        sessionSummary={
          billItems.length > 0
            ? `${billItems.reduce((s, i) => s + i.quantity, 0)} ${
                lang === 'bn' ? 'টি পণ্য' : 'item(s)'
              } · ${formatINR(total)}`
            : lang === 'bn'
            ? 'বিলে এখনো কোনো পণ্য নেই'
            : 'No items in bill yet'
        }
        onClose={() => setScannerOpen(false)}
      />

      {/* Instant Quick-Add Floating Toast */}
      {quickAddToast && (
        <div
          key={quickAddToast.id}
          role="status"
          aria-live="polite"
          data-testid="pos-added-toast"
          className={`fixed left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-bold flex items-center gap-2 max-w-[92vw] whitespace-nowrap no-print ${
            totalBillUnits > 0
              ? 'bottom-[130px] md:bottom-[76px] lg:bottom-6'
              : 'bottom-[74px] md:bottom-6'
          } ${
            quickAddToast.isLimit
              ? 'bg-amber-900 text-amber-50 border border-amber-700'
              : 'bg-[#14532D] text-white border border-emerald-500/40'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
          <span className="truncate">{quickAddToast.message}</span>
        </div>
      )}

      {/* Always-Visible Sticky Green Bottom POS Bill Bar (Mobile/Tablet where Items & Bill are separate tabs) */}
      {totalBillUnits > 0 && !activeReceipt && !scannerOpen && (
        <div
          className={`fixed left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-xl bottom-[64px] md:bottom-4 z-40 no-print lg:hidden ${
            mobilePane === 'bill' ? 'hidden' : ''
          }`}
        >
          <button
            type="button"
            data-testid="pos-sticky-bill-bar"
            onClick={handleOpenBillFromStickyBar}
            className="w-full min-h-[52px] rounded-2xl bg-[#15803D] hover:bg-[#14532D] active:scale-[0.99] text-white px-4 py-3 shadow-xl shadow-emerald-950/20 border border-emerald-400/30 flex items-center justify-between gap-3 transition touch-manipulation select-none"
          >
            <span className="flex items-center gap-2 font-mono tabular-nums text-xs sm:text-sm font-extrabold truncate">
              <Receipt className="w-4 h-4 text-emerald-200 shrink-0" />
              <span className="truncate">
                {lang === 'bn'
                  ? `${totalBillUnits} টি পণ্য • ${formatINR(total)}`
                  : `${totalBillUnits} ${totalBillUnits === 1 ? 'Item' : 'Items'} • ${formatINR(total)}`}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-emerald-50 border-l border-emerald-400/40 pl-3 shrink-0">
              <span>
                {lang === 'bn' ? 'বিল দেখুন ও চেকআউট' : 'View Bill & Checkout'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      )}

      <ReceiptModal
        receipt={activeReceipt}
        lang={lang}
        onClose={() => setActiveReceipt(null)}
      />
    </div>
  );
};
