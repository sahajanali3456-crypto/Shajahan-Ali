export type Lang = 'bn' | 'en';

export type StorefrontPage =
  | 'home'
  | 'products'
  | 'offers'
  | 'topup'
  | 'documents'
  | 'train-tickets'
  | 'mini-banking'
  | 'checkout'
  | 'contact'
  | 'account'
  | 'login'
  | 'portal';

export type PortalRole = 'admin' | 'pos' | 'stock' | 'picker' | 'delivery' | 'retailer';

export type StaffPermission = 'pos' | 'stock' | 'orders' | 'picker' | 'delivery' | 'reports';

export type LoginTab = 'customer' | 'retailer' | 'staff';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Packing'
  | 'Ready'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export const ORDER_STAGES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Packing',
  'Ready',
  'Out for Delivery',
  'Delivered',
];

export type FulfillmentType = 'delivery' | 'pickup';
export type PaymentMethod = 'COD' | 'UPI';
export type PosPaymentMethod = 'CASH' | 'UPI' | 'CASH_UPI' | 'DUE';

export interface Product {
  id: string;
  sku: string;
  nameEn: string;
  nameBn: string;
  brand: string;
  category: string;
  unit: string;
  mrp: number;
  salePrice: number;
  purchaseCost: number;
  wholesalePrice: number;
  wholesaleMoq: number;
  stock: number;
  lowStockThreshold: number;
  batchNo: string;
  expiryDate: string; // YYYY-MM-DD
  isFlashSale: boolean;
  isPopular: boolean;
  isSample: boolean;
  imageUrl: string;
  descriptionEn: string;
  descriptionBn: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  nameEn: string;
  nameBn: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  purchaseCost: number;
  picked?: boolean;
  unavailable?: boolean;
}

export interface Order {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  address: string;
  fulfillmentType: FulfillmentType;
  paymentMethod: PaymentMethod;
  paymentStatus: 'Pending' | 'Paid';
  status: OrderStatus;
  orderType: 'retail' | 'wholesale';
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number;
  discount: number;
  riderTip?: number;
  total: number;
  notes: string;
  assignedPicker: string;
  assignedDelivery: string;
  referralCode?: string;
  ownerUid?: string;
  createdAt: string;
  updatedAt: string;
  synced?: boolean;
}


export interface PosBillItem {
  productId: string;
  nameEn: string;
  nameBn: string;
  unit: string;
  quantity: number;
  mrp: number;
  unitPrice: number;
  purchaseCost: number;
}

export interface PosBill {
  billId: string;
  billNo: string;
  cashierName: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: PosPaymentMethod;
  cashAmount?: number;
  upiAmount?: number;
  items: PosBillItem[];
  subtotal: number;
  discount: number;
  total: number;
  costTotal: number;
  createdAt: string;
  synced: boolean;
}

export type StockActionType = 'SELL' | 'ADD' | 'DAMAGE' | 'POS' | 'ORDER';

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  action: StockActionType;
  quantity: number;
  previousStock: number;
  newStock: number;
  actor: string;
  note: string;
  createdAt: string;
  synced?: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  category: string;
  address: string;
  balanceDue: number;
}

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  supplierName: string;
  productId: string;
  productName: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  batchNo: string;
  expiryDate: string;
  date: string;
}

export interface ExpenseEntry {
  id: string;
  category: string;
  title: string;
  amount: number;
  date: string;
  createdAt: string;
  synced?: boolean;
}

export interface RetailerLedgerEntry {
  id: string;
  date: string;
  description: string;
  debit: number;
  credit: number;
}

export interface RetailerAccount {
  uid: string;
  shopName: string;
  ownerName: string;
  phone: string;
  email: string;
  approved: boolean;
  dueBalance: number;
  ledger: RetailerLedgerEntry[];
  updatedAt: string;
}

export type AdboardActionType = 'offers' | 'products' | 'whatsapp';

export interface AdboardBanner {
  id: string;
  badgeBn: string;
  badgeEn: string;
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  subtitleEn: string;
  imageUrl: string;
  ctaLabelBn?: string;
  ctaLabelEn?: string;
  actionType: AdboardActionType;
  active: boolean;
  priority: number;
  updatedAt: string;
}

