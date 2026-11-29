import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  AdboardBanner,
  BankingLedgerConfig,
  BankingMethod,
  BankingServiceMode,
  BankingTransaction,
  BankingTxStatus,
  BankingTxType,
  BusDepartureSlot,
  BusType,
  CartItem,
  CommissionEntry,
  CommissionMemberRole,
  CommissionPayout,
  CommissionPayoutMode,
  CommissionPayoutRequest,
  CommissionRules,
  CommissionTriggerType,
  CustomerAccount,
  CustomerSession,
  DeliverySettings,
  DocumentApplication,
  DocumentApplicationStatus,
  DocumentAttachment,
  DocumentPaymentMode,
  DocumentPaymentOption,
  DocumentPaymentStatus,
  DocumentService,
  DutyStatusState,
  ExpenseEntry,
  FlightCabinClass,
  FlightTripType,
  FulfillmentType,
  Lang,
  LoginActivityLog,
  LoginTab,
  LowStockAlertSettings,
  LowStockThresholdMode,
  MobileVerificationMethod,
  MovieSeatCategory,
  MovieSeatPreference,
  Order,
  OrderStatus,
  PaymentMethod,
  PortalRole,
  PosBill,
  PosBillItem,
  PosPaymentMethod,
  Product,
  ProductCategoryItem,
  PurchaseOrder,
  RetailerAccount,
  RiderLiveLocation,
  StaffAccount,
  StaffPermission,
  StaffSession,
  StockActionType,
  StockMovement,
  StoreFeatureToggles,
  StorefrontPage,
  StoreNote,
  StoreNoteChecklistItem,
  StoreReminder,
  StoreReminderCategory,
  Supplier,
  SyncQueueItem,
  TicketBookingType,
  TopUpGame,
  TopUpOrder,
  TopUpOrderStatus,
  TrainBooking,
  TrainBookingStatus,
  TrainPassenger,
  TrainQuota,
  TrainTravelClass,
  UdharCustomer,
  UdharPaymentMode,
  UdharTransactionType,
} from '../types/store';
import {
  dbDeleteProduct,
  dbEnqueueSync,
  dbGetAllSyncQueue,
  dbGetMeta,
  dbPutExpense,
  dbPutOrder,
  dbPutPosBill,
  dbPutProduct,
  dbPutPurchase,
  dbPutRetailer,
  dbPutStockMovement,
  dbPutSupplier,
  dbRemoveSync,
  dbSetMeta,
  initializeAndLoadOfflineStore,
} from '../lib/offlineDb';
import {
  auth,
  isFirebaseConfigured,
  pushDocToFirestore,
  saveCommissionEntryToFirestore,
  saveCommissionPayoutRequestToFirestore,
  saveCommissionPayoutToFirestore,
  saveCommissionRulesToFirestore,
  saveDeliverySettingsToFirestore,
  saveDutyStatusToFirestore,
  saveLowStockSettingsToFirestore,
  saveOrderDirectToFirestore,
  saveRiderLocationToFirestore,
  saveTopUpGameToFirestore,
  deleteTopUpGameFromFirestore,
  saveTopUpOrderDirectToFirestore,
  saveDocumentServiceToFirestore,
  deleteDocumentServiceFromFirestore,
  saveDocumentApplicationToFirestore,
  submitDocumentLiveOtpToFirestore,
  subscribeToDocumentServices,
  subscribeToDocumentApplications,
  saveTrainBookingToFirestore,
  subscribeToTrainBookings,
  saveBankingTransactionToFirestore,
  subscribeToBankingTransactions,
  saveBankingLedgerConfigToFirestore,
  subscribeToBankingLedgerConfig,
  saveProductCategoryToFirestore,
  deleteProductCategoryFromFirestore,
  subscribeToProductCategories,
  setLocalDemoMode,
  signInWithEmail,
  signInWithGoogleOwner,
  signOutFirebase,
  subscribeToAllOrders,
  subscribeToAllTopUpOrders,
  subscribeToCommissionEntries,
  subscribeToCommissionPayoutRequests,
  subscribeToCommissionPayouts,
  subscribeToCommissionRules,
  subscribeToCustomerOrders,
  subscribeToCustomerTopUpOrders,
  subscribeToDeliverySettings,
  subscribeToDutyStatus,
  subscribeToLowStockSettings,
  subscribeToPosBills,
  subscribeToProducts,
  subscribeToRiderLocations,
  subscribeToTopUpGames,
  buildFirestoreRiderLocationPayload,
} from '../lib/firebase';
import {
  DEFAULT_LOW_STOCK_SETTINGS,
  clampLowStockThreshold,
  mergeRemoteProductsWithLocal,
  normalizeLowStockSettings,
} from '../utils/lowStockLogic';
import { mergeRemotePosBillsWithLocal } from '../utils/posAnalyticsLogic';
import {
  DEFAULT_TOPUP_GAMES,
  SAMPLE_TOPUP_ORDERS,
  buildFirestoreTopUpGamePayload,
  buildFirestoreTopUpOrderPayload,
  computePackProfit,
  mergeRemoteTopUpGamesWithLocal,
  mergeRemoteTopUpOrdersWithLocal,
  validateTopUpSubmission,
} from '../utils/gameTopUpLogic';
import {
  DEFAULT_DOCUMENT_SERVICES,
  buildFirestoreDocumentApplicationPayload,
  buildFirestoreDocumentServicePayload,
  buildSampleDocumentApplications,
  generateDocumentApplicationCode,
  isValidLiveOtpCode,
  mergeRemoteDocumentApplicationsWithLocal,
  mergeRemoteDocumentServicesWithLocal,
  validateDocumentApplicationInput,
} from '../utils/documentApplyLogic';
import {
  DEFAULT_PRODUCT_CATEGORIES,
  buildFirestoreProductCategoryPayload,
  doesProductMatchCategory,
  mergeRemoteProductCategoriesWithLocal,
  reorderCategories,
  sanitizeCategoryId,
  sortProductCategories,
  validateProductCategoryInput,
} from '../utils/categoryLogic';
import {
  buildFirestoreTrainBookingPayload,
  buildSampleTrainBookings,
  generateTicketBookingCode,
  getDefaultServiceChargeForType,
  getTicketType,
  getTicketTypeLabel,
  isValidBookingRef,
  mergeRemoteTrainBookingsWithLocal,
  validateTicketBookingInput,
} from '../utils/trainTicketLogic';
import {
  DEFAULT_BANKING_LEDGER_CONFIG,
  buildFirestoreBankingLedgerConfigPayload,
  buildFirestoreBankingTxPayload,
  buildSampleBankingTransactions,
  generateBankingTxCode,
  mergeRemoteBankingTransactionsWithLocal,
  normalizeBankingLedgerConfig,
  validateBankingTransactionInput,
} from '../utils/miniBankingLogic';
import {
  CommissionMemberCandidate,
  DEFAULT_COMMISSION_RULES,
  SAMPLE_COMMISSION_ENTRIES,
  SAMPLE_COMMISSION_PAYOUTS,
  buildDeterministicCommissionEntryId,
  buildFirestoreCommissionEntryPayload,
  buildFirestoreCommissionPayoutPayload,
  buildFirestoreCommissionPayoutRequestPayload,
  buildFirestoreCommissionRulesPayload,
  calculateDeliveryCommission,
  calculatePickerCommission,
  calculateRetailerOrderCommission,
  collectCommissionMembers,
  hasDuplicateCommissionForOrder,
  isEligibleForFirstOrderCustomerReferral,
  mergeRemoteCommissionEntries,
  mergeRemoteCommissionPayoutRequests,
  mergeRemoteCommissionPayouts,
  normalizeCommissionRules,
  resolveReferralCodeOwner,
  sanitizeReferralCode,
} from '../utils/commissionLogic';
import {
  DEFAULT_DELIVERY_SETTINGS,
  DEFAULT_FEATURE_TOGGLES,
  SAMPLE_ADBOARD_BANNERS,
  STORE_INFO,
} from '../data/storeConfig';
import {
  applyUdharTransaction,
  authenticateStaffPin,
  buildFirestoreOrderPayload,
  canSyncQueueItemToFirestore,
  clampCartQuantity,
  countDeliveryActiveOrders,
  countPendingOrders,
  countPickerAssignedOrders,
  countUnreadPendingOrders,
  createDefaultStaffAccounts,
  formatINR,
  getAllowedPortalRolesForSession,
  getDefaultPermissionsForRole,
  getUnreadPendingOrderIds,
  hashPin,
  isSessionInvalidated,
  mergeRemoteOrdersWithLocal,
  normalizeDeliverySettings,
  normalizeDutyStatus,
  resolveTargetPortalRoleAfterLogin,
  shouldPlayNewOrderSound,
  shouldTriggerHighPendingAlarm,
  sortOrdersPendingFirst,
  toIstDateKey,
  validateDeliverySettingsInput,
  validatePinFormat,
} from '../utils/storeLogic';
import {
  BrowserNotificationPermission,
  getBrowserNotificationPermission,
  playNewOrderChime,
  playUrgentPendingAlarmPulse,
  requestOrderNotificationPermission,
  showBrowserOrderNotification,
} from '../utils/orderAlertAudio';
import {
  mergeStaffWithRiderLocations,
  normalizeRiderLocation,
  sanitizeRiderTip,
} from '../utils/operationsLogic';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

const STAFF_SESSION_KEY = 'shajahan_staff_session_v1';
const CUSTOMER_SESSION_KEY = 'shajahan_customer_session_v1';
const SESSION_EPOCH_KEY = 'shajahan_session_epoch_v1';
const CART_STORAGE_KEY = 'shajahan_cart_v1';
const LANG_STORAGE_KEY = 'shajahan_lang_v1';
const UDHAR_STORAGE_KEY = 'shajahan_udhar_v1';
const REMINDERS_STORAGE_KEY = 'shajahan_reminders_v1';
const NOTES_STORAGE_KEY = 'shajahan_notes_v1';
const SEEN_ORDERS_STORAGE_KEY = 'shajahan_seen_order_ids_v1';
const DUTY_STATUS_STORAGE_KEY = 'shajahan_duty_status_v1';
const DELIVERY_SETTINGS_STORAGE_KEY = 'shajahan_delivery_settings_v1';
const LOW_STOCK_SETTINGS_STORAGE_KEY = 'shajahan_low_stock_settings_v1';
const RIDER_LOCATIONS_STORAGE_KEY = 'shajahan_rider_locations_v1';
const TOPUP_GAMES_STORAGE_KEY = 'shajahan_topup_games_v1';
const TOPUP_ORDERS_STORAGE_KEY = 'shajahan_topup_orders_v1';
const LOCAL_TOPUP_IDS_STORAGE_KEY = 'shajahan_local_topup_order_ids_v1';
const COMMISSION_RULES_STORAGE_KEY = 'shajahan_commission_rules_v1';
const COMMISSION_ENTRIES_STORAGE_KEY = 'shajahan_commission_entries_v1';
const COMMISSION_PAYOUTS_STORAGE_KEY = 'shajahan_commission_payouts_v1';
const COMMISSION_REQUESTS_STORAGE_KEY = 'shajahan_commission_requests_v1';
const DOC_SERVICES_STORAGE_KEY = 'shajahan_doc_services_v1';
const DOC_APPLICATIONS_STORAGE_KEY = 'shajahan_doc_applications_v1';
const LOCAL_DOC_APP_IDS_STORAGE_KEY = 'shajahan_local_doc_app_ids_v1';
const TRAIN_BOOKINGS_STORAGE_KEY = 'shajahan_train_bookings_v1';
const LOCAL_TRAIN_CODES_STORAGE_KEY = 'shajahan_local_train_codes_v1';
const BANKING_TXS_STORAGE_KEY = 'shajahan_banking_txs_v1';
const LOCAL_BANKING_CODES_STORAGE_KEY = 'shajahan_local_banking_codes_v1';
const BANKING_CONFIG_STORAGE_KEY = 'shajahan_banking_config_v1';
const PRODUCT_CATEGORIES_STORAGE_KEY = 'shajahan_product_categories_v1';
const ORDERS_BROADCAST_CHANNEL = 'shajahan_orders_live_sync_v1';
const DUTY_BROADCAST_CHANNEL = 'shajahan_duty_status_sync_v1';
const DELIVERY_SETTINGS_BROADCAST_CHANNEL = 'shajahan_delivery_settings_sync_v1';
const LOW_STOCK_SETTINGS_BROADCAST_CHANNEL = 'shajahan_low_stock_settings_sync_v1';
const RIDER_LOCATIONS_BROADCAST_CHANNEL = 'shajahan_rider_locations_sync_v1';
const TOPUP_BROADCAST_CHANNEL = 'shajahan_topup_live_sync_v1';
const COMMISSION_BROADCAST_CHANNEL = 'shajahan_commission_live_sync_v1';
const DOC_BROADCAST_CHANNEL = 'shajahan_doc_apply_live_sync_v1';
const TRAIN_BROADCAST_CHANNEL = 'shajahan_train_booking_live_sync_v1';
const BANKING_BROADCAST_CHANNEL = 'shajahan_mini_banking_live_sync_v1';
const PRODUCT_CATEGORIES_BROADCAST_CHANNEL = 'shajahan_product_categories_live_sync_v1';

