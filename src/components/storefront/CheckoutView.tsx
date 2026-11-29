import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  HeartHandshake,
  LocateFixed,
  Lock,
  MapPin,
  MessageCircle,
  Printer,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { t } from '../../data/i18n';
import { STORE_INFO } from '../../data/storeConfig';
import { FulfillmentType, Order, PaymentMethod } from '../../types/store';
import {
  buildReceiptWhatsAppUrl,
  DeliveryDistanceResult,
  evaluateDeliveryDistance,
  formatDeliveryTimeLabel,
  formatINR,
  formatRadiusLabel,
  formatSavedDeliveryAddress,
  getAvailableCheckoutOptions,
  toBengaliDigits,
} from '../../utils/storeLogic';
import { RIDER_TIP_PRESETS, sanitizeRiderTip } from '../../utils/operationsLogic';
import { sanitizeReferralCode } from '../../utils/commissionLogic';
import { LatLngPoint } from '../../utils/mapsLogic';
import { downloadCustomerBill } from '../../utils/invoiceGenerator';
import { UpiQrCard } from '../shared/UpiQrCard';
import { ReceiptModal, ReceiptPayload } from '../shared/ReceiptModal';
import { CustomerBillModal } from '../shared/CustomerBillModal';
import { StoreLocationMap } from '../shared/StoreLocationMap';

