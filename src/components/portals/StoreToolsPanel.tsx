import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Barcode,
  Calculator,
  Calendar as CalendarIcon,
  Camera,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Delete,
  Download,
  Edit3,
  LayoutGrid,
  PackagePlus,
  Pin,
  Plus,
  Printer,
  QrCode,
  ScanBarcode,
  ShoppingCart,
  Square,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STORE_INFO } from '../../data/storeConfig';
import {
  Product,
  StoreNote,
  StoreNoteChecklistItem,
  StoreReminderCategory,
} from '../../types/store';
import { encodeBarcode } from '../../utils/barcodeEncoder';
import {
  LABEL_MODE_OPTIONS,
  LabelDisplayMode,
  buildLabelPngFilename,
  getPrintSheetGridConfig,
  renderLabelToPngDataUrl,
} from '../../utils/labelRenderer';
import {
  buildStoreCalendarEvents,
  calculateDiscountPrice,
  calculateGstBreakdown,
  calculateProfitMargin,
  evaluateCalculatorExpression,
  findProductByBarcode,
  formatINR,
  normalizeBarcode,
  toIstDateKey,
} from '../../utils/storeLogic';
import { BarcodeScannerModal, ScanFeedback } from './BarcodeScannerModal';

type StoreToolId = 'generator' | 'scanner' | 'calculator' | 'calendar' | 'notes';

interface StoreToolsPanelProps {
  onCreateProductWithBarcode: (sku: string) => void;
}

const CALC_HISTORY_KEY = 'shajahan_calc_history_v1';

interface CalcHistoryEntry {
  id: string;
  expr: string;
  result: string;
  time: string;
}

