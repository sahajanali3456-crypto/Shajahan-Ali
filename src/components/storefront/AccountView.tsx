import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bus,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileCheck2,
  FileImage,
  FileText,
  Film,
  Gamepad2,
  KeyRound,
  Landmark,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Plane,
  Printer,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Train,
  Upload,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STORE_INFO } from '../../data/storeConfig';
import {
  DOCUMENT_PROGRESS_STAGES,
  DocumentAttachment,
  Order,
  OrderStatus,
  TicketBookingType,
  TopUpOrderStatus,
} from '../../types/store';
import {
  computeCustomerProfileSummary,
  formatINR,
  formatSavedDeliveryAddress,
  getInitials,
} from '../../utils/storeLogic';
import { filterCustomerTopUpOrders } from '../../utils/gameTopUpLogic';
import {
  filterCustomerDocumentApplications,
  getDocumentProgressStepIndex,
  isValidLiveOtpCode,
} from '../../utils/documentApplyLogic';
import {
  downloadAcknowledgementReceipt,
  downloadDocumentAttachment,
  fileToDocumentAttachment,
} from '../../utils/documentFileHelper';
import { downloadCustomerBill } from '../../utils/invoiceGenerator';
import {
  filterCustomerTrainBookings,
  getTicketCountLabel,
  getTicketPrimaryTitle,
  getTicketType,
  getTicketTypeLabel,
  getTrainStatusLabel,
} from '../../utils/trainTicketLogic';
import {
  buildBankingReceiptWhatsAppUrl,
  downloadBankingReceiptPdf,
  downloadBankingReceiptPng,
  filterCustomerBankingTransactions,
  getBankingStatusLabel,
  getBankingTxTypeLabel,
} from '../../utils/miniBankingLogic';
import { CustomerBillModal } from '../shared/CustomerBillModal';
import { ECommissionWalletCard } from '../shared/ECommissionWalletCard';

