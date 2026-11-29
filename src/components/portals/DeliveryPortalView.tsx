import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  BellOff,
  CheckCircle2,
  Cloud,
  CloudOff,
  LocateFixed,
  Navigation,
  Phone,
  Power,
  QrCode,
  Radio,
  RefreshCw,
  Truck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/storeLogic';
import { UpiQrCard } from '../shared/UpiQrCard';
import { ECommissionWalletCard } from '../shared/ECommissionWalletCard';
import { HighPendingAlarmBanner } from './HighPendingAlarmBanner';

export const DeliveryPortalView: React.FC = () => {
  const {
    lang,
    orders,
    updateOrderStatus,
    notify,
    firebaseConfigured,
    isOwnerFirebaseAuthed,
    isRealtimeOrdersConnected,
    loginWithGoogleOwner,
    deliveryDutyOn,
    setDeliveryDutyOn,
    staffSession,
    staffAccounts,
    riderLocations,
    updateRiderLiveLocation,
  } = useStore();
  const [qrOrderId, setQrOrderId] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'watching' | 'error'>('idle');
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsRetryNonce, setGpsRetryNonce] = useState(0);
  const watchIdRef = useRef<number | null>(null);

  const activeRiderId =
    staffSession?.role === 'delivery' && staffSession.staffId
      ? staffSession.staffId
      : 'staff-delivery';

  const activeRiderAccount = staffAccounts.find((s) => s.id === activeRiderId);
  const activeRiderName =
    activeRiderAccount?.name ||
    (staffSession?.role === 'delivery' ? staffSession.displayName : 'Delivery Rider (Jathigram)');
  const activeRiderPhone = activeRiderAccount?.phone;

  const currentRiderLocation = riderLocations.find((r) => r.id === activeRiderId) || null;

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  // Automatically share live GPS coordinates while Delivery Rider Duty is ON
  useEffect(() => {
    if (!deliveryDutyOn) {
      stopGpsWatch();
      setGpsStatus('idle');
      setGpsError(null);
      return undefined;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('error');
      setGpsError(
        lang === 'bn'
          ? 'এই ব্রাউজারে GPS লোকেশন সাপোর্ট নেই।'
          : 'GPS geolocation is not supported on this browser.'
      );
      return undefined;
    }

    setGpsStatus('watching');
    setGpsError(null);

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsStatus('watching');
        setGpsError(null);
        updateRiderLiveLocation(activeRiderId, {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : undefined,
          dutyOn: true,
          lastUpdated: new Date().toISOString(),
        }).catch(() => {});
      },
      (err) => {
        setGpsStatus('error');
        setGpsError(
          err.code === 1
            ? lang === 'bn'
              ? 'লোকেশন অনুমতি বন্ধ আছে। লাইভ ট্র্যাকিংয়ের জন্য ব্রাউজার থেকে GPS অনুমতি দিন।'
              : 'Location permission denied. Allow browser GPS access to share live rider location.'
            : lang === 'bn'
              ? 'GPS সিগন্যাল পাওয়া যায়নি। আবার চেষ্টা করুন।'
              : 'Unable to fetch GPS signal right now. Please retry.'
        );
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 15000,
      }
    );

    watchIdRef.current = watchId;

    return () => {
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId);
      }
      if (watchIdRef.current === watchId) {
        watchIdRef.current = null;
      }
    };
  }, [activeRiderId, deliveryDutyOn, gpsRetryNonce, lang, stopGpsWatch, updateRiderLiveLocation]);

  const deliveryOrders = orders.filter(
    (o) =>
      o.fulfillmentType === 'delivery' &&
      (o.status === 'Ready' || o.status === 'Out for Delivery' || o.status === 'Delivered')
  );

  const handleDispatch = async (orderId: string, orderCode: string) => {
    await updateOrderStatus(orderId, { status: 'Out for Delivery' });
    notify(
      lang === 'bn'
        ? `${orderCode} ডেলিভারির পথে মার্ক করা হয়েছে`
        : `${orderCode} marked Out for Delivery`,
      'success'
    );
  };

  const handleCompleteCod = async (orderId: string, orderCode: string) => {
    await updateOrderStatus(orderId, { status: 'Delivered', paymentStatus: 'Paid' });
    notify(
      lang === 'bn'
        ? `${orderCode} ডেলিভারি সম্পন্ন ও পেমেন্ট গৃহীত`
        : `${orderCode} Delivered & Payment Collected`,
      'success'
    );
  };

  return (
    <div className="space-y-5" data-testid="delivery-portal-view">
      {/* Flashing Red High Pending Order Alarm (> 5 Pending Orders) */}
      <HighPendingAlarmBanner />

      {!firebaseConfigured && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-amber-950"
        >
          <CloudOff className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            ⚠️ Local Demo Mode: Orders only save on this device. Add Firebase Config in Settings to receive orders from other phones
          </span>
        </div>
      )}

      {firebaseConfigured && !isOwnerFirebaseAuthed && (
        <div className="rounded-2xl border border-emerald-200 bg-[#F0FDF4] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#14532D]">
          <span className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[#15803D] shrink-0" />
            <span>
              {lang === 'bn'
                ? 'অন্য ফোন থেকে রিয়েল-টাইম ডেলিভারি পেতে মালিকের Google অ্যাকাউন্ট দিয়ে সাইন ইন করুন।'
                : 'Sign in with the Owner Google account to receive cross-device deliveries in real time.'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => loginWithGoogleOwner()}
            className="rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
          >
            {lang === 'bn' ? 'Google লাইভ সিঙ্ক চালু করুন' : 'Connect Google Live Sync'}
          </button>
        </div>
      )}

      {/* Header with Prominent ON / OFF Duty Switch */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-extrabold text-[#14532D]">
              {lang === 'bn' ? 'ডেলিভারি বয় পোর্টাল' : 'Delivery Boy Portal'}
            </h1>
            {!deliveryDutyOn && (
              <span
                data-testid="delivery-duty-off-badge"
                className="inline-flex items-center gap-1.5 rounded-full bg-red-50 border border-red-200 px-2.5 py-1 text-[11px] font-extrabold text-[#DC2626]"
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'অফলাইন / ডিউটি বন্ধ' : 'Offline / Duty OFF'}</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            {lang === 'bn'
              ? 'নির্ধারিত জাঠিগ্রাম ডেলিভারি, এক-ট্যাপ কল, গুগল ম্যাপ রুট ও COD / UPI কালেকশন।'
              : 'Assigned Jathigram deliveries, one-tap Call, Google Maps directions, and COD / UPI collection.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Prominent Green/Red ON / OFF Duty Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={deliveryDutyOn}
            data-testid="delivery-duty-switch"
            onClick={() => setDeliveryDutyOn(!deliveryDutyOn)}
            className={`inline-flex items-center gap-3 rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold transition-all shadow-sm ${
              deliveryDutyOn
                ? 'bg-[#F0FDF4] border-[#15803D] text-[#14532D]'
                : 'bg-red-50 border-[#DC2626] text-[#DC2626]'
            }`}
          >
            <Power className="w-4 h-4 shrink-0" />
            <span>
              {deliveryDutyOn
                ? lang === 'bn'
                  ? 'ডেলিভারি সক্রিয়: চালু (ON)'
                  : 'Delivery Active: ON'
                : lang === 'bn'
                  ? 'ডেলিভারি সক্রিয়: বন্ধ (OFF)'
                  : 'Delivery Active: OFF'}
            </span>
            <span
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                deliveryDutyOn ? 'bg-[#15803D]' : 'bg-[#DC2626]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  deliveryDutyOn ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </span>
          </button>

          {isRealtimeOrdersConnected && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0FDF4] border border-emerald-200 px-2.5 py-1.5 text-[11px] font-bold text-[#15803D]">
              <Radio className="w-3 h-3 animate-pulse" />
              <span>{lang === 'bn' ? 'লাইভ সিঙ্ক' : 'Live Sync'}</span>
            </span>
          )}
          <span className="font-mono text-xs font-bold text-[#15803D]">
            {deliveryOrders.length} {lang === 'bn' ? 'টি ডেলিভারি' : 'Deliveries'}
          </span>
        </div>
      </div>

      {/* Delivery Rider E-Commission Wallet */}
      <ECommissionWalletCard
        memberId={activeRiderId}
        memberName={activeRiderName}
        memberRole="delivery"
        memberPhone={activeRiderPhone}
        compact
      />

      {/* Live GPS Sharing Status Strip when Duty is ON */}
      {deliveryDutyOn && (
        <div
          data-testid="delivery-live-gps-banner"
          className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
            gpsStatus === 'error'
              ? 'border-amber-200 bg-amber-50 text-amber-950'
              : 'border-emerald-200 bg-[#F0FDF4] text-[#14532D]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {gpsStatus === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            ) : (
              <LocateFixed className="w-4 h-4 text-[#15803D] shrink-0" />
            )}
            <div className="min-w-0">
              {gpsStatus === 'error' ? (
                <span className="font-semibold">{gpsError}</span>
              ) : (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-extrabold text-[#14532D]">
                    {lang === 'bn'
                      ? 'লাইভ GPS লোকেশন শেয়ারিং সক্রিয়'
                      : 'Live GPS Location Sharing Active'}
                  </span>
                  {currentRiderLocation &&
                    currentRiderLocation.lat !== null &&
                    currentRiderLocation.lng !== null && (
                      <span
                        data-testid="delivery-live-gps-coords"
                        className="font-mono tabular-nums font-bold text-[#15803D]"
                      >
                        {currentRiderLocation.lat.toFixed(6)}, {currentRiderLocation.lng.toFixed(6)}
                      </span>
                    )}
                </div>
              )}
            </div>
          </div>

          {gpsStatus === 'error' && (
            <button
              type="button"
              onClick={() => setGpsRetryNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry GPS'}</span>
            </button>
          )}
        </div>
      )}

      {!deliveryDutyOn && (
        <div
          data-testid="delivery-duty-off-notice"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-red-900"
        >
          <span className="flex items-center gap-2">
            <BellOff className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>
              {lang === 'bn'
                ? 'অফলাইন / ডিউটি বন্ধ: ডেলিভারি প্যানেলের সাউন্ড অ্যালার্ট ও লাইভ GPS শেয়ারিং বিরতিতে আছে। পুনরায় চালু করতে সুইচটি ON করুন।'
                : 'Offline / Duty OFF: Delivery sound alerts and Live GPS sharing are paused until you switch back ON.'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setDeliveryDutyOn(true)}
            className="rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
          >
            {lang === 'bn' ? 'ডিউটি চালু করুন (ON)' : 'Switch Duty ON'}
          </button>
        </div>
      )}

      {deliveryOrders.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center">
          <Truck className="w-10 h-10 text-emerald-300 mx-auto" />
          <p className="mt-2 text-sm text-slate-600">
            {lang === 'bn'
              ? 'এই মুহূর্তে কোনো সক্রিয় ডেলিভারি নেই।'
              : 'No active deliveries assigned right now.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {deliveryOrders.map((order) => {
            const mapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              order.address || 'Jathigram, West Bengal'
            )}`;
            const isDelivered = order.status === 'Delivered';

            return (
              <div
                key={order.id}
                className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-base font-extrabold text-[#14532D]">
                      {order.orderCode}
                    </div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">
                      {order.customerName}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">{order.address}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono tabular-nums text-lg font-extrabold text-slate-900">
                      {formatINR(order.total)}
                    </div>
                    <div
                      className={`text-xs font-bold ${
                        order.paymentStatus === 'Paid' ? 'text-[#15803D]' : 'text-[#EA580C]'
                      }`}
                    >
                      {order.paymentMethod} · {order.paymentStatus}
                    </div>
                    {(order.riderTip || 0) > 0 && (
                      <div className="mt-1 inline-flex items-center rounded bg-[#F0FDF4] border border-emerald-200 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#15803D]">
                        {lang === 'bn' ? 'রাইডার টিপ:' : 'Rider Tip:'} +{formatINR(order.riderTip || 0)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`tel:+91${order.customerPhone}`}
                    className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-2 text-xs font-bold text-[#15803D] hover:bg-emerald-100"
                  >
                    <Phone className="w-4 h-4" />
                    <span>
                      {lang === 'bn' ? 'কল করুন' : 'Call'} {order.customerPhone}
                    </span>
                  </a>
                  <a
                    href={mapsLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Navigation className="w-4 h-4 text-[#15803D]" />
                    <span>{lang === 'bn' ? 'ম্যাপ রুট' : 'Maps Route'}</span>
                  </a>
                </div>

                {qrOrderId === order.id && (
                  <UpiQrCard amount={order.total} billNo={order.orderCode} lang={lang} compact />
                )}

                {!isDelivered ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {order.status === 'Ready' && (
                      <button
                        type="button"
                        onClick={() => handleDispatch(order.id, order.orderCode)}
                        className="rounded-xl bg-slate-900 py-2.5 px-4 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        {lang === 'bn' ? 'ডেলিভারি শুরু করুন' : 'Start Delivery Run'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setQrOrderId((prev) => (prev === order.id ? null : order.id))
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <QrCode className="w-4 h-4 text-[#15803D]" />
                      <span>{lang === 'bn' ? 'দোরগোড়ায় UPI QR' : 'Doorstep UPI QR'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCompleteCod(order.id, order.orderCode)}
                      className="sm:col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] py-3 text-xs font-bold text-white hover:bg-[#14532D]"
                    >
                      <Banknote className="w-4 h-4" />
                      <span>
                        {order.paymentStatus === 'Paid'
                          ? lang === 'bn'
                            ? 'ডেলিভারি সম্পন্ন কনফার্ম করুন'
                            : 'Confirm Delivery Complete'
                          : lang === 'bn'
                            ? `COD (${formatINR(order.total)}) সংগ্রহ ও ডেলিভারি সম্পন্ন`
                            : `Collect COD (${formatINR(order.total)}) & Mark Delivered`}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 py-2.5 px-4 flex items-center justify-center gap-2 text-xs font-bold text-[#15803D]">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'ডেলিভারি ও পেমেন্ট সম্পন্ন' : 'Delivered & Settled'}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