function createInitialUdharAccounts(): UdharCustomer[] {
  const today = toIstDateKey(new Date().toISOString());
  const now = new Date().toISOString();
  return [
    {
      id: 'udh-1001',
      name: 'রফিকুল ইসলাম (Rafiqul Islam)',
      phone: '9832114455',
      village: 'Jathigram Paschim Para',
      openingDue: 850,
      currentDue: 650,
      transactions: [
        {
          id: 'utx-1002',
          type: 'PAYMENT',
          amount: 200,
          date: today,
          paymentMode: 'UPI',
          note: 'Part payment via UPI',
          createdAt: now,
        },
        {
          id: 'utx-1001',
          type: 'DUE',
          amount: 850,
          date: today,
          note: 'Monthly rice, oil & spices',
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'udh-1002',
      name: 'তাপস মণ্ডল (Tapas Mondal)',
      phone: '9733882210',
      village: 'Jathigram Bazar Road',
      openingDue: 420,
      currentDue: 420,
      transactions: [
        {
          id: 'utx-1003',
          type: 'DUE',
          amount: 420,
          date: today,
          note: 'Tea, sugar & biscuits',
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createInitialStoreReminders(): StoreReminder[] {
  const nowDate = new Date();
  const today = toIstDateKey(nowDate.toISOString());
  const plus3 = toIstDateKey(new Date(nowDate.getTime() + 3 * 86_400_000).toISOString());
  const now = nowDate.toISOString();
  return [
    {
      id: 'rem-1001',
      title: 'হোলসেল ডাল ও তেল সাপ্লায়ার পেমেন্ট (Supplier Payment)',
      date: plus3,
      category: 'supplier',
      amount: 6500,
      note: 'Bengal Agro Distributors invoice settlement',
      completed: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'rem-1002',
      title: 'মাসিক স্টক ও এক্সপায়ারি চেক (Monthly Expiry Audit)',
      date: today,
      category: 'custom',
      note: 'Verify biscuit & oil shelf batches',
      completed: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createInitialStoreNotes(): StoreNote[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'note-1001',
      title: 'কালকের বাজারের লিস্ট',
      content: 'সকাল ৭টার আগে পাইকারি বাজার থেকে আনতে হবে।',
      checklist: [
        { id: 'chk-1', text: 'মিনিকেট চাল ২৫ কেজি × ৪ বস্তা', done: false },
        { id: 'chk-2', text: 'সয়াবিন তেল ১ লিটার × ২ কার্টন', done: false },
        { id: 'chk-3', text: 'চিনি ও চা পাতা নতুন স্টক', done: true },
      ],
      pinned: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'note-1002',
      title: 'হোলসেলারকে কল করতে হবে',
      content: 'নতুন বিস্কুট ও ডিটারজেন্ট রেট লিস্ট জানতে হবে।',
      checklist: [
        { id: 'chk-4', text: 'Parle-G & Marie ডিস্ট্রিবিউটর', done: false },
        { id: 'chk-5', text: 'মাসিক ডিসকাউন্ট স্কিম কনফার্ম', done: false },
      ],
      pinned: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'note-1003',
      title: 'দোকানের খরচ',
      content: 'এই সপ্তাহের ছোটখাটো খুচরো হিসাব।',
      checklist: [
        { id: 'chk-6', text: 'দোকানের ইলেকট্রিক বিল জমা', done: false },
        { id: 'chk-7', text: 'ক্যারি ব্যাগ ও রোল পেপার কেনা', done: true },
      ],
      pinned: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'warning' | 'error';
}

interface StoreContextValue {
  // Language & navigation
  lang: Lang;
  setLang: (lang: Lang) => void;
  page: StorefrontPage;
  setPage: (page: StorefrontPage) => void;
  selectedProductId: string | null;
  setSelectedProductId: (id: string | null) => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  loginInitialTab: LoginTab;
  openLoginPage: (tab?: LoginTab) => void;

  // Connectivity & sync
  isOnline: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  lastSyncedAt: string | null;
  syncNow: () => Promise<void>;
  firebaseConfigured: boolean;
  isOwnerFirebaseAuthed: boolean;
  isRealtimeOrdersConnected: boolean;
  realtimeOrdersError: string | null;
  isRealtimeInventoryConnected: boolean;
  inventoryLastCheckedAt: string | null;
  refreshFirebaseConfigState: () => void;
  toggleLocalDemoMode: (enabled: boolean) => void;
  unreadOrderCount: number;
  unreadOrderIds: string[];
  markOrdersAsSeen: () => void;

  // Direct Portal Access, Duty Switches, New Order Alert & High Pending Alarm (> 5)
  openPortalRole: (role: PortalRole) => void;
  openOperationsDashboard: () => void;
  openGoogleDrive: () => void;
  openGoogleSheets: () => void;
  openGmail: () => void;
  openGoogleTasks: () => void;
  openGoogleForms: () => void;
  openGoogleDocs: () => void;
  requestedAdminTab: string | null;
  clearRequestedAdminTab: () => void;
  pickerDutyOn: boolean;
  deliveryDutyOn: boolean;
  setPickerDutyOn: (active: boolean) => Promise<void>;
  setDeliveryDutyOn: (active: boolean) => Promise<void>;
  riderLocations: RiderLiveLocation[];
  updateRiderLiveLocation: (
    riderId: string,
    partial: {
      lat?: number | null;
      lng?: number | null;
      accuracyMeters?: number;
      dutyOn?: boolean;
      lastUpdated?: string;
    }
  ) => Promise<void>;
  setStaffMemberDuty: (staffId: string, dutyOn: boolean) => Promise<void>;
  settleRiderCodCash: (riderId: string, totalCodCollectedToday: number) => Promise<void>;
  pickerAssignedCount: number;
  deliveryActiveCount: number;
  pendingOrdersCount: number;
  isHighPendingAlert: boolean;
  isHighPendingAlarmMuted: boolean;
  isHighPendingAlarmSoundActive: boolean;
  isHighPendingSoundPausedByDuty: boolean;
  muteHighPendingAlarm: () => void;
  unmuteHighPendingAlarm: () => void;
  activeOrderAlert: Order | null;
  dismissOrderAlert: () => void;
  viewOrderFromAlert: () => void;
  notificationPermission: BrowserNotificationPermission;
  enableBrowserNotifications: () => Promise<void>;

  // Core data
  isHydrated: boolean;
  products: Product[];
  adboardBanners: AdboardBanner[];
  orders: Order[];
  posBills: PosBill[];
  stockMovements: StockMovement[];
  suppliers: Supplier[];
  purchases: PurchaseOrder[];
  expenses: ExpenseEntry[];
  retailers: RetailerAccount[];

  // Cart
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartSavings: number;
  addToCart: (productId: string, qtyDelta?: number) => void;
  setCartQuantity: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;

  // Storefront actions
  placeOnlineOrder: (input: {
    customerName: string;
    customerPhone: string;
    address: string;
    fulfillmentType: FulfillmentType;
    paymentMethod: PaymentMethod;
    notes: string;
    riderTip?: number;
    referralCode?: string;
    orderType?: 'retail' | 'wholesale';
    customItems?: { productId: string; quantity: number; overridePrice?: number }[];
  }) => Promise<Order>;

  // POS & Inventory actions
  createPosBill: (input: {
    items: PosBillItem[];
    discount: number;
    paymentMethod: PosPaymentMethod;
    cashAmount?: number;
    upiAmount?: number;
    customerName: string;
    customerPhone: string;
  }) => Promise<PosBill>;
  adjustProductStock: (
    productId: string,
    action: StockActionType,
    quantity: number,
    note: string
  ) => Promise<void>;
  saveProduct: (product: Product) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  clearSampleProducts: () => Promise<void>;
  saveAdboardBanner: (banner: AdboardBanner) => Promise<void>;
  toggleAdboardBanner: (bannerId: string, active: boolean) => Promise<void>;
  deleteAdboardBanner: (bannerId: string) => Promise<void>;
  reorderAdboardBanner: (bannerId: string, direction: 'up' | 'down') => Promise<void>;

  // Orders, Picker, Delivery, Suppliers, Accounts, Retailers
  updateOrderStatus: (
    orderId: string,
    updates: Partial<Pick<Order, 'status' | 'paymentStatus' | 'assignedPicker' | 'assignedDelivery' | 'items'>>
  ) => Promise<void>;
  addSupplier: (supplier: Omit<Supplier, 'id'>) => Promise<void>;
  recordPurchase: (purchase: Omit<PurchaseOrder, 'id' | 'totalCost'>) => Promise<void>;
  addExpense: (expense: Omit<ExpenseEntry, 'id' | 'createdAt'>) => Promise<void>;
  toggleRetailerApproval: (retailerUid: string, approved: boolean) => Promise<void>;
  recordRetailerPayment: (retailerUid: string, amount: number, note: string) => Promise<void>;

  // Auth & Portals
  firebaseUser: User | null;
  staffSession: StaffSession | null;
  customerSession: CustomerSession | null;
  activePortalRole: PortalRole;
  setActivePortalRole: (role: PortalRole) => void;
  loginWithGoogleOwner: () => Promise<{ ok: boolean; error?: string }>;
  loginWithEmailPassword: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithStaffPin: (pin: string) => { ok: boolean; error?: string };
  loginCustomer: (identifier: string) => Promise<{ ok: boolean; error?: string }>;
  registerCustomer: (input: {
    name: string;
    phone: string;
    email: string;
    village?: string;
    landmark?: string;
    fullAddress?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateCustomerProfile: (updates: {
    name?: string;
    phone?: string;
    email?: string;
    village?: string;
    landmark?: string;
    fullAddress?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  logoutCustomer: () => void;
  loginRetailerAccount: (identifier: string) => Promise<{ ok: boolean; error?: string }>;
  registerRetailer: (input: {
    shopName: string;
    ownerName: string;
    phone: string;
    email: string;
  }) => Promise<{ ok: boolean; error?: string; retailer?: RetailerAccount }>;
  logoutPortal: () => Promise<void>;
  logoutAll: () => Promise<void>;

  // Owner Control System & Access Manager
  staffAccounts: StaffAccount[];
  featureToggles: StoreFeatureToggles;
  loginLogs: LoginActivityLog[];
  sessionEpoch: number;
  saveStaffAccount: (input: {
    id?: string;
    name: string;
    role: Exclude<PortalRole, 'retailer'>;
    permissions: StaffPermission[];
    pin?: string;
    enabled?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  toggleStaffAccount: (staffId: string, enabled: boolean) => Promise<{ ok: boolean; error?: string }>;
  resetStaffPin: (staffId: string, newPin: string) => Promise<{ ok: boolean; error?: string }>;
  deleteStaffAccount: (staffId: string) => Promise<{ ok: boolean; error?: string }>;
  updateFeatureToggles: (updates: Partial<StoreFeatureToggles>) => Promise<void>;
  deliverySettings: DeliverySettings;
  updateDeliverySettings: (input: {
    deliveryRadiusKm: number | string;
    estimatedDeliveryTimeEn: string;
    estimatedDeliveryTimeBn?: string;
    storeLat: number | string;
    storeLng: number | string;
  }) => Promise<{ ok: boolean; error?: string }>;
  resetDeliverySettings: () => Promise<void>;
  lowStockSettings: LowStockAlertSettings;
  updateLowStockSettings: (updates: {
    mode?: LowStockThresholdMode;
    globalThreshold?: number;
  }) => Promise<void>;
  applyGlobalThresholdToAllProducts: (threshold: number) => Promise<void>;
  forceLogoutStaffSessions: () => Promise<void>;
  clearLoginLogs: () => Promise<void>;

  // Udhar Khata (Customer Due Ledger) & Store Tools (Calendar, Notes, POS Quick-Add)
  udharAccounts: UdharCustomer[];
  addUdharCustomer: (input: {
    name: string;
    phone: string;
    village: string;
    openingDue: number;
  }) => Promise<{ ok: boolean; customer?: UdharCustomer; error?: string }>;
  recordUdharTransaction: (
    customerId: string,
    input: {
      type: UdharTransactionType;
      amount: number;
      date: string;
      paymentMode?: UdharPaymentMode;
      note: string;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteUdharCustomer: (customerId: string) => Promise<void>;

  storeReminders: StoreReminder[];
  saveStoreReminder: (input: {
    id?: string;
    title: string;
    date: string;
    category: StoreReminderCategory;
    amount?: number;
    note?: string;
    completed?: boolean;
  }) => Promise<void>;
  toggleStoreReminder: (reminderId: string) => Promise<void>;
  deleteStoreReminder: (reminderId: string) => Promise<void>;

  storeNotes: StoreNote[];
  saveStoreNote: (input: {
    id?: string;
    title: string;
    content: string;
    checklist: StoreNoteChecklistItem[];
    pinned?: boolean;
  }) => Promise<void>;
  togglePinStoreNote: (noteId: string) => Promise<void>;
  toggleNoteChecklistItem: (noteId: string, itemId: string) => Promise<void>;
  deleteStoreNote: (noteId: string) => Promise<void>;

  pendingPosProductId: string | null;
  sendProductToPosBill: (productId: string) => void;
  clearPendingPosProduct: () => void;

  // Game Top-Up & Digital Vouchers Module
  topUpGames: TopUpGame[];
  topUpOrders: TopUpOrder[];
  localTopUpOrderIds: string[];
  saveTopUpGame: (game: TopUpGame) => Promise<void>;
  deleteTopUpGame: (gameId: string) => Promise<void>;
  submitTopUpOrder: (input: {
    gameId: string;
    packId: string;
    targetId: string;
    inGameName?: string;
    customerName: string;
    customerPhone: string;
    utrNumber: string;
    referralCode?: string;
  }) => Promise<{ ok: boolean; order?: TopUpOrder; error?: string }>;
  updateTopUpOrderStatus: (
    orderId: string,
    updates: {
      status: TopUpOrderStatus;
      redeemCode?: string;
      deliveryNote?: string;
    }
  ) => Promise<void>;

  // E-Commission System (Rules, Ledger, Payouts & Requests)
  commissionRules: CommissionRules;
  commissionEntries: CommissionEntry[];
  commissionPayouts: CommissionPayout[];
  commissionPayoutRequests: CommissionPayoutRequest[];
  commissionMembers: CommissionMemberCandidate[];
  updateCommissionRules: (
    updates: Partial<Omit<CommissionRules, 'id' | 'updatedAt' | 'updatedBy'>>
  ) => Promise<void>;
  settleMemberCommission: (input: {
    memberId: string;
    memberName: string;
    memberRole: CommissionMemberRole;
    memberPhone?: string;
    paymentMode: CommissionPayoutMode;
    note?: string;
    requestId?: string;
  }) => Promise<{ ok: boolean; payout?: CommissionPayout; error?: string }>;
  requestCommissionPayout: (input: {
    memberId: string;
    memberName: string;
    memberRole: CommissionMemberRole;
    memberPhone?: string;
    preferredMode: CommissionPayoutMode;
    note?: string;
  }) => Promise<{ ok: boolean; request?: CommissionPayoutRequest; error?: string }>;
  dismissPayoutRequest: (requestId: string) => Promise<void>;

  // Product Categories System (Storefront + Offline POS + Owner Admin)
  productCategories: ProductCategoryItem[];
  saveProductCategory: (
    category: Omit<ProductCategoryItem, 'id' | 'updatedAt' | 'synced'> & { id?: string }
  ) => Promise<{ ok: boolean; category?: ProductCategoryItem; error?: string }>;
  toggleProductCategoryEnabled: (categoryId: string) => Promise<void>;
  reorderProductCategory: (categoryId: string, direction: 'up' | 'down') => Promise<void>;
  deleteProductCategory: (categoryId: string, fallbackCategoryName?: string) => Promise<void>;

  // Online Document Apply & Cyber Cafe Module
  documentServices: DocumentService[];
  documentApplications: DocumentApplication[];
  localDocumentAppIds: string[];
  saveDocumentService: (service: DocumentService) => Promise<void>;
  deleteDocumentService: (serviceId: string) => Promise<void>;
  toggleDocumentServiceEnabled: (serviceId: string) => Promise<void>;
  submitDocumentApplication: (input: {
    serviceId: string;
    applicantName: string;
    parentName: string;
    dob: string;
    mobile: string;
    mobileVerified: boolean;
    mobileVerificationMethod?: MobileVerificationMethod;
    address: string;
    notes?: string;
    paymentOption: DocumentPaymentOption;
    utrNumber?: string;
    attachments: DocumentAttachment[];
  }) => Promise<{ ok: boolean; application?: DocumentApplication; error?: string }>;
  reuploadApplicationDocuments: (
    applicationId: string,
    newAttachments: DocumentAttachment[]
  ) => Promise<{ ok: boolean; error?: string }>;
  updateDocumentApplication: (
    applicationId: string,
    updates: {
      status?: DocumentApplicationStatus;
      paymentStatus?: DocumentPaymentStatus;
      paymentMode?: DocumentPaymentMode;
      govtRefNumber?: string;
      ownerNote?: string;
      finalDocument?: DocumentAttachment | null;
    }
  ) => Promise<void>;
  requestDocumentLiveOtp: (
    applicationId: string,
    purpose?: string
  ) => Promise<DocumentApplication | null>;
  submitDocumentLiveOtp: (
    applicationId: string,
    otpCode: string
  ) => Promise<{ ok: boolean; error?: string }>;
  clearDocumentLiveOtp: (
    applicationId: string,
    nextStatus?: DocumentApplicationStatus
  ) => Promise<void>;
  saveDocumentFileBlob: (fileId: string, dataUrl: string) => Promise<void>;
  loadDocumentFileBlob: (fileId: string) => Promise<string | null>;

  // Unified 4-in-1 Travel & Ticket Booking Hub (Train • Bus • Flight • Movie)
  trainBookings: TrainBooking[];
  localTrainBookingCodes: string[];
  submitTrainBooking: (input: {
    bookingType?: TicketBookingType;
    fromStation: string;
    toStation: string;
    journeyDate: string;
    preferredTrain?: string;
    travelClass?: TrainTravelClass;
    quota?: TrainQuota;
    busType?: BusType;
    preferredDepartureSlot?: BusDepartureSlot;
    boardingPoint?: string;
    droppingPoint?: string;
    tripType?: FlightTripType;
    returnDate?: string;
    cabinClass?: FlightCabinClass;
    preferredAirline?: string;
    contactEmail?: string;
    movieName?: string;
    cinemaHall?: string;
    showTime?: string;
    seatCategory?: MovieSeatCategory;
    ticketCount?: number;
    seatPreference?: MovieSeatPreference;
    passengers: TrainPassenger[];
    contactMobile: string;
    customerName?: string;
    paymentOption: DocumentPaymentOption;
    utrNumber?: string;
    estimatedAmount?: number;
  }) => Promise<{ ok: boolean; booking?: TrainBooking; error?: string }>;
  updateTrainBooking: (
    bookingId: string,
    updates: {
      status?: TrainBookingStatus;
      pnrNumber?: string;
      trainNoAndName?: string;
      seatOrScreenInfo?: string;
      departureTime?: string;
      actualTicketFare?: number;
      serviceCharge?: number;
      paymentStatus?: DocumentPaymentStatus;
      paymentMode?: DocumentPaymentMode;
      ownerNote?: string;
      eTicketFile?: DocumentAttachment | null;
    }
  ) => Promise<{ ok: boolean; error?: string }>;

  // Mini Banking Module (Cash Withdrawal & Deposit)
  bankingTransactions: BankingTransaction[];
  localBankingTxCodes: string[];
  bankingLedgerConfig: BankingLedgerConfig;
  submitCustomerBankingRequest: (input: {
    txType: BankingTxType;
    method: BankingMethod;
    serviceMode: Exclude<BankingServiceMode, 'walkin_counter'>;
    customerName: string;
    customerMobile: string;
    bankName: string;
    amount: number;
    beneficiaryName?: string;
    accountOrUpi?: string;
    ifscCode?: string;
    preferredSlot?: string;
    addressNote?: string;
  }) => Promise<{ ok: boolean; transaction?: BankingTransaction; error?: string }>;
  logWalkinBankingTransaction: (input: {
    txType: BankingTxType;
    method: BankingMethod;
    customerName: string;
    customerMobile: string;
    bankName: string;
    amount: number;
    serviceCharge: number;
    rrnNumber?: string;
    beneficiaryName?: string;
    accountOrUpi?: string;
    ifscCode?: string;
    ownerNote?: string;
  }) => Promise<{ ok: boolean; transaction?: BankingTransaction; error?: string }>;
  updateBankingTransaction: (
    txId: string,
    updates: {
      status?: BankingTxStatus;
      rrnNumber?: string;
      serviceCharge?: number;
      ownerNote?: string;
    }
  ) => Promise<void>;
  saveBankingLedgerConfig: (updates: Partial<BankingLedgerConfig>) => Promise<void>;

  // Toast
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();

  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'bn') return saved;
    } catch {
      // ignore
    }
    return 'bn'; // Bengali default per store specification
  });

  const [page, setPage] = useState<StorefrontPage>('home');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loginInitialTab, setLoginInitialTab] = useState<LoginTab>('customer');

  const [isHydrated, setIsHydrated] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [adboardBanners, setAdboardBanners] = useState<AdboardBanner[]>(SAMPLE_ADBOARD_BANNERS);
  const [orders, setOrders] = useState<Order[]>([]);
  const [posBills, setPosBills] = useState<PosBill[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [expenses, setExpenses] = useState<ExpenseEntry[]>([]);
  const [retailers, setRetailers] = useState<RetailerAccount[]>([]);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Access Control & Customer State
  const [staffAccounts, setStaffAccounts] = useState<StaffAccount[]>(() => createDefaultStaffAccounts());
  const [featureToggles, setFeatureToggles] = useState<StoreFeatureToggles>(DEFAULT_FEATURE_TOGGLES);
  const [loginLogs, setLoginLogs] = useState<LoginActivityLog[]>([]);
  const [customerAccounts, setCustomerAccounts] = useState<CustomerAccount[]>([]);
  const [udharAccounts, setUdharAccounts] = useState<UdharCustomer[]>(() => {
    try {
      const saved = localStorage.getItem(UDHAR_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as UdharCustomer[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return createInitialUdharAccounts();
  });
  const [storeReminders, setStoreReminders] = useState<StoreReminder[]>(() => {
    try {
      const saved = localStorage.getItem(REMINDERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as StoreReminder[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return createInitialStoreReminders();
  });
  const [storeNotes, setStoreNotes] = useState<StoreNote[]>(() => {
    try {
      const saved = localStorage.getItem(NOTES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as StoreNote[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return createInitialStoreNotes();
  });
  const [pendingPosProductId, setPendingPosProductId] = useState<string | null>(null);
  const [sessionEpoch, setSessionEpoch] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(SESSION_EPOCH_KEY) || '1');
      return Number.isFinite(saved) && saved >= 1 ? saved : 1;
    } catch {
      return 1;
    }
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [staffSession, setStaffSession] = useState<StaffSession | null>(() => {
    try {
      const saved = localStorage.getItem(STAFF_SESSION_KEY);
      return saved ? (JSON.parse(saved) as StaffSession) : null;
    } catch {
      return null;
    }
  });
  const [customerSession, setCustomerSession] = useState<CustomerSession | null>(() => {
    try {
      const saved = localStorage.getItem(CUSTOMER_SESSION_KEY);
      return saved ? (JSON.parse(saved) as CustomerSession) : null;
    } catch {
      return null;
    }
  });
  const [activePortalRole, setActivePortalRole] = useState<PortalRole>('pos');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const syncInFlightRef = useRef(false);

  // Cross-device Firestore sync & unread Pending orders state
  const [firebaseConfigured, setFirebaseConfigured] = useState<boolean>(() => isFirebaseConfigured());
  const [isRealtimeOrdersConnected, setIsRealtimeOrdersConnected] = useState<boolean>(false);
  const [realtimeOrdersError, setRealtimeOrdersError] = useState<string | null>(null);
  const [isRealtimeInventoryConnected, setIsRealtimeInventoryConnected] = useState<boolean>(false);
  const [inventoryLastCheckedAt, setInventoryLastCheckedAt] = useState<string | null>(null);
  const [seenOrderIds, setSeenOrderIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(SEEN_ORDERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as string[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return ['ord-1001', 'ord-1002', 'ord-1003'];
  });
  const initialOrdersSnapshotDoneRef = useRef(false);

  // Picker & Delivery ON/OFF Duty switches (localStorage + BroadcastChannel + Firestore sync)
  const [dutyStatus, setDutyStatus] = useState<DutyStatusState>(() => {
    try {
      const saved = localStorage.getItem(DUTY_STATUS_STORAGE_KEY);
      if (saved) return normalizeDutyStatus(JSON.parse(saved));
    } catch {
      // ignore
    }
    return normalizeDutyStatus(null);
  });
  const pickerDutyOn = dutyStatus.pickerActive;
  const deliveryDutyOn = dutyStatus.deliveryActive;

  // Store Delivery Area (5 km radius), ETA (30-60 Minutes) & Jathigram GPS Coordinates
  const [deliverySettings, setDeliverySettings] = useState<DeliverySettings>(() => {
    try {
      const saved = localStorage.getItem(DELIVERY_SETTINGS_STORAGE_KEY);
      if (saved) return normalizeDeliverySettings(JSON.parse(saved));
    } catch {
      // ignore
    }
    return { ...DEFAULT_DELIVERY_SETTINGS };
  });

  // Configurable Portal Low-Stock Alert Threshold Settings (Global or Per-Product)
  const [lowStockSettings, setLowStockSettings] = useState<LowStockAlertSettings>(() => {
    try {
      const saved = localStorage.getItem(LOW_STOCK_SETTINGS_STORAGE_KEY);
      if (saved) return normalizeLowStockSettings(JSON.parse(saved));
    } catch {
      // ignore
    }
    return { ...DEFAULT_LOW_STOCK_SETTINGS };
  });

  // Game Top-Up & Digital Vouchers Catalog & Orders
  const [topUpGames, setTopUpGames] = useState<TopUpGame[]>(() => {
    try {
      const saved = localStorage.getItem(TOPUP_GAMES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as TopUpGame[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_TOPUP_GAMES;
  });

  const [topUpOrders, setTopUpOrders] = useState<TopUpOrder[]>(() => {
    try {
      const saved = localStorage.getItem(TOPUP_ORDERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as TopUpOrder[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return SAMPLE_TOPUP_ORDERS;
  });

  const [localTopUpOrderIds, setLocalTopUpOrderIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_TOPUP_IDS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as string[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return ['topup-2000', 'topup-2001'];
  });

  // E-Commission System State (Offline-first localStorage/IndexedDB + Firestore sync)
  const [commissionRules, setCommissionRules] = useState<CommissionRules>(() => {
    try {
      const saved = localStorage.getItem(COMMISSION_RULES_STORAGE_KEY);
      if (saved) return normalizeCommissionRules(JSON.parse(saved));
    } catch {
      // ignore
    }
    return { ...DEFAULT_COMMISSION_RULES };
  });

  const [commissionEntries, setCommissionEntries] = useState<CommissionEntry[]>(() => {
    try {
      const saved = localStorage.getItem(COMMISSION_ENTRIES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CommissionEntry[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return SAMPLE_COMMISSION_ENTRIES;
  });

  const [commissionPayouts, setCommissionPayouts] = useState<CommissionPayout[]>(() => {
    try {
      const saved = localStorage.getItem(COMMISSION_PAYOUTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CommissionPayout[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return SAMPLE_COMMISSION_PAYOUTS;
  });

  const [commissionPayoutRequests, setCommissionPayoutRequests] = useState<CommissionPayoutRequest[]>(
    () => {
      try {
        const saved = localStorage.getItem(COMMISSION_REQUESTS_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as CommissionPayoutRequest[];
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {
        // ignore
      }
      return [];
    }
  );

  const commissionEntriesRef = useRef<CommissionEntry[]>(commissionEntries);
  commissionEntriesRef.current = commissionEntries;

  // Product Categories System State (Offline-first localStorage/IndexedDB + Firestore sync)
  const [productCategories, setProductCategories] = useState<ProductCategoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(PRODUCT_CATEGORIES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ProductCategoryItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return sortProductCategories(parsed);
        }
      }
    } catch {
      // ignore
    }
    return sortProductCategories(DEFAULT_PRODUCT_CATEGORIES);
  });

  // Online Document Apply System State (Offline-first localStorage/IndexedDB + Firestore sync)
  const [documentServices, setDocumentServices] = useState<DocumentService[]>(() => {
    try {
      const saved = localStorage.getItem(DOC_SERVICES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as DocumentService[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_DOCUMENT_SERVICES;
  });

  const [documentApplications, setDocumentApplications] = useState<DocumentApplication[]>(() => {
    try {
      const saved = localStorage.getItem(DOC_APPLICATIONS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as DocumentApplication[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return buildSampleDocumentApplications();
  });

  const [localDocumentAppIds, setLocalDocumentAppIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_DOC_APP_IDS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as string[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return ['docapp-sample-1', 'docapp-sample-2'];
  });

  // Train Ticket Booking State (Offline-first localStorage/IndexedDB + Firestore sync)
  const [trainBookings, setTrainBookings] = useState<TrainBooking[]>(() => {
    try {
      const saved = localStorage.getItem(TRAIN_BOOKINGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as TrainBooking[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return buildSampleTrainBookings();
  });

  const [localTrainBookingCodes, setLocalTrainBookingCodes] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_TRAIN_CODES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as string[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return ['TRN-1001', 'TRN-1002'];
  });

  // Mini Banking State (Offline-first localStorage/IndexedDB + Firestore sync)
  const [bankingTransactions, setBankingTransactions] = useState<BankingTransaction[]>(() => {
    try {
      const saved = localStorage.getItem(BANKING_TXS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as BankingTransaction[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return buildSampleBankingTransactions();
  });

  const [localBankingTxCodes, setLocalBankingTxCodes] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_BANKING_CODES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as string[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return ['BNK-1001', 'BNK-1002', 'BNK-1003'];
  });

  const [bankingLedgerConfig, setBankingLedgerConfig] = useState<BankingLedgerConfig>(() => {
    try {
      const saved = localStorage.getItem(BANKING_CONFIG_STORAGE_KEY);
      if (saved) {
        return normalizeBankingLedgerConfig(JSON.parse(saved) as Partial<BankingLedgerConfig>);
      }
    } catch {
      // ignore
    }
    return DEFAULT_BANKING_LEDGER_CONFIG;
  });

  // Live Picker & Delivery Rider Locations, Duty & COD Settlement State
  const [riderLocations, setRiderLocations] = useState<RiderLiveLocation[]>(() => {
    let savedList: RiderLiveLocation[] = [];
    try {
      const saved = localStorage.getItem(RIDER_LOCATIONS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          savedList = parsed
            .map((item) => normalizeRiderLocation(item as Record<string, unknown>))
            .filter((item): item is RiderLiveLocation => item !== null);
        }
      }
    } catch {
      // ignore
    }
    return mergeStaffWithRiderLocations(createDefaultStaffAccounts(), savedList);
  });

  // Direct Portal navigation target & Admin tab deep-link
  const pendingPortalRoleRef = useRef<PortalRole | null>(null);
  const [requestedAdminTab, setRequestedAdminTab] = useState<string | null>(null);

  // New Order Notification Banner & High Pending Alarm (> 5 Pending Orders)
  const [activeOrderAlert, setActiveOrderAlert] = useState<Order | null>(null);
  const orderAlertTimerRef = useRef<number | null>(null);
  const [isHighPendingAlarmMuted, setIsHighPendingAlarmMuted] = useState<boolean>(false);
  const [notificationPermission, setNotificationPermission] = useState<BrowserNotificationPermission>(() =>
    getBrowserNotificationPermission()
  );

  const alertEnvRef = useRef({
    page,
    activePortalRole,
    pickerDutyOn,
    deliveryDutyOn,
    lang,
  });
  alertEnvRef.current = {
    page,
    activePortalRole,
    pickerDutyOn,
    deliveryDutyOn,
    lang,
  };

  const isOwnerFirebaseAuthed = useMemo(
    () =>
      Boolean(
        firebaseUser?.email?.toLowerCase() === STORE_INFO.ownerEmail.toLowerCase() &&
          firebaseUser.emailVerified
      ),
    [firebaseUser]
  );

  const refreshFirebaseConfigState = useCallback(() => {
    setFirebaseConfigured(isFirebaseConfigured());
  }, []);

  const toggleLocalDemoMode = useCallback(
    (enabled: boolean) => {
      setLocalDemoMode(enabled);
      setFirebaseConfigured(isFirebaseConfigured());
      if (enabled) {
        setIsRealtimeOrdersConnected(false);
      }
    },
    []
  );

  const unreadOrderIds = useMemo(
    () => getUnreadPendingOrderIds(orders, seenOrderIds),
    [orders, seenOrderIds]
  );

  const unreadOrderCount = useMemo(
    () => countUnreadPendingOrders(orders, seenOrderIds),
    [orders, seenOrderIds]
  );

  const markOrdersAsSeen = useCallback(() => {
    setSeenOrderIds((prev) => {
      const nextSet = new Set(prev);
      let changed = false;
      for (const o of orders) {
        if (!nextSet.has(o.id)) {
          nextSet.add(o.id);
          changed = true;
        }
      }
      if (!changed) return prev;
      const nextArr = Array.from(nextSet);
      try {
        localStorage.setItem(SEEN_ORDERS_STORAGE_KEY, JSON.stringify(nextArr));
      } catch {
        // ignore
      }
      return nextArr;
    });
  }, [orders]);

  const openLoginPage = useCallback((tab: LoginTab = 'customer') => {
    setLoginInitialTab(tab);
    setPage('login');
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const clearRequestedAdminTab = useCallback(() => {
    setRequestedAdminTab(null);
  }, []);

  const enableBrowserNotifications = useCallback(async () => {
    const nextPerm = await requestOrderNotificationPermission();
    setNotificationPermission(nextPerm);
  }, []);

  const dismissOrderAlert = useCallback(() => {
    if (orderAlertTimerRef.current !== null) {
      window.clearTimeout(orderAlertTimerRef.current);
      orderAlertTimerRef.current = null;
    }
    setActiveOrderAlert(null);
  }, []);

  const triggerNewOrderAlert = useCallback((order: Order) => {
    const env = alertEnvRef.current;
    setActiveOrderAlert(order);
    if (orderAlertTimerRef.current !== null) {
      window.clearTimeout(orderAlertTimerRef.current);
    }
    orderAlertTimerRef.current = window.setTimeout(() => {
      setActiveOrderAlert((curr) => (curr?.id === order.id ? null : curr));
      orderAlertTimerRef.current = null;
    }, 14000);

    if (
      shouldPlayNewOrderSound({
        page: env.page,
        activePortalRole: env.activePortalRole,
        pickerDutyOn: env.pickerDutyOn,
        deliveryDutyOn: env.deliveryDutyOn,
      })
    ) {
      playNewOrderChime();
    }

    const title =
      env.lang === 'bn'
        ? `নতুন অর্ডার: ${order.orderCode}`
        : `New Order: ${order.orderCode}`;
    const body =
      env.lang === 'bn'
        ? `${order.customerName} · মোট ${formatINR(order.total)}`
        : `${order.customerName} · Total ${formatINR(order.total)}`;
    showBrowserOrderNotification(title, body, order.id);
  }, []);

  useEffect(() => {
    return () => {
      if (orderAlertTimerRef.current !== null) {
        window.clearTimeout(orderAlertTimerRef.current);
      }
    };
  }, []);

  // Live Pending / Picker / Delivery counts & High Pending Alarm (> 5)
  const pendingOrdersCount = useMemo(() => countPendingOrders(orders), [orders]);
  const pickerAssignedCount = useMemo(() => countPickerAssignedOrders(orders), [orders]);
  const deliveryActiveCount = useMemo(() => countDeliveryActiveOrders(orders), [orders]);

  // Automatically clear mute state once Pending Orders drop to 5 or fewer
  useEffect(() => {
    if (pendingOrdersCount <= 5 && isHighPendingAlarmMuted) {
      setIsHighPendingAlarmMuted(false);
    }
  }, [pendingOrdersCount, isHighPendingAlarmMuted]);

  const highPendingEval = useMemo(
    () =>
      shouldTriggerHighPendingAlarm({
        pendingCount: pendingOrdersCount,
        isMuted: isHighPendingAlarmMuted,
        page,
        activePortalRole,
        pickerDutyOn,
        deliveryDutyOn,
      }),
    [pendingOrdersCount, isHighPendingAlarmMuted, page, activePortalRole, pickerDutyOn, deliveryDutyOn]
  );

  // Repeating urgent Web Audio API alarm while Pending > 5 (auto-stops when <= 5, muted, or duty OFF)
  useEffect(() => {
    if (!highPendingEval.playSound) return undefined;
    playUrgentPendingAlarmPulse();
    const intervalId = window.setInterval(() => {
      playUrgentPendingAlarmPulse();
    }, 3500);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [highPendingEval.playSound]);

  const muteHighPendingAlarm = useCallback(() => {
    setIsHighPendingAlarmMuted(true);
  }, []);

  const unmuteHighPendingAlarm = useCallback(() => {
    setIsHighPendingAlarmMuted(false);
  }, []);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => {
      if (prev.some((t) => t.text === text)) return prev;
      return [...prev.slice(-2), { id, text, tone }];
    });
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      if (staffSession) {
        localStorage.setItem(STAFF_SESSION_KEY, JSON.stringify(staffSession));
      } else {
        localStorage.removeItem(STAFF_SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [staffSession]);

  useEffect(() => {
    try {
      if (customerSession) {
        localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(customerSession));
      } else {
        localStorage.removeItem(CUSTOMER_SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [customerSession]);

  // Enforce Force-Logout epoch invalidation on non-owner staff sessions
  useEffect(() => {
    if (isSessionInvalidated(staffSession, sessionEpoch)) {
      setStaffSession(null);
      notify(
        lang === 'bn'
          ? 'স্টোর মালিক আপনার সেশন লগআউট করেছেন। অনুগ্রহ করে আবার লগইন করুন।'
          : 'Your staff session was signed out by the store owner. Please log in again.',
        'warning'
      );
    }
  }, [lang, notify, sessionEpoch, staffSession]);

  // Hydrate offline IndexedDB store + access control meta
  useEffect(() => {
    let active = true;
    Promise.all([
      initializeAndLoadOfflineStore(),
      dbGetMeta<StaffAccount[]>('staff_accounts_v2'),
      dbGetMeta<StoreFeatureToggles>('feature_toggles_v1'),
      dbGetMeta<LoginActivityLog[]>('login_logs_v1'),
      dbGetMeta<number>('session_epoch_v1'),
      dbGetMeta<CustomerAccount[]>('customer_accounts_v1'),
      dbGetMeta<AdboardBanner[]>('adboard_banners_v1'),
      dbGetMeta<UdharCustomer[]>('udhar_accounts_v1'),
      dbGetMeta<StoreReminder[]>('store_reminders_v1'),
      dbGetMeta<StoreNote[]>('store_notes_v1'),
      dbGetMeta<DeliverySettings>('delivery_settings_v1'),
    ])
      .then(
        ([
          data,
          savedStaff,
          savedToggles,
          savedLogs,
          savedEpoch,
          savedCustomers,
          savedBanners,
          savedUdhar,
          savedReminders,
          savedNotes,
          savedDeliverySettings,
        ]) => {
        if (!active) return;
        setProducts(data.products);
        setOrders(sortOrdersPendingFirst(data.orders));
        setPosBills(data.posBills);
        setStockMovements(data.stockMovements);
        setSuppliers(data.suppliers);
        setPurchases(data.purchases);
        setExpenses(data.expenses);
        setRetailers(data.retailers);
        setSyncQueue(data.syncQueue);

        if (savedStaff && savedStaff.length > 0) {
          const defaults = createDefaultStaffAccounts();
          const defaultMap = new Map(defaults.map((d) => [d.id, d]));
          let changed = false;
          const hydratedStaff = savedStaff.map((acc) => {
            const def = defaultMap.get(acc.id);
            if (def && !acc.phone && def.phone) {
              changed = true;
              return { ...acc, phone: def.phone };
            }
            return acc;
          });
          // Ensure default secondary picker/delivery roster members exist if not yet present
          const existingIds = new Set(hydratedStaff.map((s) => s.id));
          for (const def of defaults) {
            if (
              (def.id === 'staff-picker-2' || def.id === 'staff-delivery-2') &&
              !existingIds.has(def.id)
            ) {
              hydratedStaff.push(def);
              changed = true;
            }
          }
          setStaffAccounts(hydratedStaff);
          setRiderLocations((prev) => mergeStaffWithRiderLocations(hydratedStaff, prev));
          if (changed) {
            dbSetMeta('staff_accounts_v2', hydratedStaff).catch(() => {});
          }
        } else {
          const defaults = createDefaultStaffAccounts();
          setStaffAccounts(defaults);
          setRiderLocations((prev) => mergeStaffWithRiderLocations(defaults, prev));
          dbSetMeta('staff_accounts_v2', defaults).catch(() => {});
        }

        if (savedToggles) {
          setFeatureToggles({ ...DEFAULT_FEATURE_TOGGLES, ...savedToggles });
        }

        if (savedLogs) {
          setLoginLogs(savedLogs);
        }

        if (typeof savedEpoch === 'number' && savedEpoch >= 1) {
          setSessionEpoch(savedEpoch);
          try {
            localStorage.setItem(SESSION_EPOCH_KEY, String(savedEpoch));
          } catch {
            // ignore
          }
        }

        if (savedCustomers) {
          setCustomerAccounts(savedCustomers);
        }

        if (Array.isArray(savedBanners)) {
          const fallbackWhatsapp = SAMPLE_ADBOARD_BANNERS[2];
          let migrated = false;
          const cleanedBanners: AdboardBanner[] = savedBanners.map((b) => {
            const rawAction = String((b as { actionType?: string }).actionType || 'offers');
            if (b.id === 'ad-zero-pickup' || rawAction === 'shop-visit') {
              migrated = true;
              if (b.id === 'ad-zero-pickup' && fallbackWhatsapp) {
                return { ...fallbackWhatsapp, active: b.active, priority: b.priority };
              }
              return {
                ...b,
                actionType: 'whatsapp' as const,
                ctaLabelBn: 'হোয়াটসঅ্যাপে অর্ডার করুন',
                ctaLabelEn: 'Order on WhatsApp',
              };
            }
            return b;
          });
          setAdboardBanners(cleanedBanners);
          if (migrated) {
            dbSetMeta('adboard_banners_v1', cleanedBanners).catch(() => {});
          }
        } else {
          setAdboardBanners(SAMPLE_ADBOARD_BANNERS);
          dbSetMeta('adboard_banners_v1', SAMPLE_ADBOARD_BANNERS).catch(() => {});
        }

        if (Array.isArray(savedUdhar)) {
          setUdharAccounts(savedUdhar);
        } else {
          const initUdhar = createInitialUdharAccounts();
          setUdharAccounts(initUdhar);
          dbSetMeta('udhar_accounts_v1', initUdhar).catch(() => {});
        }

        if (Array.isArray(savedReminders)) {
          setStoreReminders(savedReminders);
        } else {
          const initRem = createInitialStoreReminders();
          setStoreReminders(initRem);
          dbSetMeta('store_reminders_v1', initRem).catch(() => {});
        }

        if (Array.isArray(savedNotes)) {
          setStoreNotes(savedNotes);
        } else {
          const initNotes = createInitialStoreNotes();
          setStoreNotes(initNotes);
          dbSetMeta('store_notes_v1', initNotes).catch(() => {});
        }

        if (savedDeliverySettings) {
          const normalized = normalizeDeliverySettings(savedDeliverySettings);
          setDeliverySettings(normalized);
          try {
            localStorage.setItem(DELIVERY_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
          } catch {
            // ignore
          }
        }

        setIsHydrated(true);
      })
      .catch((err) => {
        console.error('Failed to hydrate offline store:', err);
        setIsHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const appendLoginLog = useCallback(
    (entry: Omit<LoginActivityLog, 'id' | 'timestamp'>) => {
      const next: LoginActivityLog = {
        ...entry,
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
      };
      setLoginLogs((prev) => {
        const updated = [next, ...prev].slice(0, 60);
        dbSetMeta('login_logs_v1', updated).catch(() => {});
        return updated;
      });
    },
    []
  );

  // Listen to Firebase Auth state (persisted via browserLocalPersistence)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user) {
        const emailLower = (user.email || '').toLowerCase();
        if (emailLower === STORE_INFO.ownerEmail.toLowerCase()) {
          const session: StaffSession = {
            role: 'admin',
            displayName: user.displayName || 'Sahajan Ali (Owner)',
            email: user.email || STORE_INFO.ownerEmail,
            uid: user.uid,
            isOwner: true,
            permissions: ['pos', 'stock', 'orders', 'picker', 'delivery', 'reports'],
            sessionEpoch,
            authMethod: user.providerData[0]?.providerId === 'google.com' ? 'firebase-google' : 'firebase-email',
          };
          setStaffSession(session);
        } else {
          const matchedRetailer = retailers.find(
            (r) => r.email.toLowerCase() === emailLower || r.uid === user.uid
          );
          if (matchedRetailer) {
            setStaffSession({
              role: 'retailer',
              displayName: matchedRetailer.shopName,
              email: user.email || undefined,
              uid: user.uid,
              isOwner: false,
              sessionEpoch,
              authMethod: 'firebase-email',
              retailerId: matchedRetailer.uid,
            });
          }
        }
      }
    });
    return () => unsub();
  }, [retailers, sessionEpoch]);

  const queueForSync = useCallback(
    async (
      collectionName: SyncQueueItem['collectionName'],
      docId: string,
      payload: Record<string, unknown>,
      operation: SyncQueueItem['operation'] = 'write'
    ) => {
      const item: SyncQueueItem = {
        id: `${collectionName}_${docId}`,
        collectionName,
        docId,
        payload,
        operation,
        createdAt: new Date().toISOString(),
      };
      await dbEnqueueSync(item);
      setSyncQueue((prev) => {
        const filtered = prev.filter((q) => q.id !== item.id);
        return [...filtered, item];
      });
    },
    []
  );

  // Auto-sync pending queue to Firestore using unique docId / billId keys
  const syncNow = useCallback(async () => {
    if (!isOnline || syncInFlightRef.current) return;
    const queue = await dbGetAllSyncQueue();
    if (queue.length === 0) {
      setLastSyncedAt(new Date().toISOString());
      return;
    }

    syncInFlightRef.current = true;
    setIsSyncing(true);
    let syncedCount = 0;

    try {
      const isOwnerAuthed = Boolean(
        firebaseUser?.email?.toLowerCase() === STORE_INFO.ownerEmail.toLowerCase() &&
          firebaseUser.emailVerified
      );

      for (const item of queue) {
        const syncDecision = canSyncQueueItemToFirestore(
          item,
          isOwnerAuthed,
          firebaseUser?.uid ?? null
        );

        if (syncDecision.obsolete) {
          await dbRemoveSync(item.id);
          continue;
        }

        if (!syncDecision.allowed) {
          continue;
        }

        try {
          await pushDocToFirestore(
            item.collectionName,
            item.docId,
            item.payload,
            syncDecision.createOnly
          );
          await dbRemoveSync(item.id);
          syncedCount += 1;

          if (item.collectionName === 'posBills') {
            setPosBills((prev) =>
              prev.map((b) => (b.billId === item.docId ? { ...b, synced: true } : b))
            );
          }
        } catch {
          // Keep queued item in IndexedDB so offline-first operation never loses data
        }
      }

      const remaining = await dbGetAllSyncQueue();
      setSyncQueue(remaining);
      setLastSyncedAt(new Date().toISOString());

      if (syncedCount > 0) {
        notify(
          lang === 'bn'
            ? `${syncedCount}টি রেকর্ড ক্লাউডে সিঙ্ক হয়েছে`
            : `Synced ${syncedCount} record(s) to Firebase`,
          'success'
        );
      }
    } finally {
      syncInFlightRef.current = false;
      setIsSyncing(false);
    }
  }, [firebaseUser, isOnline, lang, notify]);

  // Automatically attempt sync when internet returns or owner signs in
  useEffect(() => {
    if (firebaseConfigured && isOnline && syncQueue.length > 0) {
      syncNow().catch(() => {});
    }
  }, [firebaseConfigured, isOnline, firebaseUser, syncQueue.length, syncNow]);

  // Helper to merge remote / cross-tab orders cleanly into state + IndexedDB
  const mergeIncomingOrders = useCallback(
    (incomingOrders: Order[], notifyOnNewPending: boolean) => {
      if (incomingOrders.length === 0) return;
      let newPendingArrived: Order[] = [];

      setOrders((prev) => {
        const { merged, newlyArrived } = mergeRemoteOrdersWithLocal(prev, incomingOrders);
        newPendingArrived = newlyArrived.filter((o) => o.status === 'Pending');
        return merged;
      });

      // Persist incoming orders to IndexedDB for offline access
      for (const order of incomingOrders) {
        dbPutOrder({ ...order, synced: true }).catch(() => {});
      }

      if (notifyOnNewPending && newPendingArrived.length > 0) {
        const latest = newPendingArrived[0];
        triggerNewOrderAlert(latest);
      }
    },
    [triggerNewOrderAlert]
  );

  // Real-time Firestore onSnapshot listener for Admin, Picker, Delivery & verified Customers
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated) {
      setIsRealtimeOrdersConnected(false);
      return;
    }

    if (isOwnerFirebaseAuthed) {
      setRealtimeOrdersError(null);
      initialOrdersSnapshotDoneRef.current = false;

      const unsub = subscribeToAllOrders(
        (remoteOrders) => {
          setIsRealtimeOrdersConnected(true);
          setLastSyncedAt(new Date().toISOString());
          const shouldAlert = initialOrdersSnapshotDoneRef.current;
          initialOrdersSnapshotDoneRef.current = true;
          mergeIncomingOrders(remoteOrders, shouldAlert);
        },
        (errMsg) => {
          setIsRealtimeOrdersConnected(false);
          setRealtimeOrdersError(errMsg);
        }
      );

      return () => {
        unsub();
        setIsRealtimeOrdersConnected(false);
      };
    }

    if (firebaseUser?.uid && firebaseUser.emailVerified) {
      const unsub = subscribeToCustomerOrders(
        firebaseUser.uid,
        (remoteOrders) => {
          mergeIncomingOrders(remoteOrders, false);
        },
        () => {}
      );
      return () => unsub();
    }

    setIsRealtimeOrdersConnected(false);
    return undefined;
  }, [firebaseConfigured, firebaseUser, isHydrated, isOwnerFirebaseAuthed, mergeIncomingOrders]);

  // Real-time Firestore onSnapshot listener for /products inventory monitoring (POS low-stock & storefront stock)
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated) {
      setIsRealtimeInventoryConnected(false);
      return undefined;
    }

    const unsub = subscribeToProducts(
      (remoteProducts) => {
        setIsRealtimeInventoryConnected(true);
        setInventoryLastCheckedAt(new Date().toISOString());
        if (remoteProducts.length === 0) return;

        setProducts((prev) => {
          const merged = mergeRemoteProductsWithLocal(prev, remoteProducts);
          for (const prod of merged) {
            if (remoteProducts.some((r) => r.id === prod.id)) {
              dbPutProduct(prod).catch(() => {});
            }
          }
          return merged;
        });
      },
      () => {
        setIsRealtimeInventoryConnected(false);
      }
    );

    return () => {
      unsub();
      setIsRealtimeInventoryConnected(false);
    };
  }, [firebaseConfigured, isHydrated]);

  // Real-time Firestore onSnapshot listener for /posBills (Admin/POS daily sales bar chart)
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated || !isOwnerFirebaseAuthed) {
      return undefined;
    }

    const unsub = subscribeToPosBills(
      (remoteBills) => {
        if (remoteBills.length === 0) return;
        setPosBills((prev) => {
          const merged = mergeRemotePosBillsWithLocal(prev, remoteBills);
          for (const bill of remoteBills) {
            dbPutPosBill({ ...bill, synced: true }).catch(() => {});
          }
          return merged;
        });
      },
      () => {
        // Offline / local IndexedDB bills remain available cleanly
      }
    );

    return () => {
      unsub();
    };
  }, [firebaseConfigured, isHydrated, isOwnerFirebaseAuthed]);

  // Same-browser multi-tab instant order broadcast (complements cross-device Firestore onSnapshot)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(ORDERS_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; order?: Order } | null;
      if (data?.type === 'ORDER_UPSERT' && data.order) {
        mergeIncomingOrders([data.order], data.order.status === 'Pending');
      }
    };
    return () => {
      channel.close();
    };
  }, [mergeIncomingOrders]);

  const broadcastOrderUpdate = useCallback((order: Order) => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    try {
      const channel = new BroadcastChannel(ORDERS_BROADCAST_CHANNEL);
      channel.postMessage({ type: 'ORDER_UPSERT', order });
      channel.close();
    } catch {
      // ignore unsupported channel environments
    }
  }, []);

  // Persist & sync Picker/Delivery ON/OFF Duty switches (localStorage + BroadcastChannel + Firestore)
  const applyDutyStatusLocal = useCallback((next: DutyStatusState) => {
    setDutyStatus(next);
    try {
      localStorage.setItem(DUTY_STATUS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const broadcastDutyStatus = useCallback((status: DutyStatusState) => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    try {
      const channel = new BroadcastChannel(DUTY_BROADCAST_CHANNEL);
      channel.postMessage({ type: 'DUTY_UPSERT', status });
      channel.close();
    } catch {
      // ignore unsupported channel environments
    }
  }, []);

  const updateDutyStatus = useCallback(
    async (partial: Partial<Pick<DutyStatusState, 'pickerActive' | 'deliveryActive'>>) => {
      const next: DutyStatusState = {
        id: 'store',
        pickerActive:
          typeof partial.pickerActive === 'boolean' ? partial.pickerActive : dutyStatus.pickerActive,
        deliveryActive:
          typeof partial.deliveryActive === 'boolean'
            ? partial.deliveryActive
            : dutyStatus.deliveryActive,
        updatedBy: staffSession?.displayName || 'Store Staff',
        updatedAt: new Date().toISOString(),
      };
      applyDutyStatusLocal(next);
      broadcastDutyStatus(next);

      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveDutyStatusToFirestore(next);
          return;
        } catch {
          // Fall back to sync queue cleanly
        }
      }
      await queueForSync('dutyStatus', 'store', {
        id: next.id,
        pickerActive: next.pickerActive,
        deliveryActive: next.deliveryActive,
        updatedBy: next.updatedBy,
        updatedAt: next.updatedAt,
      });
    },
    [
      applyDutyStatusLocal,
      broadcastDutyStatus,
      dutyStatus.deliveryActive,
      dutyStatus.pickerActive,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      queueForSync,
      staffSession,
    ]
  );

  // Live Rider Locations + Picker/Rider Duty + COD Cash Settlement sync
  const persistRiderLocationsLocal = useCallback((next: RiderLiveLocation[]) => {
    try {
      localStorage.setItem(RIDER_LOCATIONS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const broadcastRiderLocation = useCallback((loc: RiderLiveLocation) => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    try {
      const channel = new BroadcastChannel(RIDER_LOCATIONS_BROADCAST_CHANNEL);
      channel.postMessage({ type: 'RIDER_LOCATION_UPSERT', location: loc });
      channel.close();
    } catch {
      // ignore unsupported channel environments
    }
  }, []);

  const syncSingleRiderLocation = useCallback(
    async (record: RiderLiveLocation) => {
      broadcastRiderLocation(record);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveRiderLocationToFirestore(record);
          return;
        } catch {
          // Fall back to offline sync queue cleanly
        }
      }
      await queueForSync(
        'riderLocations',
        record.id,
        buildFirestoreRiderLocationPayload(record)
      );
    },
    [broadcastRiderLocation, firebaseConfigured, isOnline, isOwnerFirebaseAuthed, queueForSync]
  );

  // Keep riderLocations roster in sync whenever staffAccounts change
  useEffect(() => {
    setRiderLocations((prev) => {
      const merged = mergeStaffWithRiderLocations(staffAccounts, prev);
      persistRiderLocationsLocal(merged);
      return merged;
    });
  }, [persistRiderLocationsLocal, staffAccounts]);

  // Real-time Firestore listener for Rider Locations when Owner Firebase is connected
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated || !isOwnerFirebaseAuthed) return undefined;
    const unsub = subscribeToRiderLocations(
      (remoteLocations) => {
        if (remoteLocations.length === 0) return;
        setRiderLocations((prev) => {
          const byId = new Map(prev.map((r) => [r.id, r]));
          for (const rem of remoteLocations) {
            const existing = byId.get(rem.id);
            if (!existing || rem.updatedAt >= existing.updatedAt) {
              byId.set(rem.id, rem);
            }
          }
          const merged = mergeStaffWithRiderLocations(staffAccounts, Array.from(byId.values()));
          persistRiderLocationsLocal(merged);
          return merged;
        });
      },
      () => {}
    );
    return () => unsub();
  }, [
    firebaseConfigured,
    isHydrated,
    isOwnerFirebaseAuthed,
    persistRiderLocationsLocal,
    staffAccounts,
  ]);

  // Multi-tab BroadcastChannel sync for Rider Locations
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return undefined;
    const channel = new BroadcastChannel(RIDER_LOCATIONS_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; location?: Record<string, unknown> } | null;
      if (data?.type === 'RIDER_LOCATION_UPSERT' && data.location) {
        const normalized = normalizeRiderLocation(data.location);
        if (!normalized) return;
        setRiderLocations((prev) => {
          const exists = prev.some((r) => r.id === normalized.id);
          const next = exists
            ? prev.map((r) => (r.id === normalized.id ? normalized : r))
            : [...prev, normalized];
          persistRiderLocationsLocal(next);
          return next;
        });
      }
    };
    return () => {
      channel.close();
    };
  }, [persistRiderLocationsLocal]);

  const updateRiderLiveLocation = useCallback(
    async (
      riderId: string,
      partial: {
        lat?: number | null;
        lng?: number | null;
        accuracyMeters?: number;
        dutyOn?: boolean;
        lastUpdated?: string;
      }
    ) => {
      const nowIso = new Date().toISOString();
      let updatedRecord: RiderLiveLocation | null = null;
      setRiderLocations((prev) => {
        const baseList = mergeStaffWithRiderLocations(staffAccounts, prev, nowIso);
        const next = baseList.map((item) => {
          if (item.id !== riderId) return item;
          const nextLat =
            partial.lat !== undefined
              ? typeof partial.lat === 'number' && Number.isFinite(partial.lat)
                ? Number(partial.lat.toFixed(6))
                : null
              : item.lat;
          const nextLng =
            partial.lng !== undefined
              ? typeof partial.lng === 'number' && Number.isFinite(partial.lng)
                ? Number(partial.lng.toFixed(6))
                : null
              : item.lng;
          const nextAccuracy =
            partial.accuracyMeters !== undefined && Number.isFinite(partial.accuracyMeters)
              ? Math.max(0, Math.round(partial.accuracyMeters))
              : item.accuracyMeters;
          updatedRecord = {
            ...item,
            lat: nextLat,
            lng: nextLng,
            accuracyMeters: nextAccuracy,
            dutyOn: typeof partial.dutyOn === 'boolean' ? partial.dutyOn : item.dutyOn,
            lastUpdated: partial.lastUpdated || nowIso,
            updatedAt: nowIso,
          };
          return updatedRecord;
        });
        persistRiderLocationsLocal(next);
        return next;
      });
      if (updatedRecord) {
        await syncSingleRiderLocation(updatedRecord);
      }
    },
    [persistRiderLocationsLocal, staffAccounts, syncSingleRiderLocation]
  );

  const setStaffMemberDuty = useCallback(
    async (staffId: string, dutyOn: boolean) => {
      const targetStaff = staffAccounts.find((s) => s.id === staffId);
      await updateRiderLiveLocation(staffId, { dutyOn });
      // Also mirror primary picker/delivery duty switch
      if (staffId === 'staff-picker') {
        await updateDutyStatus({ pickerActive: dutyOn });
      } else if (staffId === 'staff-delivery') {
        await updateDutyStatus({ deliveryActive: dutyOn });
      }
      if (targetStaff) {
        notify(
          dutyOn
            ? lang === 'bn'
              ? `${targetStaff.name} ডিউটি চালু (ON) করা হয়েছে`
              : `${targetStaff.name} marked ON Duty`
            : lang === 'bn'
              ? `${targetStaff.name} ডিউটি বন্ধ (OFF) করা হয়েছে`
              : `${targetStaff.name} marked OFF Duty`,
          dutyOn ? 'success' : 'warning'
        );
      }
    },
    [lang, notify, staffAccounts, updateDutyStatus, updateRiderLiveLocation]
  );

  const settleRiderCodCash = useCallback(
    async (riderId: string, totalCodCollectedToday: number) => {
      const nowIso = new Date().toISOString();
      const todayIst = toIstDateKey(nowIso);
      const amount = Math.max(0, Number(totalCodCollectedToday.toFixed(2)));
      let updatedRecord: RiderLiveLocation | null = null;

      setRiderLocations((prev) => {
        const baseList = mergeStaffWithRiderLocations(staffAccounts, prev, nowIso);
        const next = baseList.map((item) => {
          if (item.id !== riderId) return item;
          updatedRecord = {
            ...item,
            codSettledAmount: amount,
            codSettledDate: todayIst,
            updatedAt: nowIso,
          };
          return updatedRecord;
        });
        persistRiderLocationsLocal(next);
        return next;
      });

      if (updatedRecord) {
        await syncSingleRiderLocation(updatedRecord);
        const rec: RiderLiveLocation = updatedRecord;
        notify(
          lang === 'bn'
            ? `${rec.staffName}-এর ${formatINR(amount)} COD ক্যাশ সেটেল করা হয়েছে`
            : `Settled ${formatINR(amount)} COD cash with ${rec.staffName}`,
          'success'
        );
      }
    },
    [lang, notify, persistRiderLocationsLocal, staffAccounts, syncSingleRiderLocation]
  );

  const setPickerDutyOn = useCallback(
    async (active: boolean) => {
      await updateDutyStatus({ pickerActive: active });
      const activePickerId =
        staffSession?.role === 'picker' && staffSession.staffId
          ? staffSession.staffId
          : 'staff-picker';
      await updateRiderLiveLocation(activePickerId, { dutyOn: active });
      if (active && notificationPermission === 'default') {
        enableBrowserNotifications().catch(() => {});
      }
      notify(
        active
          ? lang === 'bn'
            ? 'পিকার ডিউটি চালু (ON) করা হয়েছে'
            : 'Picker Duty switched ON'
          : lang === 'bn'
            ? 'পিকার ডিউটি বন্ধ (OFF) — সাউন্ড অ্যালার্ট বিরতিতে আছে'
            : 'Picker Duty switched OFF — sound alerts paused',
        active ? 'success' : 'warning'
      );
    },
    [
      enableBrowserNotifications,
      lang,
      notificationPermission,
      notify,
      staffSession,
      updateDutyStatus,
      updateRiderLiveLocation,
    ]
  );

  const setDeliveryDutyOn = useCallback(
    async (active: boolean) => {
      await updateDutyStatus({ deliveryActive: active });
      const activeRiderId =
        staffSession?.role === 'delivery' && staffSession.staffId
          ? staffSession.staffId
          : 'staff-delivery';
      await updateRiderLiveLocation(activeRiderId, { dutyOn: active });
      if (active && notificationPermission === 'default') {
        enableBrowserNotifications().catch(() => {});
      }
      notify(
        active
          ? lang === 'bn'
            ? 'ডেলিভারি ডিউটি চালু (ON) করা হয়েছে — লাইভ GPS শেয়ারিং সক্রিয়'
            : 'Delivery Duty switched ON — Live GPS sharing active'
          : lang === 'bn'
            ? 'ডেলিভারি ডিউটি বন্ধ (OFF) — সাউন্ড অ্যালার্ট ও GPS বিরতিতে আছে'
            : 'Delivery Duty switched OFF — alerts & GPS paused',
        active ? 'success' : 'warning'
      );
    },
    [
      enableBrowserNotifications,
      lang,
      notificationPermission,
      notify,
      staffSession,
      updateDutyStatus,
      updateRiderLiveLocation,
    ]
  );

  // Real-time Firestore listener for Duty Switches when Owner Firebase is connected
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated || !isOwnerFirebaseAuthed) return undefined;
    const unsub = subscribeToDutyStatus(
      (remoteDuty) => {
        applyDutyStatusLocal(remoteDuty);
      },
      () => {}
    );
    return () => unsub();
  }, [applyDutyStatusLocal, firebaseConfigured, isHydrated, isOwnerFirebaseAuthed]);

  // Multi-tab BroadcastChannel sync for Duty Switches
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return undefined;
    const channel = new BroadcastChannel(DUTY_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; status?: DutyStatusState } | null;
      if (data?.type === 'DUTY_UPSERT' && data.status) {
        applyDutyStatusLocal(normalizeDutyStatus(data.status));
      }
    };
    return () => {
      channel.close();
    };
  }, [applyDutyStatusLocal]);

  // Persist & sync Delivery Settings (Radius, ETA, Jathigram GPS) across tabs & Firestore
  const applyDeliverySettingsLocal = useCallback((next: DeliverySettings) => {
    setDeliverySettings(next);
    try {
      localStorage.setItem(DELIVERY_SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    dbSetMeta('delivery_settings_v1', next).catch(() => {});
  }, []);

  const broadcastDeliverySettings = useCallback((next: DeliverySettings) => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    try {
      const channel = new BroadcastChannel(DELIVERY_SETTINGS_BROADCAST_CHANNEL);
      channel.postMessage({ type: 'DELIVERY_SETTINGS_UPSERT', settings: next });
      channel.close();
    } catch {
      // ignore unsupported channel environments
    }
  }, []);

  const persistDeliverySettings = useCallback(
    async (next: DeliverySettings) => {
      applyDeliverySettingsLocal(next);
      broadcastDeliverySettings(next);

      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveDeliverySettingsToFirestore(next);
          return;
        } catch {
          // fall back to offline sync queue
        }
      }
      await queueForSync('storeSettings', 'delivery', {
        id: next.id,
        deliveryRadiusKm: next.deliveryRadiusKm,
        estimatedDeliveryTimeEn: next.estimatedDeliveryTimeEn,
        estimatedDeliveryTimeBn: next.estimatedDeliveryTimeBn,
        storeLat: next.storeLat,
        storeLng: next.storeLng,
        updatedBy: next.updatedBy || 'Store Owner',
        updatedAt: next.updatedAt,
      });
    },
    [
      applyDeliverySettingsLocal,
      broadcastDeliverySettings,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      queueForSync,
    ]
  );

  const updateDeliverySettings = useCallback(
    async (input: {
      deliveryRadiusKm: number | string;
      estimatedDeliveryTimeEn: string;
      estimatedDeliveryTimeBn?: string;
      storeLat: number | string;
      storeLng: number | string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const validated = validateDeliverySettingsInput({
        ...input,
        updatedBy: staffSession?.displayName || 'Store Owner',
      });
      if (!validated.valid || !validated.normalized) {
        return { ok: false, error: validated.error || 'Invalid delivery settings.' };
      }
      await persistDeliverySettings(validated.normalized);
      notify(
        lang === 'bn'
          ? 'ডেলিভারি এলাকা ও সময় সেটিংস সংরক্ষিত হয়েছে'
          : 'Delivery area & time settings saved',
        'success'
      );
      return { ok: true };
    },
    [lang, notify, persistDeliverySettings, staffSession]
  );

  const resetDeliverySettings = useCallback(async () => {
    const defaults: DeliverySettings = {
      ...DEFAULT_DELIVERY_SETTINGS,
      updatedBy: staffSession?.displayName || 'Store Owner',
      updatedAt: new Date().toISOString(),
    };
    await persistDeliverySettings(defaults);
    notify(
      lang === 'bn'
        ? 'ডিফল্ট ডেলিভারি সেটিংস (৫ কিমি · ৩০–৬০ মিনিট) পুনঃস্থাপিত হয়েছে'
        : 'Default delivery settings restored (5 km · 30–60 Minutes)',
      'success'
    );
  }, [lang, notify, persistDeliverySettings, staffSession]);

  // Public real-time Firestore listener for Store Delivery Settings (storefront + admin)
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated) return undefined;
    const unsub = subscribeToDeliverySettings(
      (remoteSettings) => {
        applyDeliverySettingsLocal(remoteSettings);
      },
      () => {}
    );
    return () => unsub();
  }, [applyDeliverySettingsLocal, firebaseConfigured, isHydrated]);

  // Multi-tab BroadcastChannel sync for Delivery Settings
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return undefined;
    const channel = new BroadcastChannel(DELIVERY_SETTINGS_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; settings?: DeliverySettings } | null;
      if (data?.type === 'DELIVERY_SETTINGS_UPSERT' && data.settings) {
        applyDeliverySettingsLocal(normalizeDeliverySettings(data.settings));
      }
    };
    return () => {
      channel.close();
    };
  }, [applyDeliverySettingsLocal]);

  // Configurable Low-Stock Alert Threshold persistence (localStorage + IDB + BroadcastChannel + Firestore)
  const applyLowStockSettingsLocal = useCallback((next: LowStockAlertSettings) => {
    setLowStockSettings(next);
    try {
      localStorage.setItem(LOW_STOCK_SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    dbSetMeta('low_stock_settings_v1', next).catch(() => {});
  }, []);

  const broadcastLowStockSettings = useCallback((next: LowStockAlertSettings) => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    try {
      const channel = new BroadcastChannel(LOW_STOCK_SETTINGS_BROADCAST_CHANNEL);
      channel.postMessage({ type: 'LOW_STOCK_SETTINGS_UPSERT', settings: next });
      channel.close();
    } catch {
      // ignore unsupported channel environments
    }
  }, []);

  const updateLowStockSettings = useCallback(
    async (updates: { mode?: LowStockThresholdMode; globalThreshold?: number }) => {
      const next: LowStockAlertSettings = normalizeLowStockSettings({
        ...lowStockSettings,
        ...updates,
        id: 'inventoryAlerts',
        updatedBy: staffSession?.displayName || 'Store Manager',
        updatedAt: new Date().toISOString(),
      });
      applyLowStockSettingsLocal(next);
      broadcastLowStockSettings(next);

      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveLowStockSettingsToFirestore(next);
          return;
        } catch {
          // fall back to offline sync queue
        }
      }
      await queueForSync('storeSettings', 'inventoryAlerts', {
        id: 'inventoryAlerts',
        mode: next.mode,
        globalThreshold: next.globalThreshold,
        updatedBy: next.updatedBy || 'Store Manager',
        updatedAt: next.updatedAt,
      });
    },
    [
      applyLowStockSettingsLocal,
      broadcastLowStockSettings,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lowStockSettings,
      queueForSync,
      staffSession,
    ]
  );

  const applyGlobalThresholdToAllProducts = useCallback(
    async (rawThreshold: number) => {
      const threshold = clampLowStockThreshold(rawThreshold, lowStockSettings.globalThreshold);
      const now = new Date().toISOString();
      const updatedList = products.map((p) => ({
        ...p,
        lowStockThreshold: threshold,
        updatedAt: now,
      }));
      setProducts(updatedList);
      await Promise.all(updatedList.map((item) => dbPutProduct(item)));
      for (const item of updatedList) {
        await queueForSync('products', item.id, {
          id: item.id,
          sku: item.sku,
          nameEn: item.nameEn,
          nameBn: item.nameBn,
          brand: item.brand,
          category: item.category,
          unit: item.unit,
          mrp: item.mrp,
          salePrice: item.salePrice,
          purchaseCost: item.purchaseCost,
          wholesalePrice: item.wholesalePrice,
          wholesaleMoq: item.wholesaleMoq,
          stock: item.stock,
          lowStockThreshold: item.lowStockThreshold,
          batchNo: item.batchNo,
          expiryDate: item.expiryDate,
          isFlashSale: item.isFlashSale,
          isPopular: item.isPopular,
          isSample: item.isSample,
          imageUrl: item.imageUrl,
          descriptionEn: item.descriptionEn,
          descriptionBn: item.descriptionBn,
          updatedAt: item.updatedAt,
        });
      }
      await updateLowStockSettings({ globalThreshold: threshold });
      notify(
        lang === 'bn'
          ? `সব পণ্যের লো-স্টক সীমা ${threshold} নির্ধারণ করা হয়েছে`
          : `Applied low-stock threshold (${threshold}) to all ${updatedList.length} products`,
        'success'
      );
    },
    [lang, lowStockSettings.globalThreshold, notify, products, queueForSync, updateLowStockSettings]
  );

  // Hydrate low-stock alert settings from IndexedDB if localStorage was empty
  useEffect(() => {
    if (!isHydrated) return;
    dbGetMeta<LowStockAlertSettings>('low_stock_settings_v1')
      .then((saved) => {
        if (saved) {
          setLowStockSettings((prev) => {
            const prevMs = Date.parse(prev.updatedAt || '') || 0;
            const savedMs = Date.parse(saved.updatedAt || '') || 0;
            return savedMs > prevMs ? normalizeLowStockSettings(saved) : prev;
          });
        }
      })
      .catch(() => {});
  }, [isHydrated]);

  // Real-time Firestore listener for Admin Low-Stock Alert Settings
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated || !isOwnerFirebaseAuthed) return undefined;
    const unsub = subscribeToLowStockSettings(
      (remoteSettings) => {
        applyLowStockSettingsLocal(remoteSettings);
      },
      () => {}
    );
    return () => unsub();
  }, [applyLowStockSettingsLocal, firebaseConfigured, isHydrated, isOwnerFirebaseAuthed]);

  // Multi-tab BroadcastChannel sync for Low-Stock Alert Settings
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return undefined;
    const channel = new BroadcastChannel(LOW_STOCK_SETTINGS_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; settings?: LowStockAlertSettings } | null;
      if (data?.type === 'LOW_STOCK_SETTINGS_UPSERT' && data.settings) {
        applyLowStockSettingsLocal(normalizeLowStockSettings(data.settings));
      }
    };
    return () => {
      channel.close();
    };
  }, [applyLowStockSettingsLocal]);

  // ============================================================================
  // E-COMMISSION SYSTEM (Rules, Auto-Credit Triggers, Payouts & Requests)
  // ============================================================================
  const commissionMembers = useMemo(
    () =>
      collectCommissionMembers({
        staffAccounts,
        retailers,
        customerAccounts,
        customerSession,
        entries: commissionEntries,
      }),
    [commissionEntries, customerAccounts, customerSession, retailers, staffAccounts]
  );

  const persistCommissionRulesLocal = useCallback((next: CommissionRules) => {
    setCommissionRules(next);
    try {
      localStorage.setItem(COMMISSION_RULES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    dbSetMeta('commission_rules_v1', next).catch(() => {});
  }, []);

  const persistCommissionEntriesLocal = useCallback((next: CommissionEntry[]) => {
    const sorted = [...next].sort(
      (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
    );
    commissionEntriesRef.current = sorted;
    setCommissionEntries(sorted);
    try {
      localStorage.setItem(COMMISSION_ENTRIES_STORAGE_KEY, JSON.stringify(sorted));
    } catch {
      // ignore
    }
    dbSetMeta('commission_entries_v1', sorted).catch(() => {});
  }, []);

  const persistCommissionPayoutsLocal = useCallback((next: CommissionPayout[]) => {
    const sorted = [...next].sort(
      (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
    );
    setCommissionPayouts(sorted);
    try {
      localStorage.setItem(COMMISSION_PAYOUTS_STORAGE_KEY, JSON.stringify(sorted));
    } catch {
      // ignore
    }
    dbSetMeta('commission_payouts_v1', sorted).catch(() => {});
  }, []);

  const persistCommissionRequestsLocal = useCallback((next: CommissionPayoutRequest[]) => {
    const sorted = [...next].sort(
      (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
    );
    setCommissionPayoutRequests(sorted);
    try {
      localStorage.setItem(COMMISSION_REQUESTS_STORAGE_KEY, JSON.stringify(sorted));
    } catch {
      // ignore
    }
    dbSetMeta('commission_requests_v1', sorted).catch(() => {});
  }, []);

  const broadcastCommissionSync = useCallback(
    (
      payload:
        | { type: 'COMMISSION_RULES'; rules: CommissionRules }
        | { type: 'COMMISSION_ENTRIES'; entries: CommissionEntry[] }
        | { type: 'COMMISSION_PAYOUTS'; payouts: CommissionPayout[] }
        | { type: 'COMMISSION_REQUESTS'; requests: CommissionPayoutRequest[] }
    ) => {
      if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
      try {
        const channel = new BroadcastChannel(COMMISSION_BROADCAST_CHANNEL);
        channel.postMessage(payload);
        channel.close();
      } catch {
        // ignore
      }
    },
    []
  );

  const creditCommissionIfAbsent = useCallback(
    async (input: {
      triggerType: CommissionTriggerType;
      sourceOrderId: string;
      sourceOrderCode: string;
      orderTotal: number;
      beneficiaryId: string;
      beneficiaryName: string;
      beneficiaryRole: CommissionMemberRole;
      beneficiaryPhone?: string;
      beneficiaryUid?: string;
      referralCode?: string;
      rateLabel?: string;
      amount: number;
    }): Promise<CommissionEntry | null> => {
      const safeAmount = Number((Number(input.amount) || 0).toFixed(2));
      if (safeAmount <= 0) return null;

      if (
        hasDuplicateCommissionForOrder(
          commissionEntriesRef.current,
          input.triggerType,
          input.sourceOrderId,
          input.beneficiaryId
        )
      ) {
        return null;
      }

      const now = new Date().toISOString();
      const entryId = buildDeterministicCommissionEntryId(
        input.triggerType,
        input.sourceOrderId,
        input.beneficiaryId
      );
      const entry: CommissionEntry = {
        id: entryId,
        triggerType: input.triggerType,
        sourceOrderId: input.sourceOrderId,
        sourceOrderCode: input.sourceOrderCode,
        orderTotal: Number((Number(input.orderTotal) || 0).toFixed(2)),
        beneficiaryId: input.beneficiaryId,
        beneficiaryName: input.beneficiaryName,
        beneficiaryRole: input.beneficiaryRole,
        beneficiaryPhone: input.beneficiaryPhone,
        beneficiaryUid: input.beneficiaryUid,
        referralCode: input.referralCode ? sanitizeReferralCode(input.referralCode) : undefined,
        rateLabel: input.rateLabel,
        amount: safeAmount,
        status: 'Pending',
        createdAt: now,
        updatedAt: now,
        synced: false,
      };

      const nextEntries = [entry, ...commissionEntriesRef.current];
      persistCommissionEntriesLocal(nextEntries);
      broadcastCommissionSync({ type: 'COMMISSION_ENTRIES', entries: nextEntries });

      const firestorePayload = buildFirestoreCommissionEntryPayload(entry);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveCommissionEntryToFirestore(entry);
          const syncedEntries = nextEntries.map((e) =>
            e.id === entry.id ? { ...e, synced: true } : e
          );
          persistCommissionEntriesLocal(syncedEntries);
          broadcastCommissionSync({ type: 'COMMISSION_ENTRIES', entries: syncedEntries });
        } catch {
          await queueForSync('commissionEntries', entry.id, firestorePayload, 'write');
        }
      } else {
        await queueForSync('commissionEntries', entry.id, firestorePayload, 'write');
      }

      return entry;
    },
    [
      broadcastCommissionSync,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      persistCommissionEntriesLocal,
      queueForSync,
    ]
  );

  const updateCommissionRules = useCallback(
    async (updates: Partial<Omit<CommissionRules, 'id' | 'updatedAt' | 'updatedBy'>>) => {
      const next = normalizeCommissionRules({
        ...commissionRules,
        ...updates,
        id: 'commissionRules',
        updatedBy: staffSession?.displayName || 'Store Owner',
        updatedAt: new Date().toISOString(),
      });
      persistCommissionRulesLocal(next);
      broadcastCommissionSync({ type: 'COMMISSION_RULES', rules: next });

      const payload = buildFirestoreCommissionRulesPayload(next);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveCommissionRulesToFirestore(next);
        } catch {
          await queueForSync('storeSettings', 'commissionRules', payload, 'write');
        }
      } else {
        await queueForSync('storeSettings', 'commissionRules', payload, 'write');
      }

      notify(
        lang === 'bn'
          ? 'ই-কমিশন নিয়ম ও হার সংরক্ষিত হয়েছে'
          : 'E-Commission rules and rates saved',
        'success'
      );
    },
    [
      broadcastCommissionSync,
      commissionRules,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistCommissionRulesLocal,
      queueForSync,
      staffSession?.displayName,
    ]
  );

  const settleMemberCommission = useCallback(
    async (input: {
      memberId: string;
      memberName: string;
      memberRole: CommissionMemberRole;
      memberPhone?: string;
      paymentMode: CommissionPayoutMode;
      note?: string;
      requestId?: string;
    }): Promise<{ ok: boolean; payout?: CommissionPayout; error?: string }> => {
      const pendingEntries = commissionEntriesRef.current.filter(
        (e) => e.beneficiaryId === input.memberId && e.status === 'Pending'
      );
      const totalAmount = Number(
        pendingEntries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0).toFixed(2)
      );
      if (totalAmount <= 0 || pendingEntries.length === 0) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'এই সদস্যের কোনো বকেয়া কমিশন নেই।'
              : 'No pending commission balance to settle for this member.',
        };
      }

      const now = new Date().toISOString();
      const todayIst = toIstDateKey(now);
      const suffix = String(Math.floor(1000 + Math.random() * 8999));
      const payoutId = `cpay-${Date.now()}`;
      const receiptNo = `ECOM-${suffix}`;
      const expenseId = `exp-comm-${Date.now()}`;
      const cleanNote = input.note?.trim().slice(0, 240) || undefined;

      // 1. Automatically log the payout into Store Accounts / Expenses
      const expenseEntry: ExpenseEntry = {
        id: expenseId,
        category: 'Commission Payout',
        title: `E-Commission Payout — ${input.memberName} (${receiptNo}, ${input.paymentMode})`,
        amount: totalAmount,
        date: todayIst,
        createdAt: now,
        synced: false,
      };
      await dbPutExpense(expenseEntry);
      setExpenses((prev) => [expenseEntry, ...prev]);
      await queueForSync('expenses', expenseEntry.id, {
        id: expenseEntry.id,
        category: expenseEntry.category,
        title: expenseEntry.title,
        amount: expenseEntry.amount,
        date: expenseEntry.date,
        createdAt: expenseEntry.createdAt,
      });

      // 2. Record CommissionPayout receipt
      const payout: CommissionPayout = {
        id: payoutId,
        receiptNo,
        beneficiaryId: input.memberId,
        beneficiaryName: input.memberName,
        beneficiaryRole: input.memberRole,
        beneficiaryPhone: input.memberPhone,
        amount: totalAmount,
        paymentMode: input.paymentMode,
        entryCount: pendingEntries.length,
        expenseId,
        note: cleanNote,
        settledBy: staffSession?.displayName || 'Store Owner',
        createdAt: now,
        synced: false,
      };

      const nextPayouts = [payout, ...commissionPayouts];
      persistCommissionPayoutsLocal(nextPayouts);
      broadcastCommissionSync({ type: 'COMMISSION_PAYOUTS', payouts: nextPayouts });

      const payoutPayload = buildFirestoreCommissionPayoutPayload(payout);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveCommissionPayoutToFirestore(payout);
        } catch {
          await queueForSync('commissionPayouts', payout.id, payoutPayload, 'write');
        }
      } else {
        await queueForSync('commissionPayouts', payout.id, payoutPayload, 'write');
      }

      // 3. Mark all pending entries for this member as Paid
      const updatedEntries: CommissionEntry[] = [];
      const nextEntries = commissionEntriesRef.current.map((e) => {
        if (e.beneficiaryId === input.memberId && e.status === 'Pending') {
          const paidEntry: CommissionEntry = {
            ...e,
            status: 'Paid',
            payoutId,
            paidAt: now,
            updatedAt: now,
            synced: false,
          };
          updatedEntries.push(paidEntry);
          return paidEntry;
        }
        return e;
      });
      persistCommissionEntriesLocal(nextEntries);
      broadcastCommissionSync({ type: 'COMMISSION_ENTRIES', entries: nextEntries });

      for (const paidEntry of updatedEntries) {
        const entryPayload = buildFirestoreCommissionEntryPayload(paidEntry);
        if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
          try {
            await saveCommissionEntryToFirestore(paidEntry);
          } catch {
            await queueForSync('commissionEntries', paidEntry.id, entryPayload, 'write');
          }
        } else {
          await queueForSync('commissionEntries', paidEntry.id, entryPayload, 'write');
        }
      }

      // 4. Mark any pending payout requests for this member as Paid
      const updatedReqs: CommissionPayoutRequest[] = [];
      const nextRequests = commissionPayoutRequests.map((req) => {
        if (
          req.status === 'Pending' &&
          (req.beneficiaryId === input.memberId || (input.requestId && req.id === input.requestId))
        ) {
          const settledReq: CommissionPayoutRequest = {
            ...req,
            status: 'Paid',
            payoutId,
            updatedAt: now,
            synced: false,
          };
          updatedReqs.push(settledReq);
          return settledReq;
        }
        return req;
      });
      if (updatedReqs.length > 0) {
        persistCommissionRequestsLocal(nextRequests);
        broadcastCommissionSync({ type: 'COMMISSION_REQUESTS', requests: nextRequests });
        for (const req of updatedReqs) {
          const reqPayload = buildFirestoreCommissionPayoutRequestPayload(req);
          if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
            try {
              await saveCommissionPayoutRequestToFirestore(req, false);
            } catch {
              await queueForSync('commissionPayoutRequests', req.id, reqPayload, 'write');
            }
          } else {
            await queueForSync('commissionPayoutRequests', req.id, reqPayload, 'write');
          }
        }
      }

      notify(
        lang === 'bn'
          ? `${input.memberName}-কে ${formatINR(totalAmount)} (${input.paymentMode}) পেমেন্ট ও খরচে লগ করা হয়েছে (${receiptNo})`
          : `Settled ${formatINR(totalAmount)} (${input.paymentMode}) to ${input.memberName} & logged in Store Expenses (${receiptNo})`,
        'success'
      );

      return { ok: true, payout };
    },
    [
      broadcastCommissionSync,
      commissionPayoutRequests,
      commissionPayouts,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistCommissionEntriesLocal,
      persistCommissionPayoutsLocal,
      persistCommissionRequestsLocal,
      queueForSync,
      staffSession?.displayName,
    ]
  );

  const requestCommissionPayout = useCallback(
    async (input: {
      memberId: string;
      memberName: string;
      memberRole: CommissionMemberRole;
      memberPhone?: string;
      preferredMode: CommissionPayoutMode;
      note?: string;
    }): Promise<{ ok: boolean; request?: CommissionPayoutRequest; error?: string }> => {
      const pendingBalance = Number(
        commissionEntriesRef.current
          .filter((e) => e.beneficiaryId === input.memberId && e.status === 'Pending')
          .reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
          .toFixed(2)
      );
      if (pendingBalance <= 0) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'উইথড্র করার মতো কোনো বকেয়া ব্যালেন্স নেই।'
              : 'No pending balance available to request payout.',
        };
      }
      const existingOpen = commissionPayoutRequests.find(
        (r) => r.beneficiaryId === input.memberId && r.status === 'Pending'
      );
      if (existingOpen) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'আপনার একটি পেমেন্ট রিকোয়েস্ট ইতিমধ্যেই অপেক্ষমাণ আছে।'
              : 'You already have a pending payout request with the Store Owner.',
        };
      }

      const now = new Date().toISOString();
      const newReq: CommissionPayoutRequest = {
        id: `creq-${Date.now()}`,
        beneficiaryId: input.memberId,
        beneficiaryName: input.memberName,
        beneficiaryRole: input.memberRole,
        beneficiaryPhone: input.memberPhone,
        beneficiaryUid: firebaseUser?.uid || undefined,
        amount: pendingBalance,
        preferredMode: input.preferredMode,
        note: input.note?.trim().slice(0, 240) || undefined,
        status: 'Pending',
        createdAt: now,
        updatedAt: now,
        synced: false,
      };

      const nextRequests = [newReq, ...commissionPayoutRequests];
      persistCommissionRequestsLocal(nextRequests);
      broadcastCommissionSync({ type: 'COMMISSION_REQUESTS', requests: nextRequests });

      const reqPayload = buildFirestoreCommissionPayoutRequestPayload(newReq);
      if (firebaseConfigured && isOnline) {
        try {
          await saveCommissionPayoutRequestToFirestore(newReq, true);
        } catch {
          await queueForSync('commissionPayoutRequests', newReq.id, reqPayload, 'create');
        }
      } else {
        await queueForSync('commissionPayoutRequests', newReq.id, reqPayload, 'create');
      }

      notify(
        lang === 'bn'
          ? `${formatINR(pendingBalance)} পেমেন্ট রিকোয়েস্ট স্টোর মালিকের কাছে পাঠানো হয়েছে`
          : `Payout request for ${formatINR(pendingBalance)} sent to Store Owner`,
        'success'
      );

      return { ok: true, request: newReq };
    },
    [
      broadcastCommissionSync,
      commissionPayoutRequests,
      firebaseConfigured,
      firebaseUser?.uid,
      isOnline,
      lang,
      notify,
      persistCommissionRequestsLocal,
      queueForSync,
    ]
  );

  const dismissPayoutRequest = useCallback(
    async (requestId: string) => {
      const target = commissionPayoutRequests.find((r) => r.id === requestId);
      if (!target) return;
      const now = new Date().toISOString();
      const updated: CommissionPayoutRequest = {
        ...target,
        status: 'Dismissed',
        updatedAt: now,
        synced: false,
      };
      const nextRequests = commissionPayoutRequests.map((r) =>
        r.id === requestId ? updated : r
      );
      persistCommissionRequestsLocal(nextRequests);
      broadcastCommissionSync({ type: 'COMMISSION_REQUESTS', requests: nextRequests });

      const reqPayload = buildFirestoreCommissionPayoutRequestPayload(updated);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveCommissionPayoutRequestToFirestore(updated, false);
        } catch {
          await queueForSync('commissionPayoutRequests', updated.id, reqPayload, 'write');
        }
      } else {
        await queueForSync('commissionPayoutRequests', updated.id, reqPayload, 'write');
      }
    },
    [
      broadcastCommissionSync,
      commissionPayoutRequests,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      persistCommissionRequestsLocal,
      queueForSync,
    ]
  );

  // Hydrate E-Commission data from IndexedDB
  useEffect(() => {
    if (!isHydrated) return;
    dbGetMeta<CommissionRules>('commission_rules_v1')
      .then((saved) => {
        if (saved && typeof saved === 'object') {
          setCommissionRules(normalizeCommissionRules(saved));
        }
      })
      .catch(() => {});
    dbGetMeta<CommissionEntry[]>('commission_entries_v1')
      .then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setCommissionEntries((prev) => {
            const merged = mergeRemoteCommissionEntries(prev, saved);
            commissionEntriesRef.current = merged;
            return merged;
          });
        }
      })
      .catch(() => {});
    dbGetMeta<CommissionPayout[]>('commission_payouts_v1')
      .then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setCommissionPayouts((prev) => mergeRemoteCommissionPayouts(prev, saved));
        }
      })
      .catch(() => {});
    dbGetMeta<CommissionPayoutRequest[]>('commission_requests_v1')
      .then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setCommissionPayoutRequests((prev) => mergeRemoteCommissionPayoutRequests(prev, saved));
        }
      })
      .catch(() => {});
  }, [isHydrated]);

  // Real-time Firestore sync for Commission Rules (public non-PII) & Ledger/Payouts/Requests (Owner)
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated) return undefined;
    const unsubRules = subscribeToCommissionRules(
      (remoteRules) => {
        persistCommissionRulesLocal(remoteRules);
      },
      () => {}
    );
    return () => unsubRules();
  }, [firebaseConfigured, isHydrated, persistCommissionRulesLocal]);

  useEffect(() => {
    if (!firebaseConfigured || !isHydrated || !isOwnerFirebaseAuthed) return undefined;
    const unsubEntries = subscribeToCommissionEntries(
      (remoteEntries) => {
        if (remoteEntries.length > 0) {
          setCommissionEntries((prev) => {
            const merged = mergeRemoteCommissionEntries(prev, remoteEntries);
            commissionEntriesRef.current = merged;
            try {
              localStorage.setItem(COMMISSION_ENTRIES_STORAGE_KEY, JSON.stringify(merged));
            } catch {
              // ignore
            }
            return merged;
          });
        }
      },
      () => {}
    );
    const unsubPayouts = subscribeToCommissionPayouts(
      (remotePayouts) => {
        if (remotePayouts.length > 0) {
          setCommissionPayouts((prev) => {
            const merged = mergeRemoteCommissionPayouts(prev, remotePayouts);
            try {
              localStorage.setItem(COMMISSION_PAYOUTS_STORAGE_KEY, JSON.stringify(merged));
            } catch {
              // ignore
            }
            return merged;
          });
        }
      },
      () => {}
    );
    const unsubReqs = subscribeToCommissionPayoutRequests(
      (remoteReqs) => {
        if (remoteReqs.length > 0) {
          setCommissionPayoutRequests((prev) => {
            const merged = mergeRemoteCommissionPayoutRequests(prev, remoteReqs);
            try {
              localStorage.setItem(COMMISSION_REQUESTS_STORAGE_KEY, JSON.stringify(merged));
            } catch {
              // ignore
            }
            return merged;
          });
        }
      },
      () => {}
    );
    return () => {
      unsubEntries();
      unsubPayouts();
      unsubReqs();
    };
  }, [firebaseConfigured, isHydrated, isOwnerFirebaseAuthed]);

  // Multi-tab BroadcastChannel sync for E-Commission
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return undefined;
    const channel = new BroadcastChannel(COMMISSION_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as
        | { type?: 'COMMISSION_RULES'; rules?: CommissionRules }
        | { type?: 'COMMISSION_ENTRIES'; entries?: CommissionEntry[] }
        | { type?: 'COMMISSION_PAYOUTS'; payouts?: CommissionPayout[] }
        | { type?: 'COMMISSION_REQUESTS'; requests?: CommissionPayoutRequest[] }
        | null;
      if (data?.type === 'COMMISSION_RULES' && data.rules) {
        setCommissionRules(normalizeCommissionRules(data.rules));
      } else if (data?.type === 'COMMISSION_ENTRIES' && Array.isArray(data.entries)) {
        commissionEntriesRef.current = data.entries;
        setCommissionEntries(data.entries);
      } else if (data?.type === 'COMMISSION_PAYOUTS' && Array.isArray(data.payouts)) {
        setCommissionPayouts(data.payouts);
      } else if (data?.type === 'COMMISSION_REQUESTS' && Array.isArray(data.requests)) {
        setCommissionPayoutRequests(data.requests);
      }
    };
    return () => {
      channel.close();
    };
  }, []);

  // --- Game Top-Up & Digital Vouchers Persistence, Sync & Actions ---
  const persistTopUpGamesLocal = useCallback((nextGames: TopUpGame[]) => {
    const sorted = [...nextGames].sort((a, b) => a.priority - b.priority);
    setTopUpGames(sorted);
    try {
      localStorage.setItem(TOPUP_GAMES_STORAGE_KEY, JSON.stringify(sorted));
    } catch {
      // ignore storage errors
    }
    dbSetMeta('topup_games_v1', sorted).catch(() => {});
  }, []);

  const persistTopUpOrdersLocal = useCallback((nextOrders: TopUpOrder[]) => {
    const sorted = [...nextOrders].sort(
      (a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)
    );
    setTopUpOrders(sorted);
    try {
      localStorage.setItem(TOPUP_ORDERS_STORAGE_KEY, JSON.stringify(sorted));
    } catch {
      // ignore storage errors
    }
    dbSetMeta('topup_orders_v1', sorted).catch(() => {});
  }, []);

  const broadcastTopUpSync = useCallback(
    (payload: { type: 'TOPUP_GAMES_UPDATE'; games: TopUpGame[] } | { type: 'TOPUP_ORDERS_UPDATE'; orders: TopUpOrder[] }) => {
      if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
      try {
        const channel = new BroadcastChannel(TOPUP_BROADCAST_CHANNEL);
        channel.postMessage(payload);
        channel.close();
      } catch {
        // ignore
      }
    },
    []
  );

  const saveTopUpGame = useCallback(
    async (game: TopUpGame) => {
      const now = new Date().toISOString();
      const updatedGame: TopUpGame = {
        ...game,
        id:
          game.id && /^[a-zA-Z0-9_-]+$/.test(game.id)
            ? game.id
            : `game-${Date.now()}`,
        updatedAt: now,
      };

      const nextList = topUpGames.some((g) => g.id === updatedGame.id)
        ? topUpGames.map((g) => (g.id === updatedGame.id ? updatedGame : g))
        : [...topUpGames, updatedGame];

      persistTopUpGamesLocal(nextList);
      broadcastTopUpSync({ type: 'TOPUP_GAMES_UPDATE', games: nextList });

      const firestorePayload = buildFirestoreTopUpGamePayload(updatedGame);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveTopUpGameToFirestore(updatedGame);
        } catch {
          await queueForSync('topUpGames', updatedGame.id, firestorePayload, 'write');
        }
      } else {
        await queueForSync('topUpGames', updatedGame.id, firestorePayload, 'write');
      }

      notify(
        lang === 'bn'
          ? `${updatedGame.nameBn} সংরক্ষণ করা হয়েছে`
          : `Saved ${updatedGame.nameEn}`,
        'success'
      );
    },
    [
      broadcastTopUpSync,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistTopUpGamesLocal,
      queueForSync,
      topUpGames,
    ]
  );

  const deleteTopUpGame = useCallback(
    async (gameId: string) => {
      const nextList = topUpGames.filter((g) => g.id !== gameId);
      persistTopUpGamesLocal(nextList);
      broadcastTopUpSync({ type: 'TOPUP_GAMES_UPDATE', games: nextList });

      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await deleteTopUpGameFromFirestore(gameId);
        } catch {
          // ignore if not yet synced remotely
        }
      }

      notify(
        lang === 'bn' ? 'টপ-আপ গেম মুছে ফেলা হয়েছে' : 'Top-Up game removed',
        'warning'
      );
    },
    [
      broadcastTopUpSync,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistTopUpGamesLocal,
      topUpGames,
    ]
  );

  const submitTopUpOrder = useCallback(
    async (input: {
      gameId: string;
      packId: string;
      targetId: string;
      inGameName?: string;
      customerName: string;
      customerPhone: string;
      utrNumber: string;
      referralCode?: string;
    }): Promise<{ ok: boolean; order?: TopUpOrder; error?: string }> => {
      const game = topUpGames.find((g) => g.id === input.gameId);
      const pack = game?.packs.find((p) => p.id === input.packId);
      const check = validateTopUpSubmission({
        game,
        pack,
        targetId: input.targetId,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        utrNumber: input.utrNumber,
      });

      if (!check.valid || !game || !pack) {
        return {
          ok: false,
          error: lang === 'bn' ? check.errorBn : check.errorEn,
        };
      }

      const now = new Date().toISOString();
      const suffix = String(Math.floor(1000 + Math.random() * 8999));
      const { profit } = computePackProfit(pack.price, pack.costPrice);
      const cleanRef = sanitizeReferralCode(input.referralCode);

      const newOrder: TopUpOrder = {
        id: `topup-${Date.now()}`,
        orderCode: `TOP-${suffix}`,
        gameId: game.id,
        gameNameEn: game.nameEn,
        gameNameBn: game.nameBn,
        packId: pack.id,
        packNameEn: pack.nameEn,
        packNameBn: pack.nameBn,
        inputMode: game.inputMode,
        targetId: check.cleanTargetId,
        inGameName: input.inGameName?.trim() ? input.inGameName.trim().slice(0, 100) : undefined,
        customerName: input.customerName.trim().slice(0, 120),
        customerPhone: check.cleanPhone,
        amount: pack.price,
        costPrice: pack.costPrice,
        profit,
        paymentMethod: 'UPI',
        utrNumber: check.cleanUtr,
        status: 'Pending Verification',
        referralCode: cleanRef || undefined,
        ownerUid: firebaseUser?.uid || undefined,
        createdAt: now,
        updatedAt: now,
        synced: false,
      };

      const nextOrders = [newOrder, ...topUpOrders];
      persistTopUpOrdersLocal(nextOrders);
      broadcastTopUpSync({ type: 'TOPUP_ORDERS_UPDATE', orders: nextOrders });

      setLocalTopUpOrderIds((prev) => {
        const nextIds = Array.from(new Set([newOrder.id, ...prev])).slice(0, 100);
        try {
          localStorage.setItem(LOCAL_TOPUP_IDS_STORAGE_KEY, JSON.stringify(nextIds));
        } catch {
          // ignore
        }
        return nextIds;
      });

      const firestorePayload = buildFirestoreTopUpOrderPayload(newOrder);
      if (firebaseConfigured && isOnline) {
        try {
          await saveTopUpOrderDirectToFirestore(newOrder, true);
          const syncedOrders = nextOrders.map((o) =>
            o.id === newOrder.id ? { ...o, synced: true } : o
          );
          persistTopUpOrdersLocal(syncedOrders);
          broadcastTopUpSync({ type: 'TOPUP_ORDERS_UPDATE', orders: syncedOrders });
        } catch {
          await queueForSync('topUpOrders', newOrder.id, firestorePayload, 'create');
        }
      } else {
        await queueForSync('topUpOrders', newOrder.id, firestorePayload, 'create');
      }

      notify(
        lang === 'bn'
          ? `টপ-আপ অর্ডার ${newOrder.orderCode} জমা হয়েছে — UTR যাচাই চলছে`
          : `Top-Up order ${newOrder.orderCode} submitted — Pending UTR verification`,
        'success'
      );

      return { ok: true, order: newOrder };
    },
    [
      broadcastTopUpSync,
      firebaseConfigured,
      firebaseUser?.uid,
      isOnline,
      lang,
      notify,
      persistTopUpOrdersLocal,
      queueForSync,
      topUpGames,
      topUpOrders,
    ]
  );

  const updateTopUpOrderStatus = useCallback(
    async (
      orderId: string,
      updates: {
        status: TopUpOrderStatus;
        redeemCode?: string;
        deliveryNote?: string;
      }
    ) => {
      const target = topUpOrders.find((o) => o.id === orderId);
      if (!target) return;

      const now = new Date().toISOString();
      const updatedOrder: TopUpOrder = {
        ...target,
        status: updates.status,
        redeemCode:
          updates.redeemCode !== undefined
            ? updates.redeemCode.trim() || undefined
            : target.redeemCode,
        deliveryNote:
          updates.deliveryNote !== undefined
            ? updates.deliveryNote.trim() || undefined
            : target.deliveryNote,
        verifiedBy: staffSession?.displayName || 'Store Owner',
        updatedAt: now,
        synced: false,
      };

      const nextOrders = topUpOrders.map((o) => (o.id === orderId ? updatedOrder : o));
      persistTopUpOrdersLocal(nextOrders);
      broadcastTopUpSync({ type: 'TOPUP_ORDERS_UPDATE', orders: nextOrders });

      const firestorePayload = buildFirestoreTopUpOrderPayload(updatedOrder);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveTopUpOrderDirectToFirestore(updatedOrder, false);
          const syncedOrders = nextOrders.map((o) =>
            o.id === orderId ? { ...o, synced: true } : o
          );
          persistTopUpOrdersLocal(syncedOrders);
          broadcastTopUpSync({ type: 'TOPUP_ORDERS_UPDATE', orders: syncedOrders });
        } catch {
          await queueForSync('topUpOrders', orderId, firestorePayload, 'write');
        }
      } else {
        await queueForSync('topUpOrders', orderId, firestorePayload, 'write');
      }

      // Automatic E-Commission Trigger: Credit Agent / Retailer / Customer Referrer when Top-Up is Completed
      if (updates.status === 'Completed' && target.status !== 'Completed' && updatedOrder.referralCode) {
        const referrer = resolveReferralCodeOwner(updatedOrder.referralCode, commissionMembers);
        if (referrer) {
          if (referrer.memberRole === 'customer') {
            if (
              isEligibleForFirstOrderCustomerReferral({
                customerPhone: updatedOrder.customerPhone,
                referrerPhone: referrer.memberPhone,
                currentOrderId: updatedOrder.id,
                orderTotal: updatedOrder.amount,
                rules: commissionRules,
                allOrders: orders,
                allTopUpOrders: topUpOrders,
              })
            ) {
              await creditCommissionIfAbsent({
                triggerType: 'customer_referral',
                sourceOrderId: updatedOrder.id,
                sourceOrderCode: updatedOrder.orderCode,
                orderTotal: updatedOrder.amount,
                beneficiaryId: referrer.memberId,
                beneficiaryName: referrer.memberName,
                beneficiaryRole: 'customer',
                beneficiaryPhone: referrer.memberPhone,
                beneficiaryUid: referrer.memberUid,
                referralCode: referrer.referralCode,
                rateLabel: `First-order customer referral (${formatINR(commissionRules.customerReferralAmount)})`,
                amount: commissionRules.customerReferralAmount,
              });
            }
          } else {
            const calc = calculateRetailerOrderCommission(
              updatedOrder.amount,
              'topup',
              commissionRules
            );
            if (calc.amount > 0) {
              await creditCommissionIfAbsent({
                triggerType: 'retailer_topup_referral',
                sourceOrderId: updatedOrder.id,
                sourceOrderCode: updatedOrder.orderCode,
                orderTotal: updatedOrder.amount,
                beneficiaryId: referrer.memberId,
                beneficiaryName: referrer.memberName,
                beneficiaryRole: referrer.memberRole,
                beneficiaryPhone: referrer.memberPhone,
                beneficiaryUid: referrer.memberUid,
                referralCode: referrer.referralCode,
                rateLabel: calc.rateLabel,
                amount: calc.amount,
              });
            }
          }
        }
      }

      notify(
        lang === 'bn'
          ? `টপ-আপ ${updatedOrder.orderCode}: ${updates.status}`
          : `Top-Up ${updatedOrder.orderCode} marked ${updates.status}`,
        updates.status === 'Rejected' ? 'warning' : 'success'
      );
    },
    [
      broadcastTopUpSync,
      commissionMembers,
      commissionRules,
      creditCommissionIfAbsent,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      orders,
      persistTopUpOrdersLocal,
      queueForSync,
      staffSession?.displayName,
      topUpOrders,
    ]
  );

  // Hydrate Game Top-Up catalog & orders from IndexedDB
  useEffect(() => {
    if (!isHydrated) return;
    dbGetMeta<TopUpGame[]>('topup_games_v1')
      .then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setTopUpGames((prev) => mergeRemoteTopUpGamesWithLocal(prev, saved));
        }
      })
      .catch(() => {});
    dbGetMeta<TopUpOrder[]>('topup_orders_v1')
      .then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setTopUpOrders((prev) => mergeRemoteTopUpOrdersWithLocal(prev, saved));
        }
      })
      .catch(() => {});
  }, [isHydrated]);

  // Real-time Firestore listener for public Top-Up Games Catalog
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated) return undefined;
    const unsub = subscribeToTopUpGames(
      (remoteGames) => {
        if (remoteGames.length > 0) {
          setTopUpGames((prev) => {
            const merged = mergeRemoteTopUpGamesWithLocal(prev, remoteGames);
            try {
              localStorage.setItem(TOPUP_GAMES_STORAGE_KEY, JSON.stringify(merged));
            } catch {
              // ignore
            }
            return merged;
          });
        }
      },
      () => {}
    );
    return () => unsub();
  }, [firebaseConfigured, isHydrated]);

  // Real-time Firestore listener for Top-Up Orders (Admin gets all, verified customer gets own)
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated) return undefined;
    if (isOwnerFirebaseAuthed) {
      const unsub = subscribeToAllTopUpOrders(
        (remoteOrders) => {
          if (remoteOrders.length > 0) {
            setTopUpOrders((prev) => {
              const merged = mergeRemoteTopUpOrdersWithLocal(prev, remoteOrders);
              try {
                localStorage.setItem(TOPUP_ORDERS_STORAGE_KEY, JSON.stringify(merged));
              } catch {
                // ignore
              }
              return merged;
            });
          }
        },
        () => {}
      );
      return () => unsub();
    }
    if (firebaseUser?.uid && firebaseUser.emailVerified) {
      const unsub = subscribeToCustomerTopUpOrders(
        firebaseUser.uid,
        (remoteOrders) => {
          if (remoteOrders.length > 0) {
            setTopUpOrders((prev) => {
              const merged = mergeRemoteTopUpOrdersWithLocal(prev, remoteOrders);
              try {
                localStorage.setItem(TOPUP_ORDERS_STORAGE_KEY, JSON.stringify(merged));
              } catch {
                // ignore
              }
              return merged;
            });
          }
        },
        () => {}
      );
      return () => unsub();
    }
    return undefined;
  }, [firebaseConfigured, firebaseUser?.emailVerified, firebaseUser?.uid, isHydrated, isOwnerFirebaseAuthed]);

  // Multi-tab BroadcastChannel sync for Game Top-Up Games & Orders
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return undefined;
    const channel = new BroadcastChannel(TOPUP_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as
        | { type?: 'TOPUP_GAMES_UPDATE'; games?: TopUpGame[] }
        | { type?: 'TOPUP_ORDERS_UPDATE'; orders?: TopUpOrder[] }
        | null;
      if (data?.type === 'TOPUP_GAMES_UPDATE' && Array.isArray(data.games)) {
        setTopUpGames(data.games);
      } else if (data?.type === 'TOPUP_ORDERS_UPDATE' && Array.isArray(data.orders)) {
        setTopUpOrders(data.orders);
      }
    };
    return () => {
      channel.close();
    };
  }, []);

  // =========================================================================
  // ONLINE DOCUMENT APPLY SYSTEM — Offline IndexedDB + BroadcastChannel + Firestore
  // =========================================================================

  const persistDocumentServicesLocal = useCallback((nextServices: DocumentService[]) => {
    const sorted = [...nextServices].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    setDocumentServices(sorted);
    try {
      localStorage.setItem(DOC_SERVICES_STORAGE_KEY, JSON.stringify(sorted));
    } catch {
      // ignore
    }
    dbSetMeta('doc_services_v1', sorted).catch(() => {});
    try {
      if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(DOC_BROADCAST_CHANNEL);
        ch.postMessage({ type: 'DOC_SERVICES_UPDATE', services: sorted });
        ch.close();
      }
    } catch {
      // ignore
    }
  }, []);

  const persistDocumentApplicationsLocal = useCallback((nextApps: DocumentApplication[]) => {
    const sorted = [...nextApps].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    setDocumentApplications(sorted);
    // Keep localStorage lean by stripping large inline dataUrls (full blobs live in IndexedDB)
    try {
      const compactForLs = sorted.map((app) => ({
        ...app,
        attachments: app.attachments.map((att) =>
          att.dataUrl && att.dataUrl.length > 24000 ? { ...att, dataUrl: undefined } : att
        ),
        finalDocument:
          app.finalDocument && app.finalDocument.dataUrl && app.finalDocument.dataUrl.length > 24000
            ? { ...app.finalDocument, dataUrl: undefined }
            : app.finalDocument,
      }));
      localStorage.setItem(DOC_APPLICATIONS_STORAGE_KEY, JSON.stringify(compactForLs));
    } catch {
      // ignore quota
    }
    dbSetMeta('doc_applications_v1', sorted).catch(() => {});
    try {
      if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(DOC_BROADCAST_CHANNEL);
        ch.postMessage({ type: 'DOC_APPS_UPDATE', apps: sorted });
        ch.close();
      }
    } catch {
      // ignore
    }
  }, []);

  const saveDocumentFileBlob = useCallback(async (fileId: string, dataUrl: string) => {
    if (!fileId || !dataUrl) return;
    await dbSetMeta(`doc_file_${fileId}`, dataUrl);
  }, []);

  const loadDocumentFileBlob = useCallback(async (fileId: string): Promise<string | null> => {
    if (!fileId) return null;
    try {
      const data = await dbGetMeta<string>(`doc_file_${fileId}`);
      return typeof data === 'string' && data ? data : null;
    } catch {
      return null;
    }
  }, []);

  const saveDocumentService = useCallback(
    async (service: DocumentService) => {
      const normalized: DocumentService = {
        ...service,
        updatedAt: new Date().toISOString(),
      };
      const exists = documentServices.some((s) => s.id === normalized.id);
      const nextList = exists
        ? documentServices.map((s) => (s.id === normalized.id ? normalized : s))
        : [...documentServices, normalized];
      persistDocumentServicesLocal(nextList);

      const firestorePayload = buildFirestoreDocumentServicePayload(normalized);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveDocumentServiceToFirestore(normalized);
        } catch {
          await queueForSync('documentServices', normalized.id, firestorePayload, 'write');
        }
      } else {
        await queueForSync('documentServices', normalized.id, firestorePayload, 'write');
      }
      notify(
        lang === 'bn'
          ? `ডকুমেন্ট সার্ভিস সংরক্ষিত হয়েছে: ${normalized.nameBn || normalized.nameEn}`
          : `Document service saved: ${normalized.nameEn}`,
        'success'
      );
    },
    [
      documentServices,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistDocumentServicesLocal,
      queueForSync,
    ]
  );

  const deleteDocumentService = useCallback(
    async (serviceId: string) => {
      const nextList = documentServices.filter((s) => s.id !== serviceId);
      persistDocumentServicesLocal(nextList);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await deleteDocumentServiceFromFirestore(serviceId);
        } catch {
          // ignore
        }
      }
      notify(
        lang === 'bn' ? 'ডকুমেন্ট সার্ভিস মুছে ফেলা হয়েছে।' : 'Document service deleted.',
        'warning'
      );
    },
    [
      documentServices,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistDocumentServicesLocal,
    ]
  );

  const toggleDocumentServiceEnabled = useCallback(
    async (serviceId: string) => {
      const target = documentServices.find((s) => s.id === serviceId);
      if (!target) return;
      await saveDocumentService({ ...target, enabled: !target.enabled });
    },
    [documentServices, saveDocumentService]
  );

  const submitDocumentApplication = useCallback(
    async (input: {
      serviceId: string;
      applicantName: string;
      parentName: string;
      dob: string;
      mobile: string;
      mobileVerified: boolean;
      mobileVerificationMethod?: MobileVerificationMethod;
      address: string;
      notes?: string;
      paymentOption: DocumentPaymentOption;
      utrNumber?: string;
      attachments: DocumentAttachment[];
    }): Promise<{ ok: boolean; application?: DocumentApplication; error?: string }> => {
      const service = documentServices.find((s) => s.id === input.serviceId);
      const validation = validateDocumentApplicationInput({
        service,
        applicantName: input.applicantName,
        parentName: input.parentName,
        dob: input.dob,
        mobile: input.mobile,
        mobileVerified: input.mobileVerified,
        requireMobileVerification: true,
        address: input.address,
        paymentOption: input.paymentOption,
        utrNumber: input.utrNumber,
      });

      if (!validation.valid || !service) {
        const err = lang === 'bn' ? validation.errorBn || validation.errorEn : validation.errorEn;
        notify(err || 'Invalid input', 'error');
        return { ok: false, error: err };
      }

      const nowIso = new Date().toISOString();
      const appId = `docapp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const applicationCode = generateDocumentApplicationCode(documentApplications);

      // Persist full binary/dataUrl blobs into IndexedDB for offline access
      for (const att of input.attachments) {
        if (att.dataUrl) {
          await saveDocumentFileBlob(att.id, att.dataUrl).catch(() => {});
        }
      }

      const newApp: DocumentApplication = {
        id: appId,
        applicationCode,
        serviceId: service.id,
        serviceNameEn: service.nameEn,
        serviceNameBn: service.nameBn || service.nameEn,
        applicantName: input.applicantName.trim(),
        parentName: input.parentName.trim(),
        dob: input.dob.trim(),
        mobile: validation.cleanMobile,
        mobileVerified: true,
        mobileVerifiedAt: nowIso,
        mobileVerificationMethod: input.mobileVerificationMethod || 'instant_otp',
        address: input.address.trim(),
        notes: input.notes?.trim() || undefined,
        fee: service.fee,
        paymentOption: input.paymentOption,
        paymentMode: input.paymentOption === 'UPI_PREPAID' ? 'UPI' : 'CASH',
        paymentStatus: 'Pending',
        utrNumber: input.paymentOption === 'UPI_PREPAID' ? validation.cleanUtr : undefined,
        status: 'Submitted',
        liveOtpStatus: 'Idle',
        attachments: input.attachments.slice(0, 10),
        ownerUid: firebaseUser?.uid || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
        synced: false,
      };

      const nextApps = [newApp, ...documentApplications];
      persistDocumentApplicationsLocal(nextApps);

      const nextLocalIds = [appId, ...localDocumentAppIds.filter((id) => id !== appId)].slice(0, 50);
      setLocalDocumentAppIds(nextLocalIds);
      try {
        localStorage.setItem(LOCAL_DOC_APP_IDS_STORAGE_KEY, JSON.stringify(nextLocalIds));
      } catch {
        // ignore
      }

      const firestorePayload = buildFirestoreDocumentApplicationPayload(newApp);
      if (firebaseConfigured && isOnline) {
        try {
          await saveDocumentApplicationToFirestore(newApp, true);
          const syncedApps = nextApps.map((a) => (a.id === appId ? { ...a, synced: true } : a));
          persistDocumentApplicationsLocal(syncedApps);
        } catch {
          await queueForSync('documentApplications', appId, firestorePayload, 'create');
        }
      } else {
        await queueForSync('documentApplications', appId, firestorePayload, 'create');
      }

      notify(
        lang === 'bn'
          ? `আবেদন সফলভাবে জমা হয়েছে! আইডি: ${applicationCode}`
          : `Application submitted successfully! ID: ${applicationCode}`,
        'success'
      );
      return { ok: true, application: newApp };
    },
    [
      documentApplications,
      documentServices,
      firebaseConfigured,
      firebaseUser?.uid,
      isOnline,
      lang,
      localDocumentAppIds,
      notify,
      persistDocumentApplicationsLocal,
      queueForSync,
      saveDocumentFileBlob,
    ]
  );

  const reuploadApplicationDocuments = useCallback(
    async (
      applicationId: string,
      newAttachments: DocumentAttachment[]
    ): Promise<{ ok: boolean; error?: string }> => {
      const target = documentApplications.find((a) => a.id === applicationId);
      if (!target) {
        return { ok: false, error: 'Application not found' };
      }
      if (newAttachments.length === 0) {
        return {
          ok: false,
          error: lang === 'bn' ? 'অন্তত একটি ফাইল নির্বাচন করুন।' : 'Please choose at least one file.',
        };
      }
      for (const att of newAttachments) {
        if (att.dataUrl) {
          await saveDocumentFileBlob(att.id, att.dataUrl).catch(() => {});
        }
      }
      const nowIso = new Date().toISOString();
      const mergedAttachments = [...target.attachments, ...newAttachments].slice(0, 10);
      const updatedApp: DocumentApplication = {
        ...target,
        attachments: mergedAttachments,
        status: target.status === 'Action Needed' ? 'Submitted' : target.status,
        updatedAt: nowIso,
        synced: false,
      };
      const nextApps = documentApplications.map((a) => (a.id === applicationId ? updatedApp : a));
      persistDocumentApplicationsLocal(nextApps);

      const firestorePayload = buildFirestoreDocumentApplicationPayload(updatedApp);
      if (firebaseConfigured && isOnline && (isOwnerFirebaseAuthed || firebaseUser?.emailVerified)) {
        try {
          await saveDocumentApplicationToFirestore(updatedApp, false);
          persistDocumentApplicationsLocal(
            nextApps.map((a) => (a.id === applicationId ? { ...a, synced: true } : a))
          );
        } catch {
          await queueForSync('documentApplications', applicationId, firestorePayload, 'write');
        }
      } else {
        await queueForSync('documentApplications', applicationId, firestorePayload, 'write');
      }

      notify(
        lang === 'bn'
          ? 'নতুন ডকুমেন্ট আপলোড হয়েছে এবং পুনরায় যাচাইয়ের জন্য পাঠানো হয়েছে।'
          : 'Documents re-uploaded and sent back for verification.',
        'success'
      );
      return { ok: true };
    },
    [
      documentApplications,
      firebaseConfigured,
      firebaseUser?.emailVerified,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistDocumentApplicationsLocal,
      queueForSync,
      saveDocumentFileBlob,
    ]
  );

  const updateDocumentApplication = useCallback(
    async (
      applicationId: string,
      updates: {
        status?: DocumentApplicationStatus;
        paymentStatus?: DocumentPaymentStatus;
        paymentMode?: DocumentPaymentMode;
        govtRefNumber?: string;
        ownerNote?: string;
        finalDocument?: DocumentAttachment | null;
      }
    ) => {
      const target = documentApplications.find((a) => a.id === applicationId);
      if (!target) return;

      if (updates.finalDocument?.dataUrl) {
        await saveDocumentFileBlob(updates.finalDocument.id, updates.finalDocument.dataUrl).catch(
          () => {}
        );
      }

      const nowIso = new Date().toISOString();
      const nextStatus = updates.status ?? target.status;
      const shouldWipeOtp = nextStatus !== 'Waiting for Customer OTP' && Boolean(target.liveOtpCode);
      const updatedApp: DocumentApplication = {
        ...target,
        status: nextStatus,
        paymentStatus: updates.paymentStatus ?? target.paymentStatus,
        paymentMode: updates.paymentMode ?? target.paymentMode,
        govtRefNumber:
          updates.govtRefNumber !== undefined
            ? updates.govtRefNumber.trim() || undefined
            : target.govtRefNumber,
        ownerNote:
          updates.ownerNote !== undefined
            ? updates.ownerNote.trim() || undefined
            : target.ownerNote,
        finalDocument:
          updates.finalDocument === null
            ? undefined
            : updates.finalDocument !== undefined
            ? updates.finalDocument
            : target.finalDocument,
        liveOtpCode: shouldWipeOtp ? undefined : target.liveOtpCode,
        liveOtpStatus: shouldWipeOtp ? 'Cleared' : target.liveOtpStatus,
        updatedBy: staffSession?.displayName || 'Store Owner',
        updatedAt: nowIso,
        synced: false,
      };

      const nextApps = documentApplications.map((a) => (a.id === applicationId ? updatedApp : a));
      persistDocumentApplicationsLocal(nextApps);

      const firestorePayload = buildFirestoreDocumentApplicationPayload(updatedApp);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveDocumentApplicationToFirestore(updatedApp, false);
          persistDocumentApplicationsLocal(
            nextApps.map((a) => (a.id === applicationId ? { ...a, synced: true } : a))
          );
        } catch {
          await queueForSync('documentApplications', applicationId, firestorePayload, 'write');
        }
      } else {
        await queueForSync('documentApplications', applicationId, firestorePayload, 'write');
      }

      notify(
        lang === 'bn'
          ? `${updatedApp.applicationCode} আপডেট হয়েছে (${updatedApp.status})`
          : `${updatedApp.applicationCode} updated (${updatedApp.status})`,
        'success'
      );
    },
    [
      documentApplications,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistDocumentApplicationsLocal,
      queueForSync,
      saveDocumentFileBlob,
      staffSession?.displayName,
    ]
  );

  const requestDocumentLiveOtp = useCallback(
    async (applicationId: string, purpose?: string): Promise<DocumentApplication | null> => {
      const target = documentApplications.find((a) => a.id === applicationId);
      if (!target) return null;

      const nowIso = new Date().toISOString();
      const updatedApp: DocumentApplication = {
        ...target,
        status: 'Waiting for Customer OTP',
        liveOtpStatus: 'Requested',
        liveOtpCode: undefined,
        liveOtpRequestedAt: nowIso,
        liveOtpSubmittedAt: undefined,
        liveOtpPurpose:
          purpose?.trim() ||
          target.liveOtpPurpose ||
          `${target.serviceNameEn} Portal Verification`,
        updatedBy: staffSession?.displayName || 'Store Owner',
        updatedAt: nowIso,
        synced: false,
      };

      const nextApps = documentApplications.map((a) => (a.id === applicationId ? updatedApp : a));
      persistDocumentApplicationsLocal(nextApps);

      const firestorePayload = buildFirestoreDocumentApplicationPayload(updatedApp);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveDocumentApplicationToFirestore(updatedApp, false);
          persistDocumentApplicationsLocal(
            nextApps.map((a) => (a.id === applicationId ? { ...a, synced: true } : a))
          );
        } catch {
          await queueForSync('documentApplications', applicationId, firestorePayload, 'write');
        }
      } else {
        await queueForSync('documentApplications', applicationId, firestorePayload, 'write');
      }

      notify(
        lang === 'bn'
          ? `${updatedApp.applicationCode}: গ্রাহকের কাছে লাইভ OTP অনুরোধ পাঠানো হয়েছে।`
          : `${updatedApp.applicationCode}: Live OTP requested from customer.`,
        'success'
      );
      return updatedApp;
    },
    [
      documentApplications,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistDocumentApplicationsLocal,
      queueForSync,
      staffSession?.displayName,
    ]
  );

  const submitDocumentLiveOtp = useCallback(
    async (applicationId: string, otpCode: string): Promise<{ ok: boolean; error?: string }> => {
      const target = documentApplications.find((a) => a.id === applicationId);
      if (!target) {
        return { ok: false, error: 'Application not found' };
      }
      const cleanCode = otpCode.replace(/\D/g, '').trim();
      if (!isValidLiveOtpCode(cleanCode)) {
        const err =
          lang === 'bn'
            ? 'অনুগ্রহ করে ৪ থেকে ৮ সংখ্যার সঠিক OTP লিখুন।'
            : 'Please enter a valid 4 to 8 digit numeric OTP.';
        notify(err, 'error');
        return { ok: false, error: err };
      }

      const nowIso = new Date().toISOString();
      const updatedApp: DocumentApplication = {
        ...target,
        status: 'Waiting for Customer OTP',
        liveOtpStatus: 'Submitted',
        liveOtpCode: cleanCode,
        liveOtpSubmittedAt: nowIso,
        updatedAt: nowIso,
        synced: false,
      };

      const nextApps = documentApplications.map((a) => (a.id === applicationId ? updatedApp : a));
      persistDocumentApplicationsLocal(nextApps);

      const firestorePayload = buildFirestoreDocumentApplicationPayload(updatedApp);
      if (firebaseConfigured && isOnline && (isOwnerFirebaseAuthed || firebaseUser?.emailVerified)) {
        try {
          if (isOwnerFirebaseAuthed) {
            await saveDocumentApplicationToFirestore(updatedApp, false);
          } else {
            await submitDocumentLiveOtpToFirestore(applicationId, cleanCode, nowIso);
          }
          persistDocumentApplicationsLocal(
            nextApps.map((a) => (a.id === applicationId ? { ...a, synced: true } : a))
          );
        } catch {
          await queueForSync('documentApplications', applicationId, firestorePayload, 'write');
        }
      } else {
        await queueForSync('documentApplications', applicationId, firestorePayload, 'write');
      }

      notify(
        lang === 'bn'
          ? 'লাইভ OTP দোকানে পাঠানো হয়েছে! ব্যবহারের পর এটি স্বয়ংক্রিয়ভাবে মুছে ফেলা হবে।'
          : 'Live OTP sent to Store Owner! It will be cleared as soon as it is used.',
        'success'
      );
      return { ok: true };
    },
    [
      documentApplications,
      firebaseConfigured,
      firebaseUser?.emailVerified,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistDocumentApplicationsLocal,
      queueForSync,
    ]
  );

  const clearDocumentLiveOtp = useCallback(
    async (
      applicationId: string,
      nextStatus: DocumentApplicationStatus = 'Applied Online'
    ): Promise<void> => {
      const target = documentApplications.find((a) => a.id === applicationId);
      if (!target) return;

      const nowIso = new Date().toISOString();
      const updatedApp: DocumentApplication = {
        ...target,
        status: nextStatus,
        liveOtpStatus: 'Cleared',
        liveOtpCode: undefined,
        liveOtpSubmittedAt: undefined,
        updatedBy: staffSession?.displayName || 'Store Owner',
        updatedAt: nowIso,
        synced: false,
      };

      const nextApps = documentApplications.map((a) => (a.id === applicationId ? updatedApp : a));
      persistDocumentApplicationsLocal(nextApps);

      const firestorePayload = buildFirestoreDocumentApplicationPayload(updatedApp);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveDocumentApplicationToFirestore(updatedApp, false);
          persistDocumentApplicationsLocal(
            nextApps.map((a) => (a.id === applicationId ? { ...a, synced: true } : a))
          );
        } catch {
          await queueForSync('documentApplications', applicationId, firestorePayload, 'write');
        }
      } else {
        await queueForSync('documentApplications', applicationId, firestorePayload, 'write');
      }

      notify(
        lang === 'bn'
          ? `${updatedApp.applicationCode}: OTP ব্যবহৃত ও নিরাপদে মুছে ফেলা হয়েছে।`
          : `${updatedApp.applicationCode}: Live OTP marked used & permanently cleared.`,
        'success'
      );
    },
    [
      documentApplications,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistDocumentApplicationsLocal,
      queueForSync,
      staffSession?.displayName,
    ]
  );

  // Hydrate Online Document Apply services & applications from IndexedDB
  useEffect(() => {
    if (!isHydrated) return;
    dbGetMeta<DocumentService[]>('doc_services_v1')
      .then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setDocumentServices((prev) => mergeRemoteDocumentServicesWithLocal(saved, prev));
        }
      })
      .catch(() => {});
    dbGetMeta<DocumentApplication[]>('doc_applications_v1')
      .then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setDocumentApplications((prev) => mergeRemoteDocumentApplicationsWithLocal(saved, prev));
        }
      })
      .catch(() => {});
  }, [isHydrated]);

  // Real-time Firestore listener for public Document Services catalog
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated) return undefined;
    const unsub = subscribeToDocumentServices(
      (remoteServices) => {
        if (remoteServices.length > 0) {
          setDocumentServices((prev) => {
            const merged = mergeRemoteDocumentServicesWithLocal(remoteServices, prev);
            try {
              localStorage.setItem(DOC_SERVICES_STORAGE_KEY, JSON.stringify(merged));
            } catch {
              // ignore
            }
            return merged;
          });
        }
      },
      () => {}
    );
    return () => unsub();
  }, [firebaseConfigured, isHydrated]);

  // Real-time Firestore listener for Document Applications (Admin gets all, verified customer gets own)
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated) return undefined;
    if (isOwnerFirebaseAuthed) {
      const unsub = subscribeToDocumentApplications(
        (remoteApps) => {
          if (remoteApps.length > 0) {
            setDocumentApplications((prev) => mergeRemoteDocumentApplicationsWithLocal(remoteApps, prev));
          }
        },
        { onError: () => {} }
      );
      return () => unsub();
    }
    if (firebaseUser?.uid && firebaseUser.emailVerified) {
      const unsub = subscribeToDocumentApplications(
        (remoteApps) => {
          if (remoteApps.length > 0) {
            setDocumentApplications((prev) => mergeRemoteDocumentApplicationsWithLocal(remoteApps, prev));
          }
        },
        { ownerUid: firebaseUser.uid, onError: () => {} }
      );
      return () => unsub();
    }
    return undefined;
  }, [firebaseConfigured, firebaseUser?.emailVerified, firebaseUser?.uid, isHydrated, isOwnerFirebaseAuthed]);

  // Multi-tab BroadcastChannel sync for Online Document Apply
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return undefined;
    const channel = new BroadcastChannel(DOC_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as
        | { type?: 'DOC_SERVICES_UPDATE'; services?: DocumentService[] }
        | { type?: 'DOC_APPS_UPDATE'; apps?: DocumentApplication[] }
        | null;
      if (data?.type === 'DOC_SERVICES_UPDATE' && Array.isArray(data.services)) {
        setDocumentServices(data.services);
      } else if (data?.type === 'DOC_APPS_UPDATE' && Array.isArray(data.apps)) {
        setDocumentApplications(data.apps);
      }
    };
    return () => {
      channel.close();
    };
  }, []);

  // =========================================================================
  // PRODUCT CATEGORIES SYSTEM — Offline IndexedDB + BroadcastChannel + Firestore
  // =========================================================================

  const persistProductCategoriesLocal = useCallback((nextCategories: ProductCategoryItem[]) => {
    const sorted = sortProductCategories(nextCategories);
    setProductCategories(sorted);
    try {
      localStorage.setItem(PRODUCT_CATEGORIES_STORAGE_KEY, JSON.stringify(sorted));
    } catch {
      // ignore
    }
    dbSetMeta('product_categories_v1', sorted).catch(() => {});
    try {
      if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(PRODUCT_CATEGORIES_BROADCAST_CHANNEL);
        ch.postMessage({ type: 'PRODUCT_CATEGORIES_UPDATE', categories: sorted });
        ch.close();
      }
    } catch {
      // ignore
    }
  }, []);

  const syncCategoryItemToCloud = useCallback(
    async (item: ProductCategoryItem) => {
      const payload = buildFirestoreProductCategoryPayload(item);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveProductCategoryToFirestore(item);
          return true;
        } catch {
          await queueForSync('productCategories', item.id, payload, 'write');
          return false;
        }
      }
      await queueForSync('productCategories', item.id, payload, 'write');
      return false;
    },
    [firebaseConfigured, isOnline, isOwnerFirebaseAuthed, queueForSync]
  );

  const saveProductCategory = useCallback(
    async (
      input: Omit<ProductCategoryItem, 'id' | 'updatedAt' | 'synced'> & { id?: string }
    ): Promise<{ ok: boolean; category?: ProductCategoryItem; error?: string }> => {
      const validation = validateProductCategoryInput({
        nameEn: input.nameEn,
        nameBn: input.nameBn,
        subtitleEn: input.subtitleEn,
        subtitleBn: input.subtitleBn,
        iconKey: input.iconKey,
        imageUrl: input.imageUrl,
        displayOrder: input.displayOrder,
        enabled: input.enabled,
      });
      if (!validation.valid) {
        const errMsg = lang === 'bn' ? validation.errorBn || validation.errorEn : validation.errorEn;
        notify(errMsg || 'Invalid category details', 'error');
        return { ok: false, error: errMsg };
      }

      const trimmedEn = input.nameEn.trim();
      const trimmedBn = input.nameBn.trim();
      const existingById = input.id
        ? productCategories.find((c) => c.id === input.id)
        : undefined;

      // Prevent duplicate English names on a different category
      const duplicate = productCategories.find(
        (c) => c.id !== existingById?.id && c.nameEn.toLowerCase() === trimmedEn.toLowerCase()
      );
      if (duplicate) {
        const dupMsg =
          lang === 'bn'
            ? `"${trimmedEn}" নামে একটি ক্যাটাগরি ইতিমধ্যেই রয়েছে।`
            : `A category named "${trimmedEn}" already exists.`;
        notify(dupMsg, 'warning');
        return { ok: false, error: dupMsg };
      }

      let targetId = existingById?.id || sanitizeCategoryId(input.id || trimmedEn);
      if (!existingById && productCategories.some((c) => c.id === targetId)) {
        targetId = `${targetId}-${Date.now().toString(36).slice(-4)}`;
      }

      const nowIso = new Date().toISOString();
      const normalized: ProductCategoryItem = {
        id: targetId,
        nameEn: trimmedEn,
        nameBn: trimmedBn,
        subtitleEn: input.subtitleEn?.trim() || undefined,
        subtitleBn: input.subtitleBn?.trim() || undefined,
        iconKey: input.iconKey,
        imageUrl: input.imageUrl?.trim() || undefined,
        displayOrder: Math.min(9999, Math.max(0, Math.round(Number(input.displayOrder) || 0))),
        enabled: Boolean(input.enabled),
        updatedAt: nowIso,
        synced: false,
      };

      const nextList = existingById
        ? productCategories.map((c) => (c.id === targetId ? normalized : c))
        : [...productCategories, normalized];
      persistProductCategoriesLocal(nextList);

      // If renamed, automatically migrate matching products so zero products become orphaned
      if (existingById && existingById.nameEn !== trimmedEn) {
        const affected = products.filter((p) =>
          doesProductMatchCategory(p, existingById.nameEn, productCategories)
        );
        if (affected.length > 0) {
          const updatedMap = new Map<string, Product>();
          for (const prod of affected) {
            const migrated: Product = { ...prod, category: trimmedEn, updatedAt: nowIso };
            updatedMap.set(migrated.id, migrated);
            await dbPutProduct(migrated);
            await queueForSync('products', migrated.id, { ...migrated });
          }
          setProducts((prev) => prev.map((p) => updatedMap.get(p.id) || p));
        }
      }

      const synced = await syncCategoryItemToCloud(normalized);
      if (synced) {
        persistProductCategoriesLocal(
          nextList.map((c) => (c.id === targetId ? { ...c, synced: true } : c))
        );
      }

      notify(
        lang === 'bn'
          ? `ক্যাটাগরি সংরক্ষিত হয়েছে: ${normalized.nameBn}`
          : `Category saved: ${normalized.nameEn}`,
        'success'
      );
      return { ok: true, category: normalized };
    },
    [
      lang,
      notify,
      persistProductCategoriesLocal,
      productCategories,
      products,
      queueForSync,
      syncCategoryItemToCloud,
    ]
  );

  const toggleProductCategoryEnabled = useCallback(
    async (categoryId: string) => {
      const target = productCategories.find((c) => c.id === categoryId);
      if (!target) return;
      const updated: ProductCategoryItem = {
        ...target,
        enabled: !target.enabled,
        updatedAt: new Date().toISOString(),
        synced: false,
      };
      const nextList = productCategories.map((c) => (c.id === categoryId ? updated : c));
      persistProductCategoriesLocal(nextList);
      const synced = await syncCategoryItemToCloud(updated);
      if (synced) {
        persistProductCategoriesLocal(
          nextList.map((c) => (c.id === categoryId ? { ...c, synced: true } : c))
        );
      }
      notify(
        updated.enabled
          ? lang === 'bn'
            ? `ক্যাটাগরি চালু করা হয়েছে: ${updated.nameBn}`
            : `Category enabled: ${updated.nameEn}`
          : lang === 'bn'
            ? `ক্যাটাগরি লুকানো হয়েছে: ${updated.nameBn}`
            : `Category hidden: ${updated.nameEn}`,
        'success'
      );
    },
    [lang, notify, persistProductCategoriesLocal, productCategories, syncCategoryItemToCloud]
  );

  const reorderProductCategory = useCallback(
    async (categoryId: string, direction: 'up' | 'down') => {
      const reordered = reorderCategories(productCategories, categoryId, direction);
      persistProductCategoriesLocal(reordered);

      // Sync only categories whose displayOrder actually changed
      const prevById = new Map(productCategories.map((c) => [c.id, c]));
      const changed = reordered.filter(
        (c) => prevById.get(c.id)?.displayOrder !== c.displayOrder
      );
      for (const item of changed) {
        await syncCategoryItemToCloud({ ...item, synced: false });
      }
    },
    [persistProductCategoriesLocal, productCategories, syncCategoryItemToCloud]
  );

  const deleteProductCategory = useCallback(
    async (categoryId: string, fallbackCategoryName?: string) => {
      if (productCategories.length <= 1) {
        notify(
          lang === 'bn'
            ? 'অন্তত ১টি ক্যাটাগরি রাখা আবশ্যক।'
            : 'At least one category must remain in the store.',
          'warning'
        );
        return;
      }
      const target = productCategories.find((c) => c.id === categoryId);
      if (!target) return;

      const remaining = productCategories.filter((c) => c.id !== categoryId);
      const fallback =
        (fallbackCategoryName &&
          remaining.find((c) => c.nameEn === fallbackCategoryName)?.nameEn) ||
        remaining.find((c) => c.enabled)?.nameEn ||
        remaining[0].nameEn;

      const nowIso = new Date().toISOString();
      const affected = products.filter((p) =>
        doesProductMatchCategory(p, target.nameEn, productCategories)
      );
      if (affected.length > 0) {
        const migratedMap = new Map<string, Product>();
        for (const prod of affected) {
          const migrated: Product = { ...prod, category: fallback, updatedAt: nowIso };
          migratedMap.set(migrated.id, migrated);
          await dbPutProduct(migrated);
          await queueForSync('products', migrated.id, { ...migrated });
        }
        setProducts((prev) => prev.map((p) => migratedMap.get(p.id) || p));
      }

      persistProductCategoriesLocal(remaining);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await deleteProductCategoryFromFirestore(categoryId);
        } catch {
          // ignore
        }
      }

      notify(
        lang === 'bn'
          ? `ক্যাটাগরি মুছে ফেলা হয়েছে: ${target.nameBn}`
          : `Category deleted: ${target.nameEn}`,
        'warning'
      );
    },
    [
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistProductCategoriesLocal,
      productCategories,
      products,
      queueForSync,
    ]
  );

  // Hydrate Product Categories from IndexedDB on boot
  useEffect(() => {
    if (!isHydrated) return;
    dbGetMeta<ProductCategoryItem[]>('product_categories_v1')
      .then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setProductCategories((prev) => mergeRemoteProductCategoriesWithLocal(prev, saved));
        }
      })
      .catch(() => {});
  }, [isHydrated]);

  // Real-time Firestore listener for public Product Categories
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated) return undefined;
    const unsub = subscribeToProductCategories(
      (remoteCategories) => {
        if (remoteCategories.length > 0) {
          setProductCategories((prev) => {
            const merged = mergeRemoteProductCategoriesWithLocal(prev, remoteCategories);
            try {
              localStorage.setItem(PRODUCT_CATEGORIES_STORAGE_KEY, JSON.stringify(merged));
            } catch {
              // ignore
            }
            return merged;
          });
        }
      },
      () => {}
    );
    return () => unsub();
  }, [firebaseConfigured, isHydrated]);

  // Multi-tab BroadcastChannel sync for Product Categories
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return undefined;
    const channel = new BroadcastChannel(PRODUCT_CATEGORIES_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: 'PRODUCT_CATEGORIES_UPDATE';
        categories?: ProductCategoryItem[];
      } | null;
      if (data?.type === 'PRODUCT_CATEGORIES_UPDATE' && Array.isArray(data.categories)) {
        setProductCategories(sortProductCategories(data.categories));
      }
    };
    return () => {
      channel.close();
    };
  }, []);

  // =========================================================================
  // TRAIN TICKET BOOKING SYSTEM — Offline IndexedDB + BroadcastChannel + Firestore
  // =========================================================================

  const persistTrainBookingsLocal = useCallback((nextBookings: TrainBooking[]) => {
    const sorted = [...nextBookings].sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
    setTrainBookings(sorted);
    try {
      const compactForLs = sorted.map((b) => ({
        ...b,
        eTicketFile:
          b.eTicketFile && b.eTicketFile.dataUrl && b.eTicketFile.dataUrl.length > 24000
            ? { ...b.eTicketFile, dataUrl: undefined }
            : b.eTicketFile,
      }));
      localStorage.setItem(TRAIN_BOOKINGS_STORAGE_KEY, JSON.stringify(compactForLs));
    } catch {
      // ignore quota
    }
    dbSetMeta('train_bookings_v1', sorted).catch(() => {});
    try {
      if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(TRAIN_BROADCAST_CHANNEL);
        ch.postMessage({ type: 'TRAIN_BOOKINGS_UPDATE', bookings: sorted });
        ch.close();
      }
    } catch {
      // ignore
    }
  }, []);

  const submitTrainBooking = useCallback(
    async (input: {
      bookingType?: TicketBookingType;
      fromStation: string;
      toStation: string;
      journeyDate: string;
      preferredTrain?: string;
      travelClass?: TrainTravelClass;
      quota?: TrainQuota;
      busType?: BusType;
      preferredDepartureSlot?: BusDepartureSlot;
      boardingPoint?: string;
      droppingPoint?: string;
      tripType?: FlightTripType;
      returnDate?: string;
      cabinClass?: FlightCabinClass;
      preferredAirline?: string;
      contactEmail?: string;
      movieName?: string;
      cinemaHall?: string;
      showTime?: string;
      seatCategory?: MovieSeatCategory;
      ticketCount?: number;
      seatPreference?: MovieSeatPreference;
      passengers: TrainPassenger[];
      contactMobile: string;
      customerName?: string;
      paymentOption: DocumentPaymentOption;
      utrNumber?: string;
      estimatedAmount?: number;
    }): Promise<{ ok: boolean; booking?: TrainBooking; error?: string }> => {
      const bookingType: TicketBookingType = input.bookingType || 'train';
      const validation = validateTicketBookingInput({
        ...input,
        bookingType,
      });

      if (!validation.valid) {
        const err = lang === 'bn' ? validation.errorBn || validation.errorEn : validation.errorEn;
        notify(err || 'Invalid ticket booking input', 'error');
        return { ok: false, error: err };
      }

      const nowIso = new Date().toISOString();
      const bookingId = `${bookingType}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const bookingCode = generateTicketBookingCode(trainBookings, bookingType);
      const firstPassengerName = input.passengers[0]?.fullName?.trim();
      const resolvedCustomerName = input.customerName?.trim() || firstPassengerName || 'Customer';

      const normalizedPassengers: TrainPassenger[] =
        bookingType === 'movie'
          ? [
              {
                id: 'p-1',
                fullName: resolvedCustomerName,
                age: 25,
                gender: 'Other',
                berthPreference: 'No Preference',
                seatOrMealPreference: `${input.seatCategory || 'Gold'} · ${input.seatPreference || 'Back Row'}`,
              },
            ]
          : input.passengers.map((p, idx) => ({
              id: p.id || `p-${idx + 1}`,
              fullName: p.fullName.trim(),
              age: Math.max(1, Math.min(120, Math.round(Number(p.age) || 18))),
              gender: p.gender,
              berthPreference: p.berthPreference || 'No Preference',
              passengerCategory: p.passengerCategory,
              seatOrMealPreference: p.seatOrMealPreference?.trim() || undefined,
            }));

      const resolvedFrom =
        bookingType === 'movie'
          ? (input.movieName || input.fromStation).trim()
          : input.fromStation.trim();
      const resolvedTo =
        bookingType === 'movie'
          ? (input.cinemaHall || input.toStation).trim()
          : input.toStation.trim();

      const newBooking: TrainBooking = {
        id: bookingId,
        bookingCode,
        bookingType,
        fromStation: resolvedFrom,
        toStation: resolvedTo,
        journeyDate: input.journeyDate.trim(),
        preferredTrain: input.preferredTrain?.trim() || undefined,
        travelClass: input.travelClass || 'SL',
        quota: input.quota || 'General',
        busType: bookingType === 'bus' ? input.busType || 'AC Sleeper' : undefined,
        preferredDepartureSlot:
          bookingType === 'bus' ? input.preferredDepartureSlot || 'Night' : undefined,
        boardingPoint:
          bookingType === 'bus' ? input.boardingPoint?.trim() || undefined : undefined,
        droppingPoint:
          bookingType === 'bus' ? input.droppingPoint?.trim() || undefined : undefined,
        tripType: bookingType === 'flight' ? input.tripType || 'One Way' : undefined,
        returnDate:
          bookingType === 'flight' && input.tripType === 'Round Trip'
            ? input.returnDate?.trim() || undefined
            : undefined,
        cabinClass: bookingType === 'flight' ? input.cabinClass || 'Economy' : undefined,
        preferredAirline:
          bookingType === 'flight' ? input.preferredAirline?.trim() || undefined : undefined,
        contactEmail:
          bookingType === 'flight' ? input.contactEmail?.trim() || undefined : undefined,
        movieName: bookingType === 'movie' ? resolvedFrom : undefined,
        cinemaHall: bookingType === 'movie' ? resolvedTo : undefined,
        showTime: bookingType === 'movie' ? input.showTime?.trim() || 'Evening' : undefined,
        seatCategory: bookingType === 'movie' ? input.seatCategory || 'Gold' : undefined,
        ticketCount:
          bookingType === 'movie'
            ? Math.max(1, Math.min(10, Math.round(Number(input.ticketCount) || 1)))
            : undefined,
        seatPreference: bookingType === 'movie' ? input.seatPreference || 'Back Row' : undefined,
        passengers: normalizedPassengers,
        contactMobile: validation.cleanMobile,
        customerName: resolvedCustomerName,
        paymentOption: input.paymentOption,
        paymentMode: input.paymentOption === 'UPI_PREPAID' ? 'UPI' : 'CASH',
        paymentStatus: 'Pending',
        utrNumber: input.paymentOption === 'UPI_PREPAID' ? validation.cleanUtr : undefined,
        estimatedAmount:
          typeof input.estimatedAmount === 'number' && input.estimatedAmount > 0
            ? input.estimatedAmount
            : undefined,
        actualTicketFare: 0,
        serviceCharge: getDefaultServiceChargeForType(bookingType),
        status: 'Requested',
        ownerUid: firebaseUser?.uid || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
        synced: false,
      };

      const nextBookings = [newBooking, ...trainBookings];
      persistTrainBookingsLocal(nextBookings);

      const nextCodes = [
        bookingCode,
        ...localTrainBookingCodes.filter((c) => c !== bookingCode),
      ].slice(0, 60);
      setLocalTrainBookingCodes(nextCodes);
      try {
        localStorage.setItem(LOCAL_TRAIN_CODES_STORAGE_KEY, JSON.stringify(nextCodes));
      } catch {
        // ignore
      }

      const firestorePayload = buildFirestoreTrainBookingPayload(newBooking);
      if (firebaseConfigured && isOnline) {
        try {
          await saveTrainBookingToFirestore(newBooking, true);
          const syncedList = nextBookings.map((b) =>
            b.id === bookingId ? { ...b, synced: true } : b
          );
          persistTrainBookingsLocal(syncedList);
        } catch {
          await queueForSync('trainBookings', bookingId, firestorePayload, 'create');
        }
      } else {
        await queueForSync('trainBookings', bookingId, firestorePayload, 'create');
      }

      const typeLabel = getTicketTypeLabel(bookingType, lang);
      notify(
        lang === 'bn'
          ? `${typeLabel} অনুরোধ জমা হয়েছে! আইডি: ${bookingCode}`
          : `${typeLabel} request submitted! ID: ${bookingCode}`,
        'success'
      );
      return { ok: true, booking: newBooking };
    },
    [
      firebaseConfigured,
      firebaseUser?.uid,
      isOnline,
      lang,
      localTrainBookingCodes,
      notify,
      persistTrainBookingsLocal,
      queueForSync,
      trainBookings,
    ]
  );

  const updateTrainBooking = useCallback(
    async (
      bookingId: string,
      updates: {
        status?: TrainBookingStatus;
        pnrNumber?: string;
        trainNoAndName?: string;
        seatOrScreenInfo?: string;
        departureTime?: string;
        actualTicketFare?: number;
        serviceCharge?: number;
        paymentStatus?: DocumentPaymentStatus;
        paymentMode?: DocumentPaymentMode;
        ownerNote?: string;
        eTicketFile?: DocumentAttachment | null;
      }
    ): Promise<{ ok: boolean; error?: string }> => {
      const target = trainBookings.find((b) => b.id === bookingId);
      if (!target) return { ok: false, error: 'Booking not found' };

      const targetType = getTicketType(target);
      if (updates.pnrNumber !== undefined && updates.pnrNumber.trim() !== '') {
        if (!isValidBookingRef(updates.pnrNumber, targetType)) {
          const msg =
            targetType === 'train'
              ? lang === 'bn'
                ? 'সঠিক ১০ সংখ্যার PNR নম্বর লিখুন।'
                : 'Please enter a valid 10-digit PNR number.'
              : lang === 'bn'
                ? 'সঠিক PNR / বুকিং রেফারেন্স (৪–২৪ অক্ষর/সংখ্যা) লিখুন।'
                : 'Please enter a valid Booking Reference / PNR (4–24 letters or digits).';
          notify(msg, 'error');
          return { ok: false, error: msg };
        }
      }

      if (updates.eTicketFile && updates.eTicketFile.dataUrl) {
        await saveDocumentFileBlob(updates.eTicketFile.id, updates.eTicketFile.dataUrl).catch(
          () => {}
        );
      }

      const nowIso = new Date().toISOString();
      const updatedBooking: TrainBooking = {
        ...target,
        status: updates.status ?? target.status,
        pnrNumber:
          updates.pnrNumber !== undefined
            ? updates.pnrNumber.trim() || undefined
            : target.pnrNumber,
        trainNoAndName:
          updates.trainNoAndName !== undefined
            ? updates.trainNoAndName.trim() || undefined
            : target.trainNoAndName,
        seatOrScreenInfo:
          updates.seatOrScreenInfo !== undefined
            ? updates.seatOrScreenInfo.trim() || undefined
            : target.seatOrScreenInfo,
        departureTime:
          updates.departureTime !== undefined
            ? updates.departureTime.trim() || undefined
            : target.departureTime,
        actualTicketFare:
          updates.actualTicketFare !== undefined
            ? Math.max(0, Number(updates.actualTicketFare) || 0)
            : target.actualTicketFare,
        serviceCharge:
          updates.serviceCharge !== undefined
            ? Math.max(0, Number(updates.serviceCharge) || 0)
            : target.serviceCharge,
        paymentStatus: updates.paymentStatus ?? target.paymentStatus,
        paymentMode: updates.paymentMode ?? target.paymentMode,
        ownerNote:
          updates.ownerNote !== undefined
            ? updates.ownerNote.trim() || undefined
            : target.ownerNote,
        eTicketFile:
          updates.eTicketFile === null
            ? undefined
            : updates.eTicketFile !== undefined
              ? updates.eTicketFile
              : target.eTicketFile,
        updatedBy: staffSession?.displayName || 'Owner',
        updatedAt: nowIso,
        synced: false,
      };

      const nextList = trainBookings.map((b) => (b.id === bookingId ? updatedBooking : b));
      persistTrainBookingsLocal(nextList);

      const firestorePayload = buildFirestoreTrainBookingPayload(updatedBooking);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveTrainBookingToFirestore(updatedBooking, false);
          persistTrainBookingsLocal(
            nextList.map((b) => (b.id === bookingId ? { ...b, synced: true } : b))
          );
        } catch {
          await queueForSync('trainBookings', bookingId, firestorePayload, 'write');
        }
      } else {
        await queueForSync('trainBookings', bookingId, firestorePayload, 'write');
      }

      notify(
        lang === 'bn'
          ? `টিকিট ${updatedBooking.bookingCode} আপডেট হয়েছে।`
          : `Ticket ${updatedBooking.bookingCode} updated.`,
        'success'
      );
      return { ok: true };
    },
    [
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistTrainBookingsLocal,
      queueForSync,
      saveDocumentFileBlob,
      staffSession?.displayName,
      trainBookings,
    ]
  );

  // Hydrate Train Bookings from IndexedDB
  useEffect(() => {
    if (!isHydrated) return;
    dbGetMeta<TrainBooking[]>('train_bookings_v1')
      .then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setTrainBookings((prev) => mergeRemoteTrainBookingsWithLocal(saved, prev));
        }
      })
      .catch(() => {});
  }, [isHydrated]);

  // Real-time Firestore listener for Train Bookings
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated) return undefined;
    if (isOwnerFirebaseAuthed) {
      const unsub = subscribeToTrainBookings(
        (remote) => {
          if (remote.length > 0) {
            setTrainBookings((prev) => mergeRemoteTrainBookingsWithLocal(remote, prev));
          }
        },
        { onError: () => {} }
      );
      return () => unsub();
    }
    if (firebaseUser?.uid && firebaseUser.emailVerified) {
      const unsub = subscribeToTrainBookings(
        (remote) => {
          if (remote.length > 0) {
            setTrainBookings((prev) => mergeRemoteTrainBookingsWithLocal(remote, prev));
          }
        },
        { ownerUid: firebaseUser.uid, onError: () => {} }
      );
      return () => unsub();
    }
    return undefined;
  }, [firebaseConfigured, firebaseUser?.emailVerified, firebaseUser?.uid, isHydrated, isOwnerFirebaseAuthed]);

  // Multi-tab BroadcastChannel sync for Train Bookings
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return undefined;
    const channel = new BroadcastChannel(TRAIN_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: 'TRAIN_BOOKINGS_UPDATE'; bookings?: TrainBooking[] } | null;
      if (data?.type === 'TRAIN_BOOKINGS_UPDATE' && Array.isArray(data.bookings)) {
        setTrainBookings(data.bookings);
      }
    };
    return () => {
      channel.close();
    };
  }, []);

  // =========================================================================
  // MINI BANKING SYSTEM — Offline IndexedDB + BroadcastChannel + Firestore
  // =========================================================================

  const persistBankingTransactionsLocal = useCallback((nextTxs: BankingTransaction[]) => {
    const sorted = [...nextTxs].sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
    setBankingTransactions(sorted);
    try {
      localStorage.setItem(BANKING_TXS_STORAGE_KEY, JSON.stringify(sorted));
    } catch {
      // ignore quota
    }
    dbSetMeta('banking_txs_v1', sorted).catch(() => {});
    try {
      if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(BANKING_BROADCAST_CHANNEL);
        ch.postMessage({ type: 'BANKING_TXS_UPDATE', txs: sorted });
        ch.close();
      }
    } catch {
      // ignore
    }
  }, []);

  const persistBankingLedgerConfigLocal = useCallback((nextCfg: BankingLedgerConfig) => {
    const normalized = normalizeBankingLedgerConfig(nextCfg);
    setBankingLedgerConfig(normalized);
    try {
      localStorage.setItem(BANKING_CONFIG_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // ignore
    }
    dbSetMeta('banking_config_v1', normalized).catch(() => {});
    try {
      if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(BANKING_BROADCAST_CHANNEL);
        ch.postMessage({ type: 'BANKING_CONFIG_UPDATE', config: normalized });
        ch.close();
      }
    } catch {
      // ignore
    }
  }, []);

  const submitCustomerBankingRequest = useCallback(
    async (input: {
      txType: BankingTxType;
      method: BankingMethod;
      serviceMode: Exclude<BankingServiceMode, 'walkin_counter'>;
      customerName: string;
      customerMobile: string;
      bankName: string;
      amount: number;
      beneficiaryName?: string;
      accountOrUpi?: string;
      ifscCode?: string;
      preferredSlot?: string;
      addressNote?: string;
    }): Promise<{ ok: boolean; transaction?: BankingTransaction; error?: string }> => {
      const validation = validateBankingTransactionInput({
        customerName: input.customerName,
        customerMobile: input.customerMobile,
        txType: input.txType,
        method: input.method,
        bankName: input.bankName,
        amount: input.amount,
        beneficiaryName: input.beneficiaryName,
        accountOrUpi: input.accountOrUpi,
        ifscCode: input.ifscCode,
        addressNote: input.addressNote,
      });

      if (!validation.valid) {
        const err = lang === 'bn' ? validation.errorBn || validation.errorEn : validation.errorEn;
        notify(err || 'Invalid banking request', 'error');
        return { ok: false, error: err };
      }

      const nowIso = new Date().toISOString();
      const txId = `bnk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const txCode = generateBankingTxCode(bankingTransactions);
      const defaultFee =
        input.txType === 'Withdrawal'
          ? bankingLedgerConfig.defaultWithdrawalFee
          : bankingLedgerConfig.defaultDepositFee;

      const newTx: BankingTransaction = {
        id: txId,
        txCode,
        source: 'customer_request',
        serviceMode: input.serviceMode,
        customerName: input.customerName.trim(),
        customerMobile: validation.cleanMobile,
        txType: input.txType,
        method: input.method,
        bankName: input.bankName.trim(),
        amount: Math.round(Number(input.amount)),
        serviceCharge: defaultFee,
        beneficiaryName: input.beneficiaryName?.trim() || undefined,
        accountOrUpi: input.accountOrUpi?.trim() || undefined,
        ifscCode: input.ifscCode?.trim().toUpperCase() || undefined,
        preferredSlot: input.preferredSlot?.trim() || undefined,
        addressNote: input.addressNote?.trim() || undefined,
        status: 'Pending',
        ownerUid: firebaseUser?.uid || undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
        synced: false,
      };

      const nextList = [newTx, ...bankingTransactions];
      persistBankingTransactionsLocal(nextList);

      const nextCodes = [txCode, ...localBankingTxCodes.filter((c) => c !== txCode)].slice(0, 50);
      setLocalBankingTxCodes(nextCodes);
      try {
        localStorage.setItem(LOCAL_BANKING_CODES_STORAGE_KEY, JSON.stringify(nextCodes));
      } catch {
        // ignore
      }

      const firestorePayload = buildFirestoreBankingTxPayload(newTx);
      if (firebaseConfigured && isOnline) {
        try {
          await saveBankingTransactionToFirestore(newTx, true);
          persistBankingTransactionsLocal(
            nextList.map((t) => (t.id === txId ? { ...t, synced: true } : t))
          );
        } catch {
          await queueForSync('bankingTransactions', txId, firestorePayload, 'create');
        }
      } else {
        await queueForSync('bankingTransactions', txId, firestorePayload, 'create');
      }

      notify(
        lang === 'bn'
          ? `ব্যাংকিং অনুরোধ জমা হয়েছে! আইডি: ${txCode}`
          : `Banking request submitted! ID: ${txCode}`,
        'success'
      );
      return { ok: true, transaction: newTx };
    },
    [
      bankingLedgerConfig.defaultDepositFee,
      bankingLedgerConfig.defaultWithdrawalFee,
      bankingTransactions,
      firebaseConfigured,
      firebaseUser?.uid,
      isOnline,
      lang,
      localBankingTxCodes,
      notify,
      persistBankingTransactionsLocal,
      queueForSync,
    ]
  );

  const logWalkinBankingTransaction = useCallback(
    async (input: {
      txType: BankingTxType;
      method: BankingMethod;
      customerName: string;
      customerMobile: string;
      bankName: string;
      amount: number;
      serviceCharge: number;
      rrnNumber?: string;
      beneficiaryName?: string;
      accountOrUpi?: string;
      ifscCode?: string;
      ownerNote?: string;
    }): Promise<{ ok: boolean; transaction?: BankingTransaction; error?: string }> => {
      const validation = validateBankingTransactionInput({
        customerName: input.customerName,
        customerMobile: input.customerMobile,
        txType: input.txType,
        method: input.method,
        bankName: input.bankName,
        amount: input.amount,
        serviceCharge: input.serviceCharge,
        beneficiaryName: input.beneficiaryName,
        accountOrUpi: input.accountOrUpi,
        ifscCode: input.ifscCode,
        rrnNumber: input.rrnNumber,
      });

      if (!validation.valid) {
        const err = lang === 'bn' ? validation.errorBn || validation.errorEn : validation.errorEn;
        notify(err || 'Invalid banking entry', 'error');
        return { ok: false, error: err };
      }

      const nowIso = new Date().toISOString();
      const txId = `bnk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const txCode = generateBankingTxCode(bankingTransactions);

      const newTx: BankingTransaction = {
        id: txId,
        txCode,
        source: 'shop_walkin',
        serviceMode: 'walkin_counter',
        customerName: input.customerName.trim(),
        customerMobile: validation.cleanMobile,
        txType: input.txType,
        method: input.method,
        bankName: input.bankName.trim(),
        amount: Math.round(Number(input.amount)),
        serviceCharge: Math.max(0, Number(input.serviceCharge) || 0),
        rrnNumber: input.rrnNumber?.trim() || undefined,
        beneficiaryName: input.beneficiaryName?.trim() || undefined,
        accountOrUpi: input.accountOrUpi?.trim() || undefined,
        ifscCode: input.ifscCode?.trim().toUpperCase() || undefined,
        ownerNote: input.ownerNote?.trim() || undefined,
        status: 'Completed',
        processedBy: staffSession?.displayName || 'Owner',
        createdAt: nowIso,
        updatedAt: nowIso,
        synced: false,
      };

      const nextList = [newTx, ...bankingTransactions];
      persistBankingTransactionsLocal(nextList);

      const firestorePayload = buildFirestoreBankingTxPayload(newTx);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveBankingTransactionToFirestore(newTx, false);
          persistBankingTransactionsLocal(
            nextList.map((t) => (t.id === txId ? { ...t, synced: true } : t))
          );
        } catch {
          await queueForSync('bankingTransactions', txId, firestorePayload, 'write');
        }
      } else {
        await queueForSync('bankingTransactions', txId, firestorePayload, 'write');
      }

      notify(
        lang === 'bn'
          ? `ব্যাংকিং লেনদেন ${txCode} সফলভাবে সংরক্ষিত হয়েছে!`
          : `Banking transaction ${txCode} logged & ledger updated!`,
        'success'
      );
      return { ok: true, transaction: newTx };
    },
    [
      bankingTransactions,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistBankingTransactionsLocal,
      queueForSync,
      staffSession?.displayName,
    ]
  );

  const updateBankingTransaction = useCallback(
    async (
      txId: string,
      updates: {
        status?: BankingTxStatus;
        rrnNumber?: string;
        serviceCharge?: number;
        ownerNote?: string;
      }
    ) => {
      const target = bankingTransactions.find((t) => t.id === txId);
      if (!target) return;

      const nowIso = new Date().toISOString();
      const updatedTx: BankingTransaction = {
        ...target,
        status: updates.status ?? target.status,
        rrnNumber:
          updates.rrnNumber !== undefined
            ? updates.rrnNumber.trim() || undefined
            : target.rrnNumber,
        serviceCharge:
          updates.serviceCharge !== undefined
            ? Math.max(0, Number(updates.serviceCharge) || 0)
            : target.serviceCharge,
        ownerNote:
          updates.ownerNote !== undefined
            ? updates.ownerNote.trim() || undefined
            : target.ownerNote,
        processedBy: staffSession?.displayName || target.processedBy || 'Owner',
        updatedAt: nowIso,
        synced: false,
      };

      const nextList = bankingTransactions.map((t) => (t.id === txId ? updatedTx : t));
      persistBankingTransactionsLocal(nextList);

      const firestorePayload = buildFirestoreBankingTxPayload(updatedTx);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveBankingTransactionToFirestore(updatedTx, false);
          persistBankingTransactionsLocal(
            nextList.map((t) => (t.id === txId ? { ...t, synced: true } : t))
          );
        } catch {
          await queueForSync('bankingTransactions', txId, firestorePayload, 'write');
        }
      } else {
        await queueForSync('bankingTransactions', txId, firestorePayload, 'write');
      }

      notify(
        lang === 'bn'
          ? `ব্যাংকিং লেনদেন ${updatedTx.txCode} আপডেট হয়েছে।`
          : `Banking transaction ${updatedTx.txCode} updated.`,
        'success'
      );
    },
    [
      bankingTransactions,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistBankingTransactionsLocal,
      queueForSync,
      staffSession?.displayName,
    ]
  );

  const saveBankingLedgerConfig = useCallback(
    async (updates: Partial<BankingLedgerConfig>) => {
      const nextCfg = normalizeBankingLedgerConfig({
        ...bankingLedgerConfig,
        ...updates,
        updatedBy: staffSession?.displayName || 'Owner',
        updatedAt: new Date().toISOString(),
      });
      persistBankingLedgerConfigLocal(nextCfg);

      const firestorePayload = buildFirestoreBankingLedgerConfigPayload(nextCfg);
      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveBankingLedgerConfigToFirestore(nextCfg);
        } catch {
          await queueForSync('storeSettings', 'bankingConfig', firestorePayload, 'write');
        }
      } else {
        await queueForSync('storeSettings', 'bankingConfig', firestorePayload, 'write');
      }

      notify(
        lang === 'bn'
          ? 'ওপেনিং ক্যাশ ও ব্যাংক/ওয়ালেট ব্যালেন্স সংরক্ষিত হয়েছে।'
          : 'Opening Cash & Bank/Wallet balances saved.',
        'success'
      );
    },
    [
      bankingLedgerConfig,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      persistBankingLedgerConfigLocal,
      queueForSync,
      staffSession?.displayName,
    ]
  );

  // Hydrate Mini Banking transactions & ledger config from IndexedDB
  useEffect(() => {
    if (!isHydrated) return;
    dbGetMeta<BankingTransaction[]>('banking_txs_v1')
      .then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setBankingTransactions((prev) => mergeRemoteBankingTransactionsWithLocal(saved, prev));
        }
      })
      .catch(() => {});
    dbGetMeta<BankingLedgerConfig>('banking_config_v1')
      .then((saved) => {
        if (saved && typeof saved === 'object') {
          setBankingLedgerConfig(normalizeBankingLedgerConfig(saved));
        }
      })
      .catch(() => {});
  }, [isHydrated]);

  // Real-time Firestore listener for Mini Banking transactions & ledger config
  useEffect(() => {
    if (!firebaseConfigured || !isHydrated) return undefined;
    const unsubs: (() => void)[] = [];
    if (isOwnerFirebaseAuthed) {
      unsubs.push(
        subscribeToBankingTransactions(
          (remote) => {
            if (remote.length > 0) {
              setBankingTransactions((prev) => mergeRemoteBankingTransactionsWithLocal(remote, prev));
            }
          },
          { onError: () => {} }
        )
      );
      unsubs.push(
        subscribeToBankingLedgerConfig(
          (cfg) => {
            setBankingLedgerConfig(cfg);
            try {
              localStorage.setItem(BANKING_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
            } catch {
              // ignore
            }
          },
          () => {}
        )
      );
    } else if (firebaseUser?.uid && firebaseUser.emailVerified) {
      unsubs.push(
        subscribeToBankingTransactions(
          (remote) => {
            if (remote.length > 0) {
              setBankingTransactions((prev) => mergeRemoteBankingTransactionsWithLocal(remote, prev));
            }
          },
          { ownerUid: firebaseUser.uid, onError: () => {} }
        )
      );
    }
    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [firebaseConfigured, firebaseUser?.emailVerified, firebaseUser?.uid, isHydrated, isOwnerFirebaseAuthed]);

  // Multi-tab BroadcastChannel sync for Mini Banking
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return undefined;
    const channel = new BroadcastChannel(BANKING_BROADCAST_CHANNEL);
    channel.onmessage = (event: MessageEvent) => {
      const data = event.data as
        | { type?: 'BANKING_TXS_UPDATE'; txs?: BankingTransaction[] }
        | { type?: 'BANKING_CONFIG_UPDATE'; config?: BankingLedgerConfig }
        | null;
      if (data?.type === 'BANKING_TXS_UPDATE' && Array.isArray(data.txs)) {
        setBankingTransactions(data.txs);
      } else if (data?.type === 'BANKING_CONFIG_UPDATE' && data.config) {
        setBankingLedgerConfig(normalizeBankingLedgerConfig(data.config));
      }
    };
    return () => {
      channel.close();
    };
  }, []);

  // Open a specific staff portal role cleanly from the Sidebar Drawer (respecting permissions)
  const openPortalRole = useCallback(
    (role: PortalRole) => {
      setDrawerOpen(false);
      if (notificationPermission === 'default') {
        enableBrowserNotifications().catch(() => {});
      }
      if (staffSession) {
        const allowed = getAllowedPortalRolesForSession(staffSession);
        if (allowed.includes(role)) {
          pendingPortalRoleRef.current = null;
          setActivePortalRole(role);
          setPage('portal');
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        notify(
          lang === 'bn'
            ? 'এই প্যানেল খোলার অনুমতি আপনার অ্যাকাউন্টে নেই। সঠিক স্টাফ পিন দিয়ে লগইন করুন।'
            : 'Your current account does not have permission for this panel. Sign out and log in with an authorized staff PIN.',
          'warning'
        );
        return;
      }

      pendingPortalRoleRef.current = role;
      openLoginPage(role === 'retailer' ? 'retailer' : 'staff');
    },
    [enableBrowserNotifications, lang, notificationPermission, notify, openLoginPage, staffSession]
  );

  const openOperationsDashboard = useCallback(() => {
    setDrawerOpen(false);
    if (notificationPermission === 'default') {
      enableBrowserNotifications().catch(() => {});
    }
    if (staffSession && (staffSession.isOwner || staffSession.role === 'admin')) {
      pendingPortalRoleRef.current = null;
      setRequestedAdminTab('operations');
      setActivePortalRole('admin');
      setPage('portal');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (staffSession) {
      notify(
        lang === 'bn'
          ? 'পিকার ও ডেলিভারি ড্যাশবোর্ড শুধুমাত্র মালিক অ্যাডমিনের জন্য। অ্যাডমিন পিন দিয়ে লগইন করুন।'
          : 'Operations Dashboard is restricted to Owner Admin. Please sign in with Owner PIN.',
        'warning'
      );
      return;
    }
    pendingPortalRoleRef.current = 'admin';
    setRequestedAdminTab('operations');
    openLoginPage('staff');
  }, [enableBrowserNotifications, lang, notificationPermission, notify, openLoginPage, staffSession]);

  const openGoogleDrive = useCallback(() => {
    setDrawerOpen(false);
    if (staffSession && (staffSession.isOwner || staffSession.role === 'admin')) {
      pendingPortalRoleRef.current = null;
      setRequestedAdminTab('drive');
      setActivePortalRole('admin');
      setPage('portal');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (staffSession) {
      notify(
        lang === 'bn'
          ? 'Google Drive ব্যাকআপ শুধুমাত্র মালিক অ্যাডমিনের জন্য। অ্যাডমিন পিন দিয়ে লগইন করুন।'
          : 'Google Drive Backups are restricted to Owner Admin. Please sign in with Owner PIN.',
        'warning'
      );
      return;
    }
    pendingPortalRoleRef.current = 'admin';
    setRequestedAdminTab('drive');
    openLoginPage('staff');
  }, [lang, notify, openLoginPage, staffSession]);

  const openGoogleSheets = useCallback(() => {
    setDrawerOpen(false);
    if (staffSession && (staffSession.isOwner || staffSession.role === 'admin')) {
      pendingPortalRoleRef.current = null;
      setRequestedAdminTab('sheets');
      setActivePortalRole('admin');
      setPage('portal');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (staffSession) {
      notify(
        lang === 'bn'
          ? 'Google Sheets সিঙ্ক শুধুমাত্র মালিক অ্যাডমিনের জন্য। অ্যাডমিন পিন দিয়ে লগইন করুন।'
          : 'Google Sheets Sync is restricted to Owner Admin. Please sign in with Owner PIN.',
        'warning'
      );
      return;
    }
    pendingPortalRoleRef.current = 'admin';
    setRequestedAdminTab('sheets');
    openLoginPage('staff');
  }, [lang, notify, openLoginPage, staffSession]);

  const openGmail = useCallback(() => {
    setDrawerOpen(false);
    if (staffSession && (staffSession.isOwner || staffSession.role === 'admin')) {
      pendingPortalRoleRef.current = null;
      setRequestedAdminTab('gmail');
      setActivePortalRole('admin');
      setPage('portal');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (staffSession) {
      notify(
        lang === 'bn'
          ? 'Gmail স্টোর মেইল শুধুমাত্র মালিক অ্যাডমিনের জন্য। অ্যাডমিন পিন দিয়ে লগইন করুন।'
          : 'Gmail Store Mail is restricted to Owner Admin. Please sign in with Owner PIN.',
        'warning'
      );
      return;
    }
    pendingPortalRoleRef.current = 'admin';
    setRequestedAdminTab('gmail');
    openLoginPage('staff');
  }, [lang, notify, openLoginPage, staffSession]);

  const openGoogleTasks = useCallback(() => {
    setDrawerOpen(false);
    if (staffSession && (staffSession.isOwner || staffSession.role === 'admin')) {
      pendingPortalRoleRef.current = null;
      setRequestedAdminTab('tasks');
      setActivePortalRole('admin');
      setPage('portal');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (staffSession) {
      notify(
        lang === 'bn'
          ? 'Google Tasks স্টোর টু-ডু শুধুমাত্র মালিক অ্যাডমিনের জন্য। অ্যাডমিন পিন দিয়ে লগইন করুন।'
          : 'Google Tasks Store To-Dos are restricted to Owner Admin. Please sign in with Owner PIN.',
        'warning'
      );
      return;
    }
    pendingPortalRoleRef.current = 'admin';
    setRequestedAdminTab('tasks');
    openLoginPage('staff');
  }, [lang, notify, openLoginPage, staffSession]);

  const openGoogleForms = useCallback(() => {
    setDrawerOpen(false);
    if (staffSession && (staffSession.isOwner || staffSession.role === 'admin')) {
      pendingPortalRoleRef.current = null;
      setRequestedAdminTab('forms');
      setActivePortalRole('admin');
      setPage('portal');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (staffSession) {
      notify(
        lang === 'bn'
          ? 'Google Forms শুধুমাত্র মালিক অ্যাডমিনের জন্য। অ্যাডমিন পিন দিয়ে লগইন করুন।'
          : 'Google Forms is restricted to Owner Admin. Please sign in with Owner PIN.',
        'warning'
      );
      return;
    }
    pendingPortalRoleRef.current = 'admin';
    setRequestedAdminTab('forms');
    openLoginPage('staff');
  }, [lang, notify, openLoginPage, staffSession]);

  const openGoogleDocs = useCallback(() => {
    setDrawerOpen(false);
    if (staffSession && (staffSession.isOwner || staffSession.role === 'admin')) {
      pendingPortalRoleRef.current = null;
      setRequestedAdminTab('docs');
      setActivePortalRole('admin');
      setPage('portal');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (staffSession) {
      notify(
        lang === 'bn'
          ? 'Google Docs শুধুমাত্র মালিক অ্যাডমিনের জন্য। অ্যাডমিন পিন দিয়ে লগইন করুন।'
          : 'Google Docs is restricted to Owner Admin. Please sign in with Owner PIN.',
        'warning'
      );
      return;
    }
    pendingPortalRoleRef.current = 'admin';
    setRequestedAdminTab('docs');
    openLoginPage('staff');
  }, [lang, notify, openLoginPage, staffSession]);

  const viewOrderFromAlert = useCallback(() => {
    dismissOrderAlert();
    if (staffSession) {
      const allowed = getAllowedPortalRolesForSession(staffSession);
      if (allowed.includes('admin')) {
        setRequestedAdminTab('orders');
        setActivePortalRole('admin');
        setPage('portal');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (allowed.includes('picker')) {
        setActivePortalRole('picker');
        setPage('portal');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (allowed.includes('delivery')) {
        setActivePortalRole('delivery');
        setPage('portal');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }
    pendingPortalRoleRef.current = 'admin';
    setRequestedAdminTab('orders');
    openLoginPage('staff');
  }, [dismissOrderAlert, openLoginPage, staffSession]);

  // Cart helpers with stock cap enforcement
  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const addToCart = useCallback(
    (productId: string, qtyDelta = 1) => {
      const product = productMap.get(productId);
      if (!product || product.stock <= 0) {
        notify(lang === 'bn' ? 'এই পণ্যটি বর্তমানে স্টকে নেই' : 'This item is currently out of stock', 'warning');
        return;
      }
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === productId);
        const currentQty = existing ? existing.quantity : 0;
        const clamped = clampCartQuantity(currentQty + qtyDelta, product.stock);
        if (qtyDelta > 0 && clamped === currentQty && currentQty >= product.stock) {
          notify(
            lang === 'bn'
              ? `সর্বোচ্চ স্টক সীমা (${product.stock}) পূর্ণ হয়েছে`
              : `Maximum available stock (${product.stock}) reached`,
            'warning'
          );
          return prev;
        }
        if (clamped <= 0) {
          return prev.filter((i) => i.productId !== productId);
        }
        if (existing) {
          return prev.map((i) => (i.productId === productId ? { ...i, quantity: clamped } : i));
        }
        return [...prev, { productId, quantity: clamped }];
      });
    },
    [lang, notify, productMap]
  );

  const setCartQuantity = useCallback(
    (productId: string, qty: number) => {
      const product = productMap.get(productId);
      if (!product) return;
      const clamped = clampCartQuantity(qty, product.stock);
      setCart((prev) => {
        if (clamped <= 0) return prev.filter((i) => i.productId !== productId);
        return prev.map((i) => (i.productId === productId ? { ...i, quantity: clamped } : i));
      });
    },
    [productMap]
  );

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const { cartCount, cartSubtotal, cartSavings } = useMemo(() => {
    let count = 0;
    let subtotal = 0;
    let savings = 0;
    for (const item of cart) {
      const p = productMap.get(item.productId);
      if (!p) continue;
      count += item.quantity;
      subtotal += p.salePrice * item.quantity;
      savings += Math.max(0, p.mrp - p.salePrice) * item.quantity;
    }
    return { cartCount: count, cartSubtotal: subtotal, cartSavings: savings };
  }, [cart, productMap]);

  // Inventory stock adjustment with audit log
  const adjustProductStock = useCallback(
    async (productId: string, action: StockActionType, quantity: number, note: string) => {
      const target = products.find((p) => p.id === productId);
      if (!target || quantity <= 0) return;

      const delta = action === 'ADD' ? quantity : -quantity;
      const newStock = Math.max(0, target.stock + delta);
      const now = new Date().toISOString();
      const updatedProduct: Product = { ...target, stock: newStock, updatedAt: now };

      const movement: StockMovement = {
        id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: target.id,
        productName: target.nameEn,
        action,
        quantity,
        previousStock: target.stock,
        newStock,
        actor: staffSession?.displayName || 'Store System',
        note: note || `${action} x${quantity}`,
        createdAt: now,
        synced: false,
      };

      await dbPutProduct(updatedProduct);
      await dbPutStockMovement(movement);

      setProducts((prev) => prev.map((p) => (p.id === productId ? updatedProduct : p)));
      setStockMovements((prev) => [movement, ...prev]);
      setInventoryLastCheckedAt(now);

      await queueForSync('products', updatedProduct.id, {
        id: updatedProduct.id,
        sku: updatedProduct.sku,
        nameEn: updatedProduct.nameEn,
        nameBn: updatedProduct.nameBn,
        brand: updatedProduct.brand,
        category: updatedProduct.category,
        unit: updatedProduct.unit,
        mrp: updatedProduct.mrp,
        salePrice: updatedProduct.salePrice,
        purchaseCost: updatedProduct.purchaseCost,
        wholesalePrice: updatedProduct.wholesalePrice,
        wholesaleMoq: updatedProduct.wholesaleMoq,
        stock: updatedProduct.stock,
        lowStockThreshold: updatedProduct.lowStockThreshold,
        batchNo: updatedProduct.batchNo,
        expiryDate: updatedProduct.expiryDate,
        isFlashSale: updatedProduct.isFlashSale,
        isPopular: updatedProduct.isPopular,
        isSample: updatedProduct.isSample,
        imageUrl: updatedProduct.imageUrl,
        descriptionEn: updatedProduct.descriptionEn,
        descriptionBn: updatedProduct.descriptionBn,
        updatedAt: updatedProduct.updatedAt,
      });

      await queueForSync('stockMovements', movement.id, {
        id: movement.id,
        productId: movement.productId,
        productName: movement.productName,
        action: movement.action,
        quantity: movement.quantity,
        previousStock: movement.previousStock,
        newStock: movement.newStock,
        actor: movement.actor,
        note: movement.note,
        createdAt: movement.createdAt,
      });
    },
    [products, queueForSync, staffSession]
  );

  // Place Online / Wholesale Order
  const placeOnlineOrder: StoreContextValue['placeOnlineOrder'] = useCallback(
    async (input) => {
      const sourceItems: { productId: string; quantity: number; overridePrice?: number }[] =
        input.customItems
          ? input.customItems
          : cart.map((c) => ({ productId: c.productId, quantity: c.quantity }));

      const orderItems = sourceItems
        .map((ci) => {
          const p = productMap.get(ci.productId);
          if (!p) return null;
          const unitPrice = ci.overridePrice ?? p.salePrice;
          return {
            productId: p.id,
            nameEn: p.nameEn,
            nameBn: p.nameBn,
            unit: p.unit,
            quantity: ci.quantity,
            unitPrice,
            purchaseCost: p.purchaseCost,
            picked: false,
            unavailable: false,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const subtotal = orderItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
      const deliveryCharge =
        input.fulfillmentType === 'pickup' ||
        input.orderType === 'wholesale' ||
        subtotal >= STORE_INFO.freeDeliveryThreshold
          ? 0
          : STORE_INFO.deliveryCharge;
      const riderTip =
        input.orderType === 'wholesale'
          ? 0
          : sanitizeRiderTip(input.riderTip, input.fulfillmentType);
      const total = Number((subtotal + deliveryCharge + riderTip).toFixed(2));
      const uniqueSuffix = Date.now().toString().slice(-6);
      const randSuffix = Math.random().toString(36).slice(2, 6);
      const orderCode = input.orderType === 'wholesale' ? `WH-${uniqueSuffix}` : `ORD-${uniqueSuffix}`;
      const id = `ord-${Date.now()}-${randSuffix}`;
      const now = new Date().toISOString();

      const cleanRefCode = sanitizeReferralCode(input.referralCode);

      const newOrder: Order = {
        id,
        orderCode,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        address:
          input.fulfillmentType === 'pickup'
            ? 'Wholesale Dispatch — Jathigram Counter'
            : input.address.trim(),
        fulfillmentType: input.fulfillmentType,
        paymentMethod: input.paymentMethod,
        paymentStatus: 'Pending',
        status: 'Pending',
        orderType: input.orderType || 'retail',
        items: orderItems,
        subtotal,
        deliveryCharge,
        discount: 0,
        riderTip,
        total,
        notes: input.notes.trim(),
        assignedPicker: 'Raju Picker',
        assignedDelivery: input.fulfillmentType === 'pickup' ? 'Store Counter' : 'Imran Delivery',
        referralCode: cleanRefCode || undefined,
        ownerUid: firebaseUser?.uid,
        createdAt: now,
        updatedAt: now,
        synced: false,
      };

      await dbPutOrder(newOrder);
      setOrders((prev) => sortOrdersPendingFirst([newOrder, ...prev]));
      broadcastOrderUpdate(newOrder);
      triggerNewOrderAlert(newOrder);

      // Deduct stock for ordered items
      for (const item of orderItems) {
        await adjustProductStock(item.productId, 'ORDER', item.quantity, `Order ${orderCode}`);
      }

      // If wholesale order, add to retailer ledger
      if (input.orderType === 'wholesale' && staffSession?.retailerId) {
        const ret = retailers.find((r) => r.uid === staffSession.retailerId);
        if (ret) {
          const updatedRet: RetailerAccount = {
            ...ret,
            dueBalance: ret.dueBalance + total,
            ledger: [
              {
                id: `led-${Date.now()}`,
                date: now.slice(0, 10),
                description: `Wholesale Order ${orderCode}`,
                debit: total,
                credit: 0,
              },
              ...ret.ledger,
            ],
            updatedAt: now,
          };
          await dbPutRetailer(updatedRet);
          setRetailers((prev) => prev.map((r) => (r.uid === ret.uid ? updatedRet : r)));
        }
      }

      if (!input.customItems) {
        clearCart();
      }

      const firestorePayload = buildFirestoreOrderPayload(newOrder, firebaseUser?.uid ?? null);

      if (newOrder.items.length >= 1) {
        if (firebaseConfigured && isOnline) {
          try {
            await saveOrderDirectToFirestore(newOrder.id, firestorePayload, true);
            const syncedOrder: Order = { ...newOrder, synced: true };
            await dbPutOrder(syncedOrder);
            setOrders((prev) =>
              sortOrdersPendingFirst(prev.map((o) => (o.id === syncedOrder.id ? syncedOrder : o)))
            );
            broadcastOrderUpdate(syncedOrder);
            setLastSyncedAt(new Date().toISOString());
            return syncedOrder;
          } catch {
            // Fall back to IndexedDB sync queue so offline/transient failures never lose an order
            await queueForSync('orders', newOrder.id, firestorePayload, 'create');
          }
        } else {
          await queueForSync('orders', newOrder.id, firestorePayload, 'create');
        }
      }
      return newOrder;
    },
    [
      adjustProductStock,
      broadcastOrderUpdate,
      cart,
      clearCart,
      firebaseConfigured,
      firebaseUser,
      isOnline,
      productMap,
      queueForSync,
      retailers,
      staffSession,
      triggerNewOrderAlert,
    ]
  );

  // Offline-first POS Billing
  const createPosBill: StoreContextValue['createPosBill'] = useCallback(
    async (input) => {
      const billSeq = 9001 + posBills.length;
      const billNo = `SMS-${billSeq}`;
      const billId = `pos-${billSeq}-${Date.now().toString(36)}`;
      const subtotal = input.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
      const safeDiscount = Math.min(subtotal, Math.max(0, input.discount));
      const total = Number((subtotal - safeDiscount).toFixed(2));
      const costTotal = input.items.reduce((s, i) => s + i.purchaseCost * i.quantity, 0);
      const now = new Date().toISOString();

      let cashAmount: number | undefined;
      let upiAmount: number | undefined;
      if (input.paymentMethod === 'CASH_UPI') {
        const rawCash = Number(input.cashAmount);
        const safeCash = Number.isFinite(rawCash)
          ? Math.min(total, Math.max(0, Number(rawCash.toFixed(2))))
          : 0;
        const safeUpi = Number(Math.max(0, total - safeCash).toFixed(2));
        cashAmount = safeCash;
        upiAmount = safeUpi;
      } else if (input.paymentMethod === 'CASH') {
        cashAmount = total;
        upiAmount = 0;
      } else if (input.paymentMethod === 'UPI') {
        cashAmount = 0;
        upiAmount = total;
      } else {
        cashAmount = 0;
        upiAmount = 0;
      }

      const bill: PosBill = {
        billId,
        billNo,
        cashierName: staffSession?.displayName || 'Counter POS',
        customerName: input.customerName.trim() || 'Walk-in Customer',
        customerPhone: input.customerPhone.trim(),
        paymentMethod: input.paymentMethod,
        cashAmount,
        upiAmount,
        items: input.items,
        subtotal,
        discount: safeDiscount,
        total,
        costTotal,
        createdAt: now,
        synced: false,
      };

      await dbPutPosBill(bill);
      setPosBills((prev) => [bill, ...prev]);

      // Deduct stock immediately offline
      for (const item of input.items) {
        await adjustProductStock(item.productId, 'POS', item.quantity, `POS Bill ${billNo}`);
      }

      await queueForSync('posBills', bill.billId, {
        billId: bill.billId,
        billNo: bill.billNo,
        cashierName: bill.cashierName,
        customerName: bill.customerName,
        customerPhone: bill.customerPhone,
        paymentMethod: bill.paymentMethod,
        cashAmount: bill.cashAmount ?? 0,
        upiAmount: bill.upiAmount ?? 0,
        subtotal: bill.subtotal,
        discount: bill.discount,
        total: bill.total,
        costTotal: bill.costTotal,
        itemCount: bill.items.length,
        createdAt: bill.createdAt,
      });

      notify(
        lang === 'bn'
          ? `বিল ${billNo} সংরক্ষিত হয়েছে (অফলাইন-রেডি)`
          : `POS Bill ${billNo} saved offline & queued for sync`,
        'success'
      );
      return bill;
    },
    [adjustProductStock, lang, notify, posBills.length, queueForSync, staffSession]
  );

  // Admin Product CRUD
  const saveProduct = useCallback(
    async (product: Product) => {
      const updated = { ...product, updatedAt: new Date().toISOString() };
      await dbPutProduct(updated);
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === updated.id);
        return exists ? prev.map((p) => (p.id === updated.id ? updated : p)) : [updated, ...prev];
      });
      await queueForSync('products', updated.id, { ...updated });
      notify(lang === 'bn' ? 'পণ্য সংরক্ষিত হয়েছে' : 'Product saved', 'success');
    },
    [lang, notify, queueForSync]
  );

  const deleteProduct = useCallback(
    async (productId: string) => {
      await dbDeleteProduct(productId);
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      notify(lang === 'bn' ? 'পণ্য মুছে ফেলা হয়েছে' : 'Product removed', 'warning');
    },
    [lang, notify]
  );

  const clearSampleProducts = useCallback(async () => {
    const sampleIds = products.filter((p) => p.isSample).map((p) => p.id);
    for (const id of sampleIds) {
      await dbDeleteProduct(id);
    }
    setProducts((prev) => prev.filter((p) => !p.isSample));
    notify(
      lang === 'bn' ? 'নমুনা পণ্যসমূহ সরানো হয়েছে' : 'Sample products cleared',
      'warning'
    );
  }, [lang, notify, products]);

  // Admin Adboard Banner CRUD
  const saveAdboardBanner = useCallback(
    async (banner: AdboardBanner) => {
      const updated: AdboardBanner = {
        ...banner,
        titleBn: banner.titleBn.trim() || banner.titleEn.trim(),
        titleEn: banner.titleEn.trim() || banner.titleBn.trim(),
        subtitleBn: banner.subtitleBn.trim() || banner.subtitleEn.trim(),
        subtitleEn: banner.subtitleEn.trim() || banner.subtitleBn.trim(),
        badgeBn: banner.badgeBn.trim() || banner.badgeEn.trim(),
        badgeEn: banner.badgeEn.trim() || banner.badgeBn.trim(),
        updatedAt: new Date().toISOString(),
      };
      setAdboardBanners((prev) => {
        const exists = prev.some((b) => b.id === updated.id);
        const next = exists
          ? prev.map((b) => (b.id === updated.id ? updated : b))
          : [...prev, updated];
        const sorted = [...next].sort((a, b) => a.priority - b.priority);
        dbSetMeta('adboard_banners_v1', sorted).catch(() => {});
        return sorted;
      });

      // Only queue remote Firestore sync for URL-based images (keep data URLs local within 1MB doc safety)
      if (!updated.imageUrl.startsWith('data:')) {
        await queueForSync('adboardBanners', updated.id, {
          id: updated.id,
          badgeBn: updated.badgeBn.slice(0, 60),
          badgeEn: updated.badgeEn.slice(0, 60),
          titleBn: updated.titleBn.slice(0, 140),
          titleEn: updated.titleEn.slice(0, 140),
          subtitleBn: updated.subtitleBn.slice(0, 260),
          subtitleEn: updated.subtitleEn.slice(0, 260),
          imageUrl: updated.imageUrl.slice(0, 300),
          actionType: updated.actionType,
          active: updated.active,
          priority: updated.priority,
          updatedAt: updated.updatedAt,
        });
      }

      notify(
        lang === 'bn' ? 'অ্যাডবোর্ড ব্যানার সংরক্ষিত হয়েছে' : 'Adboard banner saved',
        'success'
      );
    },
    [lang, notify, queueForSync]
  );

  const toggleAdboardBanner = useCallback(
    async (bannerId: string, active: boolean) => {
      const target = adboardBanners.find((b) => b.id === bannerId);
      if (!target) return;
      const updated: AdboardBanner = {
        ...target,
        active,
        updatedAt: new Date().toISOString(),
      };
      const next = adboardBanners.map((b) => (b.id === bannerId ? updated : b));
      setAdboardBanners(next);
      await dbSetMeta('adboard_banners_v1', next);
      if (!updated.imageUrl.startsWith('data:')) {
        await queueForSync('adboardBanners', updated.id, {
          id: updated.id,
          badgeBn: updated.badgeBn.slice(0, 60),
          badgeEn: updated.badgeEn.slice(0, 60),
          titleBn: updated.titleBn.slice(0, 140),
          titleEn: updated.titleEn.slice(0, 140),
          subtitleBn: updated.subtitleBn.slice(0, 260),
          subtitleEn: updated.subtitleEn.slice(0, 260),
          imageUrl: updated.imageUrl.slice(0, 300),
          actionType: updated.actionType,
          active: updated.active,
          priority: updated.priority,
          updatedAt: updated.updatedAt,
        });
      }
      notify(
        active
          ? lang === 'bn'
            ? 'ব্যানার চালু করা হয়েছে'
            : 'Adboard banner enabled'
          : lang === 'bn'
            ? 'ব্যানার বন্ধ করা হয়েছে'
            : 'Adboard banner hidden',
        active ? 'success' : 'warning'
      );
    },
    [adboardBanners, lang, notify, queueForSync]
  );

  const deleteAdboardBanner = useCallback(
    async (bannerId: string) => {
      const next = adboardBanners
        .filter((b) => b.id !== bannerId)
        .map((b, idx) => ({ ...b, priority: idx + 1 }));
      setAdboardBanners(next);
      await dbSetMeta('adboard_banners_v1', next);
      notify(
        lang === 'bn' ? 'অ্যাডবোর্ড ব্যানার মুছে ফেলা হয়েছে' : 'Adboard banner deleted',
        'warning'
      );
    },
    [adboardBanners, lang, notify]
  );

  const reorderAdboardBanner = useCallback(
    async (bannerId: string, direction: 'up' | 'down') => {
      const sorted = [...adboardBanners].sort((a, b) => a.priority - b.priority);
      const index = sorted.findIndex((b) => b.id === bannerId);
      if (index < 0) return;
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= sorted.length) return;
      const swapped = [...sorted];
      [swapped[index], swapped[targetIndex]] = [swapped[targetIndex], swapped[index]];
      const reindexed = swapped.map((b, idx) => ({
        ...b,
        priority: idx + 1,
        updatedAt: new Date().toISOString(),
      }));
      setAdboardBanners(reindexed);
      await dbSetMeta('adboard_banners_v1', reindexed);
    },
    [adboardBanners]
  );

  // Orders update (Admin, Picker, Delivery) + Automatic E-Commission Triggers
  const updateOrderStatus: StoreContextValue['updateOrderStatus'] = useCallback(
    async (orderId, updates) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return;
      const updated: Order = {
        ...target,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      await dbPutOrder(updated);
      setOrders((prev) =>
        sortOrdersPendingFirst(prev.map((o) => (o.id === orderId ? updated : o)))
      );
      broadcastOrderUpdate(updated);

      // Automatic E-Commission Trigger 1: Picker Commission when marked Ready
      if (updates.status === 'Ready' && target.status !== 'Ready' && commissionRules.pickerEnabled) {
        const pickerCalc = calculatePickerCommission(commissionRules);
        if (pickerCalc.amount > 0) {
          const matchedPicker =
            staffAccounts.find(
              (s) =>
                s.role === 'picker' &&
                (s.id === staffSession?.staffId ||
                  s.name.toLowerCase() === (updated.assignedPicker || '').toLowerCase())
            ) ||
            staffAccounts.find((s) => s.role === 'picker');
          const pickerId = matchedPicker?.id || 'staff-picker';
          const pickerName = matchedPicker?.name || updated.assignedPicker || 'Raju Picker';
          const credited = await creditCommissionIfAbsent({
            triggerType: 'picker_order',
            sourceOrderId: updated.id,
            sourceOrderCode: updated.orderCode,
            orderTotal: updated.total,
            beneficiaryId: pickerId,
            beneficiaryName: pickerName,
            beneficiaryRole: 'picker',
            beneficiaryPhone: matchedPicker?.phone,
            rateLabel: pickerCalc.rateLabel,
            amount: pickerCalc.amount,
          });
          if (credited) {
            notify(
              lang === 'bn'
                ? `${pickerName}-এর ই-কমিশন ওয়ালেটে ${formatINR(credited.amount)} যোগ হয়েছে`
                : `Credited ${formatINR(credited.amount)} picker commission to ${pickerName}`,
              'success'
            );
          }
        }
      }

      // Automatic E-Commission Trigger 2 & 3: Delivery Rider & Referred Order Commissions when Delivered
      if (updates.status === 'Delivered' && target.status !== 'Delivered') {
        if (updated.fulfillmentType === 'delivery') {
          const delCalc = calculateDeliveryCommission(updated.total, commissionRules);
          if (delCalc.amount > 0) {
            const matchedRider =
              staffAccounts.find(
                (s) =>
                  s.role === 'delivery' &&
                  (s.id === staffSession?.staffId ||
                    s.name.toLowerCase() === (updated.assignedDelivery || '').toLowerCase())
              ) ||
              staffAccounts.find((s) => s.role === 'delivery');
            const riderId = matchedRider?.id || 'staff-delivery';
            const riderName = matchedRider?.name || updated.assignedDelivery || 'Imran Delivery';
            const credited = await creditCommissionIfAbsent({
              triggerType: 'delivery_order',
              sourceOrderId: updated.id,
              sourceOrderCode: updated.orderCode,
              orderTotal: updated.total,
              beneficiaryId: riderId,
              beneficiaryName: riderName,
              beneficiaryRole: 'delivery',
              beneficiaryPhone: matchedRider?.phone,
              rateLabel: delCalc.rateLabel,
              amount: delCalc.amount,
            });
            if (credited) {
              notify(
                lang === 'bn'
                  ? `${riderName}-এর ই-কমিশন ওয়ালেটে ${formatINR(credited.amount)} যোগ হয়েছে`
                  : `Credited ${formatINR(credited.amount)} delivery commission to ${riderName}`,
                'success'
              );
            }
          }
        }

        if (updated.referralCode) {
          const referrer = resolveReferralCodeOwner(updated.referralCode, commissionMembers);
          if (referrer) {
            if (referrer.memberRole === 'customer') {
              if (
                isEligibleForFirstOrderCustomerReferral({
                  customerPhone: updated.customerPhone,
                  referrerPhone: referrer.memberPhone,
                  currentOrderId: updated.id,
                  orderTotal: updated.total,
                  rules: commissionRules,
                  allOrders: orders,
                  allTopUpOrders: topUpOrders,
                })
              ) {
                await creditCommissionIfAbsent({
                  triggerType: 'customer_referral',
                  sourceOrderId: updated.id,
                  sourceOrderCode: updated.orderCode,
                  orderTotal: updated.total,
                  beneficiaryId: referrer.memberId,
                  beneficiaryName: referrer.memberName,
                  beneficiaryRole: 'customer',
                  beneficiaryPhone: referrer.memberPhone,
                  beneficiaryUid: referrer.memberUid,
                  referralCode: referrer.referralCode,
                  rateLabel: `First-order customer referral (${formatINR(commissionRules.customerReferralAmount)})`,
                  amount: commissionRules.customerReferralAmount,
                });
              }
            } else {
              const refCalc = calculateRetailerOrderCommission(
                updated.total,
                'grocery',
                commissionRules
              );
              if (refCalc.amount > 0) {
                await creditCommissionIfAbsent({
                  triggerType: 'retailer_grocery_referral',
                  sourceOrderId: updated.id,
                  sourceOrderCode: updated.orderCode,
                  orderTotal: updated.total,
                  beneficiaryId: referrer.memberId,
                  beneficiaryName: referrer.memberName,
                  beneficiaryRole: referrer.memberRole,
                  beneficiaryPhone: referrer.memberPhone,
                  beneficiaryUid: referrer.memberUid,
                  referralCode: referrer.referralCode,
                  rateLabel: refCalc.rateLabel,
                  amount: refCalc.amount,
                });
              }
            }
          }
        }
      }

      const firestorePayload = buildFirestoreOrderPayload(updated, updated.ownerUid ?? null);

      if (firebaseConfigured && isOnline && isOwnerFirebaseAuthed) {
        try {
          await saveOrderDirectToFirestore(updated.id, firestorePayload, false);
          const syncedOrder: Order = { ...updated, synced: true };
          await dbPutOrder(syncedOrder);
          setOrders((prev) =>
            sortOrdersPendingFirst(prev.map((o) => (o.id === orderId ? syncedOrder : o)))
          );
          broadcastOrderUpdate(syncedOrder);
          setLastSyncedAt(new Date().toISOString());
          return;
        } catch {
          // Fall back to sync queue if write fails
        }
      }

      await queueForSync('orders', updated.id, firestorePayload, 'write');
    },
    [
      broadcastOrderUpdate,
      commissionMembers,
      commissionRules,
      creditCommissionIfAbsent,
      firebaseConfigured,
      isOnline,
      isOwnerFirebaseAuthed,
      lang,
      notify,
      orders,
      queueForSync,
      staffAccounts,
      staffSession?.staffId,
      topUpOrders,
    ]
  );

  // Suppliers & Purchases
  const addSupplier = useCallback(
    async (input: Omit<Supplier, 'id'>) => {
      const supplier: Supplier = { ...input, id: `sup-${Date.now()}` };
      await dbPutSupplier(supplier);
      setSuppliers((prev) => [supplier, ...prev]);
      notify('Supplier added', 'success');
    },
    [notify]
  );

  const recordPurchase = useCallback(
    async (input: Omit<PurchaseOrder, 'id' | 'totalCost'>) => {
      const purchase: PurchaseOrder = {
        ...input,
        id: `pur-${Date.now()}`,
        totalCost: Number((input.quantity * input.unitCost).toFixed(2)),
      };
      await dbPutPurchase(purchase);
      setPurchases((prev) => [purchase, ...prev]);

      // Update batch/expiry & add stock
      const prod = products.find((p) => p.id === input.productId);
      if (prod) {
        const updatedProd: Product = {
          ...prod,
          purchaseCost: input.unitCost,
          batchNo: input.batchNo || prod.batchNo,
          expiryDate: input.expiryDate || prod.expiryDate,
          updatedAt: new Date().toISOString(),
        };
        await dbPutProduct(updatedProd);
        setProducts((prev) => prev.map((p) => (p.id === prod.id ? updatedProd : p)));
      }
      await adjustProductStock(
        input.productId,
        'ADD',
        input.quantity,
        `Purchase from ${input.supplierName} (Batch ${input.batchNo})`
      );
      notify('Purchase recorded & stock added', 'success');
    },
    [adjustProductStock, notify, products]
  );

  // Expenses
  const addExpense = useCallback(
    async (input: Omit<ExpenseEntry, 'id' | 'createdAt'>) => {
      const exp: ExpenseEntry = {
        ...input,
        id: `exp-${Date.now()}`,
        createdAt: new Date().toISOString(),
        synced: false,
      };
      await dbPutExpense(exp);
      setExpenses((prev) => [exp, ...prev]);
      await queueForSync('expenses', exp.id, {
        id: exp.id,
        category: exp.category,
        title: exp.title,
        amount: exp.amount,
        date: exp.date,
        createdAt: exp.createdAt,
      });
      notify('Expense logged', 'success');
    },
    [notify, queueForSync]
  );

  // Retailer approval & due ledger
  const toggleRetailerApproval = useCallback(
    async (retailerUid: string, approved: boolean) => {
      const target = retailers.find((r) => r.uid === retailerUid);
      if (!target) return;
      const updated = { ...target, approved, updatedAt: new Date().toISOString() };
      await dbPutRetailer(updated);
      setRetailers((prev) => prev.map((r) => (r.uid === retailerUid ? updated : r)));
      await queueForSync('retailers', updated.uid, {
        uid: updated.uid,
        shopName: updated.shopName,
        ownerName: updated.ownerName,
        phone: updated.phone,
        approved: updated.approved,
        dueBalance: updated.dueBalance,
        updatedAt: updated.updatedAt,
      });
    },
    [queueForSync, retailers]
  );

  const recordRetailerPayment = useCallback(
    async (retailerUid: string, amount: number, note: string) => {
      const target = retailers.find((r) => r.uid === retailerUid);
      if (!target || amount <= 0) return;
      const now = new Date().toISOString();
      const updated: RetailerAccount = {
        ...target,
        dueBalance: Math.max(0, Number((target.dueBalance - amount).toFixed(2))),
        ledger: [
          {
            id: `led-${Date.now()}`,
            date: now.slice(0, 10),
            description: note || 'Due Payment Received',
            debit: 0,
            credit: amount,
          },
          ...target.ledger,
        ],
        updatedAt: now,
      };
      await dbPutRetailer(updated);
      setRetailers((prev) => prev.map((r) => (r.uid === retailerUid ? updated : r)));
      notify(`Payment of ₹${amount} recorded`, 'success');
    },
    [notify, retailers]
  );

  // Auth methods
  const loginWithGoogleOwner = useCallback(async () => {
    try {
      const cred = await signInWithGoogleOwner();
      const email = (cred.user.email || '').toLowerCase();
      if (email !== STORE_INFO.ownerEmail.toLowerCase()) {
        await signOutFirebase();
        appendLoginLog({
          actorName: cred.user.displayName || 'Unauthorized Google User',
          identifier: email || 'unknown',
          role: 'owner-attempt',
          method: 'Google (Owner)',
          status: 'blocked',
          note: 'Email did not match store owner address',
        });
        return {
          ok: false,
          error:
            lang === 'bn'
              ? `অনুমতি নেই: শুধুমাত্র স্টোর মালিক (${STORE_INFO.ownerEmail}) Google দিয়ে সাইন ইন করতে পারবেন।`
              : `Access restricted: Only store owner (${STORE_INFO.ownerEmail}) can sign in with Google.`,
        };
      }
      const nextOwnerSession: StaffSession = {
        role: 'admin',
        displayName: cred.user.displayName || 'Sahajan Ali (Owner)',
        email: cred.user.email || STORE_INFO.ownerEmail,
        uid: cred.user.uid,
        isOwner: true,
        permissions: ['pos', 'stock', 'orders', 'picker', 'delivery', 'reports'],
        sessionEpoch,
        authMethod: 'firebase-google',
      };
      setStaffSession(nextOwnerSession);
      const targetRole = resolveTargetPortalRoleAfterLogin(
        pendingPortalRoleRef.current || 'admin',
        nextOwnerSession
      );
      pendingPortalRoleRef.current = null;
      setActivePortalRole(targetRole);
      appendLoginLog({
        actorName: cred.user.displayName || 'Sahajan Ali (Owner)',
        identifier: email,
        role: 'Owner Admin',
        method: 'Google (Owner)',
        status: 'success',
      });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Google Sign-In failed',
      };
    }
  }, [appendLoginLog, lang, sessionEpoch]);

  const loginWithEmailPassword = useCallback(
    async (email: string, password: string) => {
      try {
        const cred = await signInWithEmail(email.trim(), password);
        const userEmail = (cred.user.email || '').toLowerCase();
        if (userEmail === STORE_INFO.ownerEmail.toLowerCase()) {
          const nextOwnerSession: StaffSession = {
            role: 'admin',
            displayName: cred.user.displayName || 'Sahajan Ali (Owner)',
            email: userEmail,
            uid: cred.user.uid,
            isOwner: true,
            permissions: ['pos', 'stock', 'orders', 'picker', 'delivery', 'reports'],
            sessionEpoch,
            authMethod: 'firebase-email',
          };
          setStaffSession(nextOwnerSession);
          const targetRole = resolveTargetPortalRoleAfterLogin(
            pendingPortalRoleRef.current || 'admin',
            nextOwnerSession
          );
          pendingPortalRoleRef.current = null;
          setActivePortalRole(targetRole);
          appendLoginLog({
            actorName: cred.user.displayName || 'Sahajan Ali (Owner)',
            identifier: userEmail,
            role: 'Owner Admin',
            method: 'Email / Password',
            status: 'success',
          });
          return { ok: true };
        }
        const matchedRetailer = retailers.find((r) => r.email.toLowerCase() === userEmail);
        if (matchedRetailer) {
          setStaffSession({
            role: 'retailer',
            displayName: matchedRetailer.shopName,
            email: userEmail,
            uid: cred.user.uid,
            isOwner: false,
            sessionEpoch,
            authMethod: 'firebase-email',
            retailerId: matchedRetailer.uid,
          });
          setActivePortalRole('retailer');
          appendLoginLog({
            actorName: matchedRetailer.shopName,
            identifier: userEmail,
            role: 'Retailer',
            method: 'Email / Password',
            status: 'success',
          });
          return { ok: true };
        }
        await signOutFirebase();
        appendLoginLog({
          actorName: 'Unrecognized Account',
          identifier: userEmail,
          role: 'unknown',
          method: 'Email / Password',
          status: 'blocked',
          note: 'Not registered as Owner or Retailer',
        });
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'এই ইমেইলটি মালিক বা নিবন্ধিত রিটেইলার হিসেবে পাওয়া যায়নি।'
              : 'Account not registered as Owner or Retailer.',
        };
      } catch (err) {
        appendLoginLog({
          actorName: 'Email Sign-In Attempt',
          identifier: email.trim().toLowerCase() || 'empty',
          role: 'staff',
          method: 'Email / Password',
          status: 'failed',
        });
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Email/Password login failed. Check credentials or use Google Sign-In / Offline Staff PIN.',
        };
      }
    },
    [appendLoginLog, lang, retailers, sessionEpoch]
  );

  const loginWithStaffPin = useCallback(
    (pin: string) => {
      const result = authenticateStaffPin(pin, staffAccounts);
      if (!result.ok) {
        if (result.reason === 'invalid_format') {
          return {
            ok: false,
            error:
              lang === 'bn'
                ? 'সঠিক ৪ সংখ্যার স্টাফ পিন দিন।'
                : 'Please enter a valid 4-digit Staff PIN.',
          };
        }
        if (result.reason === 'disabled') {
          appendLoginLog({
            actorName: 'Disabled Staff Account',
            identifier: '••••',
            role: 'staff',
            method: 'Staff PIN',
            status: 'blocked',
            note: 'Account disabled by Owner',
          });
          return {
            ok: false,
            error:
              lang === 'bn'
                ? 'এই স্টাফ অ্যাকাউন্টটি স্টোর মালিক দ্বারা নিষ্ক্রিয় করা হয়েছে।'
                : 'This staff account has been disabled by the store owner.',
          };
        }
        appendLoginLog({
          actorName: 'Invalid PIN Attempt',
          identifier: '••••',
          role: 'staff',
          method: 'Staff PIN',
          status: 'failed',
        });
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'ভুল ৪-সংখ্যার স্টাফ পিন। পিন রিসেট করতে স্টোর মালিকের সাথে যোগাযোগ করুন।'
              : 'Invalid 4-digit Staff PIN. Contact the store owner if you need a reset.',
        };
      }

      const acc = result.account;
      const nextSession: StaffSession = {
        role: acc.role,
        displayName: acc.name,
        email: acc.isOwner ? STORE_INFO.ownerEmail : undefined,
        staffId: acc.id,
        isOwner: Boolean(acc.isOwner),
        permissions: acc.permissions,
        sessionEpoch,
        authMethod: 'staff-pin',
      };
      setStaffSession(nextSession);
      const targetRole = resolveTargetPortalRoleAfterLogin(
        pendingPortalRoleRef.current,
        nextSession
      );
      pendingPortalRoleRef.current = null;
      setActivePortalRole(targetRole);
      if (notificationPermission === 'default') {
        enableBrowserNotifications().catch(() => {});
      }
      appendLoginLog({
        actorName: acc.name,
        identifier: acc.isOwner ? STORE_INFO.ownerEmail : acc.id,
        role: acc.isOwner ? 'Owner Admin' : acc.role.toUpperCase(),
        method: 'Staff PIN',
        status: 'success',
      });
      return { ok: true };
    },
    [appendLoginLog, enableBrowserNotifications, lang, notificationPermission, sessionEpoch, staffAccounts]
  );

  const loginCustomer = useCallback(
    async (identifier: string) => {
      const clean = identifier.trim();
      const digits = clean.replace(/\D/g, '');
      const emailLower = clean.toLowerCase();
      if (!clean) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'মোবাইল নম্বর বা ইমেইল লিখুন।'
              : 'Please enter your mobile number or email.',
        };
      }

      const matched = customerAccounts.find(
        (c) =>
          (digits.length >= 10 && c.phone.replace(/\D/g, '') === digits) ||
          (emailLower.includes('@') && c.email.toLowerCase() === emailLower)
      );

      if (!matched) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'এই মোবাইল/ইমেইলে কোনো ক্রেতা অ্যাকাউন্ট পাওয়া যায়নি। নতুন অ্যাকাউন্ট তৈরি করুন।'
              : 'No customer account found with this mobile or email. Please sign up first.',
        };
      }

      const session: CustomerSession = {
        id: matched.id,
        name: matched.name,
        phone: matched.phone,
        email: matched.email,
        village: matched.village || '',
        landmark: matched.landmark || '',
        fullAddress: matched.fullAddress || matched.address || '',
        loggedInAt: new Date().toISOString(),
      };
      setCustomerSession(session);
      appendLoginLog({
        actorName: matched.name,
        identifier: matched.phone || matched.email,
        role: 'Customer',
        method: 'Customer Account',
        status: 'success',
      });
      notify(
        lang === 'bn' ? `স্বাগতম, ${matched.name}!` : `Welcome back, ${matched.name}!`,
        'success'
      );
      return { ok: true };
    },
    [appendLoginLog, customerAccounts, lang, notify]
  );

  const registerCustomer = useCallback(
    async (input: {
      name: string;
      phone: string;
      email: string;
      village?: string;
      landmark?: string;
      fullAddress?: string;
    }) => {
      const name = input.name.trim();
      const phone = input.phone.replace(/\D/g, '');
      const email = input.email.trim().toLowerCase();
      const village = (input.village || '').trim();
      const landmark = (input.landmark || '').trim();
      const fullAddress = (input.fullAddress || '').trim();

      if (name.length < 2) {
        return {
          ok: false,
          error: lang === 'bn' ? 'আপনার পুরো নাম লিখুন।' : 'Please enter your full name.',
        };
      }
      if (phone.length < 10 && !email.includes('@')) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'সঠিক ১০ সংখ্যার মোবাইল নম্বর অথবা ইমেইল দিন।'
              : 'Please enter a valid 10-digit mobile number or email address.',
        };
      }

      const existing = customerAccounts.find(
        (c) =>
          (phone.length >= 10 && c.phone === phone) ||
          (email && c.email.toLowerCase() === email)
      );
      if (existing) {
        const session: CustomerSession = {
          id: existing.id,
          name: existing.name,
          phone: existing.phone,
          email: existing.email,
          village: existing.village || '',
          landmark: existing.landmark || '',
          fullAddress: existing.fullAddress || existing.address || '',
          loggedInAt: new Date().toISOString(),
        };
        setCustomerSession(session);
        notify(
          lang === 'bn' ? `আপনার অ্যাকাউন্টে লগইন হয়েছে` : `Signed into your existing account`,
          'success'
        );
        return { ok: true };
      }

      const now = new Date().toISOString();
      const account: CustomerAccount = {
        id: `cust-${Date.now()}`,
        name,
        phone,
        email,
        village,
        landmark,
        fullAddress,
        address: fullAddress || village,
        createdAt: now,
      };
      const updated = [account, ...customerAccounts];
      setCustomerAccounts(updated);
      await dbSetMeta('customer_accounts_v1', updated);

      const session: CustomerSession = {
        id: account.id,
        name: account.name,
        phone: account.phone,
        email: account.email,
        village: account.village || '',
        landmark: account.landmark || '',
        fullAddress: account.fullAddress || '',
        loggedInAt: now,
      };
      setCustomerSession(session);
      appendLoginLog({
        actorName: account.name,
        identifier: account.phone || account.email,
        role: 'Customer',
        method: 'Customer Account',
        status: 'success',
        note: 'New customer registration',
      });
      notify(
        lang === 'bn' ? `অ্যাকাউন্ট তৈরি হয়েছে — স্বাগতম ${account.name}!` : `Account created — welcome ${account.name}!`,
        'success'
      );
      return { ok: true };
    },
    [appendLoginLog, customerAccounts, lang, notify]
  );

  const updateCustomerProfile = useCallback(
    async (updates: {
      name?: string;
      phone?: string;
      email?: string;
      village?: string;
      landmark?: string;
      fullAddress?: string;
    }) => {
      if (!customerSession) {
        return {
          ok: false,
          error: lang === 'bn' ? 'প্রথমে লগইন করুন।' : 'Please sign in first.',
        };
      }

      const nextName =
        updates.name !== undefined ? updates.name.trim() : customerSession.name;
      const nextPhone =
        updates.phone !== undefined
          ? updates.phone.replace(/\D/g, '')
          : customerSession.phone;
      const nextEmail =
        updates.email !== undefined
          ? updates.email.trim().toLowerCase()
          : customerSession.email;
      const nextVillage =
        updates.village !== undefined
          ? updates.village.trim()
          : customerSession.village || '';
      const nextLandmark =
        updates.landmark !== undefined
          ? updates.landmark.trim()
          : customerSession.landmark || '';
      const nextFullAddress =
        updates.fullAddress !== undefined
          ? updates.fullAddress.trim()
          : customerSession.fullAddress || '';

      if (nextName.length < 2) {
        return {
          ok: false,
          error: lang === 'bn' ? 'আপনার পুরো নাম লিখুন।' : 'Please enter your full name.',
        };
      }
      if (nextPhone.length < 10 && !nextEmail.includes('@')) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'সঠিক ১০ সংখ্যার মোবাইল নম্বর অথবা ইমেইল দিন।'
              : 'Please provide a valid 10-digit mobile number or email.',
        };
      }

      const existingIdx = customerAccounts.findIndex((c) => c.id === customerSession.id);
      const updatedAccount: CustomerAccount = {
        id: customerSession.id,
        name: nextName,
        phone: nextPhone,
        email: nextEmail,
        village: nextVillage,
        landmark: nextLandmark,
        fullAddress: nextFullAddress,
        address: nextFullAddress || nextVillage,
        createdAt:
          existingIdx >= 0
            ? customerAccounts[existingIdx].createdAt
            : customerSession.loggedInAt,
      };

      const nextAccounts =
        existingIdx >= 0
          ? customerAccounts.map((c, idx) => (idx === existingIdx ? updatedAccount : c))
          : [updatedAccount, ...customerAccounts];

      setCustomerAccounts(nextAccounts);
      await dbSetMeta('customer_accounts_v1', nextAccounts);

      setCustomerSession({
        ...customerSession,
        name: nextName,
        phone: nextPhone,
        email: nextEmail,
        village: nextVillage,
        landmark: nextLandmark,
        fullAddress: nextFullAddress,
      });

      const isAddressOnly =
        updates.name === undefined &&
        updates.phone === undefined &&
        updates.email === undefined;

      notify(
        isAddressOnly
          ? lang === 'bn'
            ? 'ডেলিভারি ঠিকানা সংরক্ষিত হয়েছে'
            : 'Delivery address saved'
          : lang === 'bn'
            ? 'প্রোফাইল তথ্য আপডেট হয়েছে'
            : 'Profile details updated',
        'success'
      );
      return { ok: true };
    },
    [customerAccounts, customerSession, lang, notify]
  );

  const logoutCustomer = useCallback(() => {
    setCustomerSession(null);
    notify(lang === 'bn' ? 'ক্রেতা অ্যাকাউন্ট থেকে লগআউট হয়েছে' : 'Signed out of customer account', 'warning');
  }, [lang, notify]);

  const loginRetailerAccount = useCallback(
    async (identifier: string) => {
      const clean = identifier.trim();
      const digits = clean.replace(/\D/g, '');
      const emailLower = clean.toLowerCase();
      if (!clean) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'নিবন্ধিত মোবাইল নম্বর বা ইমেইল দিন।'
              : 'Enter your registered retailer mobile number or email.',
        };
      }
      const matched = retailers.find(
        (r) =>
          (digits.length >= 10 && r.phone.replace(/\D/g, '') === digits) ||
          (emailLower.includes('@') && r.email.toLowerCase() === emailLower)
      );
      if (!matched) {
        appendLoginLog({
          actorName: 'Retailer Login Attempt',
          identifier: clean,
          role: 'Retailer',
          method: 'Retailer Portal',
          status: 'failed',
        });
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'এই নম্বর বা ইমেইলে কোনো পাইকারি অ্যাকাউন্ট পাওয়া যায়নি। নতুন রেজিস্ট্রেশন করুন।'
              : 'No retailer account found for that mobile/email. Submit a new registration below.',
        };
      }

      setStaffSession({
        role: 'retailer',
        displayName: matched.shopName,
        email: matched.email,
        isOwner: false,
        sessionEpoch,
        authMethod: 'retailer-account',
        retailerId: matched.uid,
      });
      setActivePortalRole('retailer');
      appendLoginLog({
        actorName: matched.shopName,
        identifier: matched.phone || matched.email,
        role: matched.approved ? 'Retailer (Approved)' : 'Retailer (Pending)',
        method: 'Retailer Portal',
        status: 'success',
      });
      return { ok: true };
    },
    [appendLoginLog, lang, retailers, sessionEpoch]
  );

  const registerRetailer = useCallback(
    async (input: { shopName: string; ownerName: string; phone: string; email: string }) => {
      if (!featureToggles.retailerRegistration) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'নতুন পাইকারি রেজিস্ট্রেশন বর্তমানে বন্ধ আছে।'
              : 'New retailer wholesale registration is currently paused by the store owner.',
        };
      }
      const shopName = input.shopName.trim();
      const ownerName = input.ownerName.trim();
      const phone = input.phone.replace(/\D/g, '');
      const email = input.email.trim().toLowerCase();

      if (shopName.length < 2 || ownerName.length < 2) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'দোকানের নাম ও মালিকের নাম লিখুন।'
              : 'Please enter both shop name and owner name.',
        };
      }
      if (phone.length < 10) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'সঠিক ১০ সংখ্যার মোবাইল নম্বর দিন।'
              : 'Please enter a valid 10-digit mobile number.',
        };
      }

      const duplicate = retailers.find(
        (r) => r.phone.replace(/\D/g, '') === phone || (email && r.email.toLowerCase() === email)
      );
      if (duplicate) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'এই মোবাইল বা ইমেইল ইতিমধ্যেই নিবন্ধিত আছে। সরাসরি লগইন করুন।'
              : 'This mobile or email is already registered. Please use Retailer Login.',
        };
      }

      const now = new Date().toISOString();
      const newRetailer: RetailerAccount = {
        uid: `ret-${Date.now()}`,
        shopName,
        ownerName,
        phone,
        email: email || `${phone}@retailer.shajahanstore.in`,
        approved: false,
        dueBalance: 0,
        ledger: [],
        updatedAt: now,
      };

      await dbPutRetailer(newRetailer);
      setRetailers((prev) => [newRetailer, ...prev]);
      await queueForSync('retailers', newRetailer.uid, {
        uid: newRetailer.uid,
        shopName: newRetailer.shopName,
        ownerName: newRetailer.ownerName,
        phone: newRetailer.phone,
        approved: newRetailer.approved,
        dueBalance: newRetailer.dueBalance,
        updatedAt: newRetailer.updatedAt,
      });

      setStaffSession({
        role: 'retailer',
        displayName: newRetailer.shopName,
        email: newRetailer.email,
        isOwner: false,
        sessionEpoch,
        authMethod: 'retailer-account',
        retailerId: newRetailer.uid,
      });
      setActivePortalRole('retailer');
      appendLoginLog({
        actorName: newRetailer.shopName,
        identifier: newRetailer.phone,
        role: 'Retailer (Pending)',
        method: 'Retailer Portal',
        status: 'success',
        note: 'Registered — awaiting Owner approval',
      });
      notify(
        lang === 'bn'
          ? 'পাইকারি আবেদন জমা হয়েছে — মালিকের অনুমোদনের পর রেট দেখা যাবে।'
          : 'Retailer registration submitted — wholesale rates unlock after Owner approval.',
        'success'
      );
      return { ok: true, retailer: newRetailer };
    },
    [appendLoginLog, featureToggles.retailerRegistration, lang, notify, queueForSync, retailers, sessionEpoch]
  );

  const logoutPortal = useCallback(async () => {
    setStaffSession(null);
    try {
      if (auth.currentUser) {
        await signOutFirebase();
      }
    } catch {
      // ignore offline logout
    }
  }, []);

  const logoutAll = useCallback(async () => {
    setStaffSession(null);
    setCustomerSession(null);
    try {
      if (auth.currentUser) {
        await signOutFirebase();
      }
    } catch {
      // ignore offline logout
    }
    notify(lang === 'bn' ? 'সফলভাবে লগআউট হয়েছে' : 'Signed out successfully', 'warning');
  }, [lang, notify]);

  // Owner Control System Mutations (Owner-only)
  const saveStaffAccount: StoreContextValue['saveStaffAccount'] = useCallback(
    async (input) => {
      if (!staffSession?.isOwner) {
        return { ok: false, error: 'Owner access required.' };
      }
      const cleanName = input.name.trim();
      if (cleanName.length < 2) {
        return { ok: false, error: 'Please enter a valid staff name.' };
      }
      const now = new Date().toISOString();
      const permissions =
        input.permissions.length > 0 ? input.permissions : getDefaultPermissionsForRole(input.role);

      if (input.id) {
        const existing = staffAccounts.find((a) => a.id === input.id);
        if (!existing) return { ok: false, error: 'Staff account not found.' };
        let pinHash = existing.pinHash;
        if (input.pin && input.pin.trim()) {
          if (!validatePinFormat(input.pin)) {
            return { ok: false, error: 'PIN must be exactly 4 numeric digits.' };
          }
          const candidateHash = hashPin(input.pin);
          if (staffAccounts.some((a) => a.id !== existing.id && a.pinHash === candidateHash)) {
            return { ok: false, error: 'That 4-digit PIN is already assigned to another staff member.' };
          }
          pinHash = candidateHash;
        }
        const updated = staffAccounts.map((a) =>
          a.id === existing.id
            ? {
                ...a,
                name: cleanName,
                role: existing.isOwner ? 'admin' : input.role,
                permissions: existing.isOwner
                  ? (['pos', 'stock', 'orders', 'picker', 'delivery', 'reports'] as StaffPermission[])
                  : permissions,
                pinHash,
                enabled: existing.isOwner ? true : (input.enabled ?? a.enabled),
                updatedAt: now,
              }
            : a
        );
        setStaffAccounts(updated);
        await dbSetMeta('staff_accounts_v2', updated);
        notify(`Staff account "${cleanName}" updated`, 'success');
        return { ok: true };
      }

      // Create new staff account
      if (!input.pin || !validatePinFormat(input.pin)) {
        return { ok: false, error: 'Please set a valid 4-digit numeric PIN.' };
      }
      const pinHash = hashPin(input.pin);
      if (staffAccounts.some((a) => a.pinHash === pinHash)) {
        return { ok: false, error: 'That 4-digit PIN is already in use. Choose a unique PIN.' };
      }

      const created: StaffAccount = {
        id: `staff-${Date.now()}`,
        name: cleanName,
        role: input.role,
        pinHash,
        enabled: input.enabled ?? true,
        isOwner: false,
        permissions,
        createdAt: now,
        updatedAt: now,
      };
      const next = [...staffAccounts, created];
      setStaffAccounts(next);
      await dbSetMeta('staff_accounts_v2', next);
      notify(`Staff member "${cleanName}" created`, 'success');
      return { ok: true };
    },
    [notify, staffAccounts, staffSession?.isOwner]
  );

  const toggleStaffAccount = useCallback(
    async (staffId: string, enabled: boolean) => {
      if (!staffSession?.isOwner) return { ok: false, error: 'Owner access required.' };
      const target = staffAccounts.find((a) => a.id === staffId);
      if (!target) return { ok: false, error: 'Staff account not found.' };
      if (target.isOwner) return { ok: false, error: 'Owner account cannot be disabled.' };

      const updated = staffAccounts.map((a) =>
        a.id === staffId ? { ...a, enabled, updatedAt: new Date().toISOString() } : a
      );
      setStaffAccounts(updated);
      await dbSetMeta('staff_accounts_v2', updated);
      notify(
        `${target.name} ${enabled ? 'enabled' : 'disabled'}`,
        enabled ? 'success' : 'warning'
      );
      return { ok: true };
    },
    [notify, staffAccounts, staffSession?.isOwner]
  );

  const resetStaffPin = useCallback(
    async (staffId: string, newPin: string) => {
      if (!staffSession?.isOwner) return { ok: false, error: 'Owner access required.' };
      if (!validatePinFormat(newPin)) {
        return { ok: false, error: 'PIN must be exactly 4 numeric digits.' };
      }
      const target = staffAccounts.find((a) => a.id === staffId);
      if (!target) return { ok: false, error: 'Staff account not found.' };
      const nextHash = hashPin(newPin);
      if (staffAccounts.some((a) => a.id !== staffId && a.pinHash === nextHash)) {
        return { ok: false, error: 'That 4-digit PIN is already assigned to another staff member.' };
      }

      const updated = staffAccounts.map((a) =>
        a.id === staffId ? { ...a, pinHash: nextHash, updatedAt: new Date().toISOString() } : a
      );
      setStaffAccounts(updated);
      await dbSetMeta('staff_accounts_v2', updated);
      appendLoginLog({
        actorName: staffSession.displayName,
        identifier: target.name,
        role: 'Owner Admin',
        method: 'Security Control',
        status: 'success',
        note: `4-digit PIN updated for ${target.name}`,
      });
      notify(`4-digit PIN updated for ${target.name}`, 'success');
      return { ok: true };
    },
    [appendLoginLog, notify, staffAccounts, staffSession]
  );

  const deleteStaffAccount = useCallback(
    async (staffId: string) => {
      if (!staffSession?.isOwner) return { ok: false, error: 'Owner access required.' };
      const target = staffAccounts.find((a) => a.id === staffId);
      if (!target) return { ok: false, error: 'Staff account not found.' };
      if (target.isOwner) return { ok: false, error: 'Owner account cannot be deleted.' };

      const updated = staffAccounts.filter((a) => a.id !== staffId);
      setStaffAccounts(updated);
      await dbSetMeta('staff_accounts_v2', updated);
      notify(`Removed staff account "${target.name}"`, 'warning');
      return { ok: true };
    },
    [notify, staffAccounts, staffSession?.isOwner]
  );

  const updateFeatureToggles = useCallback(
    async (updates: Partial<StoreFeatureToggles>) => {
      if (!staffSession?.isOwner) return;
      setFeatureToggles((prev) => {
        const next = { ...prev, ...updates };
        dbSetMeta('feature_toggles_v1', next).catch(() => {});
        return next;
      });
      notify(
        lang === 'bn' ? 'স্টোর ফিচার সেটিংস আপডেট হয়েছে' : 'Store feature settings updated',
        'success'
      );
    },
    [lang, notify, staffSession?.isOwner]
  );

  const forceLogoutStaffSessions = useCallback(async () => {
    if (!staffSession?.isOwner) return;
    const nextEpoch = sessionEpoch + 1;
    setSessionEpoch(nextEpoch);
    await dbSetMeta('session_epoch_v1', nextEpoch);
    try {
      localStorage.setItem(SESSION_EPOCH_KEY, String(nextEpoch));
    } catch {
      // ignore
    }
    setStaffSession((prev) => (prev ? { ...prev, sessionEpoch: nextEpoch } : prev));
    appendLoginLog({
      actorName: staffSession.displayName,
      identifier: STORE_INFO.ownerEmail,
      role: 'Owner Admin',
      method: 'Security Control',
      status: 'success',
      note: `Forced logout of all non-owner staff sessions (Epoch #${nextEpoch})`,
    });
    notify(
      lang === 'bn'
        ? `সকল স্টাফ সেশন ফোর্স লগআউট করা হয়েছে (সেশন #${nextEpoch})`
        : `All non-owner staff sessions revoked (Epoch #${nextEpoch})`,
      'warning'
    );
  }, [appendLoginLog, lang, notify, sessionEpoch, staffSession]);

  const clearLoginLogs = useCallback(async () => {
    if (!staffSession?.isOwner) return;
    setLoginLogs([]);
    await dbSetMeta('login_logs_v1', []);
    notify('Login activity logs cleared', 'warning');
  }, [notify, staffSession?.isOwner]);

  // ============================================================================
  // UDHAR KHATA & STORE TOOLS (Offline IndexedDB + localStorage + Firebase Sync)
  // ============================================================================

  const persistUdharAccounts = useCallback(async (next: UdharCustomer[]) => {
    setUdharAccounts(next);
    try {
      localStorage.setItem(UDHAR_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
    await dbSetMeta('udhar_accounts_v1', next);
  }, []);

  const addUdharCustomer = useCallback(
    async (input: { name: string; phone: string; village: string; openingDue: number }) => {
      const name = input.name.trim();
      const phone = input.phone.replace(/\D/g, '');
      const village = input.village.trim();
      const openingDue = Math.max(0, Number(input.openingDue) || 0);

      if (name.length < 2) {
        return {
          ok: false,
          error: lang === 'bn' ? 'ক্রেতার নাম লিখুন।' : 'Please enter customer name.',
        };
      }
      if (phone.length < 10) {
        return {
          ok: false,
          error:
            lang === 'bn'
              ? 'সঠিক ১০ সংখ্যার মোবাইল নম্বর লিখুন।'
              : 'Please enter a valid 10-digit mobile number.',
        };
      }

      const now = new Date().toISOString();
      const todayKey = toIstDateKey(now);
      const id = `udh-${Date.now()}`;
      const customer: UdharCustomer = {
        id,
        name,
        phone: phone.slice(-10),
        village,
        openingDue,
        currentDue: openingDue,
        transactions:
          openingDue > 0
            ? [
                {
                  id: `utx-${Date.now()}`,
                  type: 'DUE',
                  amount: openingDue,
                  date: todayKey,
                  note: lang === 'bn' ? 'প্রারম্ভিক বাকি (Opening Due)' : 'Opening Due',
                  createdAt: now,
                },
              ]
            : [],
        createdAt: now,
        updatedAt: now,
      };

      const next = [customer, ...udharAccounts];
      await persistUdharAccounts(next);
      await queueForSync('udharAccounts', customer.id, {
        id: customer.id,
        name: customer.name.slice(0, 120),
        phone: customer.phone.slice(0, 20),
        village: customer.village.slice(0, 180),
        openingDue: customer.openingDue,
        currentDue: customer.currentDue,
        transactionCount: customer.transactions.length,
        createdAt: customer.createdAt,
        updatedAt: customer.updatedAt,
      });

      notify(
        lang === 'bn'
          ? `${customer.name} বাকি খাতায় যুক্ত হয়েছে`
          : `${customer.name} added to Udhar Khata`,
        'success'
      );
      return { ok: true, customer };
    },
    [lang, notify, persistUdharAccounts, queueForSync, udharAccounts]
  );

  const recordUdharTransaction = useCallback(
    async (
      customerId: string,
      input: {
        type: UdharTransactionType;
        amount: number;
        date: string;
        paymentMode?: UdharPaymentMode;
        note: string;
      }
    ) => {
      const amount = Math.max(0, Number(input.amount) || 0);
      if (amount <= 0) {
        return {
          ok: false,
          error: lang === 'bn' ? 'সঠিক টাকার পরিমাণ লিখুন।' : 'Enter an amount greater than 0.',
        };
      }

      const existing = udharAccounts.find((c) => c.id === customerId);
      if (!existing) {
        return { ok: false, error: 'Customer not found.' };
      }

      const now = new Date().toISOString();
      const tx = {
        id: `utx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        type: input.type,
        amount: Number(amount.toFixed(2)),
        date: input.date || toIstDateKey(now),
        paymentMode: input.type === 'PAYMENT' ? input.paymentMode || 'CASH' : undefined,
        note:
          input.note.trim() ||
          (input.type === 'DUE'
            ? lang === 'bn'
              ? 'দোকান থেকে বাকি'
              : 'Grocery credit due'
            : lang === 'bn'
              ? 'বাকি পরিশোধ'
              : 'Due payment received'),
        createdAt: now,
      };

      const updatedCustomer = applyUdharTransaction(existing, tx);
      const next = udharAccounts.map((c) => (c.id === customerId ? updatedCustomer : c));
      await persistUdharAccounts(next);
      await queueForSync('udharAccounts', updatedCustomer.id, {
        id: updatedCustomer.id,
        name: updatedCustomer.name.slice(0, 120),
        phone: updatedCustomer.phone.slice(0, 20),
        village: updatedCustomer.village.slice(0, 180),
        openingDue: updatedCustomer.openingDue,
        currentDue: updatedCustomer.currentDue,
        transactionCount: updatedCustomer.transactions.length,
        createdAt: updatedCustomer.createdAt,
        updatedAt: updatedCustomer.updatedAt,
      });

      notify(
        input.type === 'DUE'
          ? lang === 'bn'
            ? `₹${amount} বাকি যোগ হয়েছে`
            : `Added ₹${amount} due`
          : lang === 'bn'
            ? `₹${amount} জমা নেওয়া হয়েছে`
            : `Recorded ₹${amount} payment`,
        'success'
      );
      return { ok: true };
    },
    [lang, notify, persistUdharAccounts, queueForSync, udharAccounts]
  );

  const deleteUdharCustomer = useCallback(
    async (customerId: string) => {
      const next = udharAccounts.filter((c) => c.id !== customerId);
      await persistUdharAccounts(next);
      notify(lang === 'bn' ? 'বাকি খাতার ক্রেতা মুছে ফেলা হয়েছে' : 'Udhar customer removed', 'warning');
    },
    [lang, notify, persistUdharAccounts, udharAccounts]
  );

  const persistStoreReminders = useCallback(async (next: StoreReminder[]) => {
    setStoreReminders(next);
    try {
      localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    await dbSetMeta('store_reminders_v1', next);
  }, []);

  const saveStoreReminder = useCallback(
    async (input: {
      id?: string;
      title: string;
      date: string;
      category: StoreReminderCategory;
      amount?: number;
      note?: string;
      completed?: boolean;
    }) => {
      const title = input.title.trim();
      if (!title) return;
      const now = new Date().toISOString();
      const id = input.id || `rem-${Date.now()}`;
      const existing = storeReminders.find((r) => r.id === id);
      const reminder: StoreReminder = {
        id,
        title: title.slice(0, 160),
        date: input.date || toIstDateKey(now),
        category: input.category,
        amount:
          input.amount !== undefined && Number(input.amount) > 0
            ? Number(Number(input.amount).toFixed(2))
            : undefined,
        note: (input.note || '').trim().slice(0, 300) || undefined,
        completed: input.completed ?? existing?.completed ?? false,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      const next = existing
        ? storeReminders.map((r) => (r.id === id ? reminder : r))
        : [reminder, ...storeReminders];
      await persistStoreReminders(next);
      const syncPayload: Record<string, unknown> = {
        id: reminder.id,
        title: reminder.title,
        date: reminder.date,
        category: reminder.category,
        completed: reminder.completed,
        createdAt: reminder.createdAt,
        updatedAt: reminder.updatedAt,
      };
      if (reminder.amount !== undefined) syncPayload.amount = reminder.amount;
      if (reminder.note !== undefined) syncPayload.note = reminder.note;
      await queueForSync('storeReminders', reminder.id, syncPayload);
      notify(lang === 'bn' ? 'ক্যালেন্ডার রিমাইন্ডার সংরক্ষিত হয়েছে' : 'Calendar reminder saved', 'success');
    },
    [lang, notify, persistStoreReminders, queueForSync, storeReminders]
  );

  const toggleStoreReminder = useCallback(
    async (reminderId: string) => {
      const now = new Date().toISOString();
      let updated: StoreReminder | null = null;
      const next = storeReminders.map((r) => {
        if (r.id !== reminderId) return r;
        updated = { ...r, completed: !r.completed, updatedAt: now };
        return updated;
      });
      await persistStoreReminders(next);
      if (updated) {
        const rem: StoreReminder = updated;
        const syncPayload: Record<string, unknown> = {
          id: rem.id,
          title: rem.title,
          date: rem.date,
          category: rem.category,
          completed: rem.completed,
          createdAt: rem.createdAt,
          updatedAt: rem.updatedAt,
        };
        if (rem.amount !== undefined) syncPayload.amount = rem.amount;
        if (rem.note !== undefined) syncPayload.note = rem.note;
        await queueForSync('storeReminders', rem.id, syncPayload);
      }
    },
    [persistStoreReminders, queueForSync, storeReminders]
  );

  const deleteStoreReminder = useCallback(
    async (reminderId: string) => {
      const next = storeReminders.filter((r) => r.id !== reminderId);
      await persistStoreReminders(next);
      notify(lang === 'bn' ? 'রিমাইন্ডার মুছে ফেলা হয়েছে' : 'Reminder deleted', 'warning');
    },
    [lang, notify, persistStoreReminders, storeReminders]
  );

  const persistStoreNotes = useCallback(async (next: StoreNote[]) => {
    setStoreNotes(next);
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    await dbSetMeta('store_notes_v1', next);
  }, []);

  const saveStoreNote = useCallback(
    async (input: {
      id?: string;
      title: string;
      content: string;
      checklist: StoreNoteChecklistItem[];
      pinned?: boolean;
    }) => {
      const title = input.title.trim();
      if (!title) return;
      const now = new Date().toISOString();
      const id = input.id || `note-${Date.now()}`;
      const existing = storeNotes.find((n) => n.id === id);
      const note: StoreNote = {
        id,
        title: title.slice(0, 160),
        content: input.content.trim().slice(0, 1200),
        checklist: input.checklist,
        pinned: input.pinned ?? existing?.pinned ?? false,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      const next = existing
        ? storeNotes.map((n) => (n.id === id ? note : n))
        : [note, ...storeNotes];
      await persistStoreNotes(next);
      await queueForSync('storeNotes', note.id, {
        id: note.id,
        title: note.title,
        content: note.content,
        pinned: note.pinned,
        checklistCount: note.checklist.length,
        createdAt: note.createdAt,
        updatedAt: note.updatedAt,
      });
      notify(lang === 'bn' ? 'দোকানের নোট সংরক্ষিত হয়েছে' : 'Shop note saved', 'success');
    },
    [lang, notify, persistStoreNotes, queueForSync, storeNotes]
  );

  const togglePinStoreNote = useCallback(
    async (noteId: string) => {
      const now = new Date().toISOString();
      let updated: StoreNote | null = null;
      const next = storeNotes.map((n) => {
        if (n.id !== noteId) return n;
        updated = { ...n, pinned: !n.pinned, updatedAt: now };
        return updated;
      });
      await persistStoreNotes(next);
      if (updated) {
        const note: StoreNote = updated;
        await queueForSync('storeNotes', note.id, {
          id: note.id,
          title: note.title,
          content: note.content,
          pinned: note.pinned,
          checklistCount: note.checklist.length,
          createdAt: note.createdAt,
          updatedAt: note.updatedAt,
        });
      }
    },
    [persistStoreNotes, queueForSync, storeNotes]
  );

  const toggleNoteChecklistItem = useCallback(
    async (noteId: string, itemId: string) => {
      const now = new Date().toISOString();
      const next = storeNotes.map((n) => {
        if (n.id !== noteId) return n;
        return {
          ...n,
          checklist: n.checklist.map((item) =>
            item.id === itemId ? { ...item, done: !item.done } : item
          ),
          updatedAt: now,
        };
      });
      await persistStoreNotes(next);
    },
    [persistStoreNotes, storeNotes]
  );

  const deleteStoreNote = useCallback(
    async (noteId: string) => {
      const next = storeNotes.filter((n) => n.id !== noteId);
      await persistStoreNotes(next);
      notify(lang === 'bn' ? 'নোট মুছে ফেলা হয়েছে' : 'Note deleted', 'warning');
    },
    [lang, notify, persistStoreNotes, storeNotes]
  );

  const sendProductToPosBill = useCallback(
    (productId: string) => {
      setPendingPosProductId(productId);
      setActivePortalRole('pos');
      setPage('portal');
    },
    []
  );

  const clearPendingPosProduct = useCallback(() => {
    setPendingPosProductId(null);
  }, []);

  const value: StoreContextValue = {
    lang,
    setLang,
    page,
    setPage,
    selectedProductId,
    setSelectedProductId,
    cartOpen,
    setCartOpen,
    drawerOpen,
    setDrawerOpen,
    loginInitialTab,
    openLoginPage,
    isOnline,
    isSyncing,
    pendingSyncCount: syncQueue.length,
    lastSyncedAt,
    syncNow,
    firebaseConfigured,
    isOwnerFirebaseAuthed,
    isRealtimeOrdersConnected,
    realtimeOrdersError,
    isRealtimeInventoryConnected,
    inventoryLastCheckedAt,
    refreshFirebaseConfigState,
    toggleLocalDemoMode,
    unreadOrderCount,
    unreadOrderIds,
    markOrdersAsSeen,
    openPortalRole,
    openOperationsDashboard,
    openGoogleDrive,
    openGoogleSheets,
    openGmail,
    openGoogleTasks,
    openGoogleForms,
    openGoogleDocs,
    requestedAdminTab,
    clearRequestedAdminTab,
    pickerDutyOn,
    deliveryDutyOn,
    setPickerDutyOn,
    setDeliveryDutyOn,
    riderLocations,
    updateRiderLiveLocation,
    setStaffMemberDuty,
    settleRiderCodCash,
    pickerAssignedCount,
    deliveryActiveCount,
    pendingOrdersCount,
    isHighPendingAlert: highPendingEval.isHighPending,
    isHighPendingAlarmMuted,
    isHighPendingAlarmSoundActive: highPendingEval.playSound,
    isHighPendingSoundPausedByDuty: highPendingEval.pausedByDutyOff,
    muteHighPendingAlarm,
    unmuteHighPendingAlarm,
    activeOrderAlert,
    dismissOrderAlert,
    viewOrderFromAlert,
    notificationPermission,
    enableBrowserNotifications,
    isHydrated,
    products,
    adboardBanners,
    orders,
    posBills,
    stockMovements,
    suppliers,
    purchases,
    expenses,
    retailers,
    cart,
    cartCount,
    cartSubtotal,
    cartSavings,
    addToCart,
    setCartQuantity,
    removeFromCart,
    clearCart,
    placeOnlineOrder,
    createPosBill,
    adjustProductStock,
    saveProduct,
    deleteProduct,
    clearSampleProducts,
    saveAdboardBanner,
    toggleAdboardBanner,
    deleteAdboardBanner,
    reorderAdboardBanner,
    updateOrderStatus,
    addSupplier,
    recordPurchase,
    addExpense,
    toggleRetailerApproval,
    recordRetailerPayment,
    firebaseUser,
    staffSession,
    customerSession,
    activePortalRole,
    setActivePortalRole,
    loginWithGoogleOwner,
    loginWithEmailPassword,
    loginWithStaffPin,
    loginCustomer,
    registerCustomer,
    updateCustomerProfile,
    logoutCustomer,
    loginRetailerAccount,
    registerRetailer,
    logoutPortal,
    logoutAll,
    staffAccounts,
    featureToggles,
    loginLogs,
    sessionEpoch,
    saveStaffAccount,
    toggleStaffAccount,
    resetStaffPin,
    deleteStaffAccount,
    updateFeatureToggles,
    deliverySettings,
    updateDeliverySettings,
    resetDeliverySettings,
    lowStockSettings,
    updateLowStockSettings,
    applyGlobalThresholdToAllProducts,
    forceLogoutStaffSessions,
    clearLoginLogs,
    udharAccounts,
    addUdharCustomer,
    recordUdharTransaction,
    deleteUdharCustomer,
    storeReminders,
    saveStoreReminder,
    toggleStoreReminder,
    deleteStoreReminder,
    storeNotes,
    saveStoreNote,
    togglePinStoreNote,
    toggleNoteChecklistItem,
    deleteStoreNote,
    pendingPosProductId,
    sendProductToPosBill,
    clearPendingPosProduct,
    topUpGames,
    topUpOrders,
    localTopUpOrderIds,
    saveTopUpGame,
    deleteTopUpGame,
    submitTopUpOrder,
    updateTopUpOrderStatus,
    commissionRules,
    commissionEntries,
    commissionPayouts,
    commissionPayoutRequests,
    commissionMembers,
    updateCommissionRules,
    settleMemberCommission,
    requestCommissionPayout,
    dismissPayoutRequest,
    productCategories,
    saveProductCategory,
    toggleProductCategoryEnabled,
    reorderProductCategory,
    deleteProductCategory,
    documentServices,
    documentApplications,
    localDocumentAppIds,
    saveDocumentService,
    deleteDocumentService,
    toggleDocumentServiceEnabled,
    submitDocumentApplication,
    reuploadApplicationDocuments,
    updateDocumentApplication,
    requestDocumentLiveOtp,
    submitDocumentLiveOtp,
    clearDocumentLiveOtp,
    saveDocumentFileBlob,
    loadDocumentFileBlob,
    trainBookings,
    localTrainBookingCodes,
    submitTrainBooking,
    updateTrainBooking,
    bankingTransactions,
    localBankingTxCodes,
    bankingLedgerConfig,
    submitCustomerBankingRequest,
    logWalkinBankingTransaction,
    updateBankingTransaction,
    saveBankingLedgerConfig,
    toasts,
    notify,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
