import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, LocateFixed, MapPin, RotateCcw, Save, Truck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { buildDeliveryPromiseText } from '../../utils/storeLogic';

export const DeliverySettingsCard: React.FC = () => {
  const { lang, deliverySettings, updateDeliverySettings, resetDeliverySettings } = useStore();

  const [radiusKm, setRadiusKm] = useState(String(deliverySettings.deliveryRadiusKm));
  const [timeEn, setTimeEn] = useState(deliverySettings.estimatedDeliveryTimeEn);
  const [timeBn, setTimeBn] = useState(deliverySettings.estimatedDeliveryTimeBn);
  const [storeLat, setStoreLat] = useState(String(deliverySettings.storeLat));
  const [storeLng, setStoreLng] = useState(String(deliverySettings.storeLng));
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    setRadiusKm(String(deliverySettings.deliveryRadiusKm));
    setTimeEn(deliverySettings.estimatedDeliveryTimeEn);
    setTimeBn(deliverySettings.estimatedDeliveryTimeBn);
    setStoreLat(String(deliverySettings.storeLat));
    setStoreLng(String(deliverySettings.storeLng));
  }, [deliverySettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    setSaving(true);
    try {
      const res = await updateDeliverySettings({
        deliveryRadiusKm: radiusKm,
        estimatedDeliveryTimeEn: timeEn,
        estimatedDeliveryTimeBn: timeBn,
        storeLat,
        storeLng,
      });
      if (!res.ok) {
        setError(res.error || 'Failed to save delivery settings.');
      } else {
        setSavedMsg(
          lang === 'bn'
            ? 'ডেলিভারি এলাকা, সময় ও স্টোর GPS সফলভাবে আপডেট হয়েছে।'
            : 'Delivery radius, estimated time, and store GPS coordinates saved.'
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUseCurrentGps = () => {
    setError('');
    setSavedMsg('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError(
        lang === 'bn'
          ? 'এই ব্রাউজারে GPS লোকেশন সাপোর্ট করে না।'
          : 'GPS Geolocation is not supported in this browser.'
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setStoreLat(pos.coords.latitude.toFixed(6));
        setStoreLng(pos.coords.longitude.toFixed(6));
        setLocating(false);
        setSavedMsg(
          lang === 'bn'
            ? 'বর্তমান ডিভাইস GPS বসানো হয়েছে — এখন সংরক্ষণ করুন।'
            : 'Current device GPS captured — click Save to apply.'
        );
      },
      () => {
        setLocating(false);
        setError(
          lang === 'bn'
            ? 'GPS অবস্থান পাওয়া যায়নি। অনুগ্রহ করে ম্যানুয়ালি Latitude ও Longitude লিখুন।'
            : 'Could not read device GPS. Please allow location access or enter Latitude/Longitude manually.'
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleReset = async () => {
    setError('');
    setSavedMsg('');
    await resetDeliverySettings();
  };

  const previewSettings = {
    ...deliverySettings,
    deliveryRadiusKm:
      Number.isFinite(Number(radiusKm)) && Number(radiusKm) > 0
        ? Number(radiusKm)
        : deliverySettings.deliveryRadiusKm,
    estimatedDeliveryTimeEn: timeEn.trim() || deliverySettings.estimatedDeliveryTimeEn,
    estimatedDeliveryTimeBn: timeBn.trim() || deliverySettings.estimatedDeliveryTimeBn,
  };

  return (
    <form
      onSubmit={handleSave}
      data-testid="delivery-settings-card"
      className="rounded-2xl bg-white border border-emerald-200 p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-emerald-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-base font-extrabold text-[#14532D]">
            <Truck className="w-5 h-5 text-[#15803D]" />
            <span>
              {lang === 'bn'
                ? 'ডেলিভারি এলাকা, সময় ও স্টোর GPS সেটিংস'
                : 'Delivery Area, Estimated Time & Store GPS Settings'}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            {lang === 'bn'
              ? 'জঠিগ্রাম স্টোরের ডেলিভারি রেডিয়াস (কিমি), আনুমানিক ডেলিভারি সময় এবং GPS কোঅর্ডিনেট এখান থেকে পরিবর্তন করুন। পরিবর্তন সাথে সাথে হোম পেজ ও চেকআউটে আপডেট হবে।'
              : 'Configure the delivery radius (km), estimated delivery time, and Jathigram store GPS coordinates. Updates reflect immediately on the Home page and Checkout distance check.'}
          </p>
        </div>

        <button
          type="button"
          data-testid="use-store-gps-btn"
          onClick={handleUseCurrentGps}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3.5 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-100 disabled:opacity-60 transition-colors shrink-0"
        >
          <LocateFixed className="w-3.5 h-3.5 text-[#15803D]" />
          <span>
            {locating
              ? lang === 'bn'
                ? 'GPS খোঁজা হচ্ছে...'
                : 'Locating GPS...'
              : lang === 'bn'
                ? 'বর্তমান GPS ব্যবহার করুন'
                : 'Use Current GPS'}
          </span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-[#DC2626]"
        >
          {error}
        </div>
      )}

      {savedMsg && (
        <div
          data-testid="delivery-settings-saved-notice"
          className="rounded-xl bg-[#F0FDF4] border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-[#14532D] flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <label className="block space-y-1.5 text-xs">
          <span className="font-bold text-slate-700 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#15803D]" />
            <span>{lang === 'bn' ? 'ডেলিভারি রেডিয়াস (কিমি)' : 'Delivery Radius (km)'}</span>
          </span>
          <input
            type="number"
            step="0.5"
            min="0.5"
            max="100"
            required
            data-testid="delivery-radius-input"
            value={radiusKm}
            onChange={(e) => setRadiusKm(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 focus:border-[#15803D] focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5 text-xs">
          <span className="font-bold text-slate-700 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#15803D]" />
            <span>
              {lang === 'bn' ? 'আনুমানিক ডেলিভারি সময় (English)' : 'Estimated Delivery Time (EN)'}
            </span>
          </span>
          <input
            type="text"
            required
            maxLength={80}
            data-testid="delivery-time-en-input"
            value={timeEn}
            onChange={(e) => setTimeEn(e.target.value)}
            placeholder="30–60 Minutes"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5 text-xs">
          <span className="font-bold text-slate-700 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#15803D]" />
            <span>
              {lang === 'bn' ? 'আনুমানিক ডেলিভারি সময় (বাংলা)' : 'Estimated Delivery Time (বাংলা)'}
            </span>
          </span>
          <input
            type="text"
            maxLength={80}
            data-testid="delivery-time-bn-input"
            value={timeBn}
            onChange={(e) => setTimeBn(e.target.value)}
            placeholder="৩০–৬০ মিনিট"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:bg-white focus:outline-none"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block space-y-1.5 text-xs">
          <span className="font-bold text-slate-700">
            {lang === 'bn'
              ? 'স্টোর GPS অক্ষাংশ — Latitude (জঠিগ্রাম)'
              : 'Store GPS Latitude (Jathigram)'}
          </span>
          <input
            type="number"
            step="0.000001"
            min="-90"
            max="90"
            required
            data-testid="store-lat-input"
            value={storeLat}
            onChange={(e) => setStoreLat(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:bg-white focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5 text-xs">
          <span className="font-bold text-slate-700">
            {lang === 'bn'
              ? 'স্টোর GPS দ্রাঘিমাংশ — Longitude (জঠিগ্রাম)'
              : 'Store GPS Longitude (Jathigram)'}
          </span>
          <input
            type="number"
            step="0.000001"
            min="-180"
            max="180"
            required
            data-testid="store-lng-input"
            value={storeLng}
            onChange={(e) => setStoreLng(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:bg-white focus:outline-none"
          />
        </label>
      </div>

      {/* Live Storefront Preview */}
      <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3.5 space-y-1 text-xs">
        <div className="font-bold text-[#14532D]">
          {lang === 'bn' ? 'স্টোরফ্রন্ট প্রিভিউ (বাংলা ও English):' : 'Live Storefront Preview (BN & EN):'}
        </div>
        <div className="text-slate-800 font-medium">
          <span className="font-bold text-[#15803D] mr-1.5">বাংলা:</span>
          {buildDeliveryPromiseText(previewSettings, 'bn')}
        </div>
        <div className="text-slate-700">
          <span className="font-bold text-[#15803D] mr-1.5">EN:</span>
          {buildDeliveryPromiseText(previewSettings, 'en')}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button
          type="submit"
          disabled={saving}
          data-testid="save-delivery-settings-btn"
          className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors"
        >
          <Save className="w-4 h-4" />
          <span>
            {saving
              ? lang === 'bn'
                ? 'সংরক্ষণ হচ্ছে...'
                : 'Saving...'
              : lang === 'bn'
                ? 'ডেলিভারি সেটিংস সংরক্ষণ করুন'
                : 'Save Delivery Settings'}
          </span>
        </button>

        <button
          type="button"
          data-testid="reset-delivery-settings-btn"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{lang === 'bn' ? 'ডিফল্ট (৫ কিমি · ৩০–৬০ মিনিট)' : 'Reset Default (5 km · 30–60 min)'}</span>
        </button>
      </div>
    </form>
  );
};