const SvgBarcode: React.FC<{
  modules: string;
  label: string;
  height?: number;
  maxWidthClass?: string;
  svgHeightClass?: string;
  textSizeClass?: string;
}> = ({
  modules,
  label,
  height = 56,
  maxWidthClass = 'max-w-[260px]',
  svgHeightClass = 'h-16',
  textSizeClass = 'text-xs',
}) => {
  const quietZone = 10;
  const totalWidth = modules.length + quietZone * 2;
  const rects: { x: number; w: number }[] = [];
  let i = 0;
  while (i < modules.length) {
    if (modules[i] === '1') {
      const start = i;
      while (i < modules.length && modules[i] === '1') i++;
      rects.push({ x: start + quietZone, w: i - start });
    } else {
      i++;
    }
  }

  return (
    <div className="flex flex-col items-center w-full">
      <svg
        viewBox={`0 0 ${totalWidth} ${height}`}
        className={`w-full ${maxWidthClass} ${svgHeightClass} bg-white`}
        role="img"
        aria-label={`Barcode ${label}`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
      >
        <rect x="0" y="0" width={totalWidth} height={height} fill="#FFFFFF" />
        {rects.map((r, idx) => (
          <rect key={idx} x={r.x} y="0" width={r.w} height={height} fill="#0F172A" />
        ))}
      </svg>
      <span
        className={`font-mono ${textSizeClass} font-bold tracking-[0.16em] text-slate-900 mt-1 text-center break-all`}
      >
        {label}
      </span>
    </div>
  );
};

export const StoreToolsPanel: React.FC<StoreToolsPanelProps> = ({
  onCreateProductWithBarcode,
}) => {
  const {
    lang,
    isOnline,
    products,
    suppliers,
    storeReminders,
    saveStoreReminder,
    toggleStoreReminder,
    deleteStoreReminder,
    storeNotes,
    saveStoreNote,
    togglePinStoreNote,
    toggleNoteChecklistItem,
    deleteStoreNote,
    adjustProductStock,
    sendProductToPosBill,
    notify,
  } = useStore();

  const [activeTool, setActiveTool] = useState<StoreToolId>('generator');

  // =========================================================================
  // TOOL 1: BARCODE & QR GENERATOR STATE
  // =========================================================================
  const [genSource, setGenSource] = useState<'product' | 'custom'>('product');
  const [labelMode, setLabelMode] = useState<LabelDisplayMode>('both');
  const [selectedProdId, setSelectedProdId] = useState<string>(() => products[0]?.id || '');
  const [customSku, setCustomSku] = useState('SMS-999');
  const [customName, setCustomName] = useState('Fresh Masala Pack');
  const [customUnit, setCustomUnit] = useState('100 g');
  const [customPrice, setCustomPrice] = useState('65');
  const [barcodeFormat, setBarcodeFormat] = useState<'AUTO' | 'CODE128' | 'EAN13'>('AUTO');
  const [sheetCopies, setSheetCopies] = useState<number>(8);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloadingPng, setDownloadingPng] = useState(false);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProdId) || products[0] || null,
    [products, selectedProdId]
  );

  const labelSku = genSource === 'product' ? selectedProduct?.sku || 'SMS-101' : customSku.trim() || 'SMS-999';
  const labelName =
    genSource === 'product'
      ? lang === 'bn'
        ? selectedProduct?.nameBn || selectedProduct?.nameEn || 'Store Product'
        : selectedProduct?.nameEn || 'Store Product'
      : customName.trim() || 'Custom Store Item';
  const labelPrice =
    genSource === 'product'
      ? selectedProduct?.salePrice || 0
      : Math.max(0, Number(customPrice) || 0);
  const labelUnit = genSource === 'product' ? selectedProduct?.unit || '' : customUnit.trim();

  const encodedBarcode = useMemo(
    () => encodeBarcode(labelSku, barcodeFormat),
    [barcodeFormat, labelSku]
  );

  const printGridConfig = useMemo(() => getPrintSheetGridConfig(sheetCopies), [sheetCopies]);

  useEffect(() => {
    let active = true;
    const qrPayload = JSON.stringify({
      store: STORE_INFO.name,
      sku: encodedBarcode.normalizedValue,
      name: labelName,
      unit: labelUnit || undefined,
      price: labelPrice,
    });
    QRCode.toDataURL(qrPayload, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [encodedBarcode.normalizedValue, labelName, labelPrice, labelUnit]);

  const handleDownloadLabelPng = async () => {
    setDownloadingPng(true);
    try {
      const pngDataUrl = await renderLabelToPngDataUrl({
        mode: labelMode,
        storeName: STORE_INFO.name,
        productName: labelName,
        packSize: labelUnit || undefined,
        price: labelPrice,
        sku: encodedBarcode.normalizedValue,
        barcode: encodedBarcode,
        qrDataUrl: qrDataUrl || undefined,
      });
      const link = document.createElement('a');
      link.href = pngDataUrl;
      link.download = buildLabelPngFilename(encodedBarcode.normalizedValue, labelMode);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      notify(
        lang === 'bn'
          ? 'স্টিকার লেবেল (PNG) ডাউনলোড হয়েছে।'
          : 'Label sticker (PNG) downloaded.',
        'success'
      );
    } catch {
      notify(
        lang === 'bn'
          ? 'লেবেল PNG তৈরি করা যায়নি। আবার চেষ্টা করুন।'
          : 'Could not generate label PNG. Please try again.',
        'error'
      );
    } finally {
      setDownloadingPng(false);
    }
  };

  // =========================================================================
  // TOOL 2: LIVE CAMERA BARCODE & QR SCANNER STATE
  // =========================================================================
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [lastScannedCode, setLastScannedCode] = useState<string>('');
  const [matchedProductId, setMatchedProductId] = useState<string | null>(null);
  const [stockAdjustQty, setStockAdjustQty] = useState<number>(5);

  const matchedScannedProduct: Product | null = useMemo(() => {
    if (!matchedProductId) return null;
    return products.find((p) => p.id === matchedProductId) || null;
  }, [matchedProductId, products]);

  const extractLookupCode = (raw: string): string => {
    const clean = normalizeBarcode(raw);
    if (!clean) return '';
    // If QR payload JSON from our own generator, extract sku
    if (clean.startsWith('{') && clean.endsWith('}')) {
      try {
        const parsed = JSON.parse(clean) as { sku?: string };
        if (parsed.sku) return normalizeBarcode(parsed.sku);
      } catch {
        // fall through to raw string
      }
    }
    return clean;
  };

  const handleToolsScanLookup = (rawCode: string): ScanFeedback => {
    const clean = extractLookupCode(rawCode);
    setLastScannedCode(clean);
    if (!clean) {
      setMatchedProductId(null);
      return {
        type: 'warning',
        code: '',
        message: lang === 'bn' ? 'খালি কোড পাওয়া গেছে' : 'Empty code detected',
      };
    }

    const found = findProductByBarcode(clean, products);
    if (found) {
      setMatchedProductId(found.id);
      return {
        type: 'success',
        code: clean,
        message: lang === 'bn' ? found.nameBn : found.nameEn,
        detail: `${formatINR(found.salePrice)} · Stock ${found.stock}`,
      };
    }

    setMatchedProductId(null);
    return {
      type: 'error',
      code: clean,
      message:
        lang === 'bn'
          ? 'স্টোরে এই বারকোডের পণ্য নেই — নতুন পণ্য তৈরি করুন'
          : 'No matching product — create a new product with this barcode',
    };
  };

  const handleManualScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanInput.trim()) return;
    handleToolsScanLookup(scanInput);
    setScanInput('');
  };

  // =========================================================================
  // TOOL 3: SMART SHOP CALCULATOR STATE
  // =========================================================================
  const [calcExpr, setCalcExpr] = useState('');
  const [calcDisplay, setCalcDisplay] = useState('0');
  const [calcHistory, setCalcHistory] = useState<CalcHistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem(CALC_HISTORY_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CalcHistoryEntry[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [calcHelperTab, setCalcHelperTab] = useState<'margin' | 'discount' | 'gst'>('margin');
  const [marginCost, setMarginCost] = useState('80');
  const [marginSell, setMarginSell] = useState('100');
  const [discMrp, setDiscMrp] = useState('250');
  const [discPct, setDiscPct] = useState('10');
  const [gstAmount, setGstAmount] = useState('1000');
  const [gstRate, setGstRate] = useState<number>(18);
  const [gstMode, setGstMode] = useState<'add' | 'remove'>('add');

  useEffect(() => {
    try {
      localStorage.setItem(CALC_HISTORY_KEY, JSON.stringify(calcHistory.slice(0, 25)));
    } catch {
      // ignore
    }
  }, [calcHistory]);

  const appendCalcToken = (token: string) => {
    setCalcExpr((prev) => `${prev}${token}`);
  };

  const handleCalcEvaluate = () => {
    const expr = calcExpr.trim();
    if (!expr) return;
    const result = evaluateCalculatorExpression(expr);
    if (result === null) {
      setCalcDisplay(lang === 'bn' ? 'ভুল হিসাব' : 'Error');
      return;
    }
    const formatted = String(result);
    setCalcDisplay(formatted);
    setCalcHistory((prev) => [
      {
        id: `ch-${Date.now()}`,
        expr,
        result: formatted,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      ...prev.slice(0, 24),
    ]);
    setCalcExpr(formatted);
  };

  const marginStats = useMemo(
    () => calculateProfitMargin(Number(marginCost), Number(marginSell)),
    [marginCost, marginSell]
  );
  const discStats = useMemo(
    () => calculateDiscountPrice(Number(discMrp), Number(discPct)),
    [discMrp, discPct]
  );
  const gstStats = useMemo(
    () => calculateGstBreakdown(Number(gstAmount), gstRate, gstMode),
    [gstAmount, gstMode, gstRate]
  );

  // =========================================================================
  // TOOL 4: STORE CALENDAR & REMINDERS STATE
  // =========================================================================
  const todayKey = toIstDateKey(new Date().toISOString());
  const [calYear, setCalYear] = useState<number>(() => Number(todayKey.slice(0, 4)));
  const [calMonth, setCalMonth] = useState<number>(() => Number(todayKey.slice(5, 7)) - 1);
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [remTitle, setRemTitle] = useState('');
  const [remCategory, setRemCategory] = useState<StoreReminderCategory>('custom');
  const [remAmount, setRemAmount] = useState('');
  const [remNote, setRemNote] = useState('');

  const allCalendarEvents = useMemo(
    () => buildStoreCalendarEvents(products, suppliers, storeReminders, todayKey),
    [products, storeReminders, suppliers, todayKey]
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, typeof allCalendarEvents>();
    for (const ev of allCalendarEvents) {
      const list = map.get(ev.date) || [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [allCalendarEvents]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(Date.UTC(calYear, calMonth, 1));
    const startWeekday = firstDay.getUTCDay();
    const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ dateKey: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(calMonth + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ dateKey: `${calYear}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [calMonth, calYear]);

  const selectedDateEvents = eventsByDate.get(selectedDate) || [];
  const monthLabel = new Date(Date.UTC(calYear, calMonth, 1)).toLocaleDateString(
    lang === 'bn' ? 'bn-IN' : 'en-IN',
    { month: 'long', year: 'numeric', timeZone: 'UTC' }
  );

  const handleAddReminderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) return;
    await saveStoreReminder({
      title: remTitle,
      date: selectedDate,
      category: remCategory,
      amount: remAmount ? Number(remAmount) : undefined,
      note: remNote,
    });
    setRemTitle('');
    setRemAmount('');
    setRemNote('');
  };

  // =========================================================================
  // TOOL 5: QUICK SHOP NOTES / TO-DO LIST STATE
  // =========================================================================
  const [noteSearch, setNoteSearch] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteChecklistDraft, setNoteChecklistDraft] = useState<StoreNoteChecklistItem[]>([]);
  const [newCheckItemText, setNewCheckItemText] = useState('');
  const [notePinnedDraft, setNotePinnedDraft] = useState(false);

  const sortedNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    return [...storeNotes]
      .filter((n) => {
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.checklist.some((c) => c.text.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [noteSearch, storeNotes]);

  const startEditNote = (note: StoreNote) => {
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setNoteChecklistDraft(note.checklist);
    setNotePinnedDraft(note.pinned);
  };

  const resetNoteEditor = () => {
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteContent('');
    setNoteChecklistDraft([]);
    setNewCheckItemText('');
    setNotePinnedDraft(false);
  };

  const handleAddChecklistDraft = () => {
    const text = newCheckItemText.trim();
    if (!text) return;
    setNoteChecklistDraft((prev) => [
      ...prev,
      { id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, text, done: false },
    ]);
    setNewCheckItemText('');
  };

  const handleSaveNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    await saveStoreNote({
      id: editingNoteId || undefined,
      title: noteTitle,
      content: noteContent,
      checklist: noteChecklistDraft,
      pinned: notePinnedDraft,
    });
    resetNoteEditor();
  };

  const toolTabs: { id: StoreToolId; labelEn: string; labelBn: string; icon: React.ReactNode }[] = [
    { id: 'generator', labelEn: 'Barcode & QR', labelBn: 'বারকোড তৈরি', icon: <QrCode className="w-4 h-4" /> },
    { id: 'scanner', labelEn: 'Live Scanner', labelBn: 'স্ক্যানার', icon: <ScanBarcode className="w-4 h-4" /> },
    { id: 'calculator', labelEn: 'Calculator', labelBn: 'ক্যালকুলেটর', icon: <Calculator className="w-4 h-4" /> },
    { id: 'calendar', labelEn: 'Calendar', labelBn: 'ক্যালেন্ডার', icon: <CalendarIcon className="w-4 h-4" /> },
    { id: 'notes', labelEn: 'Shop Notes', labelBn: 'নোটস', icon: <StickyNote className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6" data-testid="store-tools-panel">
      {/* Header + Tool Switcher */}
      <div className="space-y-4 no-print">
        <div>
          <h2 className="text-xl font-extrabold text-[#14532D] tracking-tight">
            {lang === 'bn' ? 'দোকানের টুলস (Store Tools)' : 'Store Tools (দোকানের টুলস)'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'bn'
              ? 'বারকোড ও QR তৈরি, ক্যামেরা স্ক্যানার, স্মার্ট ক্যালকুলেটর, স্টোর ক্যালেন্ডার এবং দোকানের নোটস'
              : 'Barcode & QR label generator, live scanner, shop calculator, store calendar, and quick daily notes'}
          </p>
        </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Store Tools"
        >
          {toolTabs.map((t) => {
            const active = activeTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`store-tool-tab-${t.id}`}
                onClick={() => setActiveTool(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#15803D] border-[#15803D] text-white'
                    : 'bg-white border-emerald-200 text-[#14532D] hover:bg-[#F0FDF4]'
                }`}
              >
                {t.icon}
                <span>{lang === 'bn' ? t.labelBn : t.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TOOL 1: BARCODE & QR CODE GENERATOR                               */}
      {/* ================================================================= */}
      {activeTool === 'generator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" data-testid="tool-barcode-generator">
          {/* Controls */}
          <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-4 no-print">
            <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                data-testid="gen-mode-product"
                onClick={() => setGenSource('product')}
                className={`py-2 rounded-lg transition-colors whitespace-nowrap ${
                  genSource === 'product' ? 'bg-white text-[#14532D] shadow-xs' : 'text-slate-600'
                }`}
              >
                {lang === 'bn' ? 'স্টোর পণ্য নির্বাচন' : 'Store Product'}
              </button>
              <button
                type="button"
                data-testid="gen-mode-custom"
                onClick={() => setGenSource('custom')}
                className={`py-2 rounded-lg transition-colors whitespace-nowrap ${
                  genSource === 'custom' ? 'bg-white text-[#14532D] shadow-xs' : 'text-slate-600'
                }`}
              >
                {lang === 'bn' ? 'কাস্টম SKU / দাম' : 'Custom SKU / Price'}
              </button>
            </div>

            {genSource === 'product' ? (
              <div>
                <label htmlFor="gen-product-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {lang === 'bn' ? 'পণ্য নির্বাচন করুন' : 'Select Store Product'}
                </label>
                <select
                  id="gen-product-select"
                  data-testid="gen-product-select"
                  value={selectedProduct?.id || ''}
                  onChange={(e) => setSelectedProdId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {lang === 'bn' ? p.nameBn : p.nameEn} ({formatINR(p.salePrice)})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label htmlFor="gen-custom-sku" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'বারকোড / SKU নম্বর' : 'SKU / Barcode Value'}
                  </label>
                  <input
                    id="gen-custom-sku"
                    data-testid="gen-custom-sku"
                    type="text"
                    value={customSku}
                    onChange={(e) => setCustomSku(e.target.value)}
                    placeholder="e.g. SMS-999 or 8901719110016"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="gen-custom-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'পণ্যের নাম' : 'Product Name'}
                  </label>
                  <input
                    id="gen-custom-name"
                    data-testid="gen-custom-name"
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="gen-custom-price" className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'bn' ? 'বিক্রয় মূল্য (₹)' : 'Price (₹)'}
                    </label>
                    <input
                      id="gen-custom-price"
                      data-testid="gen-custom-price"
                      type="number"
                      min="0"
                      step="0.01"
                      value={customPrice}
                      onChange={(e) => setCustomPrice(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="gen-custom-unit" className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'bn' ? 'প্যাক সাইজ / ওজন' : 'Pack Size / Unit'}
                    </label>
                    <input
                      id="gen-custom-unit"
                      data-testid="gen-custom-unit"
                      type="text"
                      value={customUnit}
                      onChange={(e) => setCustomUnit(e.target.value)}
                      placeholder="e.g. 500 g, 1 kg"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="gen-format" className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'বারকোড ফরম্যাট' : 'Barcode Format'}
                </label>
                <select
                  id="gen-format"
                  data-testid="gen-barcode-format"
                  value={barcodeFormat}
                  onChange={(e) => setBarcodeFormat(e.target.value as 'AUTO' | 'CODE128' | 'EAN13')}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
                >
                  <option value="AUTO">Auto (128/EAN)</option>
                  <option value="CODE128">Code 128</option>
                  <option value="EAN13">EAN-13</option>
                </select>
              </div>

              <div>
                <label htmlFor="gen-copies" className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'স্টিকার সংখ্যা (Sheet)' : 'Labels on Sheet'}
                </label>
                <select
                  id="gen-copies"
                  data-testid="gen-sheet-copies"
                  value={sheetCopies}
                  onChange={(e) => setSheetCopies(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
                >
                  {[1, 4, 8, 12, 24].map((n) => (
                    <option key={n} value={n}>
                      {n} {lang === 'bn' ? 'টি স্টিকার' : 'labels'}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Print + Download PNG Action Buttons */}
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                data-testid="print-label-sheet-btn"
                onClick={() => window.print()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#14532D] transition-colors"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'bn' ? 'স্টিকার শিট প্রিন্ট করুন' : 'Print Label / Sticker Sheet'}
                </span>
              </button>

              <button
                type="button"
                data-testid="download-label-png-btn"
                disabled={downloadingPng}
                onClick={() => void handleDownloadLabelPng()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-[#F0FDF4] px-4 py-2.5 text-sm font-bold text-[#14532D] hover:bg-emerald-100 disabled:opacity-50 transition-colors"
              >
                <Download className="w-4 h-4 text-[#15803D] shrink-0" />
                <span>
                  {downloadingPng
                    ? lang === 'bn'
                      ? 'তৈরি হচ্ছে...'
                      : 'Preparing...'
                    : lang === 'bn'
                      ? 'লেবেল ডাউনলোড (PNG)'
                      : 'Download Label (PNG)'}
                </span>
              </button>
            </div>
          </div>

          {/* Live Label Preview + 3-Way Label Mode Selector + Hidden Printable Sheet */}
          <div className="lg:col-span-7 space-y-4">
            {/* 3-Way Label Mode Selector Bar (Above Printable Label Preview) */}
            <div
              data-testid="label-mode-selector"
              className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5 no-print"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#14532D]">
                  {lang === 'bn' ? 'লেবেল মোড নির্বাচন করুন' : 'Label Mode'}
                </span>
                <span className="text-[11px] text-slate-500 font-medium">
                  {lang === 'bn'
                    ? 'প্রিভিউ, প্রিন্ট ও PNG ডাউনলোডে একই মোড ব্যবহৃত হবে'
                    : 'Applies to Preview, Print Sheet & PNG Download'}
                </span>
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                role="radiogroup"
                aria-label={lang === 'bn' ? 'লেবেল মোড' : 'Label Mode'}
              >
                {LABEL_MODE_OPTIONS.map((opt) => {
                  const active = labelMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-testid={`label-mode-${opt.id}`}
                      onClick={() => setLabelMode(opt.id)}
                      className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-bold leading-snug text-center transition-colors ${
                        active
                          ? 'bg-[#15803D] border-[#15803D] text-white'
                          : 'bg-[#F0FDF4]/50 border-emerald-200 text-[#14532D] hover:bg-[#F0FDF4]'
                      }`}
                    >
                      {opt.id === 'barcode' ? (
                        <Barcode className="w-4 h-4 shrink-0" />
                      ) : opt.id === 'qr' ? (
                        <QrCode className="w-4 h-4 shrink-0" />
                      ) : (
                        <LayoutGrid className="w-4 h-4 shrink-0" />
                      )}
                      <span>{lang === 'bn' ? opt.labelBn : opt.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Printable Label Preview Card */}
            <div className="rounded-2xl bg-white border border-emerald-200 p-5 sm:p-6 no-print">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h3 className="text-sm font-bold text-[#14532D] flex items-center gap-2">
                  <Barcode className="w-4 h-4 text-[#15803D]" />
                  <span>{lang === 'bn' ? 'প্রিন্টেবল লেবেল প্রিভিউ' : 'Printable Label Preview'}</span>
                </h3>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {labelMode === 'qr' ? 'QR' : encodedBarcode.format} · {sheetCopies}×
                </span>
              </div>

              <div
                data-testid="generated-label-preview"
                data-label-mode={labelMode}
                className="max-w-[460px] mx-auto rounded-2xl border-2 border-dashed border-emerald-300 bg-white overflow-hidden"
              >
                {/* Store Brand Top Band */}
                <div className="bg-[#F0FDF4] border-b border-emerald-100 px-4 py-2 text-center">
                  <p className="text-[11px] sm:text-xs font-extrabold tracking-wider text-[#14532D] uppercase">
                    {STORE_INFO.name}
                  </p>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  {/* Product Title + Price / Pack Size Header */}
                  <div className="text-center border-b border-slate-200 pb-3">
                    <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                      {labelName}
                    </p>
                    {labelMode !== 'qr' && (
                      <div className="mt-1.5 flex items-baseline justify-center gap-1.5 flex-wrap">
                        <span className="text-xl sm:text-2xl font-extrabold font-mono text-[#15803D] tabular-nums">
                          {formatINR(labelPrice)}
                        </span>
                        {labelUnit ? (
                          <span className="text-xs font-semibold text-slate-600">
                            / {labelUnit}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>

                  {/* Mode 1: Barcode Only */}
                  {labelMode === 'barcode' && (
                    <div
                      data-testid="preview-barcode-only"
                      className="flex flex-col items-center justify-center py-2"
                    >
                      <SvgBarcode
                        modules={encodedBarcode.modules}
                        label={encodedBarcode.normalizedValue}
                        height={68}
                        maxWidthClass="max-w-[320px]"
                        svgHeightClass="h-20"
                        textSizeClass="text-sm"
                      />
                    </div>
                  )}

                  {/* Mode 2: QR Code Only */}
                  {labelMode === 'qr' && (
                    <div
                      data-testid="preview-qr-only"
                      className="flex flex-col sm:flex-row items-center justify-center gap-5 py-1"
                    >
                      {qrDataUrl && (
                        <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-2">
                          <img
                            src={qrDataUrl}
                            alt={`QR Code for ${labelName}`}
                            className="w-32 h-32 block"
                          />
                        </div>
                      )}
                      <div className="text-center sm:text-left space-y-1.5 min-w-0">
                        <div className="text-2xl font-extrabold font-mono text-[#15803D] tabular-nums">
                          {formatINR(labelPrice)}
                        </div>
                        {labelUnit && (
                          <div className="text-xs font-semibold text-slate-700">
                            {lang === 'bn' ? 'প্যাক সাইজ:' : 'Pack Size:'}{' '}
                            <span className="text-slate-900 font-bold">{labelUnit}</span>
                          </div>
                        )}
                        <div className="pt-1">
                          <div className="text-[10px] font-bold tracking-wider uppercase text-slate-500">
                            SKU / Code
                          </div>
                          <div className="font-mono text-sm font-extrabold text-slate-900 tracking-wider break-all">
                            {encodedBarcode.normalizedValue}
                          </div>
                        </div>
                        <div className="text-[11px] font-bold text-[#15803D]">
                          {lang === 'bn' ? 'POS বিলের জন্য QR স্ক্যান করুন' : 'Scan QR for POS Billing'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Mode 3: Barcode + QR Together (Balanced Side-by-Side, Zero Overlap/Clipping) */}
                  {labelMode === 'both' && (
                    <div
                      data-testid="preview-both"
                      className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4 pt-1"
                    >
                      <div className="sm:col-span-8 flex flex-col items-center justify-center min-w-0">
                        <SvgBarcode
                          modules={encodedBarcode.modules}
                          label={encodedBarcode.normalizedValue}
                          height={60}
                          maxWidthClass="max-w-[260px]"
                          svgHeightClass="h-16"
                          textSizeClass="text-xs"
                        />
                      </div>
                      {qrDataUrl && (
                        <div className="sm:col-span-4 sm:border-l sm:border-slate-200 sm:pl-4 flex flex-col items-center justify-center shrink-0">
                          <div className="rounded-xl border border-slate-200 bg-white p-1.5">
                            <img
                              src={qrDataUrl}
                              alt={`QR Code for ${labelName}`}
                              className="w-24 h-24 block"
                            />
                          </div>
                          <span className="mt-1.5 text-[11px] font-mono font-bold tracking-wider text-slate-700 whitespace-nowrap">
                            SCAN QR
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Printable Sticker Sheet (Prints Exact Selected Mode Cleanly) */}
            <div
              id="printable-label-sheet"
              data-testid="printable-label-sheet"
              data-label-mode={labelMode}
              className="hidden print:block"
            >
              <div className={printGridConfig.gridClass}>
                {Array.from({ length: sheetCopies }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`border border-slate-500 rounded-lg bg-white break-inside-avoid flex flex-col items-center text-center overflow-hidden ${
                      printGridConfig.compact ? 'p-2' : 'p-3'
                    }`}
                  >
                    <div
                      className={`font-extrabold tracking-wide text-black uppercase ${
                        printGridConfig.compact ? 'text-[8px]' : 'text-[10px]'
                      }`}
                    >
                      {STORE_INFO.name}
                    </div>
                    <div
                      className={`font-bold text-black mt-0.5 line-clamp-1 ${
                        printGridConfig.compact ? 'text-[10px]' : 'text-xs'
                      }`}
                    >
                      {labelName}
                    </div>
                    {labelMode !== 'qr' && (
                      <div
                        className={`font-extrabold font-mono text-black tabular-nums ${
                          printGridConfig.compact ? 'text-xs' : 'text-sm'
                        }`}
                      >
                        {formatINR(labelPrice)}
                        {labelUnit ? (
                          <span className="font-sans font-semibold text-[10px] ml-1">
                            / {labelUnit}
                          </span>
                        ) : null}
                      </div>
                    )}

                    {/* Print Mode: Barcode Only */}
                    {labelMode === 'barcode' && (
                      <div className="w-full mt-1.5 flex justify-center">
                        <SvgBarcode
                          modules={encodedBarcode.modules}
                          label={encodedBarcode.normalizedValue}
                          height={printGridConfig.compact ? 36 : 48}
                          maxWidthClass={printGridConfig.compact ? 'max-w-[175px]' : 'max-w-[240px]'}
                          svgHeightClass={printGridConfig.compact ? 'h-9' : 'h-12'}
                          textSizeClass={printGridConfig.compact ? 'text-[9px]' : 'text-[11px]'}
                        />
                      </div>
                    )}

                    {/* Print Mode: QR Code Only */}
                    {labelMode === 'qr' && (
                      <div className="flex items-center justify-center gap-2.5 mt-1.5 w-full">
                        {qrDataUrl && (
                          <img
                            src={qrDataUrl}
                            alt="Product QR"
                            className={printGridConfig.compact ? 'w-14 h-14 shrink-0' : 'w-20 h-20 shrink-0'}
                          />
                        )}
                        <div className="text-left min-w-0">
                          <div
                            className={`font-extrabold font-mono text-black tabular-nums ${
                              printGridConfig.compact ? 'text-xs' : 'text-sm'
                            }`}
                          >
                            {formatINR(labelPrice)}
                          </div>
                          {labelUnit && (
                            <div className="text-[9px] font-semibold text-black">
                              {labelUnit}
                            </div>
                          )}
                          <div
                            className={`font-mono font-bold text-black mt-0.5 break-all ${
                              printGridConfig.compact ? 'text-[8px]' : 'text-[10px]'
                            }`}
                          >
                            {encodedBarcode.normalizedValue}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Print Mode: Barcode + QR Together */}
                    {labelMode === 'both' && (
                      <div className="flex items-center justify-center gap-2 mt-1.5 w-full">
                        <div className="flex-1 min-w-0">
                          <SvgBarcode
                            modules={encodedBarcode.modules}
                            label={encodedBarcode.normalizedValue}
                            height={printGridConfig.compact ? 34 : 42}
                            maxWidthClass="max-w-[190px]"
                            svgHeightClass={printGridConfig.compact ? 'h-8' : 'h-11'}
                            textSizeClass={printGridConfig.compact ? 'text-[8px]' : 'text-[10px]'}
                          />
                        </div>
                        {qrDataUrl && (
                          <div className="shrink-0 flex flex-col items-center pl-1.5 border-l border-slate-300">
                            <img
                              src={qrDataUrl}
                              alt="Product QR"
                              className={printGridConfig.compact ? 'w-11 h-11 block' : 'w-14 h-14 block'}
                            />
                            <span className="text-[8px] font-mono font-bold text-black mt-0.5">
                              SCAN QR
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TOOL 2: LIVE CAMERA BARCODE & QR SCANNER                          */}
      {/* ================================================================= */}
      {activeTool === 'scanner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" data-testid="tool-live-scanner">
          <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-5 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-[#15803D] text-white flex items-center justify-center mx-auto">
                <Camera className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#14532D]">
                  {lang === 'bn'
                    ? 'লাইভ ক্যামেরা বারকোড ও QR স্ক্যানার'
                    : 'Live Camera Barcode & QR Scanner'}
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  {lang === 'bn'
                    ? 'মোবাইল ক্যামেরা বা পিসি ওয়েবক্যাম দিয়ে স্ক্যান করে সাথে সাথে POS বিল বা স্টক আপডেট করুন।'
                    : 'Scan with mobile rear camera or PC webcam to view stock, add to POS bill, or create a product.'}
                </p>
              </div>

              <button
                type="button"
                data-testid="tools-open-camera-scanner"
                onClick={() => setCameraModalOpen(true)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-3 text-sm font-bold text-white hover:bg-[#14532D] transition-colors"
              >
                <ScanBarcode className="w-4 h-4" />
                <span>
                  {lang === 'bn' ? 'ক্যামেরা স্ক্যানার চালু করুন' : 'Open Live Camera Scanner'}
                </span>
              </button>
            </div>

            <form onSubmit={handleManualScanSubmit} className="space-y-2.5 pt-2 border-t border-slate-100">
              <label htmlFor="tools-manual-barcode" className="block text-xs font-semibold text-slate-700">
                {lang === 'bn'
                  ? 'অথবা বারকোড / SKU টাইপ বা USB স্ক্যান করুন'
                  : 'Or type / USB-scan Barcode or SKU'}
              </label>
              <div className="flex gap-2">
                <input
                  id="tools-manual-barcode"
                  data-testid="tools-manual-barcode"
                  type="text"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder="e.g. SMS-101 or 8901719110016"
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                />
                <button
                  type="submit"
                  data-testid="tools-manual-scan-submit"
                  className="rounded-xl bg-[#14532D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#15803D] shrink-0"
                >
                  {lang === 'bn' ? 'খুঁজুন' : 'Lookup'}
                </button>
              </div>
            </form>
          </div>

          {/* Scan Result & 1-Tap Actions */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5">
            {!lastScannedCode ? (
              <div className="py-12 text-center space-y-2">
                <ScanBarcode className="w-8 h-8 text-emerald-600/60 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  {lang === 'bn' ? 'স্ক্যান করার জন্য প্রস্তুত' : 'Ready to inspect any Barcode or QR'}
                </p>
                <p className="text-xs text-slate-500">
                  {lang === 'bn'
                    ? 'স্ক্যান করলে পণ্যের দাম, স্টক এবং ১-ট্যাপ অ্যাকশন এখানে দেখা যাবে।'
                    : 'Scanned product price, stock, and 1-tap POS/Inventory actions will appear here.'}
                </p>
              </div>
            ) : matchedScannedProduct ? (
              <div className="space-y-5" data-testid="scanner-matched-product">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-emerald-100">
                  <div>
                    <p className="text-xs font-mono font-bold text-[#15803D]">
                      {matchedScannedProduct.sku} · {matchedScannedProduct.category}
                    </p>
                    <h3 className="text-xl font-extrabold text-[#14532D] mt-0.5">
                      {lang === 'bn' ? matchedScannedProduct.nameBn : matchedScannedProduct.nameEn}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {matchedScannedProduct.brand} · {matchedScannedProduct.unit} · Batch{' '}
                      {matchedScannedProduct.batchNo} · Exp {matchedScannedProduct.expiryDate}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-extrabold font-mono text-[#15803D] tabular-nums">
                      {formatINR(matchedScannedProduct.salePrice)}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">
                      MRP {formatINR(matchedScannedProduct.mrp)}
                    </p>
                  </div>
                </div>

                {/* Live Stock + 1-Tap Stock Update */}
                <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-600">
                      {lang === 'bn' ? 'বর্তমান স্টক' : 'Current Stock'}
                    </p>
                    <p
                      className="text-2xl font-extrabold font-mono tabular-nums text-[#14532D]"
                      data-testid="scanner-matched-stock"
                    >
                      {matchedScannedProduct.stock}{' '}
                      <span className="text-xs font-sans font-medium text-slate-600">
                        {lang === 'bn' ? 'পিস/প্যাক' : 'units'}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min="1"
                      value={stockAdjustQty}
                      onChange={(e) => setStockAdjustQty(Math.max(1, Number(e.target.value) || 1))}
                      aria-label="Quick stock adjustment quantity"
                      className="w-16 rounded-lg border border-emerald-300 bg-white px-2.5 py-2 text-xs font-mono font-bold text-center text-slate-900"
                    />
                    <button
                      type="button"
                      data-testid="scanner-quick-stock-add"
                      onClick={() =>
                        adjustProductStock(
                          matchedScannedProduct.id,
                          'ADD',
                          stockAdjustQty,
                          'Store Tools Live Scanner quick restock'
                        )
                      }
                      className="rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D] whitespace-nowrap"
                    >
                      +{stockAdjustQty} {lang === 'bn' ? 'স্টক যোগ' : 'Add Stock'}
                    </button>
                    <button
                      type="button"
                      data-testid="scanner-quick-stock-sell"
                      onClick={() =>
                        adjustProductStock(
                          matchedScannedProduct.id,
                          'SELL',
                          1,
                          'Store Tools Live Scanner quick deduction'
                        )
                      }
                      className="rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-50 whitespace-nowrap"
                    >
                      -1 {lang === 'bn' ? 'কমান' : 'Deduct'}
                    </button>
                  </div>
                </div>

                {/* 1-Tap Add to POS Bill */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-testid="scanner-add-to-pos-btn"
                    disabled={matchedScannedProduct.stock <= 0}
                    onClick={() => sendProductToPosBill(matchedScannedProduct.id)}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-3 text-sm font-bold text-white hover:bg-[#14532D] disabled:opacity-50 transition-colors"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'POS বিলে যোগ করুন' : 'Add to POS Bill'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center space-y-4" data-testid="scanner-unmatched-result">
                <p className="font-mono text-sm font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2 inline-block">
                  {lastScannedCode}
                </p>
                <p className="text-sm font-semibold text-slate-800">
                  {lang === 'bn'
                    ? 'এই বারকোডটি এখনো স্টোর ইনভেন্টরিতে যুক্ত নেই।'
                    : 'This barcode is not yet registered in store inventory.'}
                </p>
                <button
                  type="button"
                  data-testid="scanner-create-product-btn"
                  onClick={() => onCreateProductWithBarcode(lastScannedCode)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-3 text-sm font-bold text-white hover:bg-[#14532D] transition-colors"
                >
                  <PackagePlus className="w-4 h-4" />
                  <span>
                    {lang === 'bn'
                      ? 'এই বারকোড দিয়ে নতুন পণ্য তৈরি করুন'
                      : 'Create New Product with this Barcode'}
                  </span>
                </button>
              </div>
            )}
          </div>

          <BarcodeScannerModal
            open={cameraModalOpen}
            lang={lang}
            mode="capture"
            isOnline={isOnline}
            catalogCount={products.length}
            catalogProducts={products}
            onDetected={(code) => handleToolsScanLookup(code)}
            onClose={() => setCameraModalOpen(false)}
          />
        </div>
      )}

      {/* ================================================================= */}
      {/* TOOL 3: SMART SHOP CALCULATOR                                     */}
      {/* ================================================================= */}
      {activeTool === 'calculator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" data-testid="tool-shop-calculator">
          {/* Touch-Friendly Standard Keypad */}
          <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="rounded-xl bg-[#14532D] text-white p-4 text-right space-y-1">
              <p
                className="text-xs font-mono text-emerald-200 min-h-[18px] truncate"
                data-testid="calc-expression"
              >
                {calcExpr || '0'}
              </p>
              <p
                className="text-3xl font-extrabold font-mono tabular-nums truncate"
                data-testid="calc-display"
              >
                {calcDisplay}
              </p>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'C', action: () => { setCalcExpr(''); setCalcDisplay('0'); }, tone: 'danger' },
                { label: '(', action: () => appendCalcToken('('), tone: 'op' },
                { label: ')', action: () => appendCalcToken(')'), tone: 'op' },
                { label: '÷', action: () => appendCalcToken('÷'), tone: 'op' },
                { label: '7', action: () => appendCalcToken('7'), tone: 'num' },
                { label: '8', action: () => appendCalcToken('8'), tone: 'num' },
                { label: '9', action: () => appendCalcToken('9'), tone: 'num' },
                { label: '×', action: () => appendCalcToken('×'), tone: 'op' },
                { label: '4', action: () => appendCalcToken('4'), tone: 'num' },
                { label: '5', action: () => appendCalcToken('5'), tone: 'num' },
                { label: '6', action: () => appendCalcToken('6'), tone: 'num' },
                { label: '−', action: () => appendCalcToken('−'), tone: 'op' },
                { label: '1', action: () => appendCalcToken('1'), tone: 'num' },
                { label: '2', action: () => appendCalcToken('2'), tone: 'num' },
                { label: '3', action: () => appendCalcToken('3'), tone: 'num' },
                { label: '+', action: () => appendCalcToken('+'), tone: 'op' },
                { label: '0', action: () => appendCalcToken('0'), tone: 'num' },
                { label: '.', action: () => appendCalcToken('.'), tone: 'num' },
                {
                  label: '⌫',
                  action: () => setCalcExpr((p) => p.slice(0, -1)),
                  tone: 'num',
                },
                { label: '=', action: handleCalcEvaluate, tone: 'eq' },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  data-testid={`calc-key-${btn.label}`}
                  onClick={btn.action}
                  className={`min-h-[48px] rounded-xl font-mono text-base font-bold transition-colors flex items-center justify-center ${
                    btn.tone === 'eq'
                      ? 'bg-[#15803D] text-white hover:bg-[#14532D]'
                      : btn.tone === 'danger'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                        : btn.tone === 'op'
                          ? 'bg-[#F0FDF4] text-[#14532D] border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-slate-50 text-slate-900 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {btn.label === '⌫' ? <Delete className="w-4 h-4" /> : btn.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right Column: Margin / Discount / GST Helpers + History Tape */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <div className="grid grid-cols-3 rounded-xl bg-slate-100 p-1 text-xs font-bold">
                <button
                  type="button"
                  data-testid="calc-helper-margin"
                  onClick={() => setCalcHelperTab('margin')}
                  className={`py-2 rounded-lg transition-colors whitespace-nowrap ${
                    calcHelperTab === 'margin' ? 'bg-white text-[#14532D] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {lang === 'bn' ? 'লাভ / মার্জিন %' : 'Profit Margin %'}
                </button>
                <button
                  type="button"
                  data-testid="calc-helper-discount"
                  onClick={() => setCalcHelperTab('discount')}
                  className={`py-2 rounded-lg transition-colors whitespace-nowrap ${
                    calcHelperTab === 'discount' ? 'bg-white text-[#14532D] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {lang === 'bn' ? 'ছাড় / ডিসকাউন্ট %' : 'Discount %'}
                </button>
                <button
                  type="button"
                  data-testid="calc-helper-gst"
                  onClick={() => setCalcHelperTab('gst')}
                  className={`py-2 rounded-lg transition-colors whitespace-nowrap ${
                    calcHelperTab === 'gst' ? 'bg-white text-[#14532D] shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {lang === 'bn' ? 'GST / ট্যাক্স' : 'GST / Tax'}
                </button>
              </div>

              {calcHelperTab === 'margin' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="calc-cost" className="block text-xs font-semibold text-slate-600 mb-1">
                        {lang === 'bn' ? 'কেনা দাম (Cost ₹)' : 'Purchase Cost (₹)'}
                      </label>
                      <input
                        id="calc-cost"
                        type="number"
                        min="0"
                        value={marginCost}
                        onChange={(e) => setMarginCost(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="calc-sell" className="block text-xs font-semibold text-slate-600 mb-1">
                        {lang === 'bn' ? 'বিক্রয় মূল্য (Sell ₹)' : 'Selling Price (₹)'}
                      </label>
                      <input
                        id="calc-sell"
                        type="number"
                        min="0"
                        value={marginSell}
                        onChange={(e) => setMarginSell(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold text-slate-900"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3.5 text-center">
                    <div>
                      <p className="text-[11px] text-slate-600">{lang === 'bn' ? 'নিট লাভ' : 'Profit'}</p>
                      <p className="font-mono text-base font-extrabold text-[#15803D] tabular-nums">
                        {formatINR(marginStats.profit)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-600">{lang === 'bn' ? 'মার্জিন %' : 'Margin %'}</p>
                      <p
                        className="font-mono text-base font-extrabold text-[#14532D] tabular-nums"
                        data-testid="calc-margin-pct"
                      >
                        {marginStats.marginPercent}%
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-600">{lang === 'bn' ? 'মার্কআপ %' : 'Markup %'}</p>
                      <p className="font-mono text-base font-extrabold text-slate-800 tabular-nums">
                        {marginStats.markupPercent}%
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {calcHelperTab === 'discount' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="calc-mrp" className="block text-xs font-semibold text-slate-600 mb-1">
                        {lang === 'bn' ? 'MRP দাম (₹)' : 'MRP Price (₹)'}
                      </label>
                      <input
                        id="calc-mrp"
                        type="number"
                        min="0"
                        value={discMrp}
                        onChange={(e) => setDiscMrp(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <label htmlFor="calc-disc-pct" className="block text-xs font-semibold text-slate-600 mb-1">
                        {lang === 'bn' ? 'ছাড় (%)' : 'Discount (%)'}
                      </label>
                      <input
                        id="calc-disc-pct"
                        type="number"
                        min="0"
                        max="100"
                        value={discPct}
                        onChange={(e) => setDiscPct(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold text-slate-900"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3.5 text-center">
                    <div>
                      <p className="text-[11px] text-slate-600">{lang === 'bn' ? 'ছাড়ের পরিমাণ' : 'You Save'}</p>
                      <p className="font-mono text-base font-extrabold text-[#EA580C] tabular-nums">
                        {formatINR(discStats.discountAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-600">{lang === 'bn' ? 'চূড়ান্ত দাম' : 'Final Price'}</p>
                      <p
                        className="font-mono text-base font-extrabold text-[#15803D] tabular-nums"
                        data-testid="calc-discount-final"
                      >
                        {formatINR(discStats.finalPrice)}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {calcHelperTab === 'gst' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="calc-gst-amt" className="block text-xs font-semibold text-slate-600 mb-1">
                        {lang === 'bn' ? 'টাকার পরিমাণ (₹)' : 'Amount (₹)'}
                      </label>
                      <input
                        id="calc-gst-amt"
                        type="number"
                        min="0"
                        value={gstAmount}
                        onChange={(e) => setGstAmount(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <span className="block text-xs font-semibold text-slate-600 mb-1">
                        {lang === 'bn' ? 'GST রেট ও মোড' : 'GST Slab & Mode'}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {[5, 12, 18, 28].map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setGstRate(r)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold border ${
                              gstRate === r
                                ? 'bg-[#15803D] border-[#15803D] text-white'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                          >
                            {r}%
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setGstMode((m) => (m === 'add' ? 'remove' : 'add'))}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#F0FDF4] border border-emerald-200 text-[#14532D]"
                        >
                          {gstMode === 'add' ? '+ GST' : '− GST'}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3.5 text-center">
                    <div>
                      <p className="text-[11px] text-slate-600">{lang === 'bn' ? 'মূল দাম' : 'Base'}</p>
                      <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {formatINR(gstStats.baseAmount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-600">
                        GST ({gstRate}%)
                      </p>
                      <p className="font-mono text-sm font-bold text-[#EA580C] tabular-nums">
                        {formatINR(gstStats.gstAmount)}
                      </p>
                      <p className="text-[10px] font-mono text-slate-500">
                        CGST {formatINR(gstStats.cgst)} · SGST {formatINR(gstStats.sgst)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-600">{lang === 'bn' ? 'মোট' : 'Total'}</p>
                      <p
                        className="font-mono text-base font-extrabold text-[#15803D] tabular-nums"
                        data-testid="calc-gst-total"
                      >
                        {formatINR(gstStats.totalAmount)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Calculation History Tape */}
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {lang === 'bn' ? 'হিসাবের তালিকা (History Tape)' : 'Calculation History Tape'}
                </h3>
                {calcHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCalcHistory([])}
                    className="text-xs font-semibold text-rose-600 hover:underline"
                  >
                    {lang === 'bn' ? 'মুছে ফেলুন' : 'Clear Tape'}
                  </button>
                )}
              </div>

              {calcHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-3 text-center">
                  {lang === 'bn'
                    ? 'হিসাব করলে এখানে ইতিহাস সংরক্ষিত থাকবে।'
                    : 'Your calculations will appear here as a quick-recall tape.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto" data-testid="calc-history-tape">
                  {calcHistory.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setCalcExpr(item.result);
                        setCalcDisplay(item.result);
                      }}
                      className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-[#F0FDF4] px-2 rounded-lg transition-colors"
                    >
                      <span className="font-mono text-xs text-slate-600 truncate">
                        {item.expr} =
                      </span>
                      <span className="font-mono text-sm font-extrabold text-[#14532D] tabular-nums shrink-0">
                        {item.result}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TOOL 4: STORE CALENDAR & REMINDERS                                */}
      {/* ================================================================= */}
      {activeTool === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" data-testid="tool-store-calendar">
          {/* Monthly Calendar Grid */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => {
                  if (calMonth === 0) {
                    setCalMonth(11);
                    setCalYear((y) => y - 1);
                  } else {
                    setCalMonth((m) => m - 1);
                  }
                }}
                className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-[#F0FDF4]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="text-center">
                <h3 className="text-base font-extrabold text-[#14532D]">{monthLabel}</h3>
                <button
                  type="button"
                  onClick={() => {
                    setCalYear(Number(todayKey.slice(0, 4)));
                    setCalMonth(Number(todayKey.slice(5, 7)) - 1);
                    setSelectedDate(todayKey);
                  }}
                  className="text-[11px] font-semibold text-[#15803D] hover:underline"
                >
                  {lang === 'bn' ? 'আজকের তারিখে যান' : 'Jump to Today'}
                </button>
              </div>

              <button
                type="button"
                aria-label="Next month"
                onClick={() => {
                  if (calMonth === 11) {
                    setCalMonth(0);
                    setCalYear((y) => y + 1);
                  } else {
                    setCalMonth((m) => m + 1);
                  }
                }}
                className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-[#F0FDF4]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-500">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, idx) => {
                if (!cell.dateKey) {
                  return <div key={`empty-${idx}`} className="h-12" />;
                }
                const dayEvents = eventsByDate.get(cell.dateKey) || [];
                const isToday = cell.dateKey === todayKey;
                const isSelected = cell.dateKey === selectedDate;
                const hasExpiry = dayEvents.some((e) => e.category === 'expiry');
                const hasSupplier = dayEvents.some((e) => e.category === 'supplier');
                const hasCustom = dayEvents.some((e) => e.category === 'custom');

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateKey!)}
                    className={`h-12 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors ${
                      isSelected
                        ? 'bg-[#15803D] border-[#15803D] text-white'
                        : isToday
                          ? 'bg-[#F0FDF4] border-emerald-400 text-[#14532D] font-bold'
                          : 'bg-white border-slate-100 text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-mono text-xs font-bold tabular-nums">{cell.dayNum}</span>
                    {dayEvents.length > 0 && (
                      <span className="flex items-center gap-0.5 text-[9px] font-bold leading-none">
                        {hasExpiry && <span className={isSelected ? 'text-rose-200' : 'text-rose-600'}>E</span>}
                        {hasSupplier && <span className={isSelected ? 'text-amber-200' : 'text-amber-600'}>S</span>}
                        {hasCustom && <span className={isSelected ? 'text-emerald-100' : 'text-[#15803D]'}>R</span>}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
              <span>
                <strong className="text-rose-600">E</strong> ·{' '}
                {lang === 'bn' ? 'পণ্যের এক্সপায়ারি' : 'Product Expiry (Auto)'}
              </span>
              <span>
                <strong className="text-amber-600">S</strong> ·{' '}
                {lang === 'bn' ? 'সাপ্লায়ার পেমেন্ট' : 'Supplier Payment Due'}
              </span>
              <span>
                <strong className="text-[#15803D]">R</strong> ·{' '}
                {lang === 'bn' ? 'দোকানের রিমাইন্ডার' : 'Shop Reminder'}
              </span>
            </div>
          </div>

          {/* Selected Date Agenda & Add Reminder Form */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#14532D] font-mono">{selectedDate}</h3>
                <span className="text-xs text-slate-500">
                  {selectedDateEvents.length} {lang === 'bn' ? 'টি ইভেন্ট' : 'events'}
                </span>
              </div>

              {selectedDateEvents.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  {lang === 'bn'
                    ? 'এই তারিখে কোনো রিমাইন্ডার বা এক্সপায়ারি নেই।'
                    : 'No reminders or expiries scheduled on this date.'}
                </p>
              ) : (
                <div className="space-y-2" data-testid="calendar-selected-events">
                  {selectedDateEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-slate-200 p-3 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p
                          className={`font-bold ${
                            ev.completed ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {ev.title}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {ev.category === 'expiry'
                            ? lang === 'bn'
                              ? 'ইনভেন্টরি এক্সপায়ারি'
                              : 'Inventory Expiry'
                            : ev.category === 'supplier'
                              ? lang === 'bn'
                                ? 'সাপ্লায়ার পেমেন্ট'
                                : 'Supplier Due'
                              : lang === 'bn'
                                ? 'কাস্টম রিমাইন্ডার'
                                : 'Custom Reminder'}
                          {ev.amount ? ` · ${formatINR(ev.amount)}` : ''}
                          {ev.subtitle ? ` · ${ev.subtitle}` : ''}
                        </p>
                      </div>

                      {ev.reminderId && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleStoreReminder(ev.reminderId!)}
                            aria-label={`Toggle ${ev.title}`}
                            className="p-1.5 rounded-lg border border-slate-200 text-[#15803D] hover:bg-[#F0FDF4]"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteStoreReminder(ev.reminderId!)}
                            aria-label={`Delete ${ev.title}`}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add Custom Reminder / Supplier Due */}
            <form
              onSubmit={handleAddReminderSubmit}
              data-testid="calendar-add-reminder-form"
              className="rounded-2xl bg-[#F0FDF4] border border-emerald-200 p-5 space-y-3"
            >
              <h4 className="text-sm font-bold text-[#14532D]">
                {lang === 'bn' ? '+ নতুন রিমাইন্ডার যোগ করুন' : '+ Add Shop Reminder'} ({selectedDate})
              </h4>
              <input
                type="text"
                required
                data-testid="calendar-rem-title"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'যেমন: ডিস্ট্রিবিউটর বিল পরিশোধ'
                    : 'e.g. Pay wholesale distributor bill'
                }
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#15803D] focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={remCategory}
                  onChange={(e) => setRemCategory(e.target.value as StoreReminderCategory)}
                  className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
                >
                  <option value="custom">{lang === 'bn' ? 'দোকানের রিমাইন্ডার' : 'Shop Reminder'}</option>
                  <option value="supplier">{lang === 'bn' ? 'সাপ্লায়ার পেমেন্ট' : 'Supplier Payment'}</option>
                  <option value="expiry">{lang === 'bn' ? 'এক্সপায়ারি চেক' : 'Expiry Check'}</option>
                </select>
                <input
                  type="number"
                  min="0"
                  value={remAmount}
                  onChange={(e) => setRemAmount(e.target.value)}
                  placeholder={lang === 'bn' ? 'টাকা ₹' : 'Amount ₹'}
                  className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-mono text-slate-900"
                />
              </div>
              <input
                type="text"
                value={remNote}
                onChange={(e) => setRemNote(e.target.value)}
                placeholder={lang === 'bn' ? 'অতিরিক্ত নোট (ঐচ্ছিক)' : 'Optional note...'}
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-900"
              />
              <button
                type="submit"
                data-testid="calendar-rem-submit"
                className="w-full rounded-xl bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
              >
                {lang === 'bn' ? 'রিমাইন্ডার সেভ করুন' : 'Save Reminder'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TOOL 5: QUICK SHOP NOTES / TO-DO LIST                             */}
      {/* ================================================================= */}
      {activeTool === 'notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" data-testid="tool-shop-notes">
          {/* Note Editor */}
          <form
            onSubmit={handleSaveNoteSubmit}
            data-testid="shop-note-form"
            className="lg:col-span-5 rounded-2xl bg-[#F0FDF4] border border-emerald-200 p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#14532D]">
                {editingNoteId
                  ? lang === 'bn'
                    ? 'নোট এডিট করুন'
                    : 'Edit Shop Note'
                  : lang === 'bn'
                    ? '+ নতুন দোকানের নোট / লিস্ট'
                    : '+ New Shop Note / To-Do'}
              </h3>
              {editingNoteId && (
                <button
                  type="button"
                  onClick={resetNoteEditor}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <input
              type="text"
              required
              data-testid="note-title-input"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder={
                lang === 'bn'
                  ? 'শিরোনাম (যেমন: কালকের বাজারের লিস্ট)'
                  : 'Title (e.g. Tomorrow market list)'
              }
              className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#15803D] focus:outline-none"
            />

            <textarea
              rows={3}
              data-testid="note-content-input"
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder={lang === 'bn' ? 'নোটের বিবরণ লিখুন...' : 'Write quick shop details...'}
              className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#15803D] focus:outline-none"
            />

            {/* Checklist Builder */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#14532D]">
                {lang === 'bn' ? 'চেকলিস্ট আইটেম' : 'Checklist Items'}
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  data-testid="note-checklist-input"
                  value={newCheckItemText}
                  onChange={(e) => setNewCheckItemText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddChecklistDraft();
                    }
                  }}
                  placeholder={lang === 'bn' ? 'আইটেম যোগ করুন...' : 'Add checklist task...'}
                  className="flex-1 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-900"
                />
                <button
                  type="button"
                  data-testid="note-checklist-add"
                  onClick={handleAddChecklistDraft}
                  className="rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-[#15803D] hover:bg-emerald-50"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {noteChecklistDraft.length > 0 && (
                <div className="space-y-1">
                  {noteChecklistDraft.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white border border-emerald-100 px-3 py-1.5 text-xs"
                    >
                      <span className="truncate text-slate-800">{item.text}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setNoteChecklistDraft((prev) => prev.filter((c) => c.id !== item.id))
                        }
                        aria-label={`Remove ${item.text}`}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setNotePinnedDraft((p) => !p)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                  notePinnedDraft
                    ? 'bg-[#15803D] border-[#15803D] text-white'
                    : 'bg-white border-emerald-200 text-slate-700'
                }`}
              >
                <Pin className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'পিন করুন' : 'Pin Note'}</span>
              </button>

              <button
                type="submit"
                data-testid="note-save-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
              >
                <Check className="w-4 h-4" />
                <span>{lang === 'bn' ? 'নোট সেভ করুন' : 'Save Note'}</span>
              </button>
            </div>
          </form>

          {/* Saved Notes List */}
          <div className="lg:col-span-7 space-y-4">
            <input
              type="text"
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
              placeholder={lang === 'bn' ? 'নোট খুঁজুন...' : 'Search shop notes...'}
              aria-label="Search shop notes"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-900 focus:border-[#15803D] focus:outline-none"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="shop-notes-grid">
              {sortedNotes.map((note) => (
                <article
                  key={note.id}
                  data-testid={`shop-note-${note.id}`}
                  className={`rounded-2xl border p-4 space-y-3 bg-white ${
                    note.pinned ? 'border-emerald-300 bg-[#F0FDF4]/35' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-sm font-extrabold text-[#14532D] leading-snug">
                        {note.title}
                      </h4>
                      <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                        {new Date(note.updatedAt).toLocaleDateString(
                          lang === 'bn' ? 'bn-IN' : 'en-IN',
                          { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => togglePinStoreNote(note.id)}
                        aria-label={`Pin ${note.title}`}
                        className={`p-1.5 rounded-lg border transition-colors ${
                          note.pinned
                            ? 'bg-[#15803D] border-[#15803D] text-white'
                            : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditNote(note)}
                        aria-label={`Edit ${note.title}`}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-[#15803D]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteStoreNote(note.id)}
                        aria-label={`Delete ${note.title}`}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {note.content && (
                    <p className="text-xs text-slate-600 leading-relaxed">{note.content}</p>
                  )}

                  {note.checklist.length > 0 && (
                    <div className="space-y-1.5 pt-1 border-t border-slate-100">
                      {note.checklist.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleNoteChecklistItem(note.id, item.id)}
                          className="w-full flex items-center gap-2 text-left text-xs py-0.5 hover:text-[#14532D]"
                        >
                          {item.done ? (
                            <CheckSquare className="w-4 h-4 text-[#15803D] shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span
                            className={
                              item.done ? 'line-through text-slate-400' : 'text-slate-800'
                            }
                          >
                            {item.text}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
