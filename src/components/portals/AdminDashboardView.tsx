import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BellRing,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Cloud,
  CloudOff,
  Coins,
  Database,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Flame,
  Gamepad2,
  HardDrive,
  Landmark,
  LayoutGrid,
  ListTodo,
  Mail,
  Megaphone,
  Package,
  Plus,
  Radio,
  ScanBarcode,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Train,
  Trash2,
  Truck,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STORE_IMAGES, STORE_INFO } from '../../data/storeConfig';
import { ORDER_STAGES, OrderStatus, Product } from '../../types/store';
import {
  calculateDiscount,
  calculateFinancialSummary,
  formatINR,
  formatRowsToCsv,
  isExpiringSoon,
  sortOrdersPendingFirst,
} from '../../utils/storeLogic';
import {
  calculatePaymentCollections,
  formatPosPaymentLabel,
} from '../../utils/posAnalyticsLogic';
import {
  classifyProductStockSeverity,
  computeLowStockSummary,
  resolveEffectiveThreshold,
} from '../../utils/lowStockLogic';
import { computeTopUpMetrics } from '../../utils/gameTopUpLogic';
import { computeDocumentApplyMetrics } from '../../utils/documentApplyLogic';
import {
  getActiveFirebaseConfig,
  saveCustomFirebaseConfig,
  testFirestoreConnection,
} from '../../lib/firebase';
import { QuickStockView } from './QuickStockView';
import { LowStockRestockPanel } from './LowStockRestockPanel';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { DailyRevenueChart } from './DailyRevenueChart';
import { OwnerControlPanel } from './OwnerControlPanel';
import { AdboardManagerPanel } from './AdboardManagerPanel';
import { UdharKhataPanel } from './UdharKhataPanel';
import { StoreToolsPanel } from './StoreToolsPanel';
import { HighPendingAlarmBanner } from './HighPendingAlarmBanner';
import { DeliverySettingsCard } from './DeliverySettingsCard';
import { OperationsDashboardView } from './OperationsDashboardView';
import { GoogleDrivePanel } from './GoogleDrivePanel';
import { GoogleSheetsPanel } from './GoogleSheetsPanel';
import { GmailPanel } from './GmailPanel';
import { GoogleTasksPanel } from './GoogleTasksPanel';
import { GoogleFormsPanel } from './GoogleFormsPanel';
import { GoogleDocsPanel } from './GoogleDocsPanel';
import { GameTopUpAdminPanel } from './GameTopUpAdminPanel';
import { ECommissionAdminPanel } from './ECommissionAdminPanel';
import { DocumentApplyAdminPanel } from './DocumentApplyAdminPanel';
import { TrainTicketAdminPanel } from './TrainTicketAdminPanel';
import { MiniBankingAdminPanel } from './MiniBankingAdminPanel';
import { CategoryManagerPanel } from './CategoryManagerPanel';
import { computeTrainBookingMetrics } from '../../utils/trainTicketLogic';
import { calculateBankingLedgerBalances } from '../../utils/miniBankingLogic';
import { sortProductCategories } from '../../utils/categoryLogic';
import { PWAInstallButton } from '../shared/PWAInstallButton';

type AdminTab =
  | 'overview'
  | 'low-stock'
  | 'categories'
  | 'game-topup'
  | 'document-apply'
  | 'train-tickets'
  | 'mini-banking'
  | 'e-commission'
  | 'operations'
  | 'udhar'
  | 'tools'
  | 'adboard'
  | 'control-system'
  | 'products'
  | 'quick-stock'
  | 'offers'
  | 'orders'
  | 'suppliers'
  | 'accounts'
  | 'drive'
  | 'sheets'
  | 'gmail'
  | 'tasks'
  | 'forms'
  | 'docs'
  | 'settings';

