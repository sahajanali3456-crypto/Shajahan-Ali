import React, { useState } from 'react';
import {
  Clock,
  LocateFixed,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  QrCode,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { t } from '../../data/i18n';
import { STORE_INFO } from '../../data/storeConfig';
import {
  DeliveryDistanceResult,
  evaluateDeliveryDistance,
  formatRadiusLabel,
  isStoreOpenAt,
  toBengaliDigits,
} from '../../utils/storeLogic';
import { buildGoogleMapsDirectionsUrl, LatLngPoint } from '../../utils/mapsLogic';
import { PWAInstallButton } from '../shared/PWAInstallButton';
import { StoreLocationMap } from '../shared/StoreLocationMap';

export const ContactView: React.FC = () => {
  const { lang, deliverySettings, isOnline } = useStore();
  const { isOpen } = isStoreOpenAt();
  const [customerPoint, setCustomerPoint] = useState<LatLngPoint | null>(null);
  const [distanceResult, setDistanceResult] = useState<DeliveryDistanceResult | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState('');

  const directionsUrl = buildGoogleMapsDirectionsUrl(
    deliverySettings.storeLat,
    deliverySettings.storeLng,
    customerPoint
  );

  const handleLocateMe = () => {
    setGeoNotice('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoNotice(
        lang === 'bn'
          ? 'আপনার ব্রাউজারে GPS সাপোর্ট করছে না।'
          : 'GPS Geolocation is not supported by this browser.'
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCustomerPoint(pt);
        setDistanceResult(evaluateDeliveryDistance(pt.lat, pt.lng, deliverySettings));
        setLocating(false);
      },
      () => {
        setLocating(false);
        setGeoNotice(
          lang === 'bn'
            ? 'GPS অবস্থান পাওয়া যায়নি। ব্রাউজার থেকে লোকেশন অনুমতি দিন।'
            : 'Could not read your GPS location. Please allow location permission to check distance.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#14532D]">
            {lang === 'bn' ? 'যোগাযোগ ও অবস্থান' : `${t(lang, 'navContact')} & Location`}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {STORE_INFO.name} — {STORE_INFO.location}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLocateMe}
          disabled={locating}
          data-testid="contact-locate-me-btn"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2 text-xs font-bold text-[#14532D] hover:bg-[#F0FDF4] disabled:opacity-60 transition-colors self-start sm:self-auto"
        >
          <LocateFixed className="w-4 h-4 text-[#15803D]" />
          <span>
            {locating
              ? lang === 'bn'
                ? 'অবস্থান খুঁজছে...'
                : 'Finding GPS...'
              : lang === 'bn'
                ? 'ম্যাপে আমার দূরত্ব দেখুন (GPS)'
                : 'Show My Distance on Map (GPS)'}
          </span>
        </button>
      </div>

      {distanceResult && (
        <div
          data-testid="contact-distance-result"
          className={`rounded-xl px-4 py-3 text-xs font-bold border ${
            distanceResult.withinRadius
              ? 'bg-emerald-50 border-emerald-200 text-[#14532D]'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {distanceResult.withinRadius
            ? lang === 'bn'
              ? `✅ আপনি আমাদের ${formatRadiusLabel(deliverySettings.deliveryRadiusKm, 'bn')} কিমি ডেলিভারি জোনের মধ্যে আছেন (${toBengaliDigits(distanceResult.distanceKm)} কিমি দূরে)`
              : `✅ You are within our ${formatRadiusLabel(deliverySettings.deliveryRadiusKm, 'en')} km delivery zone (${distanceResult.distanceKm} km from store)`
            : lang === 'bn'
              ? `⚠️ আপনার অবস্থান দোকান থেকে ${toBengaliDigits(distanceResult.distanceKm)} কিমি দূরে (${formatRadiusLabel(deliverySettings.deliveryRadiusKm, 'bn')} কিমি এলাকার বাইরে)।`
              : `⚠️ Your location is ${distanceResult.distanceKm} km from store (outside our ${formatRadiusLabel(deliverySettings.deliveryRadiusKm, 'en')} km delivery radius).`}
        </div>
      )}

      {geoNotice && (
        <div className="rounded-xl bg-white border border-slate-200 px-4 py-2.5 text-xs text-slate-600">
          {geoNotice}
        </div>
      )}

      {/* Interactive Google Maps Platform Store Locator & 5 km Delivery Zone */}
      <StoreLocationMap
        storeLat={deliverySettings.storeLat}
        storeLng={deliverySettings.storeLng}
        deliveryRadiusKm={deliverySettings.deliveryRadiusKm}
        lang={lang}
        isOnline={isOnline}
        customerPoint={customerPoint}
        customerDistanceKm={distanceResult?.distanceKm ?? null}
        withinRadius={distanceResult?.withinRadius ?? null}
        testId="contact-google-map"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            {lang === 'bn' ? 'দোকানের অফিসিয়াল তথ্য' : 'Official Store Details'}
          </h2>

          <div className="space-y-3 text-sm text-slate-700">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#15803D] mt-1 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900">{STORE_INFO.name}</div>
                <div className="text-xs text-slate-600">{STORE_INFO.location}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#15803D] mt-1 shrink-0" />
              <div>
                <div className="font-mono font-semibold text-slate-900">
                  {STORE_INFO.phoneFormatted}
                </div>
                <div className="text-xs text-slate-600">Call & WhatsApp Orders</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#15803D] mt-1 shrink-0" />
              <div className="font-mono text-xs sm:text-sm">{STORE_INFO.email}</div>
            </div>
            <div className="flex items-start gap-3">
              <QrCode className="w-4 h-4 text-[#15803D] mt-1 shrink-0" />
              <div className="font-mono text-xs sm:text-sm">UPI ID: {STORE_INFO.upiId}</div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#15803D] mt-1 shrink-0" />
              <div>
                <div className="font-semibold text-slate-900">{STORE_INFO.hoursLabelEn}</div>
                <div className={`text-xs font-semibold ${isOpen ? 'text-[#15803D]' : 'text-[#DC2626]'}`}>
                  {isOpen ? t(lang, 'openNow') : t(lang, 'closedNow')}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 flex flex-wrap gap-2.5 border-t border-slate-100">
            <a
              href={`tel:+91${STORE_INFO.phone}`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#14532D]"
            >
              <Phone className="w-4 h-4" />
              <span>{t(lang, 'callStore')}</span>
            </a>
            <a
              href={STORE_INFO.whatsappBaseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-4 py-2.5 text-xs font-semibold text-[#15803D] hover:bg-emerald-100"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Navigation className="w-4 h-4 text-[#15803D]" />
              <span>{t(lang, 'getDirections')}</span>
            </a>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-emerald-200 p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <h2 className="text-base font-bold text-[#14532D]">
              Install SHAJAHAN MINI SUPER STORE PWA
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Install our app directly to your Android, iPhone, or PC for one-tap grocery
              ordering, daily offers, and 100% offline POS & stock management.
            </p>
          </div>
          <div>
            <PWAInstallButton lang={lang} variant="full" />
          </div>
        </div>
      </div>
    </div>
  );
};

