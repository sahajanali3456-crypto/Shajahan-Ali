import React from 'react';
import { BellRing, ExternalLink, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/storeLogic';

export const NewOrderAlertBanner: React.FC = () => {
  const { lang, activeOrderAlert, dismissOrderAlert, viewOrderFromAlert } = useStore();

  if (!activeOrderAlert) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      data-testid="new-order-alert-banner"
      className="fixed top-20 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl bg-white border-2 border-[#15803D] shadow-2xl overflow-hidden no-print"
    >
      <div className="bg-[#15803D] px-4 py-2.5 flex items-center justify-between gap-2 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/20 shrink-0">
            <BellRing className="w-3.5 h-3.5 animate-bounce" />
          </span>
          <span className="text-xs font-extrabold tracking-wide uppercase truncate">
            {lang === 'bn' ? 'নতুন অর্ডার এসেছে!' : 'New Order Received!'}
          </span>
        </div>
        <button
          type="button"
          onClick={dismissOrderAlert}
          data-testid="new-order-alert-close-btn"
          aria-label={lang === 'bn' ? 'বিজ্ঞপ্তি বন্ধ করুন' : 'Dismiss order notification'}
          className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 bg-[#F0FDF4]/60 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div
              className="font-mono text-sm font-extrabold text-[#14532D] truncate"
              data-testid="new-order-alert-code"
            >
              {activeOrderAlert.orderCode}
            </div>
            <div
              className="text-xs font-semibold text-slate-800 truncate mt-0.5"
              data-testid="new-order-alert-customer"
            >
              {activeOrderAlert.customerName}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {activeOrderAlert.orderType === 'wholesale'
                ? lang === 'bn'
                  ? 'পাইকারি অর্ডার'
                  : 'Wholesale Order'
                : lang === 'bn'
                  ? 'খুচরা অর্ডার'
                  : 'Customer Order'}{' '}
              · {activeOrderAlert.paymentMethod}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div
              className="font-mono tabular-nums text-base font-extrabold text-[#15803D]"
              data-testid="new-order-alert-total"
            >
              {formatINR(activeOrderAlert.total)}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {activeOrderAlert.items.length}{' '}
              {lang === 'bn'
                ? 'আইটেম'
                : activeOrderAlert.items.length === 1
                  ? 'item'
                  : 'items'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={viewOrderFromAlert}
            data-testid="new-order-alert-view-btn"
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D] transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'অর্ডার দেখুন' : 'View Order'}</span>
          </button>
          <button
            type="button"
            onClick={dismissOrderAlert}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
          >
            {lang === 'bn' ? 'বন্ধ' : 'Dismiss'}
          </button>
        </div>
      </div>
    </div>
  );
};