export const CheckoutView: React.FC = () => {
  const {
    lang,
    cart,
    products,
    cartSubtotal,
    placeOnlineOrder,
    setPage,
    featureToggles,
    deliverySettings,
    isOnline,
    customerSession,
    openLoginPage,
    notify,
  } = useStore();
  const productMap = new Map(products.map((p) => [p.id, p]));
  const checkoutOpts = getAvailableCheckoutOptions(featureToggles);

  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>(
    checkoutOpts.fulfillmentMethods[0] || 'delivery'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    checkoutOpts.paymentMethods[0] || 'UPI'
  );
  const savedAddressText = formatSavedDeliveryAddress(customerSession);
  const [customerName, setCustomerName] = useState(() => customerSession?.name || '');
  const [customerPhone, setCustomerPhone] = useState(() => customerSession?.phone || '');
  const [address, setAddress] = useState(() => savedAddressText);
  const [notes, setNotes] = useState('');
  const [referralCode, setReferralCode] = useState(() => {
    if (typeof window === 'undefined') return '';
    const ref = new URLSearchParams(window.location.search).get('ref') || '';
    return sanitizeReferralCode(ref);
  });
  const [riderTip, setRiderTip] = useState<number>(0);
  const [customTipInput, setCustomTipInput] = useState<string>('');
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [receiptOpen, setReceiptOpen] = useState<ReceiptPayload | null>(null);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [downloadingBill, setDownloadingBill] = useState(false);
  const [gpsChecking, setGpsChecking] = useState(false);
  const [gpsResult, setGpsResult] = useState<DeliveryDistanceResult | null>(null);
  const [gpsPoint, setGpsPoint] = useState<LatLngPoint | null>(null);
  const [gpsError, setGpsError] = useState('');
  const [showZoneMap, setShowZoneMap] = useState(false);

  const radiusEn = formatRadiusLabel(deliverySettings.deliveryRadiusKm, 'en');
  const radiusBn = formatRadiusLabel(deliverySettings.deliveryRadiusKm, 'bn');
  const etaEn = formatDeliveryTimeLabel(deliverySettings, 'en');
  const etaBn = formatDeliveryTimeLabel(deliverySettings, 'bn');
  const etaShortEn = etaEn.replace(/Minutes/gi, 'mins');

  const handleCheckMyDistance = () => {
    setGpsError('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError(
        lang === 'bn'
          ? 'আপনার ব্রাউজারে GPS সাপোর্ট করছে না। আপনি তবুও ঠিকানা লিখে অর্ডার করতে পারবেন।'
          : 'GPS Geolocation is not supported by this browser. You can still enter your address and order.'
      );
      return;
    }
    setGpsChecking(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const pt = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        const res = evaluateDeliveryDistance(pt.lat, pt.lng, deliverySettings);
        setGpsPoint(pt);
        setGpsResult(res);
        setShowZoneMap(true);
        setGpsChecking(false);
      },
      (geoErr) => {
        setGpsChecking(false);
        setGpsResult(null);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setGpsError(
            lang === 'bn'
              ? 'লোকেশন অনুমতি দেওয়া হয়নি। দূরত্ব যাচাই করতে ব্রাউজার থেকে লোকেশন চালু করুন অথবা ঠিকানা লিখে অর্ডার করুন।'
              : 'Location access was denied. Allow GPS permission to check distance, or enter your Jathigram address directly.'
          );
        } else {
          setGpsError(
            lang === 'bn'
              ? 'বর্তমান GPS লোকেশন পাওয়া যায়নি। অনুগ্রহ করে পরে চেষ্টা করুন বা ঠিকানা লিখে অর্ডার করুন।'
              : 'Could not determine your GPS location right now. You can still enter your address and place your order.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    if (customerSession) {
      if (!customerName) setCustomerName(customerSession.name);
      if (!customerPhone) setCustomerPhone(customerSession.phone);
      const formatted = formatSavedDeliveryAddress(customerSession);
      if (!address && formatted) setAddress(formatted);
    }
  }, [address, customerName, customerPhone, customerSession]);

  useEffect(() => {
    if (
      checkoutOpts.fulfillmentMethods.length > 0 &&
      !checkoutOpts.fulfillmentMethods.includes(fulfillmentType)
    ) {
      setFulfillmentType(checkoutOpts.fulfillmentMethods[0]);
    }
  }, [checkoutOpts.fulfillmentMethods, fulfillmentType]);

  useEffect(() => {
    if (
      checkoutOpts.paymentMethods.length > 0 &&
      !checkoutOpts.paymentMethods.includes(paymentMethod)
    ) {
      setPaymentMethod(checkoutOpts.paymentMethods[0]);
    }
  }, [checkoutOpts.paymentMethods, paymentMethod]);

  const deliveryCharge =
    fulfillmentType === 'pickup' || cartSubtotal >= STORE_INFO.freeDeliveryThreshold
      ? 0
      : STORE_INFO.deliveryCharge;
  const effectiveRiderTip = sanitizeRiderTip(riderTip, fulfillmentType);
  const totalPayable = Number((cartSubtotal + deliveryCharge + effectiveRiderTip).toFixed(2));

  const checkoutBlockedByGuestRule = !checkoutOpts.canCheckoutAsGuest && !customerSession;
  const checkoutBlockedByDisabledOptions =
    checkoutOpts.fulfillmentMethods.length === 0 || checkoutOpts.paymentMethods.length === 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (checkoutBlockedByGuestRule) {
      setError(
        lang === 'bn'
          ? 'অর্ডার করার জন্য অনুগ্রহ করে ক্রেতা অ্যাকাউন্টে লগইন করুন।'
          : 'Guest checkout is disabled by the store. Please sign in to place an order.'
      );
      return;
    }
    if (checkoutBlockedByDisabledOptions) {
      setError(
        lang === 'bn'
          ? 'বর্তমানে অনলাইন অর্ডার সাময়িকভাবে বন্ধ আছে।'
          : 'Online ordering options are temporarily paused by the store.'
      );
      return;
    }
    if (!customerName.trim()) {
      setError(lang === 'bn' ? 'আপনার নাম লিখুন।' : 'Please enter your full name.');
      return;
    }
    const cleanPhone = customerPhone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setError(
        lang === 'bn'
          ? 'সঠিক ১০ সংখ্যার মোবাইল নম্বর দিন।'
          : 'Please enter a valid 10-digit phone number.'
      );
      return;
    }
    if (fulfillmentType === 'delivery' && address.trim().length < 6) {
      setError(
        lang === 'bn'
          ? 'হোম ডেলিভারির জন্য সম্পূর্ণ ঠিকানা লিখুন।'
          : 'Please enter a complete delivery address in Jathigram area.'
      );
      return;
    }

    setPlacing(true);
    try {
      const order = await placeOnlineOrder({
        customerName,
        customerPhone: cleanPhone,
        address,
        fulfillmentType,
        paymentMethod,
        notes,
        riderTip: effectiveRiderTip,
        referralCode: sanitizeReferralCode(referralCode) || undefined,
      });
      setConfirmedOrder(order);
    } finally {
      setPlacing(false);
    }
  };

  if (confirmedOrder) {
    const whatsappUrl = buildReceiptWhatsAppUrl({
      billNo: confirmedOrder.orderCode,
      customerName: confirmedOrder.customerName,
      items: confirmedOrder.items.map((i) => ({
        name: i.nameEn,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
      subtotal: confirmedOrder.subtotal,
      discount: confirmedOrder.discount,
      deliveryCharge: confirmedOrder.deliveryCharge,
      total: confirmedOrder.total,
      paymentMethod: `${confirmedOrder.paymentMethod} (${
        confirmedOrder.fulfillmentType === 'pickup' ? 'Store Counter' : 'Home Delivery'
      })`,
    });

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="rounded-2xl bg-white border border-emerald-200 p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-8 h-8 text-[#15803D] shrink-0" />
            <div>
              <h1 className="text-2xl font-extrabold text-[#14532D]">
                {t(lang, 'orderConfirmed')}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Order ID:{' '}
                <strong className="font-mono text-slate-900">{confirmedOrder.orderCode}</strong> ·{' '}
                {t(lang, 'deliveryOption')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div className="space-y-4">
              <div className="rounded-xl bg-[#F0FDF4] border border-emerald-100 p-4 text-xs space-y-1.5">
                <div className="font-bold text-[#14532D]">{confirmedOrder.customerName}</div>
                <div className="font-mono text-slate-700">{confirmedOrder.customerPhone}</div>
                <div className="text-slate-600">{confirmedOrder.address}</div>
                <div className="pt-1 font-semibold text-[#15803D]">
                  Payment: {confirmedOrder.paymentMethod} · Status: {confirmedOrder.status}
                </div>
              </div>

              <div
                data-testid="order-confirmed-eta"
                className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-[#14532D]"
              >
                <Clock className="w-4 h-4 text-[#15803D] shrink-0" />
                <span>
                  {lang === 'bn'
                    ? `আনুমানিক ডেলিভারি সময়: ${etaBn}`
                    : `Estimated Delivery: ${etaEn}`}
                </span>
              </div>

              <div className="border-t border-slate-200 pt-3 space-y-2 text-xs">
                {confirmedOrder.items.map((item) => (
                  <div key={item.productId} className="flex justify-between">
                    <span className="text-slate-700">
                      {lang === 'bn' ? item.nameBn : item.nameEn} × {item.quantity}
                    </span>
                    <span className="font-mono tabular-nums font-semibold">
                      {formatINR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
                {(confirmedOrder.riderTip || 0) > 0 && (
                  <div
                    data-testid="confirmed-rider-tip-row"
                    className="flex justify-between text-[#15803D] font-semibold"
                  >
                    <span>
                      {lang === 'bn' ? 'ডেলিভারি রাইডার টিপ' : 'Delivery Rider Tip'}
                    </span>
                    <span className="font-mono tabular-nums">
                      +{formatINR(confirmedOrder.riderTip || 0)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold text-slate-900">
                  <span>{t(lang, 'totalPayable')}</span>
                  <span className="font-mono tabular-nums text-[#15803D]">
                    {formatINR(confirmedOrder.total)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  data-testid="confirm-download-bill-btn"
                  disabled={downloadingBill}
                  onClick={async () => {
                    setDownloadingBill(true);
                    try {
                      const { fileName } = await downloadCustomerBill(confirmedOrder, lang, 'pdf');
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
                      setDownloadingBill(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {downloadingBill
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
                  data-testid="confirm-view-bill-btn"
                  onClick={() => setBillModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-4 py-2.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100 transition-colors"
                >
                  <FileText className="w-4 h-4 text-[#15803D]" />
                  <span>{lang === 'bn' ? 'বিল দেখুন' : 'View Bill'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPage('products')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{t(lang, 'browseProducts')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setReceiptOpen({
                      billNo: confirmedOrder.orderCode,
                      dateIso: confirmedOrder.createdAt,
                      customerName: confirmedOrder.customerName,
                      customerPhone: confirmedOrder.customerPhone,
                      paymentMethod: confirmedOrder.paymentMethod,
                      items: confirmedOrder.items.map((i) => ({
                        name: i.nameEn,
                        unit: i.unit,
                        quantity: i.quantity,
                        unitPrice: i.unitPrice,
                      })),
                      subtotal: confirmedOrder.subtotal,
                      discount: confirmedOrder.discount,
                      deliveryCharge: confirmedOrder.deliveryCharge,
                      total: confirmedOrder.total,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="w-4 h-4" />
                  <span>{t(lang, 'printReceipt')}</span>
                </button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-4 py-2.5 text-xs font-semibold text-[#15803D] hover:bg-emerald-100"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            <UpiQrCard
              amount={confirmedOrder.total}
              billNo={confirmedOrder.orderCode}
              lang={lang}
            />
          </div>
        </div>

        <ReceiptModal receipt={receiptOpen} lang={lang} onClose={() => setReceiptOpen(null)} />
        <CustomerBillModal
          order={billModalOpen ? confirmedOrder : null}
          lang={lang}
          onClose={() => setBillModalOpen(false)}
          onDownloaded={(fileName) =>
            notify(
              lang === 'bn'
                ? `বিল ডাউনলোড হয়েছে: ${fileName}`
                : `Bill downloaded: ${fileName}`,
              'success'
            )
          }
        />
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">{t(lang, 'emptyCart')}</h1>
        <button
          type="button"
          onClick={() => setPage('products')}
          className="rounded-xl bg-[#15803D] px-6 py-3 text-sm font-semibold text-white hover:bg-[#14532D]"
        >
          {t(lang, 'browseProducts')}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[#14532D] mb-6">
        {t(lang, 'checkoutTitle')}
      </h1>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        <div className="lg:col-span-7 space-y-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-[#DC2626]"
            >
              {error}
            </div>
          )}

          {checkoutBlockedByGuestRule && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-900">
                <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">
                    {lang === 'bn' ? 'ক্রেতা লগইন আবশ্যক' : 'Customer Sign-In Required'}
                  </div>
                  <p className="mt-0.5">
                    {lang === 'bn'
                      ? 'গেস্ট চেকআউট বর্তমানে বন্ধ আছে। অর্ডার সম্পন্ন করতে আপনার মোবাইল বা ইমেইল দিয়ে লগইন করুন।'
                      : 'Guest checkout is currently turned off by the store owner. Please sign in to complete your order.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openLoginPage('customer')}
                className="rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D] shrink-0"
              >
                {lang === 'bn' ? 'ক্রেতা লগইন' : 'Customer Login'}
              </button>
            </div>
          )}

          {/* Fulfillment Selector */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              {lang === 'bn' ? '১. ডেলিভারি মাধ্যম' : '1. Delivery Method'}
            </h2>
            {checkoutOpts.fulfillmentMethods.length === 0 ? (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 font-medium">
                {lang === 'bn'
                  ? 'হোম ডেলিভারি বর্তমানে স্টোর মালিক দ্বারা সাময়িকভাবে বন্ধ রাখা হয়েছে।'
                  : 'Home Delivery is currently paused by the store owner.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {featureToggles.homeDelivery && (
                  <button
                    type="button"
                    data-testid="checkout-home-delivery-option"
                    onClick={() => setFulfillmentType('delivery')}
                    className={`rounded-xl border-2 p-4 text-left transition-colors ${
                      fulfillmentType === 'delivery'
                        ? 'border-[#15803D] bg-[#F0FDF4]'
                        : 'border-slate-200 bg-white hover:border-emerald-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                      <Truck className="w-4 h-4 text-[#15803D]" />
                      <span>{t(lang, 'deliveryOption')}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {cartSubtotal >= STORE_INFO.freeDeliveryThreshold
                        ? lang === 'bn'
                          ? 'ফ্রি ডেলিভারি আনলক হয়েছে!'
                          : 'Free delivery unlocked (order ₹500+)'
                        : lang === 'bn'
                          ? `ডেলিভারি চার্জ ₹${STORE_INFO.deliveryCharge} (₹৫০০+ এ ফ্রি)`
                          : `₹${STORE_INFO.deliveryCharge} charge (Free above ₹${STORE_INFO.freeDeliveryThreshold})`}
                    </p>
                  </button>
                )}

                {/* 5 km Delivery Area & Estimated Delivery Time Green Info Box + Optional GPS Check */}
                <div
                  data-testid="checkout-delivery-info-box"
                  className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2 text-xs font-bold text-[#14532D] leading-relaxed">
                      <MapPin className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                      <span>
                        {lang === 'bn'
                          ? `ডেলিভারি এলাকা: জঠিগ্রামের ${radiusBn} কিমি এলাকার মধ্যে • আনুমানিক ডেলিভারি সময়: ${etaBn}`
                          : `Delivery Area: Within ${radiusEn} km of Jathigram • Estimated Delivery Time: ${etaEn}`}
                      </span>
                    </div>
                    <button
                      type="button"
                      data-testid="check-gps-distance-btn"
                      onClick={handleCheckMyDistance}
                      disabled={gpsChecking}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-50 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                    >
                      <LocateFixed className="w-3.5 h-3.5 text-[#15803D]" />
                      <span>
                        {gpsChecking
                          ? lang === 'bn'
                            ? 'দূরত্ব যাচাই হচ্ছে...'
                            : 'Checking GPS...'
                          : lang === 'bn'
                            ? 'আমার দূরত্ব যাচাই করুন (GPS)'
                            : 'Check My Distance (GPS)'}
                      </span>
                    </button>
                  </div>

                  {gpsResult && gpsResult.withinRadius && (
                    <div
                      data-testid="gps-within-radius-badge"
                      className="rounded-lg bg-emerald-100/90 border border-emerald-300 px-3 py-2 text-xs font-bold text-[#14532D] flex flex-wrap items-center justify-between gap-2"
                    >
                      <span>
                        {lang === 'bn'
                          ? `✅ আপনি আমাদের ${radiusBn} কিমি ডেলিভারি এলাকার মধ্যে আছেন (${etaBn}ে ডেলিভারি)`
                          : `✅ You are within our ${radiusEn} km delivery area (${etaShortEn} delivery)`}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#15803D]">
                        {lang === 'bn'
                          ? `দূরত্ব: ${toBengaliDigits(gpsResult.distanceKm)} কিমি`
                          : `${gpsResult.distanceKm} km away`}
                      </span>
                    </div>
                  )}

                  {gpsResult && !gpsResult.withinRadius && (
                    <div
                      data-testid="gps-outside-radius-warning"
                      className="rounded-lg bg-amber-50 border border-amber-300 px-3 py-2.5 text-xs font-semibold text-amber-900 space-y-2"
                    >
                      <div className="leading-relaxed">
                        {lang === 'bn'
                          ? `⚠️ আপনার অবস্থান আমাদের ${radiusBn} কিমি ডেলিভারি এলাকার বাইরে মনে হচ্ছে। অর্ডার করার আগে অনুগ্রহ করে ${STORE_INFO.phone} নম্বরে হোয়াটসঅ্যাপে যোগাযোগ করুন।`
                          : `⚠️ Your location appears outside our ${radiusEn} km delivery zone. Please contact ${STORE_INFO.phone} on WhatsApp before ordering.`}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-amber-800">
                          {lang === 'bn'
                            ? `আনুমানিক দূরত্ব: ${toBengaliDigits(gpsResult.distanceKm)} কিমি`
                            : `Measured distance: ${gpsResult.distanceKm} km from store`}
                        </span>
                        <a
                          href={`${STORE_INFO.whatsappBaseUrl}?text=${encodeURIComponent(
                            `Hello ${STORE_INFO.name}, my GPS shows ${gpsResult.distanceKm} km from Jathigram. Can you deliver to my address?`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#14532D]"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>
                            {lang === 'bn'
                              ? `হোয়াটসঅ্যাপ (${STORE_INFO.phone})`
                              : `WhatsApp ${STORE_INFO.phone}`}
                          </span>
                        </a>
                      </div>
                    </div>
                  )}

                  {gpsError && (
                    <div
                      data-testid="gps-error-notice"
                      className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs text-slate-600"
                    >
                      {gpsError}
                    </div>
                  )}

                  <div className="pt-1 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      data-testid="checkout-toggle-map-btn"
                      onClick={() => setShowZoneMap((prev) => !prev)}
                      className="text-xs font-bold text-[#15803D] hover:text-[#14532D] underline underline-offset-2"
                    >
                      {showZoneMap
                        ? lang === 'bn'
                          ? 'ডেলিভারি জোন ম্যাপ লুকান'
                          : 'Hide Delivery Zone Map'
                        : lang === 'bn'
                          ? 'Google Maps-এ ৫ কিমি ডেলিভারি এলাকা দেখুন'
                          : 'View Delivery Zone on Google Maps'}
                    </button>
                  </div>

                  {showZoneMap && (
                    <div className="pt-1">
                      <StoreLocationMap
                        storeLat={deliverySettings.storeLat}
                        storeLng={deliverySettings.storeLng}
                        deliveryRadiusKm={deliverySettings.deliveryRadiusKm}
                        lang={lang}
                        isOnline={isOnline}
                        customerPoint={gpsPoint}
                        customerDistanceKm={gpsResult?.distanceKm ?? null}
                        withinRadius={gpsResult?.withinRadius ?? null}
                        compact
                        testId="checkout-google-map"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Customer Details */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              {lang === 'bn' ? '২. ক্রেতার তথ্য' : '2. Customer Details'}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="checkout-name" className="block text-xs font-semibold text-slate-700">
                  {t(lang, 'yourName')} *
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="checkout-phone" className="block text-xs font-semibold text-slate-700">
                  {t(lang, 'mobileNumber')} *
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:border-[#15803D] focus:outline-none"
                />
              </div>
            </div>

            {fulfillmentType === 'delivery' && (
              <div className="space-y-1.5">
                <label htmlFor="checkout-address" className="block text-xs font-semibold text-slate-700">
                  {lang === 'bn' ? 'সম্পূর্ণ ঠিকানা (জাঠিগ্রাম)' : 'Delivery Address (Jathigram)'} *
                </label>
                <textarea
                  id="checkout-address"
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Para / Village / Landmark, Jathigram, West Bengal"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="checkout-notes" className="block text-xs font-semibold text-slate-700">
                {t(lang, 'optionalNotes')}
              </label>
              <input
                id="checkout-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="checkout-referral-code"
                className="block text-xs font-semibold text-slate-700"
              >
                {lang === 'bn'
                  ? 'রেফারেল / এজেন্ট কোড (ঐচ্ছিক)'
                  : 'Referral / Agent Code (Optional)'}
              </label>
              <input
                id="checkout-referral-code"
                data-testid="checkout-referral-code-input"
                type="text"
                maxLength={24}
                value={referralCode}
                onChange={(e) => setReferralCode(sanitizeReferralCode(e.target.value))}
                placeholder={
                  lang === 'bn'
                    ? 'যেমন: SHJ-RET-RET1 বা বন্ধুর কোড'
                    : 'e.g. SHJ-RET-RET1 or friend referral code'
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono uppercase focus:border-[#15803D] focus:outline-none placeholder:font-sans placeholder:normal-case placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              {lang === 'bn' ? '৩. পেমেন্ট পদ্ধতি' : '3. Payment Method'}
            </h2>
            {checkoutOpts.paymentMethods.length === 0 ? (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 font-medium">
                {lang === 'bn'
                  ? 'UPI এবং ক্যাশ অন ডেলিভারি বর্তমানে বন্ধ আছে।'
                  : 'Online UPI and Cash on Delivery are currently paused by the store owner.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {featureToggles.onlineUpiPayment && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('UPI')}
                    className={`rounded-xl border-2 p-4 text-left ${
                      paymentMethod === 'UPI'
                        ? 'border-[#15803D] bg-[#F0FDF4]'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="font-bold text-sm text-[#14532D]">{t(lang, 'paymentUpi')}</div>
                    <div className="text-xs text-slate-600 font-mono mt-1">{STORE_INFO.upiId}</div>
                  </button>
                )}
                {featureToggles.cashOnDelivery && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('COD')}
                    className={`rounded-xl border-2 p-4 text-left ${
                      paymentMethod === 'COD'
                        ? 'border-[#15803D] bg-[#F0FDF4]'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="font-bold text-sm text-slate-900">{t(lang, 'paymentCod')}</div>
                    <div className="text-xs text-slate-600 mt-1">
                      {lang === 'bn'
                        ? 'হোম ডেলিভারিতে নগদ পরিশোধ করুন'
                        : 'Pay cash upon home delivery'}
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Optional Add Tip for Delivery Rider (Home Delivery only) */}
          {fulfillmentType === 'delivery' && (
            <div
              data-testid="checkout-rider-tip-section"
              className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <HeartHandshake className="w-4 h-4 text-[#15803D] shrink-0" />
                    <h2 className="text-sm font-bold text-slate-900">
                      {lang === 'bn'
                        ? '৪. ডেলিভারি রাইডারের জন্য টিপ যোগ করুন (ঐচ্ছিক)'
                        : '4. Add Tip for Delivery Rider (Optional)'}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500">
                    {lang === 'bn'
                      ? 'আপনার সম্পূর্ণ টিপ সরাসরি ডেলিভারি রাইডার পাবেন এবং দৈনিক ক্যাশ সেটেলমেন্টে যুক্ত হবে।'
                      : '100% of your tip goes directly to your delivery rider and is tracked in their daily settlement.'}
                  </p>
                </div>
                {effectiveRiderTip > 0 && (
                  <button
                    type="button"
                    data-testid="checkout-tip-clear-btn"
                    onClick={() => {
                      setRiderTip(0);
                      setCustomTipInput('');
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 shrink-0"
                  >
                    {lang === 'bn' ? 'বাদ দিন' : 'Remove'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {RIDER_TIP_PRESETS.map((amount) => {
                  const selected = effectiveRiderTip === amount && customTipInput === '';
                  return (
                    <button
                      key={amount}
                      type="button"
                      data-testid={`checkout-tip-preset-${amount}`}
                      aria-pressed={selected}
                      onClick={() => {
                        if (selected) {
                          setRiderTip(0);
                        } else {
                          setRiderTip(amount);
                        }
                        setCustomTipInput('');
                      }}
                      className={`rounded-xl border-2 py-2.5 px-3 text-center font-mono tabular-nums text-sm font-extrabold transition-colors ${
                        selected
                          ? 'border-[#15803D] bg-[#15803D] text-white'
                          : 'border-slate-200 bg-white text-[#14532D] hover:border-emerald-300 hover:bg-[#F0FDF4]'
                      }`}
                    >
                      ₹{lang === 'bn' ? toBengaliDigits(amount) : amount}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2.5 pt-0.5">
                <label
                  htmlFor="checkout-custom-tip"
                  className="text-xs font-semibold text-slate-600 whitespace-nowrap"
                >
                  {lang === 'bn' ? 'অন্যান্য পরিমাণ (₹):' : 'Custom amount (₹):'}
                </label>
                <input
                  id="checkout-custom-tip"
                  data-testid="checkout-tip-custom-input"
                  type="number"
                  min={0}
                  max={5000}
                  step={1}
                  inputMode="numeric"
                  value={customTipInput}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setCustomTipInput(raw);
                    setRiderTip(sanitizeRiderTip(raw, 'delivery'));
                  }}
                  placeholder="0"
                  className="w-28 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono font-bold text-slate-900 focus:border-[#15803D] focus:outline-none"
                />
                {effectiveRiderTip > 0 && (
                  <span className="text-xs font-bold text-[#15803D]">
                    {lang === 'bn'
                      ? `ধন্যবাদ! +${formatINR(effectiveRiderTip)} যোগ হয়েছে`
                      : `Thank you! +${formatINR(effectiveRiderTip)} added`}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Order Summary Sidebar */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            {lang === 'bn' ? 'অর্ডার সারাংশ' : 'Order Summary'}
          </h2>
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
            {cart.map((c) => {
              const p = productMap.get(c.productId);
              if (!p) return null;
              return (
                <div key={c.productId} className="py-2.5 flex justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {lang === 'bn' ? p.nameBn : p.nameEn}
                    </div>
                    <div className="text-slate-500">
                      {c.quantity} × {formatINR(p.salePrice)}
                    </div>
                  </div>
                  <div className="font-mono tabular-nums font-bold text-slate-900">
                    {formatINR(p.salePrice * c.quantity)}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-200 pt-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>{t(lang, 'subtotal')}</span>
              <span className="font-mono tabular-nums">{formatINR(cartSubtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{t(lang, 'deliveryCharge')}</span>
              <span className="font-mono tabular-nums font-semibold text-[#15803D]">
                {deliveryCharge === 0 ? t(lang, 'free') : formatINR(deliveryCharge)}
              </span>
            </div>
            {effectiveRiderTip > 0 && (
              <div
                data-testid="checkout-summary-rider-tip"
                className="flex justify-between text-[#15803D] font-semibold"
              >
                <span>{lang === 'bn' ? 'ডেলিভারি রাইডার টিপ' : 'Delivery Rider Tip'}</span>
                <span className="font-mono tabular-nums">+{formatINR(effectiveRiderTip)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-extrabold text-slate-900 pt-2 border-t border-slate-200">
              <span>{t(lang, 'totalPayable')}</span>
              <span className="font-mono tabular-nums text-[#15803D]">
                {formatINR(totalPayable)}
              </span>
            </div>
          </div>

          {paymentMethod === 'UPI' && featureToggles.onlineUpiPayment && (
            <div className="pt-2">
              <UpiQrCard amount={totalPayable} billNo="PREVIEW" lang={lang} compact />
            </div>
          )}

          <button
            type="submit"
            disabled={placing || checkoutBlockedByGuestRule || checkoutBlockedByDisabledOptions}
            className="w-full rounded-xl bg-[#15803D] py-3.5 text-sm font-bold text-white hover:bg-[#14532D] disabled:opacity-50 transition-colors"
          >
            {placing ? 'Processing...' : `${t(lang, 'placeOrder')} · ${formatINR(totalPayable)}`}
          </button>
        </div>
      </form>
    </div>
  );
};
