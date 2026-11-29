import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileImage,
  Mail,
  MapPin,
  Phone,
  Printer,
  X,
} from 'lucide-react';
import { Lang, Order } from '../../types/store';
import { buildCustomerInvoiceModel } from '../../utils/invoiceLogic';
import { downloadCustomerBill } from '../../utils/invoiceGenerator';
import { formatINR } from '../../utils/storeLogic';
import { StoreLogo } from './StoreLogo';
import { UpiQrCard } from './UpiQrCard';

interface CustomerBillModalProps {
  order: Order | null;
  lang: Lang;
  onClose: () => void;
  onDownloaded?: (fileName: string) => void;
}

export const CustomerBillModal: React.FC<CustomerBillModalProps> = ({
  order,
  lang,
  onClose,
  onDownloaded,
}) => {
  const [downloadingFormat, setDownloadingFormat] = useState<'pdf' | 'png' | null>(null);

  if (!order) return null;

  const model = buildCustomerInvoiceModel(order, lang);

  const handleDownload = async (format: 'pdf' | 'png') => {
    setDownloadingFormat(format);
    try {
      const { fileName } = await downloadCustomerBill(order, lang, format);
      onDownloaded?.(fileName);
    } catch (err) {
      console.error('Bill download failed:', err);
    } finally {
      setDownloadingFormat(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? `অর্ডার বিল ${model.orderId}` : `Order Bill ${model.orderId}`}
      data-testid="customer-bill-modal"
    >
      <div className="relative w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-emerald-200 overflow-hidden my-auto">
        {/* Modal Top Bar (Hidden on Print) */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-emerald-100 bg-[#F0FDF4] no-print">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#14532D]">
              {lang === 'bn' ? 'অফিসিয়াল ক্রেতা বিল / ইনভয়েস' : 'Official Customer Bill / Invoice'}
            </h2>
            <p className="text-[11px] font-mono text-slate-600">{model.fileNamePdf}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'bn' ? 'বিল বন্ধ করুন' : 'Close bill preview'}
            data-testid="close-bill-modal-btn"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-emerald-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Invoice Body */}
        <div
          id="printable-receipt"
          className="p-5 sm:p-6 space-y-5 max-h-[74vh] overflow-y-auto bg-white"
        >
          {/* 1. Store Header */}
          <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <StoreLogo size="lg" showText={false} />
              <div className="space-y-0.5">
                <div className="text-base sm:text-lg font-extrabold text-[#14532D] tracking-tight leading-tight">
                  {model.storeName}
                </div>
                {lang === 'bn' && (
                  <div className="text-xs font-bold text-[#15803D]">{model.storeNameLocal}</div>
                )}
                <div className="flex items-center gap-1.5 text-xs text-slate-600 pt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                  <span>{model.storeAddress}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-600 font-mono">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3 h-3 text-[#15803D]" />
                    {model.storePhone}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3 h-3 text-[#15803D]" />
                    {model.storeEmail}
                  </span>
                </div>
              </div>
            </div>

            <div className="sm:text-right shrink-0 border-t sm:border-t-0 border-emerald-200 pt-3 sm:pt-0">
              <span className="inline-block rounded-lg bg-[#15803D] px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-white">
                {lang === 'bn' ? 'গ্রাহক বিল' : 'INVOICE'}
              </span>
              <div className="font-mono text-sm font-extrabold text-[#14532D] mt-1.5">
                {model.orderId}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">{model.orderDateFormatted}</div>
            </div>
          </div>

          {/* 2. Order Details & Customer Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#15803D]">
                {lang === 'bn' ? 'অর্ডারের বিবরণ' : 'Order Details'}
              </div>
              <dl className="space-y-1.5">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{lang === 'bn' ? 'অর্ডার আইডি' : 'Order ID'}</dt>
                  <dd className="font-mono font-bold text-slate-900">{model.orderId}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{lang === 'bn' ? 'অর্ডার তারিখ' : 'Order Date'}</dt>
                  <dd className="font-medium text-slate-800 text-right">{model.orderDateFormatted}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{lang === 'bn' ? 'অর্ডার স্ট্যাটাস' : 'Order Status'}</dt>
                  <dd className="font-bold text-[#14532D]">{model.orderStatusLabel}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{lang === 'bn' ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}</dt>
                  <dd className="font-semibold text-slate-800">{model.paymentMethodLabel}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">{lang === 'bn' ? 'পেমেন্ট স্ট্যাটাস' : 'Payment Status'}</dt>
                  <dd
                    className={`font-bold ${
                      model.isPaid ? 'text-[#15803D]' : 'text-amber-700'
                    }`}
                  >
                    {model.paymentStatusLabel}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#15803D]">
                {lang === 'bn' ? 'ক্রেতার তথ্য' : 'Customer Details'}
              </div>
              <div className="text-sm font-bold text-slate-900 pt-0.5">{model.customerName}</div>
              <div className="font-mono font-semibold text-slate-700">
                {lang === 'bn' ? 'মোবাইল: ' : 'Mobile: '}
                {model.customerPhone}
              </div>
              <div className="pt-1">
                <div className="text-[11px] text-slate-500">
                  {lang === 'bn' ? 'ডেলিভারি ঠিকানা' : 'Delivery Address'}
                </div>
                <p className="text-slate-700 leading-relaxed mt-0.5">{model.deliveryAddress}</p>
              </div>
            </div>
          </div>

          {/* 3. Itemized Table: Product Name | Qty | Unit Price | Total */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#14532D] text-white">
                  <th className="py-2.5 px-3.5 text-left font-bold">
                    {lang === 'bn' ? 'পণ্যের নাম' : 'Product Name'}
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-bold">
                    {lang === 'bn' ? 'পরিমাণ' : 'Qty'}
                  </th>
                  <th className="py-2.5 px-2.5 text-right font-bold">
                    {lang === 'bn' ? 'একক মূল্য' : 'Unit Price'}
                  </th>
                  <th className="py-2.5 px-3.5 text-right font-bold">
                    {lang === 'bn' ? 'মোট' : 'Total'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {model.items.map((item, idx) => (
                  <tr key={`${item.name}-${idx}`} className={idx % 2 === 1 ? 'bg-slate-50/70' : ''}>
                    <td className="py-2.5 px-3.5 text-slate-900 font-semibold">
                      {item.name}
                      {item.unit ? (
                        <span className="text-slate-500 font-normal"> ({item.unit})</span>
                      ) : null}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-slate-700">
                      {formatINR(item.unitPrice)}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono tabular-nums font-bold text-slate-900">
                      {formatINR(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 4. Totals Section */}
          <div className="flex justify-end">
            <div className="w-full sm:w-80 rounded-xl bg-[#F0FDF4] border border-emerald-200 p-4 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>{lang === 'bn' ? 'উপমোট (Subtotal)' : 'Subtotal'}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatINR(model.subtotal)}
                </span>
              </div>
              {model.discount > 0 && (
                <div className="flex justify-between text-[#15803D] font-semibold">
                  <span>{lang === 'bn' ? 'ছাড় (Discount)' : 'Discount'}</span>
                  <span className="font-mono tabular-nums">-{formatINR(model.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>{lang === 'bn' ? 'ডেলিভারি চার্জ' : 'Delivery Charge'}</span>
                <span className="font-mono tabular-nums font-semibold text-[#15803D]">
                  {model.deliveryCharge === 0
                    ? lang === 'bn'
                      ? 'ফ্রি (₹0)'
                      : 'FREE (₹0)'
                    : formatINR(model.deliveryCharge)}
                </span>
              </div>
              {model.riderTip > 0 && (
                <div
                  data-testid="bill-rider-tip-row"
                  className="flex justify-between text-[#15803D] font-semibold"
                >
                  <span>{lang === 'bn' ? 'ডেলিভারি রাইডার টিপ' : 'Delivery Rider Tip'}</span>
                  <span className="font-mono tabular-nums">+{formatINR(model.riderTip)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-2 border-t border-emerald-200 text-sm font-extrabold text-[#14532D]">
                <span>{lang === 'bn' ? 'সর্বমোট (Grand Total)' : 'Grand Total'}</span>
                <span
                  data-testid="bill-grand-total"
                  className="font-mono tabular-nums text-lg text-[#15803D]"
                >
                  {formatINR(model.grandTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* 5. Payment Stamp (PAID ✓) or Dynamic UPI QR (Pending Payment) */}
          {model.showPaidStamp ? (
            <div
              data-testid="bill-paid-stamp"
              className="rounded-xl bg-[#F0FDF4] border-2 border-emerald-300 p-5 text-center space-y-2"
            >
              <div className="inline-flex items-center gap-2 rounded-xl border-4 border-[#15803D] bg-white px-6 py-2 text-2xl font-black tracking-wider text-[#15803D] -rotate-2 shadow-xs">
                <CheckCircle2 className="w-6 h-6" />
                <span>PAID ✓</span>
              </div>
              <p className="text-xs font-semibold text-[#14532D]">
                {lang === 'bn'
                  ? `পেমেন্ট সম্পন্ন হয়েছে (${model.paymentMethodLabel}) · কোনো বাকি নেই`
                  : `Payment received in full (${model.paymentMethodLabel}) · Balance Due: ₹0`}
              </p>
            </div>
          ) : (
            <div data-testid="bill-pending-upi-qr" className="space-y-2">
              <div className="text-center text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                {lang === 'bn'
                  ? `পেমেন্ট বাকি — নিচের UPI QR স্ক্যান করে ${formatINR(model.grandTotal)} পরিশোধ করুন`
                  : `Pending Payment — Scan this Dynamic UPI QR to pay ${formatINR(model.grandTotal)}`}
              </div>
              <UpiQrCard amount={model.grandTotal} billNo={model.orderId} lang={lang} compact />
            </div>
          )}

          {/* 6. Footer */}
          <div className="border-t border-slate-200 pt-4 text-center space-y-1">
            <p className="text-xs sm:text-sm font-extrabold text-[#14532D]">
              {model.footerMessageEn}
            </p>
            {lang === 'bn' && (
              <p className="text-xs font-semibold text-[#15803D]">{model.footerMessageBn}</p>
            )}
            <p className="text-[11px] text-slate-500">
              {model.storeAddress} · {model.storePhone} · {model.storeEmail}
            </p>
          </div>
        </div>

        {/* Modal Action Footer (Hidden on Print) */}
        <div className="flex flex-wrap items-center gap-2 px-5 py-4 border-t border-slate-200 bg-slate-50 no-print">
          <button
            type="button"
            disabled={downloadingFormat !== null}
            data-testid="modal-download-pdf-btn"
            onClick={() => handleDownload('pdf')}
            className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>
              {downloadingFormat === 'pdf'
                ? lang === 'bn'
                  ? 'তৈরি হচ্ছে...'
                  : 'Generating PDF...'
                : lang === 'bn'
                  ? 'বিল ডাউনলোড (PDF)'
                  : 'Download Bill (PDF)'}
            </span>
          </button>

          <button
            type="button"
            disabled={downloadingFormat !== null}
            data-testid="modal-download-png-btn"
            onClick={() => handleDownload('png')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3.5 py-2.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <FileImage className="w-4 h-4 text-[#15803D]" />
            <span>
              {downloadingFormat === 'png'
                ? lang === 'bn'
                  ? 'সেভ হচ্ছে...'
                  : 'Saving PNG...'
                : lang === 'bn'
                  ? 'ছবি (PNG)'
                  : 'Save PNG'}
            </span>
          </button>

          <button
            type="button"
            data-testid="modal-print-pdf-btn"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>{lang === 'bn' ? 'প্রিন্ট / PDF সেভ' : 'Print / Save as PDF'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
