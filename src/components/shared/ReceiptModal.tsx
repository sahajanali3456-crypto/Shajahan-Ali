import React from 'react';
import { MessageCircle, Printer, X } from 'lucide-react';
import { STORE_INFO } from '../../data/storeConfig';
import { Lang } from '../../types/store';
import { t } from '../../data/i18n';
import { buildReceiptWhatsAppUrl, formatINR } from '../../utils/storeLogic';
import { StoreLogo } from './StoreLogo';
import { UpiQrCard } from './UpiQrCard';

export interface ReceiptPayload {
  billNo: string;
  dateIso: string;
  customerName: string;
  customerPhone?: string;
  paymentMethod: string;
  cashAmount?: number;
  upiAmount?: number;
  items: { name: string; unit?: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  discount: number;
  deliveryCharge?: number;
  total: number;
}

interface ReceiptModalProps {
  receipt: ReceiptPayload | null;
  lang: Lang;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ receipt, lang, onClose }) => {
  if (!receipt) return null;

  const isSplitPayment =
    receipt.paymentMethod === 'CASH_UPI' &&
    typeof receipt.cashAmount === 'number' &&
    typeof receipt.upiAmount === 'number';

  const paymentSummaryText = isSplitPayment
    ? lang === 'bn'
      ? `ক্যাশ ${formatINR(receipt.cashAmount!)} + ইউপিআই ${formatINR(receipt.upiAmount!)}`
      : `Cash ${formatINR(receipt.cashAmount!)} + UPI ${formatINR(receipt.upiAmount!)}`
    : receipt.paymentMethod;

  const qrAmount = isSplitPayment ? receipt.upiAmount! : receipt.total;

  const whatsappUrl = buildReceiptWhatsAppUrl({
    billNo: receipt.billNo,
    customerName: receipt.customerName,
    items: receipt.items,
    subtotal: receipt.subtotal,
    discount: receipt.discount,
    deliveryCharge: receipt.deliveryCharge,
    total: receipt.total,
    paymentMethod: receipt.paymentMethod,
    cashAmount: receipt.cashAmount,
    upiAmount: receipt.upiAmount,
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Receipt ${receipt.billNo}`}
    >
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-[#F0FDF4] no-print">
          <h2 className="text-sm font-bold text-[#14532D]">
            {lang === 'bn' ? 'রিসিট ও ডায়নামিক UPI QR' : 'Official Receipt & UPI QR'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt modal"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-emerald-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div id="printable-receipt" className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="text-center border-b border-dashed border-slate-300 pb-4">
            <div className="flex justify-center mb-2">
              <StoreLogo size="sm" showText={false} />
            </div>
            <div className="font-extrabold text-base text-[#14532D] tracking-tight">
              {STORE_INFO.name}
            </div>
            <div className="text-xs text-slate-600 mt-0.5">Jathigram, West Bengal</div>
            <div className="text-xs text-slate-600 font-mono mt-0.5">
              Ph: {STORE_INFO.phone} · {STORE_INFO.email}
            </div>
          </div>

          <div className="flex items-start justify-between gap-2 text-xs text-slate-600 border-b border-slate-200 pb-3">
            <div>
              <div className="font-mono font-semibold text-slate-900">Bill #{receipt.billNo}</div>
              <div>{new Date(receipt.dateIso).toLocaleString()}</div>
            </div>
            <div className="text-right">
              <div className="font-semibold text-slate-900">{receipt.customerName}</div>
              <div data-testid="receipt-payment-summary" className="font-semibold text-[#14532D]">
                {lang === 'bn' ? 'পেমেন্ট:' : 'Payment:'} {paymentSummaryText}
              </div>
            </div>
          </div>

          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-1.5 text-left font-medium">Item</th>
                <th className="py-1.5 text-right font-medium">Qty</th>
                <th className="py-1.5 text-right font-medium">Rate</th>
                <th className="py-1.5 text-right font-medium">Amt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {receipt.items.map((item, idx) => (
                <tr key={`${item.name}-${idx}`}>
                  <td className="py-2 pr-2 text-slate-900 font-medium">
                    {item.name}
                    {item.unit ? <span className="text-slate-400"> ({item.unit})</span> : null}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-700">
                    {item.quantity}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-700">
                    {formatINR(item.unitPrice)}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatINR(item.quantity * item.unitPrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="border-t border-dashed border-slate-300 pt-3 space-y-1 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>{t(lang, 'subtotal')}</span>
              <span className="font-mono tabular-nums">{formatINR(receipt.subtotal)}</span>
            </div>
            {receipt.discount > 0 && (
              <div className="flex justify-between text-[#15803D]">
                <span>Discount</span>
                <span className="font-mono tabular-nums">-{formatINR(receipt.discount)}</span>
              </div>
            )}
            {receipt.deliveryCharge !== undefined && (
              <div className="flex justify-between text-slate-600">
                <span>{t(lang, 'deliveryCharge')}</span>
                <span className="font-mono tabular-nums">
                  {receipt.deliveryCharge === 0 ? t(lang, 'free') : formatINR(receipt.deliveryCharge)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
              <span>{t(lang, 'totalPayable')}</span>
              <span className="font-mono tabular-nums text-[#15803D]">
                {formatINR(receipt.total)}
              </span>
            </div>
            {isSplitPayment && (
              <div
                data-testid="receipt-split-breakdown"
                className="mt-2 rounded-lg bg-[#F0FDF4] border border-emerald-200 px-3 py-2 space-y-1 text-xs"
              >
                <div className="font-bold text-[#14532D]">
                  {lang === 'bn'
                    ? `পেমেন্ট: ক্যাশ ${formatINR(receipt.cashAmount!)} + ইউপিআই ${formatINR(receipt.upiAmount!)}`
                    : `Payment: Cash ${formatINR(receipt.cashAmount!)} + UPI ${formatINR(receipt.upiAmount!)}`}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-700 font-mono tabular-nums">
                  <span>{lang === 'bn' ? 'ক্যাশ প্রাপ্ত:' : 'Cash Received:'}</span>
                  <span className="font-bold">{formatINR(receipt.cashAmount!)}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-700 font-mono tabular-nums">
                  <span>{lang === 'bn' ? 'ইউপিআই অংশ:' : 'UPI Portion:'}</span>
                  <span className="font-bold text-[#15803D]">{formatINR(receipt.upiAmount!)}</span>
                </div>
              </div>
            )}
          </div>

          {qrAmount > 0 && (
            <UpiQrCard
              amount={qrAmount}
              billNo={receipt.billNo}
              lang={lang}
              compact
              splitCashAmount={isSplitPayment ? receipt.cashAmount : undefined}
            />
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 px-5 py-4 border-t border-slate-200 bg-slate-50 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>{t(lang, 'printReceipt')}</span>
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{t(lang, 'whatsappReceipt')}</span>
          </a>
        </div>
      </div>
    </div>
  );
};