export interface SyncQueueItem {
  id: string;
  collectionName:
    | 'products'
    | 'orders'
    | 'posBills'
    | 'stockMovements'
    | 'expenses'
    | 'retailers'
    | 'adboardBanners'
    | 'udharAccounts'
    | 'storeReminders'
    | 'storeNotes'
    | 'dutyStatus'
    | 'storeSettings'
    | 'riderLocations'
    | 'topUpGames'
    | 'topUpOrders'
    | 'commissionEntries'
    | 'commissionPayouts'
    | 'commissionPayoutRequests'
    | 'documentServices'
    | 'documentApplications'
    | 'trainBookings'
    | 'bankingTransactions'
    | 'productCategories';
  docId: string;
  payload: Record<string, unknown>;
  operation?: 'create' | 'write';
  createdAt: string;
}

export interface StaffSession {
  role: PortalRole;
  displayName: string;
  email?: string;
  uid?: string;
  staffId?: string;
  isOwner?: boolean;
  permissions?: StaffPermission[];
  sessionEpoch?: number;
  authMethod: 'firebase-google' | 'firebase-email' | 'staff-pin' | 'retailer-account';
  retailerId?: string;
}

export interface StaffAccount {
  id: string;
  name: string;
  phone?: string;
  role: Exclude<PortalRole, 'retailer'>;
  pinHash: string;
  enabled: boolean;
  isOwner?: boolean;
  permissions: StaffPermission[];
  createdAt: string;
  updatedAt: string;
}

export interface StoreFeatureToggles {
  homeDelivery: boolean;
  onlineUpiPayment: boolean;
  cashOnDelivery: boolean;
  guestCheckout: boolean;
  retailerRegistration: boolean;
  showSampleProducts: boolean;
}

export interface LoginActivityLog {
  id: string;
  actorName: string;
  identifier: string;
  role: string;
  method: 'Google (Owner)' | 'Email / Password' | 'Staff PIN' | 'Customer Account' | 'Retailer Portal' | 'Security Control';
  status: 'success' | 'failed' | 'blocked';
  note?: string;
  timestamp: string;
}

export interface CustomerAccount {
  id: string;
  name: string;
  phone: string;
  email: string;
  address?: string;
  village?: string;
  landmark?: string;
  fullAddress?: string;
  createdAt: string;
}

export interface CustomerSession {
  id: string;
  name: string;
  phone: string;
  email: string;
  village?: string;
  landmark?: string;
  fullAddress?: string;
  loggedInAt: string;
}

export type UdharTransactionType = 'DUE' | 'PAYMENT';
export type UdharPaymentMode = 'CASH' | 'UPI';

export interface UdharTransaction {
  id: string;
  type: UdharTransactionType;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMode?: UdharPaymentMode;
  note: string;
  createdAt: string;
}

export interface UdharCustomer {
  id: string;
  name: string;
  phone: string;
  village: string;
  openingDue: number;
  currentDue: number;
  transactions: UdharTransaction[];
  createdAt: string;
  updatedAt: string;
}

export type StoreReminderCategory = 'supplier' | 'expiry' | 'custom';

