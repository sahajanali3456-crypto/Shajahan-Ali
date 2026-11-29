import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, ExternalLink, QrCode } from 'lucide-react';
import { buildUpiUri, formatINR } from '../../utils/storeLogic';
import { STORE_INFO } from '../../data/storeConfig';
import { Lang } from '../../types/store';
import { t } from '../../data/i18n';

interface UpiQrCardProps {
  amount: number;
  billNo: string;
  lang: Lang;
  compact?: boolean;
  splitCashAmount?: number;
}

export const UpiQrCard: React.FC<UpiQrCardProps> = ({
  amount,
  billNo,
  lang,
  compact = false,
  splitCashAmount,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const upiUri = buildUpiUri(amount, billNo);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: compact ? 180 : 220,
      margin: 2,
      color: {
        dark: '#14532D',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('QR generation failed:', err);
      });
    return () => {
      active = false;
    };
  }, [upiUri, compact]);

  const handleCopyUpi = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(STORE_INFO.upiId).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      data-testid="upi-qr-card"
      className="rounded-xl border border-emerald-200 bg-white p-4 text-center"
    >
      <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#15803D]">
        <QrCode className="w-4 h-4" />
        <span>
          {splitCashAmount !== undefined
            ? lang === 'bn'
              ? 'ডায়নামিক UPI QR (শুধু ইউপিআই অংশ)'
              : 'Dynamic UPI QR (UPI Portion Only)'
            : lang === 'bn'
              ? 'অফলাইন-রেডি ডায়নামিক UPI QR'
              : 'Offline-Ready Dynamic UPI QR'}
        </span>
      </div>

      <div className="mt-3 flex justify-center">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`UPI QR Code for ${formatINR(amount)} — Bill ${billNo}`}
            className={`${compact ? 'w-36 h-36' : 'w-44 h-44'} rounded-lg border border-slate-200 bg-white p-1.5`}
          />
        ) : (
          <div className="w-40 h-40 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
            Generating QR...
          </div>
        )}
      </div>

      <div className="mt-3 space-y-1">
        <div
          data-testid="upi-qr-amount"
          className="font-mono tabular-nums text-lg font-bold text-slate-900"
        >
          {formatINR(amount)}
        </div>
        {splitCashAmount !== undefined && (
          <div className="text-[11px] font-semibold text-[#15803D]">
            {lang === 'bn'
              ? `ক্যাশ ${formatINR(splitCashAmount)} + ইউপিআই ${formatINR(amount)}`
              : `Cash ${formatINR(splitCashAmount)} + UPI ${formatINR(amount)}`}
          </div>
        )}
        <div className="text-xs text-slate-600 font-mono">
          Bill-{billNo} · {STORE_INFO.upiId}
        </div>
      </div>

      <div className="mt-3 flex flex-col sm:flex-row items-center justify-center gap-2 no-print">
        <a
          href={upiUri}
          data-testid="upi-pay-now-link"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>{t(lang, 'payNowUpi')}</span>
        </a>
        <button
          type="button"
          onClick={handleCopyUpi}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied UPI') : 'Copy UPI ID'}</span>
        </button>
      </div>
    </div>
  );
};