function downloadCsvFile(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const AdminDashboardView: React.FC = () => {
  const {
    lang,
    products,
    productCategories,
    orders,
    posBills,
    stockMovements,
    suppliers,
    purchases,
    expenses,
    retailers,
    saveProduct,
    deleteProduct,
    clearSampleProducts,
    updateOrderStatus,
    addSupplier,
    recordPurchase,
    addExpense,
    toggleRetailerApproval,
    recordRetailerPayment,
    staffSession,
    firebaseConfigured,
    isOwnerFirebaseAuthed,
    isRealtimeOrdersConnected,
    realtimeOrdersError,
    refreshFirebaseConfigState,
    toggleLocalDemoMode,
    unreadOrderCount,
    unreadOrderIds,
    markOrdersAsSeen,
    requestedAdminTab,
    clearRequestedAdminTab,
    notificationPermission,
    enableBrowserNotifications,
    loginWithGoogleOwner,
    lowStockSettings,
    topUpOrders,
    commissionPayoutRequests,
    documentApplications,
    trainBookings,
    bankingTransactions,
    bankingLedgerConfig,
    notify,
  } = useStore();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [productsLowStockOnly, setProductsLowStockOnly] = useState(false);
  const [highlightedNewIds, setHighlightedNewIds] = useState<string[]>([]);
  const unreadIdsRef = useRef<string[]>(unreadOrderIds);
  unreadIdsRef.current = unreadOrderIds;

  // Deep-link directly to Admin tab (e.g. clicking "View Order" on New Order Alert Banner)
  useEffect(() => {
    if (requestedAdminTab) {
      setTab(requestedAdminTab as AdminTab);
      clearRequestedAdminTab();
    }
  }, [requestedAdminTab, clearRequestedAdminTab]);

  // When Owner opens the Orders tab, highlight newly arrived orders inline and clear the red unread badge
  useEffect(() => {
    if (tab === 'orders') {
      if (unreadIdsRef.current.length > 0) {
        setHighlightedNewIds((prev) => Array.from(new Set([...prev, ...unreadIdsRef.current])));
      }
      markOrdersAsSeen();
    }
  }, [tab, orders.length, markOrdersAsSeen]);

  const sortedOrders = useMemo(() => sortOrdersPendingFirst(orders), [orders]);

  // Product Form State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [adminScannerOpen, setAdminScannerOpen] = useState(false);

  // Supplier & Purchase Form States
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supCategory, setSupCategory] = useState('Staples & Grains');
  const [supAddress, setSupAddress] = useState('');

  const [purSupplierId, setPurSupplierId] = useState(suppliers[0]?.id || '');
  const [purProductId, setPurProductId] = useState(products[0]?.id || '');
  const [purQty, setPurQty] = useState(10);
  const [purCost, setPurCost] = useState(100);
  const [purBatch, setPurBatch] = useState('NEW-2611');
  const [purExpiry, setPurExpiry] = useState('2027-09-30');

  // Expense Form State
  const [expCategory, setExpCategory] = useState('Electricity & Utilities');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');

  // Firebase Config Setup Tab State
  const [fbConfigJson, setFbConfigJson] = useState(() =>
    JSON.stringify(getActiveFirebaseConfig(), null, 2)
  );
  const [fbTestStatus, setFbTestStatus] = useState<string>('');

  const financials = useMemo(
    () =>
      calculateFinancialSummary(
        orders,
        posBills,
        expenses,
        topUpOrders,
        documentApplications,
        trainBookings,
        bankingTransactions
      ),
    [
      bankingTransactions,
      documentApplications,
      expenses,
      orders,
      posBills,
      topUpOrders,
      trainBookings,
    ]
  );

  const paymentCollections = useMemo(
    () =>
      calculatePaymentCollections(
        orders,
        posBills,
        topUpOrders,
        documentApplications,
        trainBookings
      ),
    [documentApplications, orders, posBills, topUpOrders, trainBookings]
  );

  const topUpMetrics = useMemo(() => computeTopUpMetrics(topUpOrders), [topUpOrders]);
  const docMetrics = useMemo(
    () => computeDocumentApplyMetrics(documentApplications),
    [documentApplications]
  );
  const trainMetrics = useMemo(() => computeTrainBookingMetrics(trainBookings), [trainBookings]);
  const bankingLedger = useMemo(
    () => calculateBankingLedgerBalances(bankingTransactions, bankingLedgerConfig),
    [bankingLedgerConfig, bankingTransactions]
  );
  const pendingTrainCount = trainMetrics.requestedCount + trainMetrics.inProgressCount;
  const pendingBankingCount =
    bankingLedger.pendingRequestsCount + bankingLedger.processingRequestsCount;
  const pendingDocAppsCount =
    docMetrics.submittedCount + docMetrics.actionNeededCount + docMetrics.waitingOtpCount;

  const lowStockSummary = useMemo(
    () => computeLowStockSummary(products, lowStockSettings),
    [lowStockSettings, products]
  );

  const lowStockProducts = useMemo(
    () => lowStockSummary.items.map((item) => item.product),
    [lowStockSummary.items]
  );

  const expiringProducts = useMemo(
    () =>
      products.filter((p) => {
        const res = isExpiringSoon(p.expiryDate, new Date(), 45);
        return res.expired || res.expiringSoon;
      }),
    [products]
  );

  const pendingOrdersCount = orders.filter(
    (o) => o.status !== 'Delivered' && o.status !== 'Cancelled'
  ).length;

  const todayStr = new Date().toISOString().slice(0, 10);

  const openPayoutRequestsCount = useMemo(
    () => commissionPayoutRequests.filter((r) => r.status === 'Pending').length,
    [commissionPayoutRequests]
  );

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: lang === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard', icon: <BarChart3 className="w-4 h-4" /> },
    {
      id: 'low-stock',
      label: lang === 'bn' ? 'লো-স্টক ও রিস্টক' : 'Low Stock & Restock',
      icon: <AlertTriangle className="w-4 h-4" />,
    },
    {
      id: 'game-topup',
      label: lang === 'bn' ? 'গেম টপ-আপ' : 'Game Top-Up',
      icon: <Gamepad2 className="w-4 h-4" />,
    },
    {
      id: 'document-apply',
      label: lang === 'bn' ? 'ডকুমেন্ট আবেদন' : 'Document Apply',
      icon: <FileCheck2 className="w-4 h-4" />,
    },
    {
      id: 'train-tickets',
      label: lang === 'bn' ? 'টিকিট বুকিং ডেস্ক' : 'Ticket Booking Desk',
      icon: <Train className="w-4 h-4" />,
    },
    {
      id: 'mini-banking',
      label: lang === 'bn' ? 'মিনি ব্যাংকিং' : 'Mini Banking',
      icon: <Landmark className="w-4 h-4" />,
    },
    {
      id: 'e-commission',
      label: lang === 'bn' ? 'ই-কমিশন' : 'E-Commission',
      icon: <Coins className="w-4 h-4" />,
    },
    {
      id: 'operations',
      label: lang === 'bn' ? 'পিকার ও ডেলিভারি ড্যাশবোর্ড' : 'Operations Dashboard',
      icon: <Activity className="w-4 h-4" />,
    },
    { id: 'udhar', label: lang === 'bn' ? 'বাকি খাতা (Udhar)' : 'Udhar Khata (বাকি খাতা)', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'tools', label: lang === 'bn' ? 'দোকানের টুলস' : 'Store Tools (টুলস)', icon: <Wrench className="w-4 h-4" /> },
    { id: 'adboard', label: lang === 'bn' ? 'অ্যাডবোর্ড ব্যানার' : 'Adboard Banners', icon: <Megaphone className="w-4 h-4" /> },
    ...(staffSession?.isOwner
      ? [
          {
            id: 'control-system' as AdminTab,
            label: lang === 'bn' ? 'কন্ট্রোল সিস্টেম ও অ্যাক্সেস' : 'Control System & Access',
            icon: <ShieldCheck className="w-4 h-4" />,
          },
        ]
      : []),
    { id: 'products', label: 'Products & Expiry', icon: <Package className="w-4 h-4" /> },
    {
      id: 'categories',
      label: lang === 'bn' ? 'ক্যাটাগরি ম্যানেজার' : 'Categories',
      icon: <LayoutGrid className="w-4 h-4" />,
    },
    { id: 'quick-stock', label: 'Quick Stock', icon: <AlertTriangle className="w-4 h-4" /> },
    { id: 'offers', label: 'Offers', icon: <Flame className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'suppliers', label: 'Purchase & Suppliers', icon: <Truck className="w-4 h-4" /> },
    { id: 'accounts', label: 'Accounts & CSV', icon: <Wallet className="w-4 h-4" /> },
    {
      id: 'drive',
      label: lang === 'bn' ? 'গুগল ড্রাইভ ব্যাকআপ' : 'Google Drive',
      icon: <HardDrive className="w-4 h-4" />,
    },
    {
      id: 'sheets',
      label: lang === 'bn' ? 'গুগল শিটস সিঙ্ক' : 'Google Sheets',
      icon: <FileSpreadsheet className="w-4 h-4" />,
    },
    {
      id: 'gmail',
      label: lang === 'bn' ? 'জিমেইল (Gmail)' : 'Gmail',
      icon: <Mail className="w-4 h-4" />,
    },
    {
      id: 'tasks',
      label: lang === 'bn' ? 'গুগল টাস্কস (Tasks)' : 'Google Tasks',
      icon: <ListTodo className="w-4 h-4" />,
    },
    {
      id: 'forms',
      label: lang === 'bn' ? 'গুগল ফর্মস (Forms)' : 'Google Forms',
      icon: <ClipboardList className="w-4 h-4" />,
    },
    {
      id: 'docs',
      label: lang === 'bn' ? 'গুগল ডক্স (Docs)' : 'Google Docs',
      icon: <FileText className="w-4 h-4" />,
    },
    { id: 'settings', label: 'Firebase & Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const orderedCategories = useMemo(
    () => sortProductCategories(productCategories),
    [productCategories]
  );

  const openNewProduct = (prefillSku?: string) => {
    const defaultCategoryName =
      orderedCategories.find((c) => c.enabled)?.nameEn ||
      orderedCategories[0]?.nameEn ||
      'Staples, Rice & Dal';
    setEditingProduct({
      id: `prod-${Date.now()}`,
      sku: prefillSku || `SMS-${Math.floor(500 + Math.random() * 499)}`,
      nameEn: '',
      nameBn: '',
      brand: '',
      category: defaultCategoryName,
      unit: '1 kg',
      mrp: 100,
      salePrice: 90,
      purchaseCost: 75,
      wholesalePrice: 82,
      wholesaleMoq: 10,
      stock: 20,
      lowStockThreshold: lowStockSettings.globalThreshold || 10,
      batchNo: 'B-2611',
      expiryDate: '2027-08-30',
      isFlashSale: false,
      isPopular: false,
      isSample: false,
      imageUrl: STORE_IMAGES.staples,
      descriptionEn: '',
      descriptionBn: '',
      updatedAt: new Date().toISOString(),
    });
    setShowProductForm(true);
  };

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editingProduct.nameEn.trim()) return;
    await saveProduct({
      ...editingProduct,
      nameBn: editingProduct.nameBn.trim() || editingProduct.nameEn.trim(),
    });
    setShowProductForm(false);
    setEditingProduct(null);
  };

  const handleAddSupplierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    await addSupplier({
      name: supName.trim(),
      phone: supPhone.trim(),
      category: supCategory,
      address: supAddress.trim(),
      balanceDue: 0,
    });
    setSupName('');
    setSupPhone('');
    setSupAddress('');
  };

  const handleRecordPurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sup = suppliers.find((s) => s.id === purSupplierId) || suppliers[0];
    const prod = products.find((p) => p.id === purProductId) || products[0];
    if (!sup || !prod || purQty <= 0) return;
    await recordPurchase({
      supplierId: sup.id,
      supplierName: sup.name,
      productId: prod.id,
      productName: prod.nameEn,
      quantity: purQty,
      unitCost: purCost,
      batchNo: purBatch,
      expiryDate: purExpiry,
      date: todayStr,
    });
  };

  const handleAddExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expTitle.trim() || !amt || amt <= 0) return;
    await addExpense({
      category: expCategory,
      title: expTitle.trim(),
      amount: amt,
      date: todayStr,
    });
    setExpTitle('');
    setExpAmount('');
  };

  const handleExportProductsCsv = () => {
    const csv = formatRowsToCsv(
      ['SKU', 'Name (EN)', 'Name (BN)', 'Category', 'MRP', 'Sale Price', 'Cost', 'Wholesale', 'MOQ', 'Stock', 'Batch', 'Expiry'],
      products.map((p) => [
        p.sku,
        p.nameEn,
        p.nameBn,
        p.category,
        p.mrp,
        p.salePrice,
        p.purchaseCost,
        p.wholesalePrice,
        p.wholesaleMoq,
        p.stock,
        p.batchNo,
        p.expiryDate,
      ])
    );
    downloadCsvFile(`shajahan-products-${todayStr}.csv`, csv);
    notify('Products CSV exported', 'success');
  };

  const handleExportSalesCsv = () => {
    const csv = formatRowsToCsv(
      ['Source', 'Bill/Order Code', 'Customer', 'Payment', 'Status', 'Total (INR)', 'Date'],
      [
        ...orders.map((o) => [
          'Online',
          o.orderCode,
          o.customerName,
          o.paymentMethod,
          o.status,
          o.total,
          o.createdAt,
        ]),
        ...posBills.map((b) => [
          'POS',
          b.billNo,
          b.customerName,
          formatPosPaymentLabel(b, 'en'),
          b.synced ? 'Synced' : 'Pending Sync',
          b.total,
          b.createdAt,
        ]),
        ...topUpOrders.map((tu) => [
          'Game Top-Up',
          tu.orderCode,
          `${tu.customerName} (${tu.gameNameEn} - ${tu.packNameEn})`,
          `UPI (UTR: ${tu.utrNumber})`,
          tu.status,
          tu.amount,
          tu.createdAt,
        ]),
      ]
    );
    downloadCsvFile(`shajahan-sales-report-${todayStr}.csv`, csv);
    notify('Sales, POS & Top-Up CSV exported', 'success');
  };

  const handleExportStockAuditCsv = () => {
    const csv = formatRowsToCsv(
      ['Time', 'Product', 'Action', 'Qty', 'Prev Stock', 'New Stock', 'Actor', 'Note'],
      stockMovements.map((m) => [
        m.createdAt,
        m.productName,
        m.action,
        m.quantity,
        m.previousStock,
        m.newStock,
        m.actor,
        m.note,
      ])
    );
    downloadCsvFile(`shajahan-stock-audit-${todayStr}.csv`, csv);
    notify('Stock Audit CSV exported', 'success');
  };

  const handleSaveFirebaseConfig = () => {
    try {
      const parsed = JSON.parse(fbConfigJson);
      if (!parsed.projectId || !parsed.apiKey || !parsed.appId) {
        setFbTestStatus('Error: Config JSON must include projectId, apiKey, and appId.');
        return;
      }
      saveCustomFirebaseConfig(parsed);
      refreshFirebaseConfigState();
      setFbTestStatus('Saved custom Firebase config to browser storage. Reload to apply.');
      notify('Firebase config saved', 'success');
    } catch {
      setFbTestStatus('Error: Invalid JSON syntax.');
    }
  };

  const handleTestFirebase = async () => {
    setFbTestStatus('Testing Firestore connection...');
    const res = await testFirestoreConnection();
    setFbTestStatus(res.message);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Admin Left Sidebar */}
      <aside className="lg:col-span-3 rounded-2xl bg-white border border-slate-200 p-3 flex lg:flex-col gap-1 overflow-x-auto">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`admin-tab-${item.id}`}
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 text-left ${
                active
                  ? 'bg-[#15803D] text-white'
                  : 'text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.id === 'orders' && unreadOrderCount > 0 && (
                <span
                  data-testid="orders-unread-badge"
                  aria-label={`${unreadOrderCount} unread new orders`}
                  className="ml-auto inline-flex items-center justify-center min-w-[20px] h-5 rounded-full bg-[#DC2626] px-1.5 font-mono text-[11px] font-extrabold text-white shadow-sm"
                >
                  {unreadOrderCount}
                </span>
              )}
              {item.id === 'low-stock' && lowStockSummary.totalCount > 0 && (
                <span
                  data-testid="admin-lowstock-sidebar-badge"
                  aria-label={`${lowStockSummary.totalCount} low stock items`}
                  className={`ml-auto inline-flex items-center justify-center min-w-[20px] h-5 rounded-md px-1.5 font-mono tabular-nums text-[11px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-[#DC2626] text-white'
                  }`}
                >
                  {lowStockSummary.totalCount}
                </span>
              )}
              {item.id === 'game-topup' && topUpMetrics.pendingCount > 0 && (
                <span
                  data-testid="admin-topup-sidebar-badge"
                  aria-label={`${topUpMetrics.pendingCount} pending top-up verifications`}
                  className={`ml-auto inline-flex items-center justify-center min-w-[20px] h-5 rounded-md px-1.5 font-mono tabular-nums text-[11px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-[#EA580C] text-white'
                  }`}
                >
                  {topUpMetrics.pendingCount}
                </span>
              )}
              {item.id === 'document-apply' && pendingDocAppsCount > 0 && (
                <span
                  data-testid="admin-docapply-sidebar-badge"
                  aria-label={`${pendingDocAppsCount} pending document applications`}
                  className={`ml-auto inline-flex items-center justify-center min-w-[20px] h-5 rounded-md px-1.5 font-mono tabular-nums text-[11px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-[#EA580C] text-white'
                  }`}
                >
                  {pendingDocAppsCount}
                </span>
              )}
              {item.id === 'train-tickets' && pendingTrainCount > 0 && (
                <span
                  data-testid="admin-train-sidebar-badge"
                  className={`ml-auto inline-flex items-center justify-center min-w-[20px] h-5 rounded-md px-1.5 font-mono tabular-nums text-[11px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-[#EA580C] text-white'
                  }`}
                >
                  {pendingTrainCount}
                </span>
              )}
              {item.id === 'mini-banking' && pendingBankingCount > 0 && (
                <span
                  data-testid="admin-banking-sidebar-badge"
                  className={`ml-auto inline-flex items-center justify-center min-w-[20px] h-5 rounded-md px-1.5 font-mono tabular-nums text-[11px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-[#EA580C] text-white'
                  }`}
                >
                  {pendingBankingCount}
                </span>
              )}
              {item.id === 'e-commission' && openPayoutRequestsCount > 0 && (
                <span
                  data-testid="admin-ecommission-sidebar-badge"
                  aria-label={`${openPayoutRequestsCount} pending commission payout requests`}
                  className={`ml-auto inline-flex items-center justify-center min-w-[20px] h-5 rounded-md px-1.5 font-mono tabular-nums text-[11px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-[#EA580C] text-white'
                  }`}
                >
                  {openPayoutRequestsCount}
                </span>
              )}
            </button>
          );
        })}
      </aside>

      {/* Main Content Area */}
      <div className="lg:col-span-9 space-y-6 min-w-0">
        {/* Flashing Red High Pending Order Alarm (> 5 Pending Orders) */}
        <HighPendingAlarmBanner />

        {/* Clean Browser Push Notification Prompt (when permission not yet granted) */}
        {notificationPermission === 'default' && (
          <div className="rounded-2xl border border-emerald-200 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
            <span className="flex items-center gap-2 font-medium">
              <BellRing className="w-4 h-4 text-[#15803D] shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'নতুন অর্ডার এলে ব্রাউজার পুশ অ্যালার্ট পেতে নোটিফিকেশন চালু করুন।'
                  : 'Enable browser notifications for instant desktop/mobile alerts on every new order.'}
              </span>
            </span>
            <button
              type="button"
              onClick={() => enableBrowserNotifications()}
              data-testid="enable-browser-notifications-btn"
              className="rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#15803D] hover:bg-emerald-100 transition-colors"
            >
              {lang === 'bn' ? 'অ্যালার্ট চালু করুন' : 'Enable Alerts'}
            </button>
          </div>
        )}

        {/* Warning Banner when Firebase is NOT configured (Local Demo Mode) */}
        {!firebaseConfigured && (
          <div
            role="alert"
            data-testid="firebase-local-demo-warning"
            className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-xs text-amber-950 font-semibold leading-relaxed">
              <CloudOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                ⚠️ Local Demo Mode: Orders only save on this device. Add Firebase Config in Settings to receive orders from other phones
              </span>
            </div>
            <button
              type="button"
              data-testid="warning-open-settings-btn"
              onClick={() => setTab('settings')}
              className="rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-800 whitespace-nowrap"
            >
              {lang === 'bn' ? 'Firebase সেটিংস খুলুন' : 'Open Firebase Settings'}
            </button>
          </div>
        )}

        {/* Cloud Auth Prompt when Firebase IS configured but Owner signed in via offline PIN only */}
        {firebaseConfigured && !isOwnerFirebaseAuthed && (
          <div
            data-testid="firebase-google-sync-prompt"
            className="rounded-2xl border border-emerald-200 bg-[#F0FDF4] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-xs text-[#14532D] leading-relaxed">
              <Cloud className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
              <span>
                {lang === 'bn'
                  ? 'অন্য ফোন থেকে রিয়েল-টাইম অর্ডার পেতে মালিকের Google অ্যাকাউন্ট দিয়ে সাইন ইন করুন।'
                  : 'Firebase is connected. Sign in with the Owner Google account to stream live orders from other phones in real time.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => loginWithGoogleOwner()}
              className="rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D] whitespace-nowrap"
            >
              {lang === 'bn' ? 'Google লাইভ সিঙ্ক চালু করুন' : 'Connect Google Live Sync'}
            </button>
          </div>
        )}

        {tab === 'low-stock' && <LowStockRestockPanel />}

        {tab === 'categories' && <CategoryManagerPanel />}

        {tab === 'game-topup' && <GameTopUpAdminPanel />}

        {tab === 'document-apply' && <DocumentApplyAdminPanel />}

        {tab === 'train-tickets' && <TrainTicketAdminPanel />}

        {tab === 'mini-banking' && <MiniBankingAdminPanel />}

        {tab === 'e-commission' && <ECommissionAdminPanel />}

        {tab === 'operations' && <OperationsDashboardView />}

        {tab === 'drive' && <GoogleDrivePanel />}

        {tab === 'sheets' && <GoogleSheetsPanel />}

        {tab === 'gmail' && <GmailPanel />}

        {tab === 'tasks' && <GoogleTasksPanel />}

        {tab === 'forms' && <GoogleFormsPanel />}

        {tab === 'docs' && <GoogleDocsPanel />}

        {tab === 'udhar' && <UdharKhataPanel />}

        {tab === 'tools' && (
          <StoreToolsPanel
            onCreateProductWithBarcode={(sku) => {
              setTab('products');
              openNewProduct(sku);
            }}
          />
        )}

        {/* TAB 1: DASHBOARD OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl bg-white border border-slate-200 p-4">
                <div className="text-xs text-slate-500">Total Sales</div>
                <div className="mt-1 text-xl font-extrabold font-mono tabular-nums text-[#14532D]">
                  {formatINR(financials.grossRevenue)}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-4">
                <div className="text-xs text-slate-500">Gross Profit</div>
                <div className="mt-1 text-xl font-extrabold font-mono tabular-nums text-[#15803D]">
                  {formatINR(financials.grossProfit)}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-4">
                <div className="text-xs text-slate-500">Pending Orders</div>
                <div className="mt-1 text-xl font-extrabold font-mono tabular-nums text-[#EA580C]">
                  {pendingOrdersCount}
                </div>
              </div>
              <button
                type="button"
                data-testid="overview-lowstock-kpi-btn"
                onClick={() => setTab('low-stock')}
                className="rounded-xl bg-white border border-slate-200 hover:border-red-300 p-4 text-left transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{lang === 'bn' ? 'লো-স্টক সতর্কতা' : 'Low Stock Alerts'}</span>
                  <span className="font-mono text-[10px] text-[#15803D] font-bold">
                    {lowStockSettings.mode === 'global'
                      ? `≤ ${lowStockSettings.globalThreshold}`
                      : lang === 'bn'
                        ? 'পণ্যভিত্তিক'
                        : 'Per-Item'}
                  </span>
                </div>
                <div className="mt-1 text-xl font-extrabold font-mono tabular-nums text-[#DC2626]">
                  {lowStockSummary.totalCount}
                </div>
              </button>
            </div>

            {/* Cash Drawer vs UPI Collection Split Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div
                data-testid="admin-cash-collected-card"
                className="rounded-xl bg-white border border-slate-200 p-4 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs text-slate-500">
                    {lang === 'bn' ? 'ক্যাশ সংগ্রহ (Cash Drawer)' : 'Cash Collected'}
                  </div>
                  <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-slate-900">
                    {formatINR(paymentCollections.cashCollected)}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-500 text-right">
                  POS {formatINR(paymentCollections.posCashCollected)}
                  {paymentCollections.docCashCollected > 0
                    ? ` · Docs ${formatINR(paymentCollections.docCashCollected)}`
                    : ''}
                  {paymentCollections.ticketCashCollected > 0
                    ? ` · Tickets ${formatINR(paymentCollections.ticketCashCollected)}`
                    : ''}
                </span>
              </div>
              <div
                data-testid="admin-upi-collected-card"
                className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-4 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs text-[#14532D] font-semibold">
                    {lang === 'bn' ? 'ইউপিআই সংগ্রহ (Bank / UPI)' : 'UPI Collected'}
                  </div>
                  <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-[#15803D]">
                    {formatINR(paymentCollections.upiCollected)}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-[#14532D] text-right">
                  POS {formatINR(paymentCollections.posUpiCollected)}
                  {paymentCollections.topUpUpiCollected > 0
                    ? ` · Top-Up ${formatINR(paymentCollections.topUpUpiCollected)}`
                    : ''}
                  {paymentCollections.docUpiCollected > 0
                    ? ` · Docs ${formatINR(paymentCollections.docUpiCollected)}`
                    : ''}
                  {paymentCollections.ticketUpiCollected > 0
                    ? ` · Tickets ${formatINR(paymentCollections.ticketUpiCollected)}`
                    : ''}
                </span>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs text-slate-500">
                    {lang === 'bn' ? 'POS বাকি (Due)' : 'POS Due Balance'}
                  </div>
                  <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-[#EA580C]">
                    {formatINR(paymentCollections.dueTotal)}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  {posBills.length} {lang === 'bn' ? 'বিল' : 'bills'}
                </span>
              </div>
            </div>

            {/* Synced Daily Mini Banking & Train Ticket Desk Report */}
            <div
              data-testid="overview-banking-train-summary"
              className="rounded-2xl border border-emerald-200 bg-white p-4 grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3.5">
                <div>
                  <div className="text-[11px] font-bold text-[#15803D] flex items-center gap-1.5">
                    <Landmark className="w-3.5 h-3.5" />
                    <span>
                      {lang === 'bn' ? 'মিনি ব্যাংকিং (দৈনিক রিপোর্ট)' : 'Mini Banking Daily Report'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-700 font-mono">
                    Cash: <strong>{formatINR(bankingLedger.currentCashInHand)}</strong> · Wallet:{' '}
                    <strong>{formatINR(bankingLedger.currentBankWalletBalance)}</strong>
                  </div>
                  <div className="mt-0.5 text-[11px] text-emerald-800 font-semibold">
                    {lang === 'bn' ? 'আজকের লাভ:' : "Today's Profit:"}{' '}
                    <span className="font-mono font-bold">
                      {formatINR(bankingLedger.todayServiceCharges)}
                    </span>{' '}
                    ({lang === 'bn' ? 'মোট:' : 'Total:'}{' '}
                    <span className="font-mono">{formatINR(bankingLedger.totalServiceCharges)}</span>)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('mini-banking')}
                  className="rounded-lg bg-[#15803D] hover:bg-[#14532D] px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap shrink-0"
                >
                  {lang === 'bn' ? 'খুলুন' : 'Open'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <div>
                  <div className="text-[11px] font-bold text-[#14532D] flex items-center gap-1.5">
                    <Train className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>
                      {lang === 'bn'
                        ? 'টিকিট বুকিং ডেস্ক (ট্রেন•বাস•ফ্লাইট•সিনেমা)'
                        : 'Ticket Desk Summary (Train•Bus•Flight•Movie)'}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-700 font-mono">
                    {lang === 'bn' ? 'কনফার্ম:' : 'Confirmed:'}{' '}
                    <strong>{trainMetrics.confirmedCount}</strong> ·{' '}
                    {lang === 'bn' ? 'অপেক্ষমান:' : 'Pending:'}{' '}
                    <strong>{pendingTrainCount}</strong> ·{' '}
                    {lang === 'bn' ? 'সংগ্রহ:' : 'Collected:'}{' '}
                    <strong>{formatINR(trainMetrics.totalCollectedAmount)}</strong>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#15803D] font-semibold">
                    {lang === 'bn' ? 'টিকিট কমিশন আয়:' : 'Ticket Commission Earned:'}{' '}
                    <span className="font-mono font-bold">
                      {formatINR(trainMetrics.totalServiceChargeEarned)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('train-tickets')}
                  className="rounded-lg bg-[#15803D] hover:bg-[#14532D] px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap shrink-0"
                >
                  {lang === 'bn' ? 'খুলুন' : 'Open'}
                </button>
              </div>
            </div>

            {/* Daily Revenue Trends (Recharts) */}
            <DailyRevenueChart
              orders={orders}
              posBills={posBills}
              topUpOrders={topUpOrders}
              documentApplications={documentApplications}
              trainBookings={trainBookings}
              lang={lang}
            />

            {/* Alerts Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    {lang === 'bn' ? 'লো-স্টক ও মেয়াদ সতর্কতা' : 'Low Stock & Batch Expiry Alerts'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('low-stock')}
                    className="text-xs font-semibold text-[#15803D] hover:underline whitespace-nowrap"
                  >
                    {lang === 'bn' ? 'রিস্টক তালিকা →' : 'Prepare Restock List →'}
                  </button>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {lowStockSummary.items.length === 0 && expiringProducts.length === 0 ? (
                    <p className="text-slate-500 py-3">All stock and expiry batches are healthy.</p>
                  ) : (
                    <>
                      {lowStockSummary.items.map((item) => (
                        <div key={`low-${item.product.id}`} className="py-2.5 flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800 truncate">
                            {lang === 'bn' ? item.product.nameBn : item.product.nameEn}
                          </span>
                          <span
                            className={`font-mono tabular-nums font-bold shrink-0 ${
                              item.severity === 'out_of_stock' || item.severity === 'critical'
                                ? 'text-[#DC2626]'
                                : 'text-amber-700'
                            }`}
                          >
                            Stock: {item.currentStock} (Min ≤ {item.threshold})
                          </span>
                        </div>
                      ))}
                      {expiringProducts.map((p) => (
                        <div key={`exp-${p.id}`} className="py-2.5 flex justify-between">
                          <span className="font-semibold text-slate-800">
                            {p.nameEn} · Batch {p.batchNo}
                          </span>
                          <span className="font-mono font-bold text-[#EA580C]">
                            Exp: {p.expiryDate}
                          </span>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Recent Online Orders</h2>
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="text-xs font-semibold text-[#15803D] hover:underline"
                  >
                    Manage All →
                  </button>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {orders.length === 0 ? (
                    <p className="text-slate-500 py-3">No online orders placed yet.</p>
                  ) : (
                    orders.slice(0, 5).map((o) => (
                      <div key={o.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono font-bold text-[#14532D]">
                            {o.orderCode} · {o.customerName}
                          </div>
                          <div className="text-slate-500">
                            {formatINR(o.total)} · {o.paymentMethod} ({o.paymentStatus})
                          </div>
                        </div>
                        <span className="font-semibold text-[#15803D]">{o.status}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PRODUCTS & BATCH EXPIRY MANAGEMENT */}
        {tab === 'products' && (
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#14532D]">
                  Product & Batch Expiry Catalog ({products.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Edit sample items, manage wholesale rates/MOQ, and monitor batch expiry dates.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="products-lowstock-filter-btn"
                  aria-pressed={productsLowStockOnly}
                  onClick={() => setProductsLowStockOnly((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold border transition-colors ${
                    productsLowStockOnly
                      ? 'bg-[#DC2626] border-[#DC2626] text-white'
                      : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'bn'
                      ? `লো-স্টক (${lowStockSummary.totalCount})`
                      : `Low Stock (${lowStockSummary.totalCount})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('low-stock')}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-[#15803D] hover:text-[#14532D]"
                >
                  {lang === 'bn' ? 'রিস্টক তালিকা ও সীমা' : 'Restock List & Threshold'}
                </button>
                {products.some((p) => p.isSample) && (
                  <button
                    type="button"
                    onClick={() => clearSampleProducts()}
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-100"
                  >
                    Remove Sample Data
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openNewProduct()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Product</span>
                </button>
              </div>
            </div>

            {showProductForm && editingProduct && (
              <form
                onSubmit={handleSaveProductForm}
                className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-4 space-y-3"
              >
                <div className="text-xs font-bold text-[#14532D]">
                  {products.some((p) => p.id === editingProduct.id)
                    ? `Edit ${editingProduct.nameEn}`
                    : 'Add New Grocery Product'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Name (English) *</span>
                    <input
                      type="text"
                      required
                      value={editingProduct.nameEn}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, nameEn: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Name (Bengali)</span>
                    <input
                      type="text"
                      value={editingProduct.nameBn}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, nameBn: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">
                      {lang === 'bn' ? 'ক্যাটাগরি' : 'Category'}
                    </span>
                    <select
                      data-testid="admin-product-category-select"
                      value={editingProduct.category}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, category: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    >
                      {orderedCategories.map((c) => (
                        <option key={c.id} value={c.nameEn}>
                          {lang === 'bn' ? `${c.nameBn} (${c.nameEn})` : `${c.nameEn} (${c.nameBn})`}
                          {!c.enabled ? (lang === 'bn' ? ' — লুকানো' : ' — Hidden') : ''}
                        </option>
                      ))}
                      {editingProduct.category &&
                        !orderedCategories.some(
                          (c) => c.nameEn.toLowerCase() === editingProduct.category.toLowerCase()
                        ) && (
                          <option value={editingProduct.category}>{editingProduct.category}</option>
                        )}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Barcode / SKU *</span>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        required
                        value={editingProduct.sku}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, sku: e.target.value })
                        }
                        placeholder="e.g. 8901719110016 or SMS-101"
                        className="flex-1 min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setAdminScannerOpen(true)}
                        aria-label="Scan product barcode"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-[11px] font-bold text-[#14532D] hover:bg-emerald-50 shrink-0"
                      >
                        <ScanBarcode className="w-3.5 h-3.5 text-[#15803D]" />
                        <span>Scan</span>
                      </button>
                    </div>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Brand</span>
                    <input
                      type="text"
                      value={editingProduct.brand}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, brand: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Unit</span>
                    <input
                      type="text"
                      value={editingProduct.unit}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, unit: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Stock Qty</span>
                    <input
                      type="number"
                      min={0}
                      value={editingProduct.stock}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, stock: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">
                      {lang === 'bn' ? 'লো-স্টক সতর্কতা সীমা' : 'Low-Stock Threshold'}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      data-testid="product-form-threshold-input"
                      value={editingProduct.lowStockThreshold}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          lowStockThreshold: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">MRP (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={editingProduct.mrp}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, mrp: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Sale Price (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={editingProduct.salePrice}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          salePrice: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Wholesale Price (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={editingProduct.wholesalePrice}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          wholesalePrice: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Wholesale MOQ</span>
                    <input
                      type="number"
                      min={1}
                      value={editingProduct.wholesaleMoq}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          wholesaleMoq: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Batch No</span>
                    <input
                      type="text"
                      value={editingProduct.batchNo}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, batchNo: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Expiry Date</span>
                    <input
                      type="date"
                      value={editingProduct.expiryDate}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, expiryDate: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono"
                    />
                  </label>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProductForm(false);
                      setEditingProduct(null);
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#15803D] px-5 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
                  >
                    Save Product
                  </button>
                </div>
              </form>
            )}

            <BarcodeScannerModal
              open={adminScannerOpen && Boolean(editingProduct)}
              lang={lang}
              mode="capture"
              onDetected={(code) => {
                setEditingProduct((prev) => (prev ? { ...prev, sku: code } : prev));
                notify(`Barcode ${code} captured`);
                return {
                  type: 'success',
                  code,
                  message: lang === 'bn' ? 'বারকোড সেট করা হয়েছে' : 'Barcode captured for product',
                };
              }}
              onClose={() => setAdminScannerOpen(false)}
            />

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 text-left font-medium">Product</th>
                    <th className="py-2 text-right font-medium">MRP / Sale</th>
                    <th className="py-2 text-right font-medium">Stock</th>
                    <th className="py-2 text-left pl-4 font-medium">Batch & Expiry</th>
                    <th className="py-2 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products
                    .filter((p) => {
                      if (!productsLowStockOnly) return true;
                      const threshold = resolveEffectiveThreshold(p, lowStockSettings);
                      return classifyProductStockSeverity(p.stock, threshold) !== null;
                    })
                    .map((p) => {
                      const exp = isExpiringSoon(p.expiryDate, new Date(), 45);
                      const effectiveThreshold = resolveEffectiveThreshold(p, lowStockSettings);
                      const severity = classifyProductStockSeverity(p.stock, effectiveThreshold);
                      const rowHighlight =
                        severity === 'out_of_stock'
                          ? 'bg-red-50/75 hover:bg-red-50'
                          : severity === 'critical'
                            ? 'bg-rose-50/55 hover:bg-rose-50'
                            : severity === 'low'
                              ? 'bg-amber-50/60 hover:bg-amber-50'
                              : 'hover:bg-slate-50';

                      return (
                        <tr
                          key={p.id}
                          data-testid={`admin-product-row-${p.id}`}
                          data-low-stock-severity={severity ?? 'healthy'}
                          className={`transition-colors ${rowHighlight}`}
                        >
                          <td className="py-3 pr-2 pl-2">
                            <div className="font-semibold text-slate-900">
                              {p.nameEn}{' '}
                              {p.isSample && (
                                <span className="text-[10px] font-normal text-slate-400">(Sample)</span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {p.sku} · {p.category} · {p.unit}
                            </div>
                          </td>
                          <td className="py-3 text-right font-mono tabular-nums">
                            <span className="text-slate-400 line-through mr-1.5">₹{p.mrp}</span>
                            <span className="font-bold text-[#14532D]">₹{p.salePrice}</span>
                          </td>
                          <td className="py-3 text-right font-mono tabular-nums">
                            <div
                              className={`font-extrabold ${
                                severity === 'out_of_stock' || severity === 'critical'
                                  ? 'text-[#DC2626]'
                                  : severity === 'low'
                                    ? 'text-amber-800'
                                    : 'text-slate-900'
                              }`}
                            >
                              {p.stock}{' '}
                              <span className="text-[10px] font-normal text-slate-500">
                                / ≤{effectiveThreshold}
                              </span>
                            </div>
                            {severity && (
                              <div
                                className={`text-[10px] font-extrabold ${
                                  severity === 'out_of_stock' || severity === 'critical'
                                    ? 'text-[#DC2626]'
                                    : 'text-amber-800'
                                }`}
                              >
                                {severity === 'out_of_stock'
                                  ? lang === 'bn'
                                    ? 'স্টক শেষ'
                                    : 'Out of Stock'
                                  : severity === 'critical'
                                    ? lang === 'bn'
                                      ? 'জরুরি কম'
                                      : 'Critical'
                                    : lang === 'bn'
                                      ? 'কম স্টক'
                                      : 'Low Stock'}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pl-4 font-mono text-[11px]">
                            <div>{p.batchNo}</div>
                            <div
                              className={
                                exp.expired
                                  ? 'text-[#DC2626] font-bold'
                                  : exp.expiringSoon
                                    ? 'text-[#EA580C] font-bold'
                                    : 'text-slate-500'
                              }
                            >
                              {p.expiryDate}{' '}
                              {exp.expired
                                ? '(EXPIRED)'
                                : exp.expiringSoon
                                  ? `(${exp.daysLeft}d left)`
                                  : ''}
                            </div>
                          </td>
                          <td className="py-3 pr-2 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(p);
                                setShowProductForm(true);
                              }}
                              className="text-xs font-semibold text-[#15803D] hover:underline mr-3"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteProduct(p.id)}
                              aria-label={`Delete ${p.nameEn}`}
                              className="text-slate-400 hover:text-[#DC2626] align-middle"
                            >
                              <Trash2 className="w-3.5 h-3.5 inline" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: ADBOARD BANNERS CONTROL */}
        {tab === 'adboard' && <AdboardManagerPanel />}

        {/* TAB 3: QUICK STOCK SHORTCUT */}
        {tab === 'quick-stock' && <QuickStockView />}

        {/* TAB 4: OFFER MANAGEMENT */}
        {tab === 'offers' && (
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-[#14532D]">
                Offer & Flash Sale Management
              </h2>
              <button
                type="button"
                onClick={() => setTab('adboard')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'অ্যাডবোর্ড ব্যানার পরিচালনা' : 'Manage Adboard Banners'}</span>
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {products.map((p) => {
                const disc = calculateDiscount(p.mrp, p.salePrice);
                return (
                  <div
                    key={p.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{p.nameEn}</div>
                      <div className="text-slate-500 font-mono">
                        MRP ₹{p.mrp} → Sale ₹{p.salePrice} (
                        <span className="text-[#DC2626] font-bold">{disc.discountPercent}% OFF</span>
                        , Save ₹{disc.savings})
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5">
                        <span className="text-slate-500">Sale ₹</span>
                        <input
                          type="number"
                          min={1}
                          max={p.mrp}
                          defaultValue={p.salePrice}
                          onBlur={(e) => {
                            const nextPrice = Number(e.target.value);
                            if (nextPrice > 0 && nextPrice !== p.salePrice) {
                              saveProduct({ ...p, salePrice: nextPrice });
                            }
                          }}
                          className="w-20 rounded-lg border border-slate-200 px-2 py-1 font-mono text-right"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => saveProduct({ ...p, isFlashSale: !p.isFlashSale })}
                        className={`rounded-lg px-3 py-1.5 font-bold ${
                          p.isFlashSale
                            ? 'bg-[#EA580C] text-white'
                            : 'border border-slate-200 text-slate-600'
                        }`}
                      >
                        {p.isFlashSale ? 'Flash Sale ON' : 'Enable Flash'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 5: ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-6" data-testid="admin-orders-panel">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#14532D]">
                    {lang === 'bn'
                      ? `অনলাইন ও পাইকারি অর্ডার (${sortedOrders.length})`
                      : `Online & Wholesale Orders (${sortedOrders.length})`}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === 'bn'
                      ? 'নতুন পেন্ডিং অর্ডারগুলো সবার উপরে দেখানো হয় এবং স্বয়ংক্রিয়ভাবে আপডেট হয়।'
                      : 'Newly placed Pending orders always appear at the top and sync automatically.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {isRealtimeOrdersConnected ? (
                    <span
                      data-testid="orders-live-sync-indicator"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0FDF4] border border-emerald-200 px-3 py-1.5 text-xs font-bold text-[#15803D]"
                    >
                      <Radio className="w-3.5 h-3.5 animate-pulse" />
                      <span>{lang === 'bn' ? 'লাইভ ফায়ারবেস সিঙ্ক চালু' : 'Live Firestore Sync'}</span>
                    </span>
                  ) : !firebaseConfigured ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-bold text-amber-800">
                      <CloudOff className="w-3.5 h-3.5" />
                      <span>Local Demo Mode</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600">
                      <Cloud className="w-3.5 h-3.5" />
                      <span>{realtimeOrdersError ? 'Sync Auth Required' : 'Offline PIN Mode'}</span>
                    </span>
                  )}
                </div>
              </div>

              {sortedOrders.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  {lang === 'bn' ? 'এখনও কোনো অর্ডার নেই।' : 'No orders received yet.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-100" data-testid="admin-orders-list">
                  {sortedOrders.map((order) => {
                    const isPending = order.status === 'Pending';
                    const isNewlyArrived = highlightedNewIds.includes(order.id) && isPending;
                    return (
                      <div
                        key={order.id}
                        data-testid={`admin-order-row-${order.id}`}
                        data-order-status={order.status}
                        className={`py-4 px-3 -mx-3 rounded-xl flex flex-wrap items-start justify-between gap-3 text-xs transition-colors ${
                          isPending ? 'bg-[#F0FDF4]/70 border-l-4 border-l-[#15803D] my-1' : ''
                        }`}
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-extrabold text-[#14532D] text-sm">
                              {order.orderCode}
                            </span>
                            <span className="font-sans font-bold text-slate-900">
                              · {order.customerName}
                            </span>
                            {isPending && (
                              <span className="rounded-md bg-[#EA580C]/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-[#EA580C]">
                                Pending
                              </span>
                            )}
                            {isNewlyArrived && (
                              <span
                                data-testid={`order-new-tag-${order.id}`}
                                className="rounded-md bg-[#DC2626] px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white"
                              >
                                NEW
                              </span>
                            )}
                            {order.synced && (
                              <span className="text-[10px] font-semibold text-[#15803D]">
                                · Cloud Synced
                              </span>
                            )}
                          </div>
                          <div className="text-slate-600">
                            {order.customerPhone} ·{' '}
                            {order.fulfillmentType === 'pickup' ? 'Store Counter' : 'Home Delivery'}{' '}
                            · {order.paymentMethod} ({order.paymentStatus})
                            {order.address ? ` · ${order.address}` : ''}
                          </div>
                          {order.items.length > 0 && (
                            <div className="text-[11px] text-slate-500">
                              {order.items
                                .slice(0, 4)
                                .map((it) => `${it.nameEn} ×${it.quantity}`)
                                .join(', ')}
                              {order.items.length > 4 ? ` +${order.items.length - 4} more` : ''}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <span className="font-mono font-extrabold text-slate-900 text-sm mr-1">
                            {formatINR(order.total)}
                          </span>
                          <select
                            value={order.status}
                            aria-label={`Update status for ${order.orderCode}`}
                            onChange={(e) =>
                              updateOrderStatus(order.id, { status: e.target.value as OrderStatus })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                          >
                            {[...ORDER_STAGES, 'Cancelled'].map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          {order.paymentStatus !== 'Paid' && (
                            <button
                              type="button"
                              onClick={() => updateOrderStatus(order.id, { paymentStatus: 'Paid' })}
                              className="rounded-lg bg-[#F0FDF4] border border-emerald-200 px-2.5 py-1.5 text-xs font-bold text-[#15803D] hover:bg-emerald-100"
                            >
                              Mark Paid
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 6: PURCHASE & SUPPLIERS */}
        {tab === 'suppliers' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-extrabold text-[#14532D]">Log Stock Purchase</h2>
              <form onSubmit={handleRecordPurchaseSubmit} className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Supplier</span>
                  <select
                    value={purSupplierId}
                    onChange={(e) => setPurSupplierId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Product</span>
                  <select
                    value={purProductId}
                    onChange={(e) => setPurProductId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nameEn}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Qty Purchased</span>
                    <input
                      type="number"
                      min={1}
                      value={purQty}
                      onChange={(e) => setPurQty(Number(e.target.value) || 1)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Unit Cost (₹)</span>
                    <input
                      type="number"
                      min={1}
                      value={purCost}
                      onChange={(e) => setPurCost(Number(e.target.value) || 1)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Batch No</span>
                    <input
                      type="text"
                      value={purBatch}
                      onChange={(e) => setPurBatch(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-slate-700">Expiry Date</span>
                    <input
                      type="date"
                      value={purExpiry}
                      onChange={(e) => setPurExpiry(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#15803D] py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
                >
                  Record Purchase & Add Stock
                </button>
              </form>

              {purchases.length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                  <div className="font-bold text-slate-700">Recent Purchases</div>
                  {purchases.slice(0, 4).map((po) => (
                    <div key={po.id} className="flex justify-between text-slate-600">
                      <span>
                        {po.productName} × {po.quantity}
                      </span>
                      <span className="font-mono font-bold">{formatINR(po.totalCost)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-extrabold text-[#14532D]">Suppliers Directory</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {suppliers.map((s) => (
                  <div key={s.id} className="py-2.5 flex justify-between">
                    <div>
                      <div className="font-bold text-slate-900">{s.name}</div>
                      <div className="text-slate-500">
                        {s.category} · {s.phone} · {s.address}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-[#EA580C]">
                      Due {formatINR(s.balanceDue)}
                    </span>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddSupplierSubmit} className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                <div className="font-bold text-slate-700">Add New Supplier</div>
                <input
                  type="text"
                  placeholder="Supplier Company Name"
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    placeholder="Phone"
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2 font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Category"
                    value={supCategory}
                    onChange={(e) => setSupCategory(e.target.value)}
                    className="rounded-lg border border-slate-200 px-3 py-2"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Address"
                  value={supAddress}
                  onChange={(e) => setSupAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-slate-900 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Save Supplier
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 7: ACCOUNTS, EXPENSES, RETAILER APPROVALS & CSV REPORTS */}
        {tab === 'accounts' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-white border border-slate-200 p-4">
                <div className="text-xs text-slate-500">Gross Revenue</div>
                <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 mt-1">
                  {formatINR(financials.grossRevenue)}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-4">
                <div className="text-xs text-slate-500">Gross Profit</div>
                <div className="text-lg font-extrabold font-mono tabular-nums text-[#15803D] mt-1">
                  {formatINR(financials.grossProfit)}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-4">
                <div className="text-xs text-slate-500">Total Expenses</div>
                <div className="text-lg font-extrabold font-mono tabular-nums text-[#EA580C] mt-1">
                  {formatINR(financials.totalExpenses)}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-4">
                <div className="text-xs text-slate-500">Net Profit</div>
                <div
                  className={`text-lg font-extrabold font-mono tabular-nums mt-1 ${
                    financials.netProfit >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'
                  }`}
                >
                  {formatINR(financials.netProfit)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500">
                    {lang === 'bn' ? 'মোট ক্যাশ সংগ্রহ (নগদ + স্প্লিট)' : 'Cash Collected (Cash + Split Cash)'}
                  </div>
                  <div className="text-lg font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
                    {formatINR(paymentCollections.cashCollected)}
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-500">
                  POS: {formatINR(paymentCollections.posCashCollected)}
                </span>
              </div>
              <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-[#14532D] font-semibold">
                    {lang === 'bn' ? 'মোট ইউপিআই সংগ্রহ (UPI + স্প্লিট)' : 'UPI Collected (UPI + Split UPI)'}
                  </div>
                  <div className="text-lg font-extrabold font-mono tabular-nums text-[#15803D] mt-0.5">
                    {formatINR(paymentCollections.upiCollected)}
                  </div>
                </div>
                <span className="text-xs font-mono text-[#14532D]">
                  POS: {formatINR(paymentCollections.posUpiCollected)}
                </span>
              </div>
            </div>

            {/* CSV Exportable Reports */}
            <div className="rounded-2xl bg-white border border-emerald-200 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#14532D]">
                <Download className="w-4 h-4" />
                <span>CSV-Exportable Store Reports</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleExportProductsCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F0FDF4] border border-emerald-200 px-4 py-2 text-xs font-bold text-[#15803D] hover:bg-emerald-100"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Products & Stock CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportSalesCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F0FDF4] border border-emerald-200 px-4 py-2 text-xs font-bold text-[#15803D] hover:bg-emerald-100"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Orders & POS Sales CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportStockAuditCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F0FDF4] border border-emerald-200 px-4 py-2 text-xs font-bold text-[#15803D] hover:bg-emerald-100"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Stock Audit Log CSV</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Operating Expenses */}
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                <h3 className="text-sm font-bold text-slate-900">Log Store Expense</h3>
                <form onSubmit={handleAddExpenseSubmit} className="space-y-2.5 text-xs">
                  <select
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <option>Electricity & Utilities</option>
                    <option>Staff Salary</option>
                    <option>Shop Rent</option>
                    <option>Transport & Loading</option>
                    <option>Packaging & Supplies</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Expense description"
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Amount in ₹"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono"
                  />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#15803D] py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
                  >
                    Add Expense
                  </button>
                </form>

                <div className="divide-y divide-slate-100 pt-2 text-xs">
                  {expenses.map((exp) => (
                    <div key={exp.id} className="py-2 flex justify-between">
                      <div>
                        <div className="font-semibold text-slate-800">{exp.title}</div>
                        <div className="text-slate-400">
                          {exp.category} · {exp.date}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-[#DC2626]">
                        -{formatINR(exp.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Retailer Approvals & Due Collection */}
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Users className="w-4 h-4 text-[#15803D]" />
                  <span>Retailer Wholesale Accounts</span>
                </div>
                <div className="divide-y divide-slate-100 text-xs">
                  {retailers.map((r) => (
                    <div key={r.uid} className="py-3 space-y-2">
                      <div className="flex justify-between">
                        <div>
                          <div className="font-bold text-slate-900">{r.shopName}</div>
                          <div className="text-slate-500">
                            {r.ownerName} · {r.phone}
                          </div>
                        </div>
                        <span className="font-mono font-bold text-[#EA580C]">
                          Due {formatINR(r.dueBalance)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => toggleRetailerApproval(r.uid, !r.approved)}
                          className={`rounded-lg px-3 py-1.5 font-bold ${
                            r.approved
                              ? 'bg-[#F0FDF4] text-[#15803D] border border-emerald-200'
                              : 'bg-[#15803D] text-white'
                          }`}
                        >
                          {r.approved ? 'Approved ✓ (Revoke)' : 'Approve Retailer'}
                        </button>
                        {r.dueBalance > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              recordRetailerPayment(
                                r.uid,
                                Math.min(1000, r.dueBalance),
                                'Admin Cash/UPI Receipt'
                              )
                            }
                            className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Record ₹{Math.min(1000, r.dueBalance)} Paid
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB: OWNER CONTROL SYSTEM & ACCESS MANAGER */}
        {tab === 'control-system' && <OwnerControlPanel />}

        {/* TAB 8: SETTINGS & FIREBASE CONFIG SETUP */}
        {tab === 'settings' && (
          <div className="space-y-6">
            <DeliverySettingsCard />

            <div className="rounded-2xl bg-white border border-emerald-200 p-6 space-y-4">
              <div className="flex items-center gap-2 text-base font-extrabold text-[#14532D]">
                <Database className="w-5 h-5" />
                <span>Firebase Config Setup & Cloud Sync</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Pre-configured with your provisioned Firebase project and Firestore Enterprise
                database. Authentication uses <code className="font-mono">browserLocalPersistence</code>{' '}
                for offline login continuity, and Google Sign-In is restricted strictly to{' '}
                <strong className="font-mono">{STORE_INFO.ownerEmail}</strong>.
              </p>

              <label className="block space-y-1.5 text-xs">
                <span className="font-semibold text-slate-700">
                  Active Firebase Configuration JSON
                </span>
                <textarea
                  rows={10}
                  value={fbConfigJson}
                  onChange={(e) => setFbConfigJson(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 focus:border-[#15803D] focus:bg-white focus:outline-none"
                />
              </label>

              {fbTestStatus && (
                <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-[#14532D] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{fbTestStatus}</span>
                </div>
              )}

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleTestFirebase}
                  className="rounded-xl bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
                >
                  Test Firestore Connection
                </button>
                <button
                  type="button"
                  onClick={handleSaveFirebaseConfig}
                  className="rounded-xl border border-emerald-200 bg-[#F0FDF4] px-4 py-2.5 text-xs font-bold text-[#15803D] hover:bg-emerald-100"
                >
                  Save Custom Config Override
                </button>
                <button
                  type="button"
                  onClick={() => {
                    saveCustomFirebaseConfig(null);
                    toggleLocalDemoMode(false);
                    setFbConfigJson(JSON.stringify(getActiveFirebaseConfig(), null, 2));
                    setFbTestStatus('Restored default provisioned Firebase configuration.');
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Reset Default
                </button>
                <button
                  type="button"
                  data-testid="toggle-local-demo-mode"
                  onClick={() => {
                    const nextDemo = firebaseConfigured;
                    toggleLocalDemoMode(nextDemo);
                    setFbTestStatus(
                      nextDemo
                        ? 'Switched to Local Demo Mode (orders save only on this device).'
                        : 'Re-enabled Firebase Cloud Sync.'
                    );
                  }}
                  className={`rounded-xl px-4 py-2.5 text-xs font-bold ${
                    firebaseConfigured
                      ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                      : 'bg-[#15803D] text-white hover:bg-[#14532D]'
                  }`}
                >
                  {firebaseConfigured ? 'Switch to Local Demo Mode' : 'Enable Firebase Cloud Sync'}
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Install PWA for Offline POS</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Install on counter PC or mobile devices for 100% offline IndexedDB + Service Worker reliability.
                </p>
              </div>
              <PWAInstallButton lang={lang} variant="full" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
