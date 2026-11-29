import React from 'react';
import { AlertTriangle, Volume2, VolumeX } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const HighPendingAlarmBanner: React.FC = () => {
  const {
    lang,
    pendingOrdersCount,
    isHighPendingAlert,
    isHighPendingAlarmMuted,
    isHighPendingSoundPausedByDuty,
    muteHighPendingAlarm,
    unmuteHighPendingAlarm,
  } = useStore();

  if (!isHighPendingAlert) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      data-testid="high-pending-alarm-banner"
      className={`rounded-2xl border-2 border-[#DC2626] px-4 py-3.5 shadow-md flex flex-wrap items-center justify-between gap-3 transition-colors ${
        !isHighPendingAlarmMuted && !isHighPendingSoundPausedByDuty
          ? 'bg-red-600 text-white animate-pulse'
          : 'bg-red-50 text-red-900'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            !isHighPendingAlarmMuted && !isHighPendingSoundPausedByDuty
              ? 'bg-white/20 text-white'
              : 'bg-red-100 text-[#DC2626]'
          }`}
        >
          <AlertTriangle className="w-5 h-5" />
        </span>
        <div className="min-w-0">
          <div className="text-sm font-extrabold tracking-tight" data-testid="high-pending-alarm-text">
            {lang === 'bn'
              ? `⚠️ উচ্চ পেন্ডিং সতর্কতা: ${pendingOrdersCount}টি অর্ডার পেন্ডিং আছে!`
              : `⚠️ High Pending Alert: ${pendingOrdersCount} Orders Pending!`}
          </div>
          <div
            className={`text-xs font-medium mt-0.5 ${
              !isHighPendingAlarmMuted && !isHighPendingSoundPausedByDuty
                ? 'text-red-100'
                : 'text-red-700'
            }`}
          >
            {isHighPendingSoundPausedByDuty
              ? lang === 'bn'
                ? 'ডিউটি বন্ধ (OFF) থাকায় অ্যালার্ম সাউন্ড বিরতিতে আছে। ৫ বা তার কম পেন্ডিং হলে সতর্কতা স্বয়ংক্রিয়ভাবে বন্ধ হবে।'
                : 'Alarm sound paused while Duty is OFF. Alert clears automatically at 5 or fewer pending orders.'
              : isHighPendingAlarmMuted
                ? lang === 'bn'
                  ? 'অ্যালার্ম সাউন্ড মিউট করা হয়েছে। পেন্ডিং অর্ডার ৫ বা তার কমে নামলে এটি স্বয়ংক্রিয়ভাবে বন্ধ হবে।'
                  : 'Alarm silenced. Banner will automatically clear once pending orders drop to 5 or fewer.'
                : lang === 'bn'
                  ? '৫টির বেশি পেন্ডিং অর্ডার থাকায় জরুরি অ্যালার্ম বাজছে। দ্রুত অর্ডার কনফার্ম বা প্যাক করুন।'
                  : 'Urgent alarm sounding because more than 5 orders are Pending. Confirm or pack orders to clear.'}
          </div>
        </div>
      </div>

      {!isHighPendingSoundPausedByDuty && (
        <div className="flex items-center gap-2 shrink-0">
          {!isHighPendingAlarmMuted ? (
            <button
              type="button"
              onClick={muteHighPendingAlarm}
              data-testid="mute-pending-alarm-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-[#DC2626] hover:bg-red-50 shadow-sm transition-colors"
            >
              <VolumeX className="w-4 h-4" />
              <span>{lang === 'bn' ? 'অ্যালার্ম মিউট / বন্ধ করুন' : 'Mute / Silence Alarm'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={unmuteHighPendingAlarm}
              data-testid="unmute-pending-alarm-btn"
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs font-bold text-[#DC2626] hover:bg-red-100 transition-colors"
            >
              <Volume2 className="w-4 h-4" />
              <span>{lang === 'bn' ? 'মিউট করা আছে · আনমিউট' : 'Alarm Silenced · Unmute'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