export interface StoreReminder {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: StoreReminderCategory;
  amount?: number;
  note?: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoreNoteChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface StoreNote {
  id: string;
  title: string;
  content: string;
  checklist: StoreNoteChecklistItem[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DutyStatusState {
  id: string;
  pickerActive: boolean;
  deliveryActive: boolean;
  updatedBy?: string;
  updatedAt: string;
}

export interface DeliverySettings {
  id: string;
  deliveryRadiusKm: number;
  estimatedDeliveryTimeEn: string;
  estimatedDeliveryTimeBn: string;
  storeLat: number;
  storeLng: number;
  updatedBy?: string;
  updatedAt: string;
}

export type LowStockThresholdMode = 'global' | 'per_product';

export interface LowStockAlertSettings {
  id: string;
  mode: LowStockThresholdMode;
  globalThreshold: number;
  updatedBy?: string;
  updatedAt: string;
}

export interface RiderLiveLocation {
  id: string;
  staffName: string;
  phone: string;
  role: 'picker' | 'delivery';
  dutyOn: boolean;
  lat: number | null;
  lng: number | null;
  accuracyMeters?: number;
  lastUpdated: string;
  codSettledAmount: number;
  codSettledDate: string; // YYYY-MM-DD (IST)
  updatedAt: string;
}

export type TopUpInputMode = 'player_uid' | 'redeem_contact' | 'mobile_recharge';

export type TopUpOrderStatus =
  | 'Pending Verification'
  | 'Processing'
  | 'Completed'
  | 'Rejected';

export interface TopUpPack {
  id: string;
  nameEn: string;
  nameBn: string;
  price: number;
  costPrice: number;
  enabled: boolean;
  popular?: boolean;
}

export interface TopUpGame {
  id: string;
  nameEn: string;
  nameBn: string;
  currencyLabelEn: string;
  currencyLabelBn: string;
  subtitleEn: string;
  subtitleBn: string;
  inputMode: TopUpInputMode;
  imageUrl: string;
  enabled: boolean;
  priority: number;
  packs: TopUpPack[];
  updatedAt: string;
}

export interface TopUpOrder {
  id: string;
  orderCode: string;
  gameId: string;
  gameNameEn: string;
  gameNameBn: string;
  packId: string;
  packNameEn: string;
  packNameBn: string;
  inputMode: TopUpInputMode;
  targetId: string;
  inGameName?: string;
  customerName: string;
  customerPhone: string;
  amount: number;
  costPrice: number;
  profit: number;
  paymentMethod: 'UPI';
  utrNumber: string;
  status: TopUpOrderStatus;
  redeemCode?: string;
  deliveryNote?: string;
  referralCode?: string;
  ownerUid?: string;
  verifiedBy?: string;
  createdAt: string;
  updatedAt: string;
  synced?: boolean;
}

export type CommissionMemberRole = 'delivery' | 'picker' | 'retailer' | 'customer';

export type DeliveryCommissionMode = 'fixed' | 'percentage';

export type CommissionTriggerType =
  | 'delivery_order'
  | 'picker_order'
  | 'retailer_grocery_referral'
  | 'retailer_topup_referral'
  | 'customer_referral';

export type CommissionEntryStatus = 'Pending' | 'Paid';

export type CommissionPayoutMode = 'CASH' | 'UPI';

export type CommissionPayoutRequestStatus = 'Pending' | 'Paid' | 'Dismissed';

export interface CommissionRules {
  id: string;
  deliveryMode: DeliveryCommissionMode;
  deliveryFixedAmount: number;
  deliveryPercent: number;
  deliveryBonusEnabled: boolean;
  deliveryBonusMinOrder: number;
  deliveryBonusAmount: number;
  pickerEnabled: boolean;
  pickerFixedAmount: number;
  retailerGroceryPercent: number;
  retailerTopUpPercent: number;
  customerReferralEnabled: boolean;
  customerReferralAmount: number;
  customerReferralMinOrder: number;
  updatedBy?: string;
  updatedAt: string;
}

export interface CommissionEntry {
  id: string;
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
  status: CommissionEntryStatus;
  payoutId?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
  synced?: boolean;
}

export interface CommissionPayout {
  id: string;
  receiptNo: string;
  beneficiaryId: string;
  beneficiaryName: string;
  beneficiaryRole: CommissionMemberRole;
  beneficiaryPhone?: string;
  beneficiaryUid?: string;
  amount: number;
  paymentMode: CommissionPayoutMode;
  entryCount: number;
  expenseId?: string;
  note?: string;
  settledBy?: string;
  createdAt: string;
  synced?: boolean;
}

export interface CommissionPayoutRequest {
  id: string;
  beneficiaryId: string;
  beneficiaryName: string;
  beneficiaryRole: CommissionMemberRole;
  beneficiaryPhone?: string;
  beneficiaryUid?: string;
  amount: number;
  preferredMode: CommissionPayoutMode;
  note?: string;
  status: CommissionPayoutRequestStatus;
  payoutId?: string;
  createdAt: string;
  updatedAt: string;
  synced?: boolean;
}

export interface MemberCommissionSummary {
  memberId: string;
  memberName: string;
  memberRole: CommissionMemberRole;
  memberPhone?: string;
  referralCode: string;
  totalEarned: number;
  paidAmount: number;
  pendingBalance: number;
  pendingEntriesCount: number;
  totalEntriesCount: number;
  openRequest?: CommissionPayoutRequest;
}

export type DocumentServiceCategory =
  | 'identity'
  | 'certificate'
  | 'welfare'
  | 'travel_license'
  | 'education_business';

export type DocumentPaymentOption = 'UPI_PREPAID' | 'PAY_AT_SHOP';

export type DocumentPaymentMode = 'UPI' | 'CASH';

export type DocumentPaymentStatus = 'Pending' | 'Paid';

export type DocumentApplicationStatus =
  | 'Submitted'
  | 'Docs Verified'
  | 'Waiting for Customer OTP'
  | 'Applied Online'
  | 'Ready for Pickup'
  | 'Completed'
  | 'Action Needed';

export type MobileVerificationMethod = 'firebase_phone' | 'instant_otp';

export type LiveOtpStatus = 'Idle' | 'Requested' | 'Submitted' | 'Cleared';

export const DOCUMENT_PROGRESS_STAGES: DocumentApplicationStatus[] = [
  'Submitted',
  'Docs Verified',
  'Applied Online',
  'Ready for Pickup',
  'Completed',
];

export interface DocumentAttachment {
  id: string;
  label: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  dataUrl?: string;
}

export interface DocumentService {
  id: string;
  category: DocumentServiceCategory;
  nameEn: string;
  nameBn: string;
  subtitleEn: string;
  subtitleBn: string;
  fee: number;
  processingTimeEn: string;
  processingTimeBn: string;
  requiredDocsEn: string[];
  requiredDocsBn: string[];
  enabled: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface DocumentApplication {
  id: string;
  applicationCode: string;
  serviceId: string;
  serviceNameEn: string;
  serviceNameBn: string;
  applicantName: string;
  parentName: string;
  dob: string;
  mobile: string;
  mobileVerified: boolean;
  mobileVerifiedAt?: string;
  mobileVerificationMethod?: MobileVerificationMethod;
  address: string;
  notes?: string;
  fee: number;
  paymentOption: DocumentPaymentOption;
  paymentMode: DocumentPaymentMode;
  paymentStatus: DocumentPaymentStatus;
  utrNumber?: string;
  status: DocumentApplicationStatus;
  liveOtpStatus?: LiveOtpStatus;
  liveOtpCode?: string;
  liveOtpRequestedAt?: string;
  liveOtpSubmittedAt?: string;
  liveOtpPurpose?: string;
  govtRefNumber?: string;
  ownerNote?: string;
  attachments: DocumentAttachment[];
  finalDocument?: DocumentAttachment;
  ownerUid?: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
  synced?: boolean;
}

// ==========================================
// Unified 4-in-1 Travel & Ticket Booking Hub
// (Train • Bus • Flight • Movie)
// ==========================================

export type TicketBookingType = 'train' | 'bus' | 'flight' | 'movie';

export type TrainTravelClass = 'SL' | '3A' | '2A' | '1A' | 'CC' | '2S';

export type TrainQuota = 'General' | 'Tatkal' | 'Ladies' | 'Senior Citizen';

export type TrainPassengerGender = 'Male' | 'Female' | 'Other';

export type TrainBerthPreference =
  | 'Lower'
  | 'Middle'
  | 'Upper'
  | 'Side Lower'
  | 'No Preference';

export type BusType = 'AC Sleeper' | 'AC Seater' | 'Non-AC Seater' | 'Volvo / Multi-Axle';

export type BusDepartureSlot = 'Morning' | 'Afternoon' | 'Evening' | 'Night';

export type BusSeatPreference = 'Window' | 'Lower Berth' | 'Any';

export type FlightTripType = 'One Way' | 'Round Trip';

export type FlightCabinClass = 'Economy' | 'Premium Economy' | 'Business';

export type FlightPassengerCategory = 'Adult' | 'Child' | 'Infant';

export type MovieSeatCategory = 'Silver' | 'Gold' | 'Platinum / Recliner';

export type MovieSeatPreference = 'Back Row' | 'Middle' | 'Front' | 'Corner';

export type TrainBookingStatus =
  | 'Requested'
  | 'Booking in Progress'
  | 'Confirmed'
  | 'Waitlisted'
  | 'Cancelled';

export interface TrainPassenger {
  id: string;
  fullName: string;
  age: number;
  gender: TrainPassengerGender;
  berthPreference: TrainBerthPreference;
  passengerCategory?: FlightPassengerCategory; // Flight: Adult / Child / Infant
  seatOrMealPreference?: string; // Bus seat pref or Flight meal/seat pref
}

export interface TrainBooking {
  id: string;
  bookingCode: string; // TRN-1001, BUS-1001, FLT-1001, MOV-1001
  bookingType?: TicketBookingType; // defaults to 'train' for backwards compatibility
  fromStation: string; // Train station / Bus from city / Flight from airport / Movie title
  toStation: string; // Train station / Bus to city / Flight to airport / Cinema hall
  journeyDate: string; // YYYY-MM-DD (Departure or Show Date)
  preferredTrain?: string; // Preferred Train / Bus Operator / Airline
  travelClass: TrainTravelClass;
  quota: TrainQuota;
  // Bus specific
  busType?: BusType;
  preferredDepartureSlot?: BusDepartureSlot;
  boardingPoint?: string;
  droppingPoint?: string;
  // Flight specific
  tripType?: FlightTripType;
  returnDate?: string; // YYYY-MM-DD when Round Trip
  cabinClass?: FlightCabinClass;
  preferredAirline?: string;
  contactEmail?: string;
  // Movie specific
  movieName?: string;
  cinemaHall?: string;
  showTime?: string;
  seatCategory?: MovieSeatCategory;
  ticketCount?: number; // 1–10
  seatPreference?: MovieSeatPreference;
  // Owner booking allocation info (Coach/Seat, Bus Seat, Flight No, Cinema Screen/Seats)
  seatOrScreenInfo?: string;
  passengers: TrainPassenger[];
  contactMobile: string;
  customerName?: string;
  paymentOption: DocumentPaymentOption; // 'UPI_PREPAID' | 'PAY_AT_SHOP'
  paymentMode: DocumentPaymentMode; // 'UPI' | 'CASH'
  paymentStatus: DocumentPaymentStatus; // 'Pending' | 'Paid'
  utrNumber?: string;
  estimatedAmount?: number;
  actualTicketFare: number;
  serviceCharge: number;
  status: TrainBookingStatus;
  pnrNumber?: string; // 10-digit PNR for Train; Booking Ref for Bus/Flight/Movie
  trainNoAndName?: string; // Train No & Name / Bus Operator / Airline & Flight No / Cinema Screen
  departureTime?: string; // Departure / Show Time
  ownerNote?: string;
  eTicketFile?: DocumentAttachment;
  ownerUid?: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
  synced?: boolean;
}

export type TicketBooking = TrainBooking;

// ==========================================
// Mini Banking System (Cash Withdrawal & Deposit)
// ==========================================

export type BankingTxType = 'Withdrawal' | 'Deposit';

export type BankingMethod = 'AEPS' | 'Micro-ATM' | 'UPI-to-Cash' | 'Money Transfer';

export type BankingTxStatus = 'Pending' | 'Processing' | 'Completed' | 'Rejected';

export type BankingServiceMode = 'shop_visit' | 'home_service' | 'walkin_counter';

export interface BankingTransaction {
  id: string;
  txCode: string; // e.g. BNK-1001
  source: 'customer_request' | 'shop_walkin';
  serviceMode: BankingServiceMode;
  customerName: string;
  customerMobile: string;
  txType: BankingTxType;
  method: BankingMethod;
  bankName: string;
  amount: number;
  serviceCharge: number;
  rrnNumber?: string;
  beneficiaryName?: string;
  accountOrUpi?: string;
  ifscCode?: string;
  preferredSlot?: string;
  addressNote?: string;
  status: BankingTxStatus;
  ownerNote?: string;
  ownerUid?: string;
  processedBy?: string;
  createdAt: string;
  updatedAt: string;
  synced?: boolean;
}

export interface BankingLedgerConfig {
  id: 'bankingConfig';
  openingCashInHand: number;
  openingBankWalletBalance: number;
  defaultWithdrawalFee: number;
  defaultDepositFee: number;
  updatedBy?: string;
  updatedAt?: string;
}

// ==========================================
// Product Categories System
// ==========================================

export type CategoryIconKey =
  | 'wheat'
  | 'flame'
  | 'coffee'
  | 'cookie'
  | 'milk'
  | 'sparkles'
  | 'spray'
  | 'heart'
  | 'sun'
  | 'shopping-basket'
  | 'package'
  | 'apple'
  | 'utensils'
  | 'tag';

export interface ProductCategoryItem {
  id: string;
  nameEn: string;
  nameBn: string;
  subtitleEn?: string;
  subtitleBn?: string;
  iconKey: CategoryIconKey;
  imageUrl?: string;
  displayOrder: number;
  enabled: boolean;
  updatedAt: string;
  synced?: boolean;
}


