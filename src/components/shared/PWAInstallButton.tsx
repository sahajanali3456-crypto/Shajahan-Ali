import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { Lang } from '../../types/store';
import { t } from '../../data/i18n';

interface PWAInstallButtonProps {
  lang: Lang;
  variant?: 'compact' | 'full';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'full'
            ? 'inline-flex items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap'
            : 'inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-[#15803D] hover:bg-[#F0FDF4] transition-colors whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-4 h-4" />
        <span>{t(lang, 'installApp')}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install SHAJAHAN MINI SUPER STORE App"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#15803D] font-bold">
                <Smartphone className="w-5 h-5" />
                <span>
                  {lang === 'bn' ? 'হোম স্ক্রিনে ইনস্টল করুন' : 'Install on Your Device'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              {isIOS
                ? lang === 'bn'
                  ? '১. Safari ব্রাউজারের নিচে Share বাটনে ট্যাপ করুন। ২. "Add to Home Screen" বেছে নিন। অফলাইনেও POS ও স্টোর ব্যবহার করতে পারবেন।'
                  : '1. Tap the Share button in Safari toolbar. 2. Scroll down and tap "Add to Home Screen" to use SHAJAHAN MINI SUPER STORE offline.'
                : lang === 'bn'
                  ? 'ব্রাউজারের মেনু (⋮) থেকে "Install App" বা "Add to Home Screen" বেছে নিন। এতে অ্যাপটি অফলাইনেও দ্রুত কাজ করবে।'
                  : 'Open your browser menu (⋮) and choose "Install App" or "Add to Home Screen" for full offline POS and quick storefront access.'}
            </p>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-lg bg-[#15803D] py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors"
            >
              {lang === 'bn' ? 'বুঝেছি' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
