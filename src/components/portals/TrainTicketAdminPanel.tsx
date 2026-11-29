import React, { useMemo, useState } from 'react';
import {
  Bus,
  Calendar,
  Check,
  Copy,
  Download,
  Edit3,
  FileText,
  Film,
  MessageCircle,
  Plane,
  Search,
  Ticket,
  Train,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  DocumentAttachment,
  DocumentPaymentMode,
  DocumentPaymentStatus,
  TicketBookingType,
  TrainBooking,
  TrainBookingStatus,
} from '../../types/store';
import {
  TRAIN_STATUS_OPTIONS,
  buildPortalCopyBookingText,
  buildTicketWhatsAppUpdateUrl,
  computeTrainBookingMetrics,
  getDefaultServiceChargeForType,
  getTicketCountLabel,
  getTicketPortalName,
  getTicketPrimaryTitle,
  getTicketType,
  getTicketTypeLabel,
  getTrainStatusLabel,
  sortTrainBookingsQueue,
} from '../../utils/trainTicketLogic';
import { formatINR } from '../../utils/storeLogic';

function getAdminStatusBadge(status: TrainBookingStatus): string {
  switch (status) {
    case 'Confirmed':
      return 'bg-emerald-100 text-[#14532D] border-emerald-200';
    case 'Booking in Progress':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'Waitlisted':
      return 'bg-orange-100 text-orange-800 border-orange-200';
    case 'Cancelled':
      return 'bg-rose-100 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

function TypeIcon({ type, className = 'w-4 h-4' }: { type: TicketBookingType; className?: string }) {
  switch (type) {
    case 'bus':
      return <Bus className={className} />;
    case 'flight':
      return <Plane className={className} />;
    case 'movie':
      return <Film className={className} />;
    default:
      return <Train className={className} />;
  }
}

export const TrainTicketAdminPanel: React.FC = () => {
  const { lang, trainBookings, updateTrainBooking, loadDocumentFileBlob, notify } = useStore();

  const [typeFilter, setTypeFilter] = useState<'ALL' | TicketBookingType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TrainBookingStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Edit form fields
  const [pnrNumber, setPnrNumber] = useState('');
  const [trainNoAndName, setTrainNoAndName] = useState('');
  const [seatOrScreenInfo, setSeatOrScreenInfo] = useState('');
  const [departureTime, setDepartureTime] = useState('');
  const [actualTicketFare, setActualTicketFare] = useState('0');
  const [serviceCharge, setServiceCharge] = useState('50');
  const [status, setStatus] = useState<TrainBookingStatus>('Booking in Progress');
  const [paymentStatus, setPaymentStatus] = useState<DocumentPaymentStatus>('Pending');
  const [paymentMode, setPaymentMode] = useState<DocumentPaymentMode>('UPI');
  const [ownerNote, setOwnerNote] = useState('');
  const [eTicketFile, setETicketFile] = useState<DocumentAttachment | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  const metrics = useMemo(() => computeTrainBookingMetrics(trainBookings), [trainBookings]);

  const filteredBookings = useMemo(() => {
    const sorted = sortTrainBookingsQueue(trainBookings);
    const q = searchQuery.trim().toLowerCase();
    return sorted.filter((b) => {
      if (typeFilter !== 'ALL' && getTicketType(b) !== typeFilter) return false;
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.bookingCode.toLowerCase().includes(q) ||
        (b.pnrNumber || '').toLowerCase().includes(q) ||
        b.contactMobile.includes(q) ||
        b.fromStation.toLowerCase().includes(q) ||
        b.toStation.toLowerCase().includes(q) ||
        (b.movieName || '').toLowerCase().includes(q) ||
        (b.cinemaHall || '').toLowerCase().includes(q) ||
        (b.seatOrScreenInfo || '').toLowerCase().includes(q) ||
        b.passengers.some((p) => p.fullName.toLowerCase().includes(q))
      );
    });
  }, [trainBookings, typeFilter, statusFilter, searchQuery]);

  const openManageForm = (b: TrainBooking) => {
    const bType = getTicketType(b);
    setEditingId(b.id);
    setPnrNumber(b.pnrNumber || '');
    setTrainNoAndName(
      b.trainNoAndName || b.preferredTrain || b.preferredAirline || b.busType || b.cinemaHall || ''
    );
    setSeatOrScreenInfo(b.seatOrScreenInfo || '');
    setDepartureTime(b.departureTime || b.showTime || b.preferredDepartureSlot || '');
    setActualTicketFare(String(b.actualTicketFare || 0));
    setServiceCharge(String(b.serviceCharge ?? getDefaultServiceChargeForType(bType)));
    setStatus(b.status);
    setPaymentStatus(b.paymentStatus);
    setPaymentMode(b.paymentMode);
    setOwnerNote(b.ownerNote || '');
    setETicketFile(b.eTicketFile);
  };

  const handleCopyBookingDetails = (b: TrainBooking) => {
    const formatted = buildPortalCopyBookingText(b);
    const portal = getTicketPortalName(getTicketType(b));
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(formatted).catch(() => {});
    }
    setCopiedId(b.id);
    setTimeout(() => setCopiedId((prev) => (prev === b.id ? null : prev)), 2500);
    notify(
      lang === 'bn'
        ? `${b.bookingCode}-এর বুকিং তথ্য ${portal}-এর জন্য কপি হয়েছে!`
        : `Booking details for ${b.bookingCode} copied for ${portal}!`,
      'success'
    );
  };

  const handleUploadETicketFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    booking: TrainBooking
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      notify(
        lang === 'bn' ? 'ফাইলের সাইজ ১০ MB-এর কম হতে হবে।' : 'File size must be under 10 MB.',
        'error'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
      setETicketFile({
        id: `eticket-${booking.id}-${Date.now()}`,
        label: `${getTicketPortalName(getTicketType(booking))} E-Ticket`,
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString(),
        dataUrl,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadTicket = async (b: TrainBooking) => {
    if (!b.eTicketFile) return;
    let url = b.eTicketFile.dataUrl;
    if (!url) {
      const blob = await loadDocumentFileBlob(b.eTicketFile.id);
      if (blob) url = blob;
    }
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = b.eTicketFile.fileName || `ETicket_${b.bookingCode}.pdf`;
    link.click();
  };

  const handleSaveBookingUpdate = async (e: React.FormEvent, bookingId: string) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateTrainBooking(bookingId, {
        pnrNumber: pnrNumber.trim(),
        trainNoAndName: trainNoAndName.trim(),
        seatOrScreenInfo: seatOrScreenInfo.trim(),
        departureTime: departureTime.trim(),
        actualTicketFare: Number(actualTicketFare) || 0,
        serviceCharge: Number(serviceCharge) || 0,
        status,
        paymentStatus,
        paymentMode,
        ownerNote: ownerNote.trim(),
        eTicketFile,
      });
      if (res.ok) {
        setEditingId(null);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-testid="train-admin-panel" className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Ticket className="w-5 h-5 text-[#15803D]" />
            <span>
              {lang === 'bn'
                ? 'ইউনিফায়েড টিকিট বুকিং ডেস্ক (ট্রেন • বাস • ফ্লাইট • সিনেমা)'
                : 'Unified Ticket Booking Desk (Train • Bus • Flight • Movie)'}
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            {lang === 'bn'
              ? 'IRCTC, RedBus, এয়ারলাইন বা BookMyShow-এর জন্য ১-ট্যাপে তথ্য কপি করুন, PNR/সিট ও ই-টিকিট আপলোড করুন এবং WhatsApp পাঠান।'
              : '1-tap copy for IRCTC, RedBus, Airline, or BookMyShow, update PNR/Seat/Screen & upload E-Ticket PDF/Image/QR, and notify via WhatsApp.'}
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">
            {lang === 'bn' ? 'মোট বুকিং' : 'Total Requests'}
          </div>
          <div className="mt-1 text-xl font-extrabold font-mono tabular-nums text-slate-900">
            {metrics.total}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
          <div className="text-[11px] font-semibold text-amber-800">
            {lang === 'bn' ? 'অপেক্ষমান' : 'Pending / Active'}
          </div>
          <div className="mt-1 text-xl font-extrabold font-mono tabular-nums text-amber-900">
            {metrics.requestedCount + metrics.inProgressCount}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-[#F0FDF4] p-3.5">
          <div className="text-[11px] font-semibold text-[#15803D]">
            {lang === 'bn' ? 'কনফার্ম ✓' : 'Confirmed ✓'}
          </div>
          <div className="mt-1 text-xl font-extrabold font-mono tabular-nums text-[#14532D]">
            {metrics.confirmedCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">
            {lang === 'bn' ? 'সংগৃহীত ভাড়া + ফি' : 'Collected Volume'}
          </div>
          <div
            data-testid="ticket-admin-collected-total"
            className="mt-1 text-lg font-extrabold font-mono tabular-nums text-slate-900"
          >
            {formatINR(metrics.totalCollectedAmount)}
          </div>
          <div className="text-[10px] font-mono text-slate-500">
            Cash {formatINR(metrics.cashCollected)} · UPI {formatINR(metrics.upiCollected)}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-[#F0FDF4] p-3.5 col-span-2 sm:col-span-1">
          <div className="text-[11px] font-semibold text-[#15803D]">
            {lang === 'bn' ? 'কমিশন আয়' : 'Commission Earned'}
          </div>
          <div
            data-testid="train-admin-commission-total"
            className="mt-1 text-xl font-extrabold font-mono tabular-nums text-[#14532D]"
          >
            {formatINR(metrics.totalServiceChargeEarned)}
          </div>
        </div>
      </div>

      {/* Category Filter Tabs (All / Train / Bus / Flight / Movie) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { key: 'ALL', labelEn: 'All Tickets', labelBn: 'সব টিকিট', count: metrics.total },
            { key: 'train', labelEn: 'Train', labelBn: 'ট্রেন', count: metrics.byType.train },
            { key: 'bus', labelEn: 'Bus', labelBn: 'বাস', count: metrics.byType.bus },
            { key: 'flight', labelEn: 'Flight', labelBn: 'ফ্লাইট', count: metrics.byType.flight },
            { key: 'movie', labelEn: 'Movie', labelBn: 'সিনেমা', count: metrics.byType.movie },
          ] as const
        ).map((tab) => {
          const active = typeFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              data-testid={`admin-ticket-type-${tab.key.toLowerCase()}`}
              onClick={() => setTypeFilter(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold border transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#15803D] bg-[#15803D] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-[#F0FDF4]'
              }`}
            >
              {tab.key !== 'ALL' && <TypeIcon type={tab.key} className="w-3.5 h-3.5" />}
              <span>{lang === 'bn' ? tab.labelBn : tab.labelEn}</span>
              <span
                className={`font-mono text-[11px] ${active ? 'text-emerald-100' : 'text-slate-400'}`}
              >
                ({tab.count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Status Filter & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', ...TRAIN_STATUS_OPTIONS] as const).map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold border transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#15803D] bg-[#14532D] text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {st === 'ALL'
                  ? lang === 'bn'
                    ? 'সব স্ট্যাটাস'
                    : 'All Status'
                  : getTrainStatusLabel(st, lang)}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            data-testid="admin-ticket-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              lang === 'bn'
                ? 'TRN / BUS / FLT / MOV, PNR, মোবাইল...'
                : 'Search ID, PNR/Ref, mobile, route, movie...'
            }
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-[#15803D] focus:outline-none"
          />
        </div>
      </div>

      {/* Bookings List */}
      <div className="space-y-3">
        {filteredBookings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            {lang === 'bn'
              ? 'কোনো টিকিট অনুরোধ পাওয়া যায়নি।'
              : 'No ticket booking requests match your filter.'}
          </div>
        ) : (
          filteredBookings.map((b) => {
            const bType = getTicketType(b);
            const isEditing = editingId === b.id;
            const totalCollectible = (b.actualTicketFare || 0) + (b.serviceCharge || 0);
            const portalName = getTicketPortalName(bType);

            return (
              <div
                key={b.id}
                data-testid={`admin-train-row-${b.bookingCode}`}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="inline-flex items-center gap-1 font-bold text-[#15803D]">
                        <TypeIcon type={bType} className="w-3.5 h-3.5" />
                        <span>{getTicketTypeLabel(bType, lang)}</span>
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono text-sm font-extrabold text-[#14532D]">
                        {b.bookingCode}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${getAdminStatusBadge(
                          b.status
                        )}`}
                      >
                        {getTrainStatusLabel(b.status, lang)}
                      </span>
                      <span
                        className={`font-bold text-[11px] ${
                          b.paymentStatus === 'Paid' ? 'text-[#15803D]' : 'text-amber-700'
                        }`}
                      >
                        {b.paymentOption === 'UPI_PREPAID' ? 'UPI Prepaid' : 'Pay at Shop'} ·{' '}
                        {b.paymentMode} ({b.paymentStatus})
                      </span>
                    </div>

                    <div className="text-sm font-extrabold text-slate-900">
                      {getTicketPrimaryTitle(b)}
                    </div>

                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span className="font-mono">
                        <Calendar className="w-3.5 h-3.5 inline mr-1 text-[#15803D]" />
                        {b.journeyDate}
                        {bType === 'flight' && b.returnDate ? ` → ${b.returnDate}` : ''}
                      </span>

                      {bType === 'train' && (
                        <span>
                          {b.travelClass} · {b.quota}
                          {b.trainNoAndName || b.preferredTrain
                            ? ` · ${b.trainNoAndName || b.preferredTrain}`
                            : ''}
                        </span>
                      )}
                      {bType === 'bus' && (
                        <span>
                          {b.busType || 'AC Sleeper'} · {b.preferredDepartureSlot || 'Night'}
                          {b.boardingPoint ? ` · Boarding: ${b.boardingPoint}` : ''}
                          {b.droppingPoint ? ` · Drop: ${b.droppingPoint}` : ''}
                        </span>
                      )}
                      {bType === 'flight' && (
                        <span>
                          {b.tripType || 'One Way'} · {b.cabinClass || 'Economy'}
                          {b.preferredAirline ? ` · ${b.preferredAirline}` : ''}
                          {b.contactEmail ? ` · ${b.contactEmail}` : ''}
                        </span>
                      )}
                      {bType === 'movie' && (
                        <span>
                          {b.showTime || 'Evening'} · {b.seatCategory || 'Gold'} ·{' '}
                          {getTicketCountLabel(b, lang)} (Pref: {b.seatPreference || 'Back Row'})
                        </span>
                      )}

                      {b.seatOrScreenInfo && (
                        <span className="font-bold text-[#14532D]">
                          Seat/Screen/Flight: {b.seatOrScreenInfo}
                        </span>
                      )}
                      <span className="font-mono font-semibold text-slate-800">
                        Ph: {b.contactMobile}
                      </span>
                      {b.utrNumber && (
                        <span className="font-mono text-[#15803D] font-semibold">
                          UTR: {b.utrNumber}
                        </span>
                      )}
                    </div>

                    {/* Passengers / Customer Box */}
                    <div className="mt-2 rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                      <div className="text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        <span>{getTicketCountLabel(b, lang)}</span>
                      </div>
                      {bType === 'movie' ? (
                        <div className="text-xs text-slate-800 font-medium">
                          {lang === 'bn' ? 'গ্রাহক:' : 'Customer:'}{' '}
                          <span className="font-bold">
                            {b.customerName || b.passengers[0]?.fullName}
                          </span>{' '}
                          — {b.ticketCount || 1} × {b.seatCategory || 'Gold'} (
                          {b.seatPreference || 'Back Row'})
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-800">
                          {b.passengers.map((p, idx) => (
                            <div key={p.id} className="font-medium">
                              {idx + 1}.{' '}
                              {bType === 'flight' && p.passengerCategory ? (
                                <span className="text-[#15803D] font-semibold">
                                  [{p.passengerCategory}]{' '}
                                </span>
                              ) : null}
                              <span className="font-bold">{p.fullName}</span> — {p.age}/
                              {p.gender[0]} (
                              {bType === 'train'
                                ? p.berthPreference
                                : p.seatOrMealPreference || 'Any'}
                              )
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Summary + Quick Actions */}
                  <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
                    {b.pnrNumber && (
                      <div className="rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 py-1.5 text-left lg:text-right">
                        <div className="text-[10px] font-bold text-[#15803D]">
                          {bType === 'train' ? '10-Digit PNR' : 'PNR / Booking Ref'}
                        </div>
                        <div className="font-mono text-sm font-extrabold text-[#14532D] tracking-wider">
                          {b.pnrNumber}
                        </div>
                      </div>
                    )}

                    <div className="text-xs font-mono tabular-nums text-slate-700">
                      {lang === 'bn' ? 'ভাড়া:' : 'Fare:'} {formatINR(b.actualTicketFare)} +{' '}
                      {lang === 'bn' ? 'চার্জ:' : 'Fee:'} {formatINR(b.serviceCharge)} ={' '}
                      <span className="font-extrabold text-[#14532D]">
                        {formatINR(totalCollectible)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        data-testid={`admin-train-copy-${b.bookingCode}`}
                        onClick={() => handleCopyBookingDetails(b)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#F0FDF4] hover:bg-emerald-100 px-3 py-1.5 text-xs font-bold text-[#14532D] transition-colors whitespace-nowrap"
                      >
                        {copiedId === b.id ? (
                          <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {copiedId === b.id
                            ? lang === 'bn'
                              ? 'কপি হয়েছে ✓'
                              : 'Copied ✓'
                            : lang === 'bn'
                              ? `বুকিং তথ্য কপি (${portalName})`
                              : `Copy Booking Details (${portalName})`}
                        </span>
                      </button>

                      <a
                        href={buildTicketWhatsAppUpdateUrl(b, lang)}
                        target="_blank"
                        rel="noreferrer"
                        data-testid={`admin-train-wa-${b.bookingCode}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white hover:bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#15803D] transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>
                          {lang === 'bn' ? 'WhatsApp আপডেট' : 'Send Ticket Update on WhatsApp'}
                        </span>
                      </a>

                      <button
                        type="button"
                        data-testid={`admin-train-manage-${b.bookingCode}`}
                        onClick={() => (isEditing ? setEditingId(null) : openManageForm(b))}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] hover:bg-[#14532D] px-3 py-1.5 text-xs font-bold text-white transition-colors whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>
                          {isEditing
                            ? lang === 'bn'
                              ? 'বন্ধ করুন'
                              : 'Close'
                            : lang === 'bn'
                              ? 'PNR ও ই-টিকিট আপডেট'
                              : 'Manage / Upload E-Ticket'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Inline E-Ticket File Indicator */}
                {b.eTicketFile && !isEditing && (
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D]">
                      <FileText className="w-3.5 h-3.5" />
                      {b.eTicketFile.fileName}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDownloadTicket(b)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#15803D] hover:underline"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'ডাউনলোড' : 'Download'}</span>
                    </button>
                  </div>
                )}

                {/* Expanded Owner Manage Form */}
                {isEditing && (
                  <form
                    onSubmit={(e) => handleSaveBookingUpdate(e, b.id)}
                    data-testid={`admin-train-edit-form-${b.bookingCode}`}
                    className="mt-3 rounded-xl border-2 border-emerald-200 bg-[#F0FDF4]/60 p-4 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-extrabold text-[#14532D] flex items-center gap-1.5">
                        <TypeIcon type={bType} className="w-4 h-4 text-[#15803D]" />
                        <span>
                          {lang === 'bn'
                            ? `টিকিট আপডেট করুন — ${b.bookingCode}`
                            : `Update ${getTicketTypeLabel(bType, 'en')} — ${b.bookingCode}`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="text-slate-500 hover:text-slate-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {bType === 'train'
                            ? lang === 'bn'
                              ? '১০-ডিজিট PNR নম্বর'
                              : '10-Digit PNR Number'
                            : lang === 'bn'
                              ? 'PNR / বুকিং রেফারেন্স নম্বর'
                              : 'PNR / Booking Reference'}
                        </label>
                        <input
                          type="text"
                          maxLength={bType === 'train' ? 10 : 24}
                          data-testid="admin-train-pnr-input"
                          value={pnrNumber}
                          onChange={(e) =>
                            setPnrNumber(
                              bType === 'train'
                                ? e.target.value.replace(/\D/g, '').slice(0, 10)
                                : e.target.value.replace(/[^A-Za-z0-9-]/g, '').toUpperCase().slice(0, 24)
                            )
                          }
                          placeholder={
                            bType === 'train'
                              ? 'e.g. 6428910452'
                              : bType === 'flight'
                                ? 'e.g. 6E-X9K4P2'
                                : bType === 'bus'
                                  ? 'e.g. RB992841'
                                  : 'e.g. BMS-88421'
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:border-[#15803D] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {bType === 'train'
                            ? lang === 'bn'
                              ? 'ট্রেন নম্বর ও নাম'
                              : 'Train No & Name'
                            : bType === 'bus'
                              ? lang === 'bn'
                                ? 'বাস অপারেটর / নম্বর'
                                : 'Bus Operator / No'
                              : bType === 'flight'
                                ? lang === 'bn'
                                  ? 'এয়ারলাইন ও ফ্লাইট নং'
                                  : 'Airline & Flight No'
                                : lang === 'bn'
                                  ? 'হল ও স্ক্রিন'
                                  : 'Cinema & Screen'}
                        </label>
                        <input
                          type="text"
                          data-testid="admin-train-name-input"
                          value={trainNoAndName}
                          onChange={(e) => setTrainNoAndName(e.target.value)}
                          placeholder={
                            bType === 'train'
                              ? '13103 Bhagirathi Exp'
                              : bType === 'bus'
                                ? 'Shyamoli Volvo WB-01'
                                : bType === 'flight'
                                  ? 'IndiGo 6E-204'
                                  : 'SVF Audi-2'
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {lang === 'bn'
                            ? 'সিট / স্ক্রিন / ফ্লাইট নং'
                            : 'Seat / Screen / Flight No'}
                        </label>
                        <input
                          type="text"
                          data-testid="admin-train-seat-input"
                          value={seatOrScreenInfo}
                          onChange={(e) => setSeatOrScreenInfo(e.target.value)}
                          placeholder={
                            bType === 'movie'
                              ? 'e.g. Screen 2 · G11, G12'
                              : bType === 'flight'
                                ? 'e.g. 6E-204 · Seat 14A'
                                : bType === 'bus'
                                  ? 'e.g. Lower Berth L4, L5'
                                  : 'e.g. Coach S4 / 32 LB'
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {bType === 'movie'
                            ? lang === 'bn'
                              ? 'শো সময় (Show Time)'
                              : 'Show Time'
                            : lang === 'bn'
                              ? 'ছাড়ার সময় (Departure)'
                              : 'Departure Time'}
                        </label>
                        <input
                          type="text"
                          data-testid="admin-train-dep-input"
                          value={departureTime}
                          onChange={(e) => setDepartureTime(e.target.value)}
                          placeholder={bType === 'movie' ? '06:30 PM' : '06:00 AM'}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {lang === 'bn' ? 'আসল টিকিট ভাড়া (₹)' : 'Actual Ticket Fare (₹)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          data-testid="admin-train-fare-input"
                          value={actualTicketFare}
                          onChange={(e) => setActualTicketFare(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:border-[#15803D] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {lang === 'bn'
                            ? 'সার্ভিস চার্জ / কমিশন (₹)'
                            : 'Service Charge / Comm. (₹)'}
                        </label>
                        <input
                          type="number"
                          min={0}
                          data-testid="admin-train-fee-input"
                          value={serviceCharge}
                          onChange={(e) => setServiceCharge(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:border-[#15803D] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {lang === 'bn' ? 'বুকিং স্ট্যাটাস' : 'Booking Status'}
                        </label>
                        <select
                          data-testid="admin-train-status-select"
                          value={status}
                          onChange={(e) => setStatus(e.target.value as TrainBookingStatus)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-[#15803D] focus:outline-none"
                        >
                          {TRAIN_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {getTrainStatusLabel(st, lang)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            {lang === 'bn' ? 'পেমেন্ট' : 'Payment'}
                          </label>
                          <select
                            data-testid="admin-train-paystatus-select"
                            value={paymentStatus}
                            onChange={(e) =>
                              setPaymentStatus(e.target.value as DocumentPaymentStatus)
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-semibold text-slate-900 focus:border-[#15803D] focus:outline-none"
                          >
                            <option value="Pending">Pending</option>
                            <option value="Paid">Paid</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            {lang === 'bn' ? 'মোড' : 'Mode'}
                          </label>
                          <select
                            data-testid="admin-train-paymode-select"
                            value={paymentMode}
                            onChange={(e) => setPaymentMode(e.target.value as DocumentPaymentMode)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-semibold text-slate-900 focus:border-[#15803D] focus:outline-none"
                          >
                            <option value="UPI">UPI</option>
                            <option value="CASH">CASH</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {lang === 'bn'
                            ? 'ফাইনাল ই-টিকিট PDF / ছবি / QR আপলোড করুন'
                            : 'Upload Final E-Ticket (PDF / Image / QR)'}
                        </label>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 px-3 py-2 text-xs font-bold text-[#14532D] cursor-pointer">
                            <Upload className="w-3.5 h-3.5 text-[#15803D]" />
                            <span>
                              {lang === 'bn' ? 'ই-টিকিট ফাইল বেছে নিন' : 'Choose E-Ticket File'}
                            </span>
                            <input
                              type="file"
                              accept=".pdf,image/*,.txt"
                              data-testid="admin-train-eticket-upload"
                              onChange={(e) => handleUploadETicketFile(e, b)}
                              className="hidden"
                            />
                          </label>
                          {eTicketFile && (
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-100 px-2.5 py-1.5 text-xs font-semibold text-[#14532D]">
                              <FileText className="w-3.5 h-3.5" />
                              <span className="truncate max-w-[180px]">{eTicketFile.fileName}</span>
                              <button
                                type="button"
                                onClick={() => setETicketFile(null)}
                                className="text-rose-600 hover:text-rose-800"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          {lang === 'bn'
                            ? 'গ্রাহকের জন্য নোট (বোর্ডিং / গেট / আইডি)'
                            : 'Owner Note (Boarding / Gate / ID Info)'}
                        </label>
                        <input
                          type="text"
                          data-testid="admin-train-note-input"
                          value={ownerNote}
                          onChange={(e) => setOwnerNote(e.target.value)}
                          placeholder="e.g. Report 30 mins early with Aadhaar ID"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-emerald-200/70">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        data-testid="admin-train-save-btn"
                        className="rounded-lg bg-[#15803D] hover:bg-[#14532D] px-5 py-2 text-xs font-bold text-white shadow-sm transition-colors disabled:opacity-60"
                      >
                        {saving
                          ? lang === 'bn'
                            ? 'সংরক্ষণ হচ্ছে...'
                            : 'Saving...'
                          : lang === 'bn'
                            ? 'টিকিট আপডেট সেভ করুন'
                            : 'Save Ticket Update'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