function formatOrderDate(iso: string, lang: 'bn' | 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(lang === 'bn' ? 'bn-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getOrderStatusMeta(
  status: OrderStatus,
  lang: 'bn' | 'en'
): { label: string; className: string } {
  switch (status) {
    case 'Delivered':
      return {
        label: lang === 'bn' ? 'ডেলিভারি সম্পন্ন' : 'Delivered',
        className: 'bg-emerald-50 text-[#15803D] border-emerald-200',
      };
    case 'Out for Delivery':
      return {
        label: lang === 'bn' ? 'ডেলিভারির পথে' : 'Out for Delivery',
        className: 'bg-sky-50 text-sky-800 border-sky-200',
      };
    case 'Ready':
      return {
        label: lang === 'bn' ? 'প্রস্তুত' : 'Ready',
        className: 'bg-emerald-50 text-[#15803D] border-emerald-200',
      };
    case 'Packing':
      return {
        label: lang === 'bn' ? 'প্যাকিং চলছে' : 'Packing',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'Confirmed':
      return {
        label: lang === 'bn' ? 'নিশ্চিত' : 'Confirmed',
        className: 'bg-teal-50 text-teal-800 border-teal-200',
      };
    case 'Cancelled':
      return {
        label: lang === 'bn' ? 'বাতিল' : 'Cancelled',
        className: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    case 'Pending':
    default:
      return {
        label: lang === 'bn' ? 'অপেক্ষমাণ' : 'Pending',
        className: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}

function getTopUpStatusMeta(
  status: TopUpOrderStatus,
  lang: 'bn' | 'en'
): { label: string; className: string } {
  switch (status) {
    case 'Completed':
      return {
        label: lang === 'bn' ? 'সম্পন্ন ✓' : 'Completed ✓',
        className: 'bg-emerald-50 text-[#15803D] border-emerald-200',
      };
    case 'Processing':
      return {
        label: lang === 'bn' ? 'প্রসেসিং চলছে' : 'Processing',
        className: 'bg-sky-50 text-sky-800 border-sky-200',
      };
    case 'Rejected':
      return {
        label: lang === 'bn' ? 'বাতিল / রিফান্ড' : 'Rejected',
        className: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    case 'Pending Verification':
    default:
      return {
        label: lang === 'bn' ? 'যাচাই অপেক্ষমাণ' : 'Pending Verification',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
      };
  }
}

export const AccountView: React.FC = () => {
  const {
    lang,
    customerSession,
    orders,
    posBills,
    retailers,
    topUpOrders,
    localTopUpOrderIds,
    documentApplications,
    localDocumentAppIds,
    reuploadApplicationDocuments,
    submitDocumentLiveOtp,
    loadDocumentFileBlob,
    trainBookings,
    localTrainBookingCodes,
    bankingTransactions,
    localBankingTxCodes,
    loginCustomer,
    registerCustomer,
    updateCustomerProfile,
    logoutCustomer,
    setPage,
    notify,
  } = useStore();

  // Order history tab (Grocery vs Game Top-Up vs Documents vs Train Tickets vs Banking)
  const [historyTab, setHistoryTab] = useState<
    'grocery' | 'topup' | 'documents' | 'train-tickets' | 'banking'
  >('grocery');
  const [copiedTopUpCodeId, setCopiedTopUpCodeId] = useState<string | null>(null);
  const [reuploadingDocId, setReuploadingDocId] = useState<string | null>(null);
  const [liveOtpInputs, setLiveOtpInputs] = useState<Record<string, string>>({});
  const [submittingLiveOtpId, setSubmittingLiveOtpId] = useState<string | null>(null);
  const [ticketTypeFilter, setTicketTypeFilter] = useState<'ALL' | TicketBookingType>('ALL');
  const [ticketSearch, setTicketSearch] = useState('');

  // Bill Preview & Direct Download state
  const [previewBillOrder, setPreviewBillOrder] = useState<Order | null>(null);
  const [downloadingOrderId, setDownloadingOrderId] = useState<string | null>(null);

  // Logged-out Auth Card state
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [signupName, setSignupName] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupVillage, setSignupVillage] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Personal Info inline editing state
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Delivery Address inline editing state
  const [editingAddress, setEditingAddress] = useState(false);
  const [editVillage, setEditVillage] = useState('');
  const [editLandmark, setEditLandmark] = useState('');
  const [editFullAddress, setEditFullAddress] = useState('');
  const [savingAddress, setSavingAddress] = useState(false);

  useEffect(() => {
    if (customerSession) {
      setEditName(customerSession.name || '');
      setEditPhone(customerSession.phone || '');
      setEditEmail(customerSession.email || '');
      setEditVillage(customerSession.village || '');
      setEditLandmark(customerSession.landmark || '');
      setEditFullAddress(customerSession.fullAddress || '');
    }
  }, [customerSession]);

  const summary = useMemo(() => {
    if (!customerSession) {
      return { matchedOrders: [], totalOrders: 0, totalSpent: 0, dueBalance: 0 };
    }
    return computeCustomerProfileSummary(customerSession, orders, posBills, retailers);
  }, [customerSession, orders, posBills, retailers]);

  const matchedTopUpOrders = useMemo(
    () => filterCustomerTopUpOrders(topUpOrders, customerSession, localTopUpOrderIds),
    [topUpOrders, customerSession, localTopUpOrderIds]
  );

  const matchedDocumentApps = useMemo(
    () =>
      filterCustomerDocumentApplications(
        documentApplications,
        customerSession,
        localDocumentAppIds
      ),
    [documentApplications, customerSession, localDocumentAppIds]
  );

  const matchedTrainBookings = useMemo(
    () =>
      filterCustomerTrainBookings(trainBookings, customerSession, localTrainBookingCodes),
    [trainBookings, customerSession, localTrainBookingCodes]
  );

  const filteredProfileTickets = useMemo(
    () =>
      filterCustomerTrainBookings(
        trainBookings,
        customerSession,
        localTrainBookingCodes,
        ticketSearch,
        ticketTypeFilter
      ),
    [trainBookings, customerSession, localTrainBookingCodes, ticketSearch, ticketTypeFilter]
  );

  const matchedBankingTxs = useMemo(
    () =>
      filterCustomerBankingTransactions(
        bankingTransactions,
        customerSession,
        localBankingTxCodes
      ),
    [bankingTransactions, customerSession, localBankingTxCodes]
  );

  const handleDownloadTrainETicket = async (bookingId: string) => {
    const b = trainBookings.find((x) => x.id === bookingId);
    if (!b?.eTicketFile) return;
    let url = b.eTicketFile.dataUrl;
    if (!url) {
      const blob = await loadDocumentFileBlob(b.eTicketFile.id);
      if (blob) url = blob;
    }
    if (!url) {
      notify(
        lang === 'bn'
          ? 'ই-টিকিট ফাইলটি পাওয়া যায়নি। দোকানে যোগাযোগ করুন।'
          : 'E-Ticket file not available offline. Please contact the store.',
        'warning'
      );
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.download = b.eTicketFile.fileName || `ETicket_${b.bookingCode}.pdf`;
    link.click();
  };

  const pendingLiveOtpApps = useMemo(
    () =>
      matchedDocumentApps.filter(
        (app) => app.status === 'Waiting for Customer OTP' && app.liveOtpStatus === 'Requested'
      ),
    [matchedDocumentApps]
  );

  const handleProfileLiveOtpSubmit = async (appId: string) => {
    const code = (liveOtpInputs[appId] || '').replace(/\D/g, '').trim();
    if (!isValidLiveOtpCode(code)) {
      notify(
        lang === 'bn'
          ? 'অনুগ্রহ করে ৪ থেকে ৮ সংখ্যার সঠিক OTP লিখুন।'
          : 'Please enter a valid 4 to 8 digit OTP.',
        'error'
      );
      return;
    }
    setSubmittingLiveOtpId(appId);
    try {
      const res = await submitDocumentLiveOtp(appId, code);
      if (res.ok) {
        setLiveOtpInputs((prev) => ({ ...prev, [appId]: '' }));
      }
    } finally {
      setSubmittingLiveOtpId(null);
    }
  };

  const handleProfileReuploadDoc = async (appId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setReuploadingDocId(appId);
    try {
      const converted: DocumentAttachment[] = [];
      for (let i = 0; i < Math.min(files.length, 4); i += 1) {
        const att = await fileToDocumentAttachment(files[i], `Re-uploaded Document ${i + 1}`);
        converted.push(att);
      }
      await reuploadApplicationDocuments(appId, converted);
    } finally {
      setReuploadingDocId(null);
    }
  };

  const handleCopyTopUpRedeemCode = (orderId: string, code: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedTopUpCodeId(orderId);
    notify(
      lang === 'bn' ? `রিডিম কোড কপি হয়েছে: ${code}` : `Redeem code copied: ${code}`,
      'success'
    );
    window.setTimeout(() => {
      setCopiedTopUpCodeId((prev) => (prev === orderId ? null : prev));
    }, 2000);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await loginCustomer(loginIdentifier);
      if (!res.ok) {
        setAuthError(
          res.error ||
            (lang === 'bn' ? 'লগইন করা যায়নি।' : 'Unable to sign in with those details.')
        );
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await registerCustomer({
        name: signupName,
        phone: signupPhone,
        email: signupEmail,
        village: signupVillage,
      });
      if (!res.ok) {
        setAuthError(
          res.error ||
            (lang === 'bn' ? 'অ্যাকাউন্ট তৈরি করা যায়নি।' : 'Could not create account.')
        );
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      const res = await updateCustomerProfile({
        name: editName,
        phone: editPhone,
        email: editEmail,
      });
      if (!res.ok) {
        setProfileError(
          res.error || (lang === 'bn' ? 'তথ্য আপডেট করা যায়নি।' : 'Could not update profile.')
        );
      } else {
        setEditingProfile(false);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddress(true);
    try {
      const res = await updateCustomerProfile({
        village: editVillage,
        landmark: editLandmark,
        fullAddress: editFullAddress,
      });
      if (res.ok) {
        setEditingAddress(false);
      }
    } finally {
      setSavingAddress(false);
    }
  };

  const handleDownloadBill = async (order: Order) => {
    setDownloadingOrderId(order.id);
    try {
      const { fileName } = await downloadCustomerBill(order, lang, 'pdf');
      notify(
        lang === 'bn'
          ? `বিল ডাউনলোড হয়েছে: ${fileName}`
          : `Bill downloaded: ${fileName}`,
        'success'
      );
    } catch (err) {
      console.error('Failed to download bill:', err);
      notify(
        lang === 'bn'
          ? 'বিল ডাউনলোড করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
          : 'Could not download the bill. Please try again.',
        'error'
      );
    } finally {
      setDownloadingOrderId(null);
    }
  };

  const whatsappSupportUrl = `${STORE_INFO.whatsappBaseUrl}?text=${encodeURIComponent(
    customerSession
      ? `Hello ${STORE_INFO.name}, I need support regarding my customer profile (${customerSession.name}${customerSession.phone ? `, ${customerSession.phone}` : ''}).`
      : `Hello ${STORE_INFO.name}, I need help with my grocery order.`
  )}`;

  // Logged-Out View: Clean Customer Login / Quick Sign-Up Card
  if (!customerSession) {
    return (
      <section
        className="max-w-xl mx-auto px-4 sm:px-6 py-10 md:py-14"
        data-testid="profile-auth-card"
      >
        <div className="rounded-2xl bg-white border border-emerald-200/80 shadow-sm overflow-hidden">
          {/* Header Banner */}
          <div className="bg-[#F0FDF4] border-b border-emerald-100 px-6 py-6 text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-[#15803D] text-white font-bold text-lg flex items-center justify-center mx-auto">
              {authMode === 'login' ? (
                <LogIn className="w-6 h-6" />
              ) : (
                <UserPlus className="w-6 h-6" />
              )}
            </div>
            <h1 className="text-2xl font-extrabold text-[#14532D] tracking-tight">
              {lang === 'bn' ? 'ক্রেতা প্রোফাইল' : 'Customer Profile'}
            </h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {lang === 'bn'
                ? 'আপনার ডেলিভারি ঠিকানা সংরক্ষণ করুন, আগের অর্ডার দেখুন এবং দ্রুত চেকআউট করুন।'
                : 'Save your delivery address for instant checkout, view past orders, and check your store balance.'}
            </p>
          </div>

          <div className="p-6 space-y-5">
            {/* Mode Switcher */}
            <div
              className="grid grid-cols-2 rounded-xl bg-slate-100 p-1"
              role="tablist"
              aria-label={lang === 'bn' ? 'অ্যাকাউন্ট মোড' : 'Account mode'}
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'login'}
                data-testid="profile-tab-login"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                }}
                className={`py-2.5 px-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  authMode === 'login'
                    ? 'bg-white text-[#14532D] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'bn' ? 'লগইন করুন' : 'Customer Login'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'signup'}
                data-testid="profile-tab-signup"
                onClick={() => {
                  setAuthMode('signup');
                  setAuthError('');
                }}
                className={`py-2.5 px-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  authMode === 'signup'
                    ? 'bg-white text-[#14532D] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'bn' ? 'নতুন অ্যাকাউন্ট' : 'Quick Sign-Up'}
              </button>
            </div>

            {authError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                {authError}
              </div>
            )}

            {authMode === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="profile-login-identifier"
                    className="block text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    {lang === 'bn' ? 'মোবাইল নম্বর বা ইমেইল' : 'Mobile Number or Email'}
                  </label>
                  <input
                    id="profile-login-identifier"
                    data-testid="profile-login-input"
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder={
                      lang === 'bn'
                        ? 'যেমন: 9832451120 বা name@email.com'
                        : 'e.g. 9832451120 or name@email.com'
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  data-testid="profile-login-submit"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-3 text-sm font-bold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  {authBusy
                    ? lang === 'bn'
                      ? 'যাচাই হচ্ছে...'
                      : 'Signing in...'
                    : lang === 'bn'
                      ? 'প্রোফাইলে লগইন করুন'
                      : 'Sign In to Profile'}
                </button>

                <p className="text-center text-xs text-slate-500 pt-1">
                  {lang === 'bn' ? 'প্রথমবার এসেছেন?' : 'New to SHAJAHAN MINI SUPER STORE?'}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signup');
                      setAuthError('');
                    }}
                    className="font-semibold text-[#15803D] hover:underline"
                  >
                    {lang === 'bn' ? 'নতুন অ্যাকাউন্ট তৈরি করুন' : 'Create a Quick Account'}
                  </button>
                </p>
              </form>
            ) : (
              <form onSubmit={handleSignupSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="profile-signup-name"
                    className="block text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    {lang === 'bn' ? 'আপনার পুরো নাম *' : 'Full Name *'}
                  </label>
                  <input
                    id="profile-signup-name"
                    data-testid="profile-signup-name"
                    type="text"
                    required
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: অনন্যা মণ্ডল' : 'e.g. Ananya Mondal'}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="profile-signup-phone"
                      className="block text-sm font-semibold text-slate-700 mb-1.5"
                    >
                      {lang === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
                    </label>
                    <input
                      id="profile-signup-phone"
                      data-testid="profile-signup-phone"
                      type="tel"
                      value={signupPhone}
                      onChange={(e) => setSignupPhone(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profile-signup-email"
                      className="block text-sm font-semibold text-slate-700 mb-1.5"
                    >
                      {lang === 'bn' ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}
                    </label>
                    <input
                      id="profile-signup-email"
                      data-testid="profile-signup-email"
                      type="email"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profile-signup-village"
                    className="block text-sm font-semibold text-slate-700 mb-1.5"
                  >
                    {lang === 'bn' ? 'গ্রাম / এলাকা (ঐচ্ছিক)' : 'Village / Area (Optional)'}
                  </label>
                  <input
                    id="profile-signup-village"
                    data-testid="profile-signup-village"
                    type="text"
                    value={signupVillage}
                    onChange={(e) => setSignupVillage(e.target.value)}
                    placeholder={
                      lang === 'bn' ? 'যেমন: জাঠিগ্রাম, পশ্চিমবঙ্গ' : 'e.g. Jathigram, West Bengal'
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  data-testid="profile-signup-submit"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-3 text-sm font-bold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  {authBusy
                    ? lang === 'bn'
                      ? 'তৈরি হচ্ছে...'
                      : 'Creating account...'
                    : lang === 'bn'
                      ? 'দ্রুত সাইন-আপ করুন'
                      : 'Create Profile & Continue'}
                </button>
              </form>
            )}

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                {lang === 'bn' ? 'সাহায্য প্রয়োজন?' : 'Need assistance with an order?'}
              </span>
              <a
                href={whatsappSupportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-[#15803D] hover:text-[#14532D]"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                {lang === 'bn'
                  ? `হোয়াটসঅ্যাপ (${STORE_INFO.phone})`
                  : `WhatsApp (${STORE_INFO.phone})`}
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Logged-In Customer Profile Dashboard
  const savedAddressPreview = formatSavedDeliveryAddress(customerSession);
  const initials = getInitials(customerSession.name);

  return (
    <section
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-6"
      data-testid="profile-dashboard"
    >
      {/* Top Page Title & Quick Logout */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-emerald-100">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
            {STORE_INFO.name}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#14532D] tracking-tight mt-0.5">
            {lang === 'bn' ? 'আমার প্রোফাইল' : 'My Profile'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={whatsappSupportUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="profile-whatsapp-support"
            className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            {lang === 'bn'
              ? `হোয়াটসঅ্যাপ সাপোর্ট (${STORE_INFO.phone})`
              : `WhatsApp Support (${STORE_INFO.phone})`}
          </a>
          <button
            type="button"
            onClick={logoutCustomer}
            data-testid="profile-logout-btn"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            {lang === 'bn' ? 'লগআউট' : 'Logout'}
          </button>
        </div>
      </div>

      {/* Prominent Live OTP Request Alert Banner if any Document Application awaits OTP */}
      {pendingLiveOtpApps.length > 0 && (
        <div
          data-testid="profile-live-otp-top-banner"
          className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-amber-950">
                {lang === 'bn'
                  ? `লাইভ OTP অনুরোধ: ${pendingLiveOtpApps.map((a) => a.applicationCode).join(', ')}`
                  : `Live OTP Requested: ${pendingLiveOtpApps.map((a) => a.applicationCode).join(', ')}`}
              </div>
              <p className="text-xs text-amber-900 mt-0.5">
                {lang === 'bn'
                  ? 'দোকানদার এখন আপনার সরকারি পোর্টাল ফর্ম পূরণ করছেন। "আমার ডকুমেন্ট আবেদন" ট্যাবে গিয়ে OTP জমা দিন।'
                  : 'Store Owner is filling your official portal form right now. Open "My Document Applications" below to submit your OTP.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setHistoryTab('documents')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#15803D] text-white text-xs font-bold hover:bg-[#14532D] transition whitespace-nowrap shrink-0"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'OTP জমা দিন' : 'Submit OTP Now'}</span>
          </button>
        </div>
      )}

      {/* Account Summary Strip (Total Orders, Total Spent, Customer Due Balance) */}
      <div
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        data-testid="profile-account-summary"
      >
        <div className="rounded-2xl bg-white border border-emerald-100 p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {lang === 'bn' ? 'মোট অর্ডার' : 'Total Orders'}
            </p>
            <p
              className="text-2xl sm:text-3xl font-extrabold text-[#14532D] font-mono tabular-nums mt-1"
              data-testid="summary-total-orders"
            >
              {summary.totalOrders}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'bn' ? 'অনলাইন স্টোর অর্ডার' : 'Online store orders'}
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-emerald-100 p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {lang === 'bn' ? 'মোট খরচ' : 'Total Spent'}
            </p>
            <p
              className="text-2xl sm:text-3xl font-extrabold text-[#14532D] font-mono tabular-nums mt-1"
              data-testid="summary-total-spent"
            >
              {formatINR(summary.totalSpent)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'bn' ? 'বাতিল অর্ডার ব্যতীত' : 'Excluding cancelled orders'}
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
        </div>

        <div
          className={`rounded-2xl border p-5 flex items-center justify-between gap-4 ${
            summary.dueBalance > 0
              ? 'bg-amber-50/70 border-amber-200'
              : 'bg-white border-emerald-100'
          }`}
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              {lang === 'bn' ? 'বাকি হিসাব (Due Balance)' : 'Due Balance (বাকি হিসাব)'}
            </p>
            <p
              className={`text-2xl sm:text-3xl font-extrabold font-mono tabular-nums mt-1 ${
                summary.dueBalance > 0 ? 'text-amber-700' : 'text-[#15803D]'
              }`}
              data-testid="summary-due-balance"
            >
              {formatINR(summary.dueBalance)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {summary.dueBalance > 0
                ? lang === 'bn'
                  ? 'স্টোরে পরিশোধযোগ্য বাকি'
                  : 'Pending balance at store'
                : lang === 'bn'
                  ? 'কোনো বাকি নেই'
                  : 'All dues clear'}
            </p>
          </div>
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              summary.dueBalance > 0
                ? 'bg-amber-100 text-amber-700'
                : 'bg-[#F0FDF4] text-[#15803D]'
            }`}
          >
            <Wallet className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Customer Referral & E-Commission Wallet */}
      <ECommissionWalletCard
        memberId={customerSession.id}
        memberName={customerSession.name}
        memberRole="customer"
        memberPhone={customerSession.phone}
        compact
      />

      {/* Main 12-Column Responsive Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Personal Info + Saved Delivery Address + Quick Actions */}
        <div className="lg:col-span-5 space-y-6">
          {/* 1. Personal Info Card */}
          <div
            className="rounded-2xl bg-white border border-emerald-100 shadow-xs overflow-hidden"
            data-testid="profile-personal-card"
          >
            <div className="px-5 py-4 bg-[#F0FDF4] border-b border-emerald-100 flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[#14532D]">
                {lang === 'bn' ? 'ব্যক্তিগত তথ্য' : 'Personal Info'}
              </h2>
              {!editingProfile && (
                <button
                  type="button"
                  data-testid="edit-profile-btn"
                  onClick={() => {
                    setProfileError('');
                    setEditingProfile(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#15803D] hover:bg-emerald-50 transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {lang === 'bn' ? 'প্রোফাইল এডিট' : 'Edit Profile'}
                </button>
              )}
            </div>

            <div className="p-5">
              {!editingProfile ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div
                      aria-hidden="true"
                      className="w-14 h-14 rounded-2xl bg-[#15803D] text-white font-extrabold text-xl flex items-center justify-center shrink-0 tracking-tight"
                    >
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p
                        className="text-lg font-bold text-slate-900 truncate"
                        data-testid="profile-display-name"
                      >
                        {customerSession.name}
                      </p>
                      <p className="text-xs font-medium text-[#15803D]">
                        {lang === 'bn' ? 'নিবন্ধিত ক্রেতা' : 'Verified Store Customer'}
                      </p>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 gap-3 pt-3 border-t border-slate-100 text-sm">
                    <div className="flex items-center gap-3 text-slate-700">
                      <Phone className="w-4 h-4 text-[#15803D] shrink-0" />
                      <div className="min-w-0">
                        <dt className="text-[11px] font-medium text-slate-500">
                          {lang === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
                        </dt>
                        <dd
                          className="font-mono font-semibold text-slate-900"
                          data-testid="profile-display-phone"
                        >
                          {customerSession.phone ||
                            (lang === 'bn' ? 'যোগ করা হয়নি' : 'Not added')}
                        </dd>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-slate-700">
                      <Mail className="w-4 h-4 text-[#15803D] shrink-0" />
                      <div className="min-w-0">
                        <dt className="text-[11px] font-medium text-slate-500">
                          {lang === 'bn' ? 'ইমেইল' : 'Email Address'}
                        </dt>
                        <dd
                          className="font-medium text-slate-900 truncate"
                          data-testid="profile-display-email"
                        >
                          {customerSession.email ||
                            (lang === 'bn' ? 'যোগ করা হয়নি' : 'Not added')}
                        </dd>
                      </div>
                    </div>
                  </dl>
                </div>
              ) : (
                <form onSubmit={handleSaveProfile} className="space-y-3.5">
                  {profileError && (
                    <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                      {profileError}
                    </p>
                  )}
                  <div>
                    <label
                      htmlFor="edit-profile-name"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      {lang === 'bn' ? 'পুরো নাম' : 'Full Name'}
                    </label>
                    <input
                      id="edit-profile-name"
                      data-testid="edit-profile-name"
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-profile-phone"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      {lang === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
                    </label>
                    <input
                      id="edit-profile-phone"
                      data-testid="edit-profile-phone"
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-profile-email"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      {lang === 'bn' ? 'ইমেইল' : 'Email'}
                    </label>
                    <input
                      id="edit-profile-email"
                      data-testid="edit-profile-email"
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      data-testid="save-profile-btn"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save Changes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProfile(false);
                        setEditName(customerSession.name || '');
                        setEditPhone(customerSession.phone || '');
                        setEditEmail(customerSession.email || '');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* 2. Saved Delivery Address Card */}
          <div
            className="rounded-2xl bg-white border border-emerald-100 shadow-xs overflow-hidden"
            data-testid="profile-address-card"
          >
            <div className="px-5 py-4 bg-[#F0FDF4] border-b border-emerald-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#15803D]" />
                <h2 className="text-base font-bold text-[#14532D]">
                  {lang === 'bn' ? 'সংরক্ষিত ডেলিভারি ঠিকানা' : 'Saved Delivery Address'}
                </h2>
              </div>
              {!editingAddress && (
                <button
                  type="button"
                  data-testid="edit-address-btn"
                  onClick={() => setEditingAddress(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#15803D] hover:bg-emerald-50 transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {savedAddressPreview
                    ? lang === 'bn'
                      ? 'ঠিকানা এডিট'
                      : 'Edit Address'
                    : lang === 'bn'
                      ? 'ঠিকানা যোগ করুন'
                      : 'Add Address'}
                </button>
              )}
            </div>

            <div className="p-5">
              {!editingAddress ? (
                <div className="space-y-3">
                  {savedAddressPreview ? (
                    <dl className="space-y-2.5 text-sm">
                      <div>
                        <dt className="text-[11px] font-medium text-slate-500">
                          {lang === 'bn' ? 'গ্রাম / এলাকা' : 'Village / Area'}
                        </dt>
                        <dd
                          className="font-semibold text-slate-900"
                          data-testid="saved-address-village"
                        >
                          {customerSession.village || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-medium text-slate-500">
                          {lang === 'bn' ? 'ল্যান্ডমার্ক' : 'Landmark'}
                        </dt>
                        <dd
                          className="font-semibold text-slate-900"
                          data-testid="saved-address-landmark"
                        >
                          {customerSession.landmark || '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-medium text-slate-500">
                          {lang === 'bn' ? 'সম্পূর্ণ ঠিকানা' : 'Full Address'}
                        </dt>
                        <dd
                          className="text-slate-700 leading-relaxed"
                          data-testid="saved-address-full"
                        >
                          {customerSession.fullAddress || savedAddressPreview}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="text-sm text-slate-500">
                      {lang === 'bn'
                        ? 'এখনো কোনো ডেলিভারি ঠিকানা সংরক্ষিত নেই। চেকআউটে স্বয়ংক্রিয় পূরণের জন্য ঠিকানা যোগ করুন।'
                        : 'No delivery address saved yet. Add your village, landmark, and full address to auto-fill at Checkout.'}
                    </p>
                  )}

                  <p className="text-xs text-[#15803D] bg-[#F0FDF4] rounded-lg px-3 py-2">
                    {lang === 'bn'
                      ? 'চেকআউটের সময় এই ঠিকানা স্বয়ংক্রিয়ভাবে পূরণ হয়ে যাবে।'
                      : 'This address auto-fills automatically when you proceed to Checkout.'}
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSaveAddress} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="edit-address-village"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      {lang === 'bn' ? 'গ্রাম / এলাকা' : 'Village / Area'}
                    </label>
                    <input
                      id="edit-address-village"
                      data-testid="edit-address-village"
                      type="text"
                      value={editVillage}
                      onChange={(e) => setEditVillage(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: জাঠিগ্রাম' : 'e.g. Jathigram'}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-address-landmark"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      {lang === 'bn' ? 'ল্যান্ডমার্ক' : 'Landmark'}
                    </label>
                    <input
                      id="edit-address-landmark"
                      data-testid="edit-address-landmark"
                      type="text"
                      value={editLandmark}
                      onChange={(e) => setEditLandmark(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? 'যেমন: প্রাইমারি স্কুলের পাশে'
                          : 'e.g. Near Primary School'
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-address-full"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      {lang === 'bn' ? 'সম্পূর্ণ ঠিকানা' : 'Full Address'}
                    </label>
                    <textarea
                      id="edit-address-full"
                      data-testid="edit-address-full"
                      rows={3}
                      value={editFullAddress}
                      onChange={(e) => setEditFullAddress(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? 'বাড়ির নম্বর, পাড়া, রাস্তার নাম, পিনকোড...'
                          : 'House No., Para, Road Name, PIN code...'
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={savingAddress}
                      data-testid="save-address-btn"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {lang === 'bn' ? 'ঠিকানা সংরক্ষণ করুন' : 'Save Address'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAddress(false);
                        setEditVillage(customerSession.village || '');
                        setEditLandmark(customerSession.landmark || '');
                        setEditFullAddress(customerSession.fullAddress || '');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Grocery & Game Top-Up Order History */}
        <div className="lg:col-span-7">
          <div
            className="rounded-2xl bg-white border border-emerald-100 shadow-xs overflow-hidden"
            data-testid="profile-orders-card"
          >
            <div className="px-5 py-4 bg-[#F0FDF4] border-b border-emerald-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#14532D]">
                    {lang === 'bn' ? 'অর্ডার ও টপ-আপ ইতিহাস' : 'Orders & Game Top-Up History'}
                  </h2>
                  <p className="text-xs text-slate-600">
                    {lang === 'bn'
                      ? 'আপনার মোবাইল নম্বর ও নামের সাথে যুক্ত মুদিখানা অর্ডার এবং গেম টপ-আপ'
                      : 'Grocery orders, Game Top-Ups, and delivered Redeem Codes linked to your profile'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPage('documents');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-[#15803D] hover:bg-emerald-50 transition-colors whitespace-nowrap"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'ডকুমেন্ট আবেদন' : 'Apply Document'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPage('topup');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-[#15803D] hover:bg-emerald-50 transition-colors whitespace-nowrap"
                  >
                    <Gamepad2 className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'নতুন টপ-আপ' : 'New Top-Up'}</span>
                  </button>
                </div>
              </div>

              {/* Segmented History Switcher */}
              <div
                role="tablist"
                aria-label="Order history type"
                className="flex flex-wrap rounded-xl bg-white border border-emerald-200 p-1 gap-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={historyTab === 'grocery'}
                  data-testid="profile-tab-grocery-orders"
                  onClick={() => setHistoryTab('grocery')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    historyTab === 'grocery'
                      ? 'bg-[#15803D] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang === 'bn'
                    ? `মুদিখানা অর্ডার (${summary.matchedOrders.length})`
                    : `Grocery Orders (${summary.matchedOrders.length})`}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={historyTab === 'topup'}
                  data-testid="profile-tab-topup-orders"
                  onClick={() => setHistoryTab('topup')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    historyTab === 'topup'
                      ? 'bg-[#15803D] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {lang === 'bn'
                    ? `গেম টপ-আপ (${matchedTopUpOrders.length})`
                    : `Game Top-Up (${matchedTopUpOrders.length})`}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={historyTab === 'documents'}
                  data-testid="profile-tab-document-apps"
                  onClick={() => setHistoryTab('documents')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    historyTab === 'documents'
                      ? 'bg-[#15803D] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>
                    {lang === 'bn'
                      ? `আমার ডকুমেন্ট আবেদন (${matchedDocumentApps.length})`
                      : `My Document Applications (${matchedDocumentApps.length})`}
                  </span>
                  {pendingLiveOtpApps.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-extrabold">
                      OTP
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={historyTab === 'train-tickets'}
                  data-testid="profile-tab-train-tickets"
                  onClick={() => setHistoryTab('train-tickets')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    historyTab === 'train-tickets'
                      ? 'bg-[#15803D] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Train className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'bn'
                      ? `আমার টিকিট (${matchedTrainBookings.length})`
                      : `My Tickets (${matchedTrainBookings.length})`}
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={historyTab === 'banking'}
                  data-testid="profile-tab-banking"
                  onClick={() => setHistoryTab('banking')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    historyTab === 'banking'
                      ? 'bg-[#15803D] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Landmark className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'bn'
                      ? `মিনি ব্যাংকিং (${matchedBankingTxs.length})`
                      : `My Banking (${matchedBankingTxs.length})`}
                  </span>
                </button>
              </div>
            </div>

            <div className="p-5">
              {historyTab === 'train-tickets' ? (
                matchedTrainBookings.length === 0 ? (
                  <div className="text-center py-10 space-y-3">
                    <div className="w-12 h-12 rounded-xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center mx-auto">
                      <Train className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      {lang === 'bn'
                        ? 'এখনো কোনো টিকিট বুকিং নেই (ট্রেন / বাস / ফ্লাইট / সিনেমা)'
                        : 'No ticket bookings yet (Train / Bus / Flight / Movie)'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPage('train-tickets');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors"
                    >
                      <Train className="w-4 h-4" />
                      <span>
                        {lang === 'bn' ? 'টিকিট বুক করুন' : 'Book Ticket'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: 'ALL', labelEn: 'All', labelBn: 'সব' },
                            { id: 'train', labelEn: 'Train', labelBn: 'ট্রেন' },
                            { id: 'bus', labelEn: 'Bus', labelBn: 'বাস' },
                            { id: 'flight', labelEn: 'Flight', labelBn: 'ফ্লাইট' },
                            { id: 'movie', labelEn: 'Movie', labelBn: 'সিনেমা' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            data-testid={`profile-ticket-filter-${f.id.toLowerCase()}`}
                            onClick={() => setTicketTypeFilter(f.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                              ticketTypeFilter === f.id
                                ? 'bg-[#15803D] text-white border-[#15803D]'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-[#F0FDF4]'
                            }`}
                          >
                            {lang === 'bn' ? f.labelBn : f.labelEn}
                          </button>
                        ))}
                      </div>
                      <div className="relative sm:w-56">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={ticketSearch}
                          onChange={(e) => setTicketSearch(e.target.value)}
                          placeholder={
                            lang === 'bn'
                              ? 'Booking ID / PNR / মোবাইল...'
                              : 'Booking ID / PNR / Mobile...'
                          }
                          className="w-full rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#15803D]"
                        />
                      </div>
                    </div>

                    {filteredProfileTickets.length === 0 ? (
                      <div className="text-center py-8 text-xs text-slate-500">
                        {lang === 'bn'
                          ? 'এই ফিল্টারে কোনো টিকিট পাওয়া যায়নি।'
                          : 'No ticket bookings match this filter.'}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredProfileTickets.map((b) => {
                          const bType = getTicketType(b);
                          const totalFare = (b.actualTicketFare || 0) + (b.serviceCharge || 0);
                          const TypeIcon =
                            bType === 'bus'
                              ? Bus
                              : bType === 'flight'
                                ? Plane
                                : bType === 'movie'
                                  ? Film
                                  : Train;
                          return (
                            <article
                              key={b.id}
                              data-testid={`profile-train-card-${b.bookingCode}`}
                              className="rounded-xl border border-slate-200 p-4 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <span className="inline-flex items-center gap-1 font-bold text-[#15803D]">
                                      <TypeIcon className="w-3.5 h-3.5" />
                                      <span>{getTicketTypeLabel(bType, lang)}</span>
                                    </span>
                                    <span className="text-slate-300">·</span>
                                    <span className="font-mono font-extrabold text-sm text-[#14532D]">
                                      {b.bookingCode}
                                    </span>
                                    <span className="text-slate-300">·</span>
                                    <span
                                      className={`font-bold ${
                                        b.status === 'Confirmed'
                                          ? 'text-[#15803D]'
                                          : b.status === 'Cancelled'
                                            ? 'text-rose-700'
                                            : 'text-amber-700'
                                      }`}
                                    >
                                      {getTrainStatusLabel(b.status, lang)}
                                    </span>
                                    <span className="text-slate-300">·</span>
                                    <span className="text-slate-600 font-semibold">
                                      {getTicketCountLabel(b, lang)}
                                    </span>
                                  </div>
                                  <div className="mt-1 text-sm font-bold text-slate-900">
                                    {getTicketPrimaryTitle(b)}
                                  </div>
                                  <div className="text-xs text-slate-600 mt-0.5">
                                    <span className="font-mono">{b.journeyDate}</span>
                                    {bType === 'flight' && b.tripType === 'Round Trip' && b.returnDate
                                      ? ` ⇄ ${b.returnDate}`
                                      : ''}
                                    {b.trainNoAndName ? ` · ${b.trainNoAndName}` : ''}
                                    {b.departureTime ? ` · ${b.departureTime}` : ''}
                                    {b.seatOrScreenInfo ? ` · ${b.seatOrScreenInfo}` : ''}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  {totalFare > 0 && (
                                    <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5 text-right">
                                      <div className="text-[10px] font-bold uppercase text-slate-500">
                                        {lang === 'bn' ? 'মোট ভাড়া' : 'Total Fare'}
                                      </div>
                                      <div className="font-mono text-sm font-extrabold text-slate-900">
                                        {formatINR(totalFare)}
                                      </div>
                                    </div>
                                  )}
                                  {b.pnrNumber && (
                                    <div className="rounded-lg bg-[#F0FDF4] border border-emerald-200 px-3 py-1.5 text-right">
                                      <div className="text-[10px] font-bold uppercase text-[#15803D]">
                                        {bType === 'train' ? 'PNR' : 'Ref / PNR'}
                                      </div>
                                      <div
                                        data-testid={`profile-train-pnr-${b.bookingCode}`}
                                        className="font-mono text-sm font-extrabold text-[#14532D]"
                                      >
                                        {b.pnrNumber}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="text-xs text-slate-600">
                                {bType === 'movie'
                                  ? `${b.customerName || b.passengers[0]?.fullName || ''} · ${b.cinemaHall || b.toStation || ''} · ${b.seatCategory || 'Gold'}${b.seatPreference ? ` (${b.seatPreference})` : ''}`
                                  : b.passengers
                                      .map((p) => `${p.fullName} (${p.age}/${p.gender[0]})`)
                                      .join(', ')}
                              </div>

                              {b.ownerNote && (
                                <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
                                  {b.ownerNote}
                                </div>
                              )}

                              {b.eTicketFile && (
                                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs text-slate-500 truncate max-w-xs">
                                    {b.eTicketFile.fileName}
                                  </span>
                                  <button
                                    type="button"
                                    data-testid={`profile-download-eticket-${b.bookingCode}`}
                                    onClick={() => handleDownloadTrainETicket(b.id)}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] hover:bg-[#14532D] px-3.5 py-2 text-xs font-bold text-white transition-colors whitespace-nowrap"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>
                                      {lang === 'bn' ? 'ই-টিকিট ডাউনলোড করুন' : 'Download E-Ticket'}
                                    </span>
                                  </button>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )
              ) : historyTab === 'banking' ? (
                matchedBankingTxs.length === 0 ? (
                  <div className="text-center py-10 space-y-3">
                    <div className="w-12 h-12 rounded-xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center mx-auto">
                      <Landmark className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      {lang === 'bn'
                        ? 'এখনো কোনো মিনি ব্যাংকিং লেনদেন নেই'
                        : 'No Mini Banking transactions yet'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPage('mini-banking');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors"
                    >
                      <Landmark className="w-4 h-4" />
                      <span>
                        {lang === 'bn' ? 'মিনি ব্যাংকিং খুলুন' : 'Open Mini Banking'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {matchedBankingTxs.map((tx) => (
                      <article
                        key={tx.id}
                        data-testid={`profile-banking-card-${tx.txCode}`}
                        className="rounded-xl border border-slate-200 p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-extrabold text-sm text-[#14532D]">
                                {tx.txCode}
                              </span>
                              <span
                                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                                  tx.status === 'Completed'
                                    ? 'bg-emerald-50 text-[#15803D] border-emerald-200'
                                    : tx.status === 'Rejected'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {getBankingStatusLabel(tx.status, lang)}
                              </span>
                              <span className="text-xs font-semibold text-slate-600">
                                {getBankingTxTypeLabel(tx.txType, lang)} · {tx.method}
                              </span>
                            </div>
                            <div className="mt-1 text-sm font-bold text-slate-900">
                              {tx.bankName}
                            </div>
                            {tx.rrnNumber && (
                              <div className="text-xs font-mono font-semibold text-[#15803D] mt-0.5">
                                RRN: {tx.rrnNumber}
                              </div>
                            )}
                          </div>
                          <div className="text-right">
                            <div className="font-mono tabular-nums text-lg font-extrabold text-[#14532D]">
                              {formatINR(tx.amount)}
                            </div>
                            {tx.serviceCharge > 0 && (
                              <div className="text-[11px] font-mono text-slate-500">
                                Fee: {formatINR(tx.serviceCharge)}
                              </div>
                            )}
                          </div>
                        </div>

                        {tx.status === 'Completed' && (
                          <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => downloadBankingReceiptPdf(tx, lang)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] hover:bg-[#14532D] px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'PDF রসিদ' : 'Download PDF'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadBankingReceiptPng(tx, lang)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#F0FDF4] hover:bg-emerald-100 px-3 py-1.5 text-xs font-bold text-[#14532D] whitespace-nowrap"
                            >
                              <FileImage className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'PNG রসিদ' : 'Download PNG'}</span>
                            </button>
                            <a
                              href={buildBankingReceiptWhatsAppUrl(tx, lang)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-[#15803D]" />
                              <span>WhatsApp</span>
                            </a>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )
              ) : historyTab === 'documents' ? (
                matchedDocumentApps.length === 0 ? (
                  <div className="text-center py-10 space-y-3">
                    <div className="w-12 h-12 rounded-xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center mx-auto">
                      <FileCheck2 className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      {lang === 'bn'
                        ? 'এখনো কোনো অনলাইন ডকুমেন্ট আবেদন নেই'
                        : 'No Document Applications yet'}
                    </p>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      {lang === 'bn'
                        ? 'প্যান কার্ড, ভোটার আইডি, রেশন কার্ড, ইনকাম/কাস্ট সার্টিফিকেট বা পাসপোর্টের জন্য অনলাইনে আবেদন করুন।'
                        : 'Apply online for PAN Card, Voter ID, Ration Card, Caste/Income Certificates, or Passport.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPage('documents');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors"
                    >
                      <FileCheck2 className="w-4 h-4" />
                      <span>
                        {lang === 'bn' ? 'অনলাইন ডকুমেন্ট আবেদন খুলুন' : 'Open Online Document Apply'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3.5" data-testid="profile-doc-apps-list">
                    {matchedDocumentApps.map((app) => {
                      const stepIdx = getDocumentProgressStepIndex(app.status);
                      return (
                        <article
                          key={app.id}
                          data-testid={`profile-doc-app-${app.applicationCode}`}
                          className="rounded-xl border border-slate-200 hover:border-emerald-200 p-4 transition-colors space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-extrabold text-[#14532D]">
                                  {app.applicationCode}
                                </span>
                                <span className="text-xs text-slate-400">·</span>
                                <span className="text-xs text-slate-600">
                                  {formatOrderDate(app.createdAt, lang)}
                                </span>
                                {app.mobileVerified && (
                                  <span
                                    data-testid={`profile-doc-mobile-verified-${app.applicationCode}`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F0FDF4] border border-emerald-200 text-[10px] font-bold text-[#15803D]"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>
                                      {lang === 'bn' ? 'মোবাইল ভেরিফায়েড ✓' : 'Mobile Verified ✓'}
                                    </span>
                                  </span>
                                )}
                              </div>
                              <div className="text-sm font-extrabold text-slate-900">
                                {lang === 'bn' ? app.serviceNameBn : app.serviceNameEn}
                              </div>
                              <div className="text-xs text-slate-600">
                                {app.applicantName} · {formatINR(app.fee)} ·{' '}
                                <span
                                  className={
                                    app.paymentStatus === 'Paid'
                                      ? 'font-bold text-[#15803D]'
                                      : 'font-bold text-amber-700'
                                  }
                                >
                                  {app.paymentStatus === 'Paid'
                                    ? lang === 'bn'
                                      ? `পরিশোধিত (${app.paymentMode})`
                                      : `Paid (${app.paymentMode})`
                                    : lang === 'bn'
                                    ? 'পেমেন্ট বাকি'
                                    : 'Payment Pending'}
                                </span>
                                {app.govtRefNumber && (
                                  <>
                                    {' '}
                                    · <span className="font-mono">Ref: {app.govtRefNumber}</span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {app.finalDocument && (
                                <button
                                  type="button"
                                  data-testid={`profile-doc-download-${app.applicationCode}`}
                                  onClick={async () => {
                                    if (!app.finalDocument) return;
                                    const ok = await downloadDocumentAttachment(
                                      app.finalDocument,
                                      loadDocumentFileBlob
                                    );
                                    if (!ok) {
                                      notify(
                                        lang === 'bn'
                                          ? 'ফাইলটি এই ডিভাইসে ক্যাশ নেই।'
                                          : 'File is not cached on this device.',
                                        'warning'
                                      );
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-bold hover:bg-[#14532D] transition whitespace-nowrap shrink-0"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>
                                    {lang === 'bn'
                                      ? 'ডকুমেন্ট / স্লিপ ডাউনলোড'
                                      : 'Download Document / Slip'}
                                  </span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => downloadAcknowledgementReceipt(app, lang)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>{lang === 'bn' ? 'রসিদ' : 'Ack Slip'}</span>
                              </button>
                            </div>
                          </div>

                          {/* 5-Step Progress Bar */}
                          <div className="grid grid-cols-5 gap-1.5 pt-1">
                            {DOCUMENT_PROGRESS_STAGES.map((stage, idx) => {
                              const active = app.status !== 'Action Needed' && idx <= stepIdx;
                              const shortLabels: Record<string, { en: string; bn: string }> = {
                                Submitted: { en: 'Submitted', bn: 'জমা' },
                                'Docs Verified': { en: 'Docs Verified', bn: 'যাচাই' },
                                'Applied Online': { en: 'Applied Online', bn: 'আবেদন' },
                                'Ready for Pickup': { en: 'Ready / Download', bn: 'তৈরি' },
                                Completed: { en: 'Completed', bn: 'সম্পন্ন' },
                              };
                              return (
                                <div key={stage} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      app.status === 'Action Needed' && idx === 0
                                        ? 'bg-amber-500'
                                        : app.status === 'Waiting for Customer OTP' && idx === 2
                                        ? 'bg-orange-500'
                                        : active
                                        ? 'bg-[#15803D]'
                                        : 'bg-slate-200'
                                    }`}
                                  />
                                  <div
                                    className={`text-[10px] leading-tight font-semibold ${
                                      active ? 'text-[#14532D]' : 'text-slate-400'
                                    }`}
                                  >
                                    {lang === 'bn'
                                      ? shortLabels[stage].bn
                                      : shortLabels[stage].en}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Live OTP Alert Box (when Store Owner requests Live OTP during Cyber Cafe Form Fill-Up) */}
                          {app.status === 'Waiting for Customer OTP' && (
                            <div
                              data-testid={`profile-live-otp-box-${app.applicationCode}`}
                              className="rounded-xl border-2 border-amber-300 bg-amber-50 p-3.5 space-y-3"
                            >
                              <div className="flex items-start gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                                  <KeyRound className="w-4 h-4" />
                                </div>
                                <div className="space-y-0.5 min-w-0">
                                  <div className="text-xs font-extrabold text-amber-950">
                                    {lang === 'bn'
                                      ? 'লাইভ OTP অনুরোধ (গ্রাহকের OTP অপেক্ষায়)'
                                      : 'Live OTP Requested (Waiting for Customer OTP)'}
                                  </div>
                                  {app.liveOtpPurpose && (
                                    <div className="text-[11px] font-semibold text-amber-900">
                                      {app.liveOtpPurpose}
                                    </div>
                                  )}
                                  <div className="flex items-start gap-1.5 text-[11px] text-amber-950/90 pt-0.5">
                                    <ShieldCheck className="w-3.5 h-3.5 text-[#15803D] mt-0.5 shrink-0" />
                                    <span data-testid={`profile-live-otp-privacy-${app.applicationCode}`}>
                                      {lang === 'bn'
                                        ? 'শুধুমাত্র শাহজাহান মিনি সুপার স্টোর আপনার আবেদন প্রসেস করার সময়ই OTP শেয়ার করুন।'
                                        : 'Share OTP only when your application is being processed by Shajahan Mini Super Store.'}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {app.liveOtpStatus === 'Submitted' ? (
                                <div
                                  data-testid={`profile-live-otp-sent-${app.applicationCode}`}
                                  className="rounded-lg bg-[#F0FDF4] border border-emerald-200 px-3 py-2 text-xs font-semibold text-[#14532D] flex items-center gap-2"
                                >
                                  <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
                                  <span>
                                    {lang === 'bn'
                                      ? 'অস্থায়ী OTP দোকানে পাঠানো হয়েছে — ব্যবহার করার সাথে সাথে এটি নিরাপদে মুছে ফেলা হবে।'
                                      : 'Temporary OTP submitted securely to Store Owner — it will be permanently cleared as soon as used.'}
                                  </span>
                                </div>
                              ) : (
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={8}
                                    data-testid={`profile-live-otp-input-${app.applicationCode}`}
                                    value={liveOtpInputs[app.id] || ''}
                                    onChange={(e) =>
                                      setLiveOtpInputs((prev) => ({
                                        ...prev,
                                        [app.id]: e.target.value.replace(/\D/g, '').slice(0, 8),
                                      }))
                                    }
                                    placeholder={
                                      lang === 'bn'
                                        ? 'আপনার ফোনে আসা OTP লিখুন (৪–৮ সংখ্যা)'
                                        : 'Enter temporary portal OTP (4–8 digits)'
                                    }
                                    className="flex-1 px-3 py-2 rounded-lg border border-amber-300 bg-white text-sm font-mono tabular-nums tracking-widest focus:outline-none focus:border-[#15803D]"
                                  />
                                  <button
                                    type="button"
                                    data-testid={`profile-live-otp-submit-${app.applicationCode}`}
                                    disabled={submittingLiveOtpId === app.id}
                                    onClick={() => handleProfileLiveOtpSubmit(app.id)}
                                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-bold hover:bg-[#14532D] disabled:opacity-50 transition whitespace-nowrap shrink-0"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                    <span>
                                      {submittingLiveOtpId === app.id
                                        ? lang === 'bn'
                                          ? 'পাঠানো হচ্ছে...'
                                          : 'Submitting...'
                                        : lang === 'bn'
                                        ? 'দোকানে OTP পাঠান'
                                        : 'Submit Live OTP'}
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Action Needed / Owner Note + Inline Re-upload */}
                          {(app.status === 'Action Needed' || app.ownerNote) && (
                            <div
                              data-testid={`profile-doc-note-${app.applicationCode}`}
                              className={`rounded-xl p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                                app.status === 'Action Needed'
                                  ? 'bg-amber-50 border border-amber-200 text-amber-950'
                                  : 'bg-[#F0FDF4] border border-emerald-200 text-[#14532D]'
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                                <div>
                                  <span className="font-bold">
                                    {app.status === 'Action Needed'
                                      ? lang === 'bn'
                                        ? 'অ্যাকশন প্রয়োজন: '
                                        : 'Action Needed: '
                                      : lang === 'bn'
                                      ? 'দোকানদারের নোট: '
                                      : 'Owner Note: '}
                                  </span>
                                  <span>
                                    {app.ownerNote ||
                                      (lang === 'bn'
                                        ? 'পরিষ্কার ডকুমেন্ট পুনরায় আপলোড করুন।'
                                        : 'Please upload clearer documents.')}
                                  </span>
                                </div>
                              </div>
                              {app.status === 'Action Needed' && (
                                <label
                                  data-testid={`profile-doc-reupload-${app.applicationCode}`}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold cursor-pointer hover:bg-amber-700 transition whitespace-nowrap shrink-0"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>
                                    {reuploadingDocId === app.id
                                      ? lang === 'bn'
                                        ? 'আপলোড হচ্ছে...'
                                        : 'Uploading...'
                                      : lang === 'bn'
                                      ? 'ডকুমেন্ট পুনরায় আপলোড'
                                      : 'Re-upload Document'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*,application/pdf"
                                    multiple
                                    className="hidden"
                                    onChange={(e) =>
                                      handleProfileReuploadDoc(app.id, e.target.files)
                                    }
                                  />
                                </label>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )
              ) : historyTab === 'topup' ? (
                matchedTopUpOrders.length === 0 ? (
                  <div className="text-center py-10 space-y-3">
                    <div className="w-12 h-12 rounded-xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center mx-auto">
                      <Gamepad2 className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      {lang === 'bn'
                        ? 'এখনো কোনো গেম টপ-আপ অর্ডার নেই'
                        : 'No Game Top-Up orders yet'}
                    </p>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      {lang === 'bn'
                        ? 'BGMI UC, Free Fire Diamonds, Google Play রিডিম কোড বা মোবাইল রিচার্জ অর্ডার করুন।'
                        : 'Order BGMI UC, Free Fire Diamonds, Google Play Redeem Codes, or Mobile Recharge via UPI.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setPage('topup');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors"
                    >
                      <Gamepad2 className="w-4 h-4" />
                      <span>{lang === 'bn' ? 'গেম টপ-আপ খুলুন' : 'Open Game Top-Up'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3.5" data-testid="profile-topup-orders-list">
                    {matchedTopUpOrders.map((topUp) => {
                      const stMeta = getTopUpStatusMeta(topUp.status, lang);
                      return (
                        <article
                          key={topUp.id}
                          data-testid={`profile-topup-${topUp.orderCode}`}
                          className="rounded-xl border border-slate-200 hover:border-emerald-200 p-4 transition-colors space-y-2.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-bold text-[#14532D]">
                                  {topUp.orderCode}
                                </span>
                                <span className="text-xs text-slate-400">·</span>
                                <span className="text-xs text-slate-600">
                                  {formatOrderDate(topUp.createdAt, lang)}
                                </span>
                              </div>
                              <div className="text-sm font-extrabold text-slate-900">
                                {lang === 'bn' ? topUp.gameNameBn : topUp.gameNameEn} —{' '}
                                {lang === 'bn' ? topUp.packNameBn : topUp.packNameEn}
                              </div>
                            </div>

                            <span
                              className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${stMeta.className}`}
                            >
                              {stMeta.label}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-1">
                            <div>
                              <span>
                                {topUp.inputMode === 'player_uid'
                                  ? lang === 'bn'
                                    ? 'UID:'
                                    : 'UID:'
                                  : lang === 'bn'
                                    ? 'টার্গেট:'
                                    : 'Target:'}{' '}
                                <span className="font-mono font-semibold text-slate-900">
                                  {topUp.targetId}
                                </span>
                              </span>
                              <span className="mx-1.5 text-slate-300">·</span>
                              <span className="font-mono">UTR {topUp.utrNumber}</span>
                            </div>
                            <p className="font-mono text-base font-extrabold text-[#14532D] tabular-nums">
                              {formatINR(topUp.amount)}
                            </p>
                          </div>

                          {topUp.redeemCode && (
                            <div className="rounded-xl bg-[#F0FDF4] border border-emerald-300 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-[#15803D]">
                                  {lang === 'bn' ? 'রিডিম কোড' : 'Redeem Code'}
                                </div>
                                <div
                                  data-testid={`profile-redeem-code-${topUp.orderCode}`}
                                  className="font-mono text-sm font-extrabold text-[#14532D] tracking-wider break-all"
                                >
                                  {topUp.redeemCode}
                                </div>
                              </div>
                              <button
                                type="button"
                                data-testid={`profile-copy-code-${topUp.orderCode}`}
                                onClick={() =>
                                  handleCopyTopUpRedeemCode(topUp.id, topUp.redeemCode!)
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap shrink-0"
                              >
                                {copiedTopUpCodeId === topUp.id ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                                <span>
                                  {copiedTopUpCodeId === topUp.id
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

                          {topUp.deliveryNote && (
                            <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                              {topUp.deliveryNote}
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )
              ) : summary.matchedOrders.length === 0 ? (
                <div className="text-center py-10 space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center mx-auto">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    {lang === 'bn'
                      ? 'এখনো কোনো অর্ডার পাওয়া যায়নি'
                      : 'No orders placed yet'}
                  </p>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    {lang === 'bn'
                      ? 'আজকের তাজা মুদিখানা ও অফার দেখতে পণ্য তালিকা ব্রাউজ করুন।'
                      : 'Browse our daily groceries and offers to place your first order.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPage('products');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {lang === 'bn' ? 'পণ্য দেখুন' : 'Browse Products'}
                  </button>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {summary.matchedOrders.map((order) => {
                    const statusMeta = getOrderStatusMeta(order.status, lang);
                    const itemsSummary = order.items
                      .map((item) => `${lang === 'bn' ? item.nameBn : item.nameEn} × ${item.quantity}`)
                      .join(', ');

                    return (
                      <article
                        key={order.id}
                        data-testid={`profile-order-${order.orderCode}`}
                        className="rounded-xl border border-slate-200 hover:border-emerald-200 p-4 transition-colors space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-bold text-[#14532D]">
                                {order.orderCode}
                              </span>
                              <span className="text-xs text-slate-400">·</span>
                              <span className="text-xs text-slate-600">
                                {formatOrderDate(order.createdAt, lang)}
                              </span>
                            </div>
                          </div>

                          <span
                            className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${statusMeta.className}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>

                        <p className="text-sm text-slate-700 leading-relaxed">
                          {itemsSummary}
                        </p>

                        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2 text-slate-600">
                            <span className="font-semibold text-slate-800">
                              {order.paymentMethod === 'UPI'
                                ? lang === 'bn'
                                  ? 'পেমেন্ট: UPI'
                                  : 'Payment: UPI'
                                : lang === 'bn'
                                  ? 'পেমেন্ট: COD'
                                  : 'Payment: COD'}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span>
                              {order.paymentStatus === 'Paid'
                                ? lang === 'bn'
                                  ? 'পরিশোধিত'
                                  : 'Paid'
                                : lang === 'bn'
                                  ? 'বাকি / COD'
                                  : 'Pending Payment'}
                            </span>
                          </div>

                          <p className="font-mono text-base font-extrabold text-[#14532D] tabular-nums">
                            {formatINR(order.total)}
                          </p>
                        </div>

                        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid={`download-bill-${order.orderCode}`}
                            disabled={downloadingOrderId === order.id}
                            onClick={() => handleDownloadBill(order)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>
                              {downloadingOrderId === order.id
                                ? lang === 'bn'
                                  ? 'বিল তৈরি হচ্ছে...'
                                  : 'Preparing Bill...'
                                : lang === 'bn'
                                  ? 'বিল ডাউনলোড'
                                  : 'Download Bill'}
                            </span>
                          </button>

                          <button
                            type="button"
                            data-testid={`view-bill-${order.orderCode}`}
                            onClick={() => setPreviewBillOrder(order)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3.5 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-100 transition-colors whitespace-nowrap"
                          >
                            <FileText className="w-3.5 h-3.5 text-[#15803D]" />
                            <span>{lang === 'bn' ? 'বিল দেখুন' : 'View Bill'}</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <CustomerBillModal
        order={previewBillOrder}
        lang={lang}
        onClose={() => setPreviewBillOrder(null)}
        onDownloaded={(fileName) =>
          notify(
            lang === 'bn'
              ? `বিল ডাউনলোড হয়েছে: ${fileName}`
              : `Bill downloaded: ${fileName}`,
            'success'
          )
        }
      />
    </section>
  );
};
