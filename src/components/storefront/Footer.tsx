import React from 'react';
import { useStore } from '../../context/StoreContext';
import { STORE_INFO } from '../../data/storeConfig';
import { t } from '../../data/i18n';
import { StoreLogo } from '../shared/StoreLogo';
import { PWAInstallButton } from '../shared/PWAInstallButton';

export const Footer: React.FC = () => {
  const { lang, setPage } = useStore();

  return (
    <footer className="bg-white border-t border-emerald-100 mt-12 pb-20 md:pb-8 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <StoreLogo size="sm" />
          <p className="text-xs text-slate-600">
            {STORE_INFO.location} · Ph: {STORE_INFO.phone} · {STORE_INFO.email}
          </p>
          <p className="text-xs text-slate-500 font-mono">
            Official UPI: {STORE_INFO.upiId} · Hours: 07:00 AM – 10:00 PM
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
          <button type="button" onClick={() => setPage('products')} className="hover:text-[#15803D]">
            {t(lang, 'navProducts')}
          </button>
          <button
            type="button"
            onClick={() => {
              setPage('home');
              window.setTimeout(() => {
                document.getElementById('todays-offers')?.scrollIntoView({ behavior: 'smooth' });
              }, 60);
            }}
            className="hover:text-[#15803D]"
          >
            {t(lang, 'navOffers')}
          </button>
          <button type="button" onClick={() => setPage('contact')} className="hover:text-[#15803D]">
            {t(lang, 'navContact')}
          </button>
          <button
            type="button"
            onClick={() => setPage('portal')}
            className="font-semibold text-[#15803D] hover:underline"
          >
            {t(lang, 'navPortal')}
          </button>
          <PWAInstallButton lang={lang} />
        </div>
      </div>
    </footer>
  );
};
