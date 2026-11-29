import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bus,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  Film,
  Mail,
  MapPin,
  Minus,
  Plane,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  Ticket,
  Train,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  BusDepartureSlot,
  BusSeatPreference,
  BusType,
  DocumentPaymentOption,
  FlightCabinClass,
  FlightPassengerCategory,
  FlightTripType,
  MovieSeatCategory,
  MovieSeatPreference,
  TicketBookingType,
  TrainBerthPreference,
  TrainBooking,
  TrainBookingStatus,
  TrainPassenger,
  TrainPassengerGender,
  TrainQuota,
  TrainTravelClass,
} from '../../types/store';
import {
  BUS_DEPARTURE_SLOTS,
  BUS_SEAT_PREFERENCES,
  BUS_TYPES,
  FLIGHT_CABIN_CLASSES,
  FLIGHT_PASSENGER_CATEGORIES,
  FLIGHT_TRIP_TYPES,
  MAX_BUS_PASSENGERS,
  MAX_FLIGHT_PASSENGERS,
  MAX_MOVIE_TICKETS,
  MAX_TRAIN_PASSENGERS,
  MOVIE_SEAT_CATEGORIES,
  MOVIE_SEAT_PREFERENCES,
  MOVIE_SHOW_SLOTS,
  POPULAR_AIRPORTS,
  POPULAR_BUS_CITIES,
  POPULAR_CINEMAS,
  POPULAR_STATIONS,
  TICKET_BOOKING_TYPES,
  TRAIN_BERTH_PREFERENCES,
  TRAIN_CLASSES,
  TRAIN_QUOTAS,
  filterCustomerTrainBookings,
  getDefaultServiceChargeForType,
  getTicketCountLabel,
  getTicketPrimaryTitle,
  getTicketType,
  getTicketTypeLabel,
  getTrainStatusLabel,
  sanitizeMobile10,
} from '../../utils/trainTicketLogic';
import { isValidUtrNumber, sanitizeUtrInput } from '../../utils/gameTopUpLogic';
import { formatINR } from '../../utils/storeLogic';
import { UpiQrCard } from '../shared/UpiQrCard';

function getOffsetDateIso(daysAhead: number): string {
  const dt = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return dt.toISOString().slice(0, 10);
}

function getStatusTextClass(status: TrainBookingStatus): string {
  switch (status) {
    case 'Confirmed':
      return 'text-[#15803D] bg-[#F0FDF4] border-emerald-200';
    case 'Booking in Progress':
      return 'text-amber-800 bg-amber-50 border-amber-200';
    case 'Waitlisted':
      return 'text-orange-800 bg-orange-50 border-orange-200';
    case 'Cancelled':
      return 'text-rose-700 bg-rose-50 border-rose-200';
    default:
      return 'text-slate-700 bg-slate-50 border-slate-200';
  }
}

function TicketTypeIcon({
  type,
  className = 'w-4 h-4',
}: {
  type: TicketBookingType;
  className?: string;
}) {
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

export const TrainTicketView: React.FC = () => {
  const {
    lang,
    setPage,
    customerSession,
    trainBookings,
    localTrainBookingCodes,
    submitTrainBooking,
    loadDocumentFileBlob,
    notify,
  } = useStore();

  // Active 4-in-1 Booking Tab
  const [activeTab, setActiveTab] = useState<TicketBookingType>('train');

  // ===== TRAIN STATE =====
  const [fromStation, setFromStation] = useState('Berhampore Court (BPC)');
  const [toStation, setToStation] = useState('Sealdah (SDAH)');
  const [journeyDate, setJourneyDate] = useState(() => getOffsetDateIso(1));
  const [preferredTrain, setPreferredTrain] = useState('');
  const [travelClass, setTravelClass] = useState<TrainTravelClass>('SL');
  const [quota, setQuota] = useState<TrainQuota>('General');
  const [trainPassengers, setTrainPassengers] = useState<TrainPassenger[]>([
    {
      id: 'p-1',
      fullName: customerSession?.name || '',
      age: 28,
      gender: 'Male',
      berthPreference: 'Lower',
    },
  ]);

  // ===== BUS STATE =====
  const [busFromCity, setBusFromCity] = useState('Berhampore');
  const [busToCity, setBusToCity] = useState('Kolkata (Esplanade / Karunamoyee)');
  const [busDate, setBusDate] = useState(() => getOffsetDateIso(1));
  const [busType, setBusType] = useState<BusType>('AC Sleeper');
  const [busSlot, setBusSlot] = useState<BusDepartureSlot>('Night');
  const [boardingPoint, setBoardingPoint] = useState('');
  const [droppingPoint, setDroppingPoint] = useState('');
  const [busPassengers, setBusPassengers] = useState<TrainPassenger[]>([
    {
      id: 'bp-1',
      fullName: customerSession?.name || '',
      age: 28,
      gender: 'Male',
      berthPreference: 'No Preference',
      seatOrMealPreference: 'Window' as BusSeatPreference,
    },
  ]);

  // ===== FLIGHT STATE =====
  const [flightTripType, setFlightTripType] = useState<FlightTripType>('One Way');
  const [flightFrom, setFlightFrom] = useState('Kolkata - CCU');
  const [flightTo, setFlightTo] = useState('Delhi - DEL');
  const [flightDepartureDate, setFlightDepartureDate] = useState(() => getOffsetDateIso(3));
  const [flightReturnDate, setFlightReturnDate] = useState(() => getOffsetDateIso(7));
  const [flightCabin, setFlightCabin] = useState<FlightCabinClass>('Economy');
  const [preferredAirline, setPreferredAirline] = useState('');
  const [flightEmail, setFlightEmail] = useState(customerSession?.email || '');
  const [flightPassengers, setFlightPassengers] = useState<TrainPassenger[]>([
    {
      id: 'fp-1',
      fullName: customerSession?.name || '',
      age: 28,
      gender: 'Male',
      berthPreference: 'No Preference',
      passengerCategory: 'Adult',
      seatOrMealPreference: '',
    },
  ]);

  // ===== MOVIE STATE =====
  const [movieName, setMovieName] = useState('');
  const [cinemaHall, setCinemaHall] = useState('SVF Cinemas, Berhampore');
  const [movieDate, setMovieDate] = useState(() => getOffsetDateIso(1));
  const [movieShowSlot, setMovieShowSlot] = useState('Evening');
  const [movieExactTime, setMovieExactTime] = useState('');
  const [movieSeatCategory, setMovieSeatCategory] = useState<MovieSeatCategory>('Gold');
  const [movieTicketCount, setMovieTicketCount] = useState(2);
  const [movieSeatPreference, setMovieSeatPreference] = useState<MovieSeatPreference>('Back Row');
  const [movieCustomerName, setMovieCustomerName] = useState(customerSession?.name || '');

  // ===== SHARED CONTACT & PAYMENT STATE =====
  const [contactMobile, setContactMobile] = useState(customerSession?.phone || '');
  const [paymentOption, setPaymentOption] = useState<DocumentPaymentOption>('PAY_AT_SHOP');
  const [estimatedAmount, setEstimatedAmount] = useState<string>(
    String(getDefaultServiceChargeForType('train'))
  );
  const [utrNumber, setUtrNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<TrainBooking | null>(null);

  // ===== UNIFIED TRACKER STATE =====
  const [trackerTypeFilter, setTrackerTypeFilter] = useState<'ALL' | TicketBookingType>('ALL');
  const [trackerSearch, setTrackerSearch] = useState('');

  const myBookings = useMemo(
    () =>
      filterCustomerTrainBookings(
        trainBookings,
        customerSession,
        localTrainBookingCodes,
        trackerSearch,
        trackerTypeFilter
      ),
    [trainBookings, customerSession, localTrainBookingCodes, trackerSearch, trackerTypeFilter]
  );

  const defaultFee = getDefaultServiceChargeForType(activeTab);

  const upiAmount = useMemo(() => {
    const parsed = Number(estimatedAmount);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
    return defaultFee;
  }, [estimatedAmount, defaultFee]);

  const handleSelectTab = (nextTab: TicketBookingType) => {
    setActiveTab(nextTab);
    setEstimatedAmount(String(getDefaultServiceChargeForType(nextTab)));
  };

  // Generic Passenger List helpers
  const addPassengerForTab = (tab: 'train' | 'bus' | 'flight') => {
    if (tab === 'train') {
      if (trainPassengers.length >= MAX_TRAIN_PASSENGERS) {
        notify(
          lang === 'bn' ? 'সর্বোচ্চ ৬ জন যাত্রী যোগ করা যাবে।' : 'Maximum 6 passengers allowed.',
          'warning'
        );
        return;
      }
      setTrainPassengers((prev) => [
        ...prev,
        {
          id: `p-${Date.now()}-${prev.length + 1}`,
          fullName: '',
          age: 25,
          gender: 'Male',
          berthPreference: 'No Preference',
        },
      ]);
    } else if (tab === 'bus') {
      if (busPassengers.length >= MAX_BUS_PASSENGERS) {
        notify(
          lang === 'bn' ? 'সর্বোচ্চ ৬ জন যাত্রী যোগ করা যাবে।' : 'Maximum 6 passengers allowed.',
          'warning'
        );
        return;
      }
      setBusPassengers((prev) => [
        ...prev,
        {
          id: `bp-${Date.now()}-${prev.length + 1}`,
          fullName: '',
          age: 25,
          gender: 'Male',
          berthPreference: 'No Preference',
          seatOrMealPreference: 'Any',
        },
      ]);
    } else {
      if (flightPassengers.length >= MAX_FLIGHT_PASSENGERS) {
        notify(
          lang === 'bn' ? 'সর্বোচ্চ ৯ জন যাত্রী যোগ করা যাবে।' : 'Maximum 9 passengers allowed.',
          'warning'
        );
        return;
      }
      setFlightPassengers((prev) => [
        ...prev,
        {
          id: `fp-${Date.now()}-${prev.length + 1}`,
          fullName: '',
          age: 25,
          gender: 'Male',
          berthPreference: 'No Preference',
          passengerCategory: 'Adult',
          seatOrMealPreference: '',
        },
      ]);
    }
  };

  const handleDownloadETicket = async (booking: TrainBooking) => {
    if (!booking.eTicketFile) return;
    let url = booking.eTicketFile.dataUrl;
    if (!url) {
      const fromDb = await loadDocumentFileBlob(booking.eTicketFile.id);
      if (fromDb) url = fromDb;
    }
    if (!url) {
      notify(
        lang === 'bn'
          ? 'ই-টিকিট ফাইলটি এখনো লোড হয়নি। দোকানে যোগাযোগ করুন।'
          : 'E-Ticket file is unavailable offline. Please contact the store.',
        'warning'
      );
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.download = booking.eTicketFile.fileName || `ETicket_${booking.bookingCode}.pdf`;
    link.click();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let res: { ok: boolean; booking?: TrainBooking; error?: string };

      if (activeTab === 'train') {
        res = await submitTrainBooking({
          bookingType: 'train',
          fromStation,
          toStation,
          journeyDate,
          preferredTrain,
          travelClass,
          quota,
          passengers: trainPassengers,
          contactMobile,
          customerName: customerSession?.name || trainPassengers[0]?.fullName,
          paymentOption,
          utrNumber: paymentOption === 'UPI_PREPAID' ? utrNumber : undefined,
          estimatedAmount: paymentOption === 'UPI_PREPAID' ? upiAmount : undefined,
        });
      } else if (activeTab === 'bus') {
        res = await submitTrainBooking({
          bookingType: 'bus',
          fromStation: busFromCity,
          toStation: busToCity,
          journeyDate: busDate,
          busType,
          preferredDepartureSlot: busSlot,
          boardingPoint,
          droppingPoint,
          passengers: busPassengers,
          contactMobile,
          customerName: customerSession?.name || busPassengers[0]?.fullName,
          paymentOption,
          utrNumber: paymentOption === 'UPI_PREPAID' ? utrNumber : undefined,
          estimatedAmount: paymentOption === 'UPI_PREPAID' ? upiAmount : undefined,
        });
      } else if (activeTab === 'flight') {
        res = await submitTrainBooking({
          bookingType: 'flight',
          fromStation: flightFrom,
          toStation: flightTo,
          journeyDate: flightDepartureDate,
          tripType: flightTripType,
          returnDate: flightTripType === 'Round Trip' ? flightReturnDate : undefined,
          cabinClass: flightCabin,
          preferredAirline,
          contactEmail: flightEmail,
          passengers: flightPassengers,
          contactMobile,
          customerName: customerSession?.name || flightPassengers[0]?.fullName,
          paymentOption,
          utrNumber: paymentOption === 'UPI_PREPAID' ? utrNumber : undefined,
          estimatedAmount: paymentOption === 'UPI_PREPAID' ? upiAmount : undefined,
        });
      } else {
        const finalShowTime = movieExactTime.trim()
          ? `${movieShowSlot} (${movieExactTime.trim()})`
          : movieShowSlot;
        res = await submitTrainBooking({
          bookingType: 'movie',
          fromStation: movieName,
          toStation: cinemaHall,
          movieName,
          cinemaHall,
          journeyDate: movieDate,
          showTime: finalShowTime,
          seatCategory: movieSeatCategory,
          ticketCount: movieTicketCount,
          seatPreference: movieSeatPreference,
          customerName: movieCustomerName,
          passengers: [
            {
              id: 'p-1',
              fullName: movieCustomerName || 'Customer',
              age: 25,
              gender: 'Other',
              berthPreference: 'No Preference',
            },
          ],
          contactMobile,
          paymentOption,
          utrNumber: paymentOption === 'UPI_PREPAID' ? utrNumber : undefined,
          estimatedAmount: paymentOption === 'UPI_PREPAID' ? upiAmount : undefined,
        });
      }

      if (res.ok && res.booking) {
        setConfirmedBooking(res.booking);
        setUtrNumber('');
        if (activeTab === 'movie') {
          setMovieName('');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const billPrefix =
    activeTab === 'bus'
      ? 'BUS'
      : activeTab === 'flight'
        ? 'FLT'
        : activeTab === 'movie'
          ? 'MOV'
          : 'TRN';

  return (
    <div data-testid="train-ticket-view" className="min-h-screen bg-[#F0FDF4]/60 pb-20">
      {/* Top Header */}
      <div className="bg-[#14532D] text-white">
        <div className="max-w-5xl mx-auto px-4 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPage('home')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'হোমে ফিরুন' : 'Back to Home'}</span>
            </button>

            <button
              type="button"
              data-testid="train-go-profile-tickets-btn"
              onClick={() => setPage('account')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white text-[#14532D] hover:bg-emerald-50 px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'আমার টিকিট ও স্ট্যাটাস' : 'My Tickets'}</span>
            </button>
          </div>

          <div className="mt-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-emerald-200 tracking-wide">
                {lang === 'bn'
                  ? '৪-ইন-১ ট্রাভেল ও টিকিট ডেস্ক · IRCTC · RedBus · ফ্লাইট · সিনেমা'
                  : '4-in-1 Travel & Ticket Desk · IRCTC · Bus · Flight · Movie'}
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {lang === 'bn'
                  ? 'টিকিট বুকিং হাব (ট্রেন • বাস • ফ্লাইট • সিনেমা)'
                  : 'Travel & Ticket Booking Hub'}
              </h1>
              <p className="mt-1 text-sm text-emerald-100 max-w-2xl">
                {lang === 'bn'
                  ? 'ট্রেন, বাস, ফ্লাইট কিংবা সিনেমার টিকিট অনুরোধ পাঠান। টিকিট কনফার্ম হলে এখান থেকেই PNR ও ই-টিকিট ডাউনলোড করুন।'
                  : 'Book Train, Bus, Flight, or Movie tickets from home. Once confirmed by our desk, track PNR/Seats and download your E-Ticket instantly.'}
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-emerald-100 font-medium whitespace-nowrap">
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
              <span className="font-mono tabular-nums">
                {lang === 'bn'
                  ? `সার্ভিস চার্জ ₹${defaultFee}~`
                  : `Service Fee ₹${defaultFee}~`}
              </span>
            </div>
          </div>

          {/* 4-Tab Selector Header */}
          <div
            role="tablist"
            aria-label={lang === 'bn' ? 'টিকিট বুকিং ধরন' : 'Ticket booking category'}
            className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2"
          >
            {TICKET_BOOKING_TYPES.map((item) => {
              const active = activeTab === item.type;
              return (
                <button
                  key={item.type}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`ticket-tab-${item.type}`}
                  onClick={() => handleSelectTab(item.type)}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#14532D] shadow-sm'
                      : 'bg-white/10 text-emerald-50 hover:bg-white/20'
                  }`}
                >
                  <TicketTypeIcon type={item.type} className="w-4 h-4 shrink-0" />
                  <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 mt-6 space-y-6">
        {/* Confirmation Banner */}
        {confirmedBooking && (
          <div
            data-testid="train-booking-confirmation"
            className="rounded-2xl border-2 border-[#15803D] bg-white p-5 shadow-sm"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#15803D] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#15803D]">
                    {getTicketTypeLabel(getTicketType(confirmedBooking), lang)} ·{' '}
                    {lang === 'bn' ? 'বুকিং অনুরোধ গৃহীত হয়েছে' : 'Booking Request Received'}
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                    {lang === 'bn' ? 'বুকিং আইডি:' : 'Booking ID:'}{' '}
                    <span
                      data-testid="train-confirmed-booking-code"
                      className="font-mono tabular-nums text-[#15803D]"
                    >
                      {confirmedBooking.bookingCode}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    {getTicketPrimaryTitle(confirmedBooking)} ·{' '}
                    <span className="font-mono">{confirmedBooking.journeyDate}</span> ·{' '}
                    {getTicketCountLabel(confirmedBooking, lang)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPage('account')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition-colors whitespace-nowrap"
                >
                  <Ticket className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'আমার টিকিট দেখুন' : 'View in My Tickets'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmedBooking(null)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  {lang === 'bn' ? 'নতুন বুকিং' : 'Book Another'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Unified Booking Form */}
        <form
          onSubmit={handleSubmit}
          data-testid="train-booking-form"
          className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6 shadow-sm space-y-6"
        >
          {/* ========================================================== */}
          {/* TAB 1: TRAIN TICKET (IRCTC) — Intact & Unchanged           */}
          {/* ========================================================== */}
          {activeTab === 'train' && (
            <>
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-[#14532D] border-b border-emerald-100 pb-2.5">
                  <Train className="w-4 h-4 text-[#15803D]" />
                  <span>
                    {lang === 'bn'
                      ? '১. ট্রেন যাত্রার বিবরণ (IRCTC)'
                      : '1. Train Route & Journey Details (IRCTC)'}
                  </span>
                </div>

                <datalist id="popular-train-stations">
                  {POPULAR_STATIONS.map((st) => (
                    <option key={st} value={st} />
                  ))}
                </datalist>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'bn' ? 'যাত্রা শুরুর স্টেশন (From Station) *' : 'From Station *'}
                    </label>
                    <input
                      type="text"
                      list="popular-train-stations"
                      required
                      data-testid="train-from-station"
                      value={fromStation}
                      onChange={(e) => setFromStation(e.target.value)}
                      placeholder="e.g. Howrah Jn (HWH)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setFromStation(toStation);
                      setToStation(fromStation);
                    }}
                    title={lang === 'bn' ? 'স্টেশন বদলান' : 'Swap Stations'}
                    className="h-10 w-10 mx-auto rounded-lg border border-emerald-200 bg-[#F0FDF4] text-[#15803D] hover:bg-emerald-100 flex items-center justify-center transition-colors shrink-0"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'bn' ? 'গন্তব্য স্টেশন (To Station) *' : 'To Station *'}
                    </label>
                    <input
                      type="text"
                      list="popular-train-stations"
                      required
                      data-testid="train-to-station"
                      value={toStation}
                      onChange={(e) => setToStation(e.target.value)}
                      placeholder="e.g. Sealdah (SDAH)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      <Calendar className="w-3.5 h-3.5 inline mr-1 text-[#15803D]" />
                      {lang === 'bn' ? 'যাত্রার তারিখ (Journey Date) *' : 'Journey Date *'}
                    </label>
                    <input
                      type="date"
                      required
                      data-testid="train-journey-date"
                      value={journeyDate}
                      onChange={(e) => setJourneyDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'bn'
                        ? 'পছন্দের ট্রেনের নাম / নম্বর (ঐচ্ছিক)'
                        : 'Preferred Train Name / Number (Optional)'}
                    </label>
                    <input
                      type="text"
                      data-testid="train-preferred-train"
                      value={preferredTrain}
                      onChange={(e) => setPreferredTrain(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? 'যেমন: 13103 ভাগীরথী এক্সপ্রেস'
                          : 'e.g. 13103 Bhagirathi Express'
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {lang === 'bn' ? 'ক্লাস নির্বাচন করুন (Class)' : 'Travel Class'}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {TRAIN_CLASSES.map((cls) => {
                        const active = travelClass === cls.code;
                        return (
                          <button
                            key={cls.code}
                            type="button"
                            data-testid={`train-class-${cls.code}`}
                            onClick={() => setTravelClass(cls.code)}
                            className={`rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors text-center ${
                              active
                                ? 'border-[#15803D] bg-[#15803D] text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-[#F0FDF4]'
                            }`}
                          >
                            {cls.code}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {lang === 'bn' ? 'কোটা নির্বাচন করুন (Quota)' : 'Booking Quota'}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {TRAIN_QUOTAS.map((q) => {
                        const active = quota === q.value;
                        return (
                          <button
                            key={q.value}
                            type="button"
                            data-testid={`train-quota-${q.value.replace(/\s+/g, '-').toLowerCase()}`}
                            onClick={() => setQuota(q.value)}
                            className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors text-center whitespace-nowrap ${
                              active
                                ? 'border-[#15803D] bg-[#15803D] text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-[#F0FDF4]'
                            }`}
                          >
                            {lang === 'bn' ? q.labelBn : q.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Train Passengers (1–6) */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-2.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#14532D]">
                    <Users className="w-4 h-4 text-[#15803D]" />
                    <span>
                      {lang === 'bn'
                        ? `২. যাত্রীর তালিকা (${trainPassengers.length}/${MAX_TRAIN_PASSENGERS})`
                        : `2. Passenger Details (${trainPassengers.length}/${MAX_TRAIN_PASSENGERS})`}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="train-add-passenger-btn"
                    onClick={() => addPassengerForTab('train')}
                    disabled={trainPassengers.length >= MAX_TRAIN_PASSENGERS}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#15803D] bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#15803D] hover:bg-emerald-100 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? '+ যাত্রী যোগ করুন' : '+ Add Passenger'}</span>
                  </button>
                </div>

                <div className="mt-3 space-y-3">
                  {trainPassengers.map((p, index) => (
                    <div
                      key={p.id}
                      data-testid={`train-passenger-row-${index}`}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                    >
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-xs font-bold text-[#14532D]">
                          {lang === 'bn' ? `যাত্রী #${index + 1}` : `Passenger #${index + 1}`}
                        </span>
                        {trainPassengers.length > 1 && (
                          <button
                            type="button"
                            data-testid={`train-remove-passenger-${index}`}
                            onClick={() =>
                              setTrainPassengers((prev) => prev.filter((x) => x.id !== p.id))
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'মুছুন' : 'Remove'}</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-5">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn' ? 'পূর্ণ নাম (আইডি অনুযায়ী) *' : 'Full Name (as per ID) *'}
                          </label>
                          <input
                            type="text"
                            required
                            data-testid={`train-passenger-name-${index}`}
                            value={p.fullName}
                            onChange={(e) =>
                              setTrainPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id ? { ...x, fullName: e.target.value } : x
                                )
                              )
                            }
                            placeholder={lang === 'bn' ? 'যাত্রীর নাম' : 'Full Name'}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn' ? 'বয়স *' : 'Age *'}
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={120}
                            required
                            data-testid={`train-passenger-age-${index}`}
                            value={p.age || ''}
                            onChange={(e) =>
                              setTrainPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id ? { ...x, age: Number(e.target.value) || 0 } : x
                                )
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn' ? 'লিঙ্গ' : 'Gender'}
                          </label>
                          <select
                            data-testid={`train-passenger-gender-${index}`}
                            value={p.gender}
                            onChange={(e) =>
                              setTrainPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id
                                    ? { ...x, gender: e.target.value as TrainPassengerGender }
                                    : x
                                )
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                          >
                            <option value="Male">{lang === 'bn' ? 'পুরুষ (M)' : 'Male'}</option>
                            <option value="Female">{lang === 'bn' ? 'মহিলা (F)' : 'Female'}</option>
                            <option value="Other">{lang === 'bn' ? 'অন্যান্য' : 'Other'}</option>
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn' ? 'সিট / বার্থ পছন্দ' : 'Berth Preference'}
                          </label>
                          <select
                            data-testid={`train-passenger-berth-${index}`}
                            value={p.berthPreference}
                            onChange={(e) =>
                              setTrainPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id
                                    ? {
                                        ...x,
                                        berthPreference: e.target.value as TrainBerthPreference,
                                      }
                                    : x
                                )
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                          >
                            {TRAIN_BERTH_PREFERENCES.map((bp) => (
                              <option key={bp.value} value={bp.value}>
                                {lang === 'bn' ? bp.labelBn : bp.labelEn}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ========================================================== */}
          {/* TAB 2: BUS BOOKING                                         */}
          {/* ========================================================== */}
          {activeTab === 'bus' && (
            <>
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-[#14532D] border-b border-emerald-100 pb-2.5">
                  <Bus className="w-4 h-4 text-[#15803D]" />
                  <span>
                    {lang === 'bn'
                      ? '১. বাস রুট ও পছন্দ (Bus Booking)'
                      : '1. Bus Route & Preferences'}
                  </span>
                </div>

                <datalist id="popular-bus-cities">
                  {POPULAR_BUS_CITIES.map((city) => (
                    <option key={city} value={city} />
                  ))}
                </datalist>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'bn' ? 'যাত্রা শুরুর শহর / স্টপ (From City) *' : 'From City / Stop *'}
                    </label>
                    <input
                      type="text"
                      list="popular-bus-cities"
                      required
                      data-testid="bus-from-city"
                      value={busFromCity}
                      onChange={(e) => setBusFromCity(e.target.value)}
                      placeholder="e.g. Berhampore"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setBusFromCity(busToCity);
                      setBusToCity(busFromCity);
                    }}
                    title={lang === 'bn' ? 'শহর বদলান' : 'Swap Cities'}
                    className="h-10 w-10 mx-auto rounded-lg border border-emerald-200 bg-[#F0FDF4] text-[#15803D] hover:bg-emerald-100 flex items-center justify-center transition-colors shrink-0"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'bn' ? 'গন্তব্য শহর (To City) *' : 'To City *'}
                    </label>
                    <input
                      type="text"
                      list="popular-bus-cities"
                      required
                      data-testid="bus-to-city"
                      value={busToCity}
                      onChange={(e) => setBusToCity(e.target.value)}
                      placeholder="e.g. Kolkata / Siliguri"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      <Calendar className="w-3.5 h-3.5 inline mr-1 text-[#15803D]" />
                      {lang === 'bn' ? 'যাত্রার তারিখ *' : 'Journey Date *'}
                    </label>
                    <input
                      type="date"
                      required
                      data-testid="bus-journey-date"
                      value={busDate}
                      onChange={(e) => setBusDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      <MapPin className="w-3.5 h-3.5 inline mr-1 text-[#15803D]" />
                      {lang === 'bn' ? 'বোর্ডিং পয়েন্ট (ঐচ্ছিক)' : 'Boarding Point (Optional)'}
                    </label>
                    <input
                      type="text"
                      data-testid="bus-boarding-point"
                      value={boardingPoint}
                      onChange={(e) => setBoardingPoint(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: মোহনা বাসস্ট্যান্ড' : 'e.g. Mohona Bus Stand'}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      <MapPin className="w-3.5 h-3.5 inline mr-1 text-[#15803D]" />
                      {lang === 'bn' ? 'ড্রপিং পয়েন্ট (ঐচ্ছিক)' : 'Dropping Point (Optional)'}
                    </label>
                    <input
                      type="text"
                      data-testid="bus-dropping-point"
                      value={droppingPoint}
                      onChange={(e) => setDroppingPoint(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: করুণাময়ী / এসপ্ল্যানেড' : 'e.g. Esplanade / Karunamoyee'}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {lang === 'bn' ? 'বাসের ধরন (Bus Type)' : 'Bus Type'}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {BUS_TYPES.map((bt) => {
                        const active = busType === bt.value;
                        return (
                          <button
                            key={bt.value}
                            type="button"
                            data-testid={`bus-type-${bt.value.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                            onClick={() => setBusType(bt.value)}
                            className={`rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors text-center whitespace-nowrap ${
                              active
                                ? 'border-[#15803D] bg-[#15803D] text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-[#F0FDF4]'
                            }`}
                          >
                            {lang === 'bn' ? bt.labelBn : bt.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {lang === 'bn' ? 'পছন্দের ছাড়ার সময়' : 'Preferred Departure Time'}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {BUS_DEPARTURE_SLOTS.map((slot) => {
                        const active = busSlot === slot.value;
                        return (
                          <button
                            key={slot.value}
                            type="button"
                            data-testid={`bus-slot-${slot.value.toLowerCase()}`}
                            onClick={() => setBusSlot(slot.value)}
                            className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors text-center whitespace-nowrap ${
                              active
                                ? 'border-[#15803D] bg-[#15803D] text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-[#F0FDF4]'
                            }`}
                          >
                            {lang === 'bn' ? slot.labelBn : slot.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bus Passengers */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-2.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#14532D]">
                    <Users className="w-4 h-4 text-[#15803D]" />
                    <span>
                      {lang === 'bn'
                        ? `২. যাত্রীর তালিকা (${busPassengers.length}/${MAX_BUS_PASSENGERS})`
                        : `2. Passenger List (${busPassengers.length}/${MAX_BUS_PASSENGERS})`}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="bus-add-passenger-btn"
                    onClick={() => addPassengerForTab('bus')}
                    disabled={busPassengers.length >= MAX_BUS_PASSENGERS}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#15803D] bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#15803D] hover:bg-emerald-100 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? '+ যাত্রী যোগ করুন' : '+ Add Passenger'}</span>
                  </button>
                </div>

                <div className="mt-3 space-y-3">
                  {busPassengers.map((p, index) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                    >
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-xs font-bold text-[#14532D]">
                          {lang === 'bn' ? `যাত্রী #${index + 1}` : `Passenger #${index + 1}`}
                        </span>
                        {busPassengers.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setBusPassengers((prev) => prev.filter((x) => x.id !== p.id))
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'মুছুন' : 'Remove'}</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-5">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn' ? 'যাত্রীর নাম *' : 'Passenger Name *'}
                          </label>
                          <input
                            type="text"
                            required
                            data-testid={`bus-passenger-name-${index}`}
                            value={p.fullName}
                            onChange={(e) =>
                              setBusPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id ? { ...x, fullName: e.target.value } : x
                                )
                              )
                            }
                            placeholder={lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn' ? 'বয়স *' : 'Age *'}
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={120}
                            required
                            data-testid={`bus-passenger-age-${index}`}
                            value={p.age || ''}
                            onChange={(e) =>
                              setBusPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id ? { ...x, age: Number(e.target.value) || 0 } : x
                                )
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn' ? 'লিঙ্গ' : 'Gender'}
                          </label>
                          <select
                            value={p.gender}
                            onChange={(e) =>
                              setBusPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id
                                    ? { ...x, gender: e.target.value as TrainPassengerGender }
                                    : x
                                )
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                          >
                            <option value="Male">{lang === 'bn' ? 'পুরুষ' : 'Male'}</option>
                            <option value="Female">{lang === 'bn' ? 'মহিলা' : 'Female'}</option>
                            <option value="Other">{lang === 'bn' ? 'অন্যান্য' : 'Other'}</option>
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn' ? 'সিট পছন্দ' : 'Seat Preference'}
                          </label>
                          <select
                            data-testid={`bus-passenger-seat-${index}`}
                            value={p.seatOrMealPreference || 'Any'}
                            onChange={(e) =>
                              setBusPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id
                                    ? { ...x, seatOrMealPreference: e.target.value }
                                    : x
                                )
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                          >
                            {BUS_SEAT_PREFERENCES.map((sp) => (
                              <option key={sp.value} value={sp.value}>
                                {lang === 'bn' ? sp.labelBn : sp.labelEn}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ========================================================== */}
          {/* TAB 3: FLIGHT BOOKING                                      */}
          {/* ========================================================== */}
          {activeTab === 'flight' && (
            <>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-2.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#14532D]">
                    <Plane className="w-4 h-4 text-[#15803D]" />
                    <span>
                      {lang === 'bn'
                        ? '১. ফ্লাইট রুট ও কেবিন ক্লাস'
                        : '1. Flight Route & Cabin Details'}
                    </span>
                  </div>

                  {/* Trip Type Toggle */}
                  <div className="inline-flex rounded-lg border border-emerald-200 bg-[#F0FDF4] p-0.5">
                    {FLIGHT_TRIP_TYPES.map((tt) => {
                      const active = flightTripType === tt.value;
                      return (
                        <button
                          key={tt.value}
                          type="button"
                          data-testid={`flight-trip-${tt.value.toLowerCase().replace(/\s+/g, '-')}`}
                          onClick={() => setFlightTripType(tt.value)}
                          className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#15803D] text-white'
                              : 'text-[#14532D] hover:bg-emerald-100'
                          }`}
                        >
                          {lang === 'bn' ? tt.labelBn : tt.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <datalist id="popular-airports">
                  {POPULAR_AIRPORTS.map((ap) => (
                    <option key={ap} value={ap} />
                  ))}
                </datalist>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'bn'
                        ? 'যাত্রা শুরুর এয়ারপোর্ট / শহর *'
                        : 'From Airport / City *'}
                    </label>
                    <input
                      type="text"
                      list="popular-airports"
                      required
                      data-testid="flight-from-airport"
                      value={flightFrom}
                      onChange={(e) => setFlightFrom(e.target.value)}
                      placeholder="e.g. Kolkata - CCU"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setFlightFrom(flightTo);
                      setFlightTo(flightFrom);
                    }}
                    title={lang === 'bn' ? 'এয়ারপোর্ট বদলান' : 'Swap Airports'}
                    className="h-10 w-10 mx-auto rounded-lg border border-emerald-200 bg-[#F0FDF4] text-[#15803D] hover:bg-emerald-100 flex items-center justify-center transition-colors shrink-0"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'bn' ? 'গন্তব্য এয়ারপোর্ট / শহর *' : 'To Airport / City *'}
                    </label>
                    <input
                      type="text"
                      list="popular-airports"
                      required
                      data-testid="flight-to-airport"
                      value={flightTo}
                      onChange={(e) => setFlightTo(e.target.value)}
                      placeholder="e.g. Delhi - DEL / Bengaluru - BLR"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      <Calendar className="w-3.5 h-3.5 inline mr-1 text-[#15803D]" />
                      {lang === 'bn' ? 'যাত্রার তারিখ (Departure) *' : 'Departure Date *'}
                    </label>
                    <input
                      type="date"
                      required
                      data-testid="flight-departure-date"
                      value={flightDepartureDate}
                      onChange={(e) => setFlightDepartureDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>

                  {flightTripType === 'Round Trip' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        <Calendar className="w-3.5 h-3.5 inline mr-1 text-[#15803D]" />
                        {lang === 'bn' ? 'ফেরার তারিখ (Return Date) *' : 'Return Date *'}
                      </label>
                      <input
                        type="date"
                        required
                        min={flightDepartureDate}
                        data-testid="flight-return-date"
                        value={flightReturnDate}
                        onChange={(e) => setFlightReturnDate(e.target.value)}
                        className="w-full rounded-lg border border-emerald-400 bg-[#F0FDF4]/40 px-3 py-2.5 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                      />
                    </div>
                  )}

                  <div className={flightTripType === 'Round Trip' ? '' : 'sm:col-span-2'}>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'bn'
                        ? 'পছন্দের এয়ারলাইন / সময় (ঐচ্ছিক)'
                        : 'Preferred Airline / Time (Optional)'}
                    </label>
                    <input
                      type="text"
                      data-testid="flight-preferred-airline"
                      value={preferredAirline}
                      onChange={(e) => setPreferredAirline(e.target.value)}
                      placeholder="e.g. IndiGo / Air India · Morning Non-Stop"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {lang === 'bn' ? 'কেবিন ক্লাস (Cabin Class)' : 'Cabin Class'}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {FLIGHT_CABIN_CLASSES.map((cc) => {
                        const active = flightCabin === cc.value;
                        return (
                          <button
                            key={cc.value}
                            type="button"
                            data-testid={`flight-cabin-${cc.value.toLowerCase().replace(/\s+/g, '-')}`}
                            onClick={() => setFlightCabin(cc.value)}
                            className={`rounded-lg border px-2 py-2 text-xs font-bold transition-colors text-center whitespace-nowrap ${
                              active
                                ? 'border-[#15803D] bg-[#15803D] text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-[#F0FDF4]'
                            }`}
                          >
                            {lang === 'bn' ? cc.labelBn : cc.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      <Mail className="w-3.5 h-3.5 inline mr-1 text-[#15803D]" />
                      {lang === 'bn'
                        ? 'ই-টিকিটের জন্য ইমেইল (Email)'
                        : 'Email Address (for Flight E-Ticket)'}
                    </label>
                    <input
                      type="email"
                      data-testid="flight-contact-email"
                      value={flightEmail}
                      onChange={(e) => setFlightEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Flight Passengers (Adults / Children / Infants) */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-2.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#14532D]">
                    <Users className="w-4 h-4 text-[#15803D]" />
                    <span>
                      {lang === 'bn'
                        ? `২. যাত্রীর তালিকা — প্রাপ্তবয়স্ক / শিশু / নবজাতক (${flightPassengers.length}/${MAX_FLIGHT_PASSENGERS})`
                        : `2. Travellers — Adults / Children / Infants (${flightPassengers.length}/${MAX_FLIGHT_PASSENGERS})`}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="flight-add-passenger-btn"
                    onClick={() => addPassengerForTab('flight')}
                    disabled={flightPassengers.length >= MAX_FLIGHT_PASSENGERS}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#15803D] bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#15803D] hover:bg-emerald-100 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? '+ যাত্রী যোগ করুন' : '+ Add Traveller'}</span>
                  </button>
                </div>

                <div className="mt-3 space-y-3">
                  {flightPassengers.map((p, index) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                    >
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-xs font-bold text-[#14532D]">
                          {lang === 'bn' ? `যাত্রী #${index + 1}` : `Traveller #${index + 1}`}
                        </span>
                        {flightPassengers.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setFlightPassengers((prev) => prev.filter((x) => x.id !== p.id))
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'মুছুন' : 'Remove'}</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn' ? 'ধরন' : 'Category'}
                          </label>
                          <select
                            data-testid={`flight-passenger-cat-${index}`}
                            value={p.passengerCategory || 'Adult'}
                            onChange={(e) =>
                              setFlightPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id
                                    ? {
                                        ...x,
                                        passengerCategory: e.target
                                          .value as FlightPassengerCategory,
                                      }
                                    : x
                                )
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs font-semibold text-slate-900 focus:border-[#15803D] focus:outline-none"
                          >
                            {FLIGHT_PASSENGER_CATEGORIES.map((c) => (
                              <option key={c.value} value={c.value}>
                                {lang === 'bn' ? c.labelBn : c.labelEn}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-4">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn'
                              ? 'পূর্ণ নাম (সরকারি আইডি অনুযায়ী) *'
                              : 'Full Name (as per Govt ID) *'}
                          </label>
                          <input
                            type="text"
                            required
                            data-testid={`flight-passenger-name-${index}`}
                            value={p.fullName}
                            onChange={(e) =>
                              setFlightPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id ? { ...x, fullName: e.target.value } : x
                                )
                              )
                            }
                            placeholder={lang === 'bn' ? 'আইডি অনুযায়ী নাম' : 'Name as per Govt ID'}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                          />
                        </div>

                        <div className="sm:col-span-1">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn' ? 'বয়স *' : 'Age *'}
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={120}
                            required
                            data-testid={`flight-passenger-age-${index}`}
                            value={p.age || ''}
                            onChange={(e) =>
                              setFlightPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id ? { ...x, age: Number(e.target.value) || 0 } : x
                                )
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn' ? 'লিঙ্গ' : 'Gender'}
                          </label>
                          <select
                            value={p.gender}
                            onChange={(e) =>
                              setFlightPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id
                                    ? { ...x, gender: e.target.value as TrainPassengerGender }
                                    : x
                                )
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                          >
                            <option value="Male">{lang === 'bn' ? 'পুরুষ' : 'Male'}</option>
                            <option value="Female">{lang === 'bn' ? 'মহিলা' : 'Female'}</option>
                            <option value="Other">{lang === 'bn' ? 'অন্যান্য' : 'Other'}</option>
                          </select>
                        </div>

                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {lang === 'bn' ? 'মিল / সিট পছন্দ (ঐচ্ছিক)' : 'Meal / Seat Pref (Opt.)'}
                          </label>
                          <input
                            type="text"
                            value={p.seatOrMealPreference || ''}
                            onChange={(e) =>
                              setFlightPassengers((prev) =>
                                prev.map((x) =>
                                  x.id === p.id
                                    ? { ...x, seatOrMealPreference: e.target.value }
                                    : x
                                )
                              )
                            }
                            placeholder="e.g. Window / Veg Meal"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ========================================================== */}
          {/* TAB 4: MOVIE TICKET BOOKING                                */}
          {/* ========================================================== */}
          {activeTab === 'movie' && (
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-[#14532D] border-b border-emerald-100 pb-2.5">
                <Film className="w-4 h-4 text-[#15803D]" />
                <span>
                  {lang === 'bn'
                    ? '১. সিনেমা, হল ও সিট নির্বাচন (Movie Ticket)'
                    : '1. Movie, Cinema Hall & Seat Selection'}
                </span>
              </div>

              <datalist id="popular-cinemas">
                {POPULAR_CINEMAS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'সিনেমার নাম (Movie Name) *' : 'Movie Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    data-testid="movie-name-input"
                    value={movieName}
                    onChange={(e) => setMovieName(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: খাদান / পুষ্পা ২' : 'e.g. Pushpa 2 / Bohurupi'}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn'
                      ? 'সিনেমা হল / থিয়েটার ও শহর *'
                      : 'Cinema Hall / Theatre Name & City *'}
                  </label>
                  <input
                    type="text"
                    list="popular-cinemas"
                    required
                    data-testid="movie-cinema-input"
                    value={cinemaHall}
                    onChange={(e) => setCinemaHall(e.target.value)}
                    placeholder="e.g. SVF Cinemas, Berhampore"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    <Calendar className="w-3.5 h-3.5 inline mr-1 text-[#15803D]" />
                    {lang === 'bn' ? 'শো-এর তারিখ (Show Date) *' : 'Show Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    data-testid="movie-show-date"
                    value={movieDate}
                    onChange={(e) => setMovieDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'সঠিক সময় (ঐচ্ছিক)' : 'Exact Show Time (Optional)'}
                  </label>
                  <input
                    type="text"
                    data-testid="movie-exact-time"
                    value={movieExactTime}
                    onChange={(e) => setMovieExactTime(e.target.value)}
                    placeholder="e.g. 06:30 PM"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {lang === 'bn' ? 'টিকিট সংখ্যা (১–১০) *' : 'Number of Tickets (1–10) *'}
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="movie-qty-dec"
                      onClick={() => setMovieTicketCount((n) => Math.max(1, n - 1))}
                      className="h-10 w-10 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <div
                      data-testid="movie-ticket-count"
                      className="flex-1 h-10 rounded-lg border border-emerald-200 bg-[#F0FDF4] flex items-center justify-center font-mono text-base font-extrabold text-[#14532D]"
                    >
                      {movieTicketCount}
                    </div>
                    <button
                      type="button"
                      data-testid="movie-qty-inc"
                      onClick={() => setMovieTicketCount((n) => Math.min(MAX_MOVIE_TICKETS, n + 1))}
                      className="h-10 w-10 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {lang === 'bn' ? 'পছন্দের শো সময়' : 'Preferred Show Time'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MOVIE_SHOW_SLOTS.map((slot) => {
                    const active = movieShowSlot === slot.value;
                    return (
                      <button
                        key={slot.value}
                        type="button"
                        data-testid={`movie-slot-${slot.value.toLowerCase()}`}
                        onClick={() => setMovieShowSlot(slot.value)}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors text-center whitespace-nowrap ${
                          active
                            ? 'border-[#15803D] bg-[#15803D] text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-[#F0FDF4]'
                        }`}
                      >
                        {lang === 'bn' ? slot.labelBn : slot.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {lang === 'bn' ? 'সিট ক্যাটাগরি' : 'Seat Category'}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {MOVIE_SEAT_CATEGORIES.map((cat) => {
                      const active = movieSeatCategory === cat.value;
                      return (
                        <button
                          key={cat.value}
                          type="button"
                          data-testid={`movie-cat-${cat.value.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                          onClick={() => setMovieSeatCategory(cat.value)}
                          className={`rounded-lg border px-2 py-2 text-xs font-bold transition-colors text-center whitespace-nowrap ${
                            active
                              ? 'border-[#15803D] bg-[#15803D] text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-[#F0FDF4]'
                          }`}
                        >
                          {lang === 'bn' ? cat.labelBn : cat.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {lang === 'bn' ? 'সিট পছন্দ' : 'Seat Preference'}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {MOVIE_SEAT_PREFERENCES.map((pref) => {
                      const active = movieSeatPreference === pref.value;
                      return (
                        <button
                          key={pref.value}
                          type="button"
                          data-testid={`movie-pref-${pref.value.toLowerCase().replace(/\s+/g, '-')}`}
                          onClick={() => setMovieSeatPreference(pref.value)}
                          className={`rounded-lg border px-2 py-2 text-xs font-bold transition-colors text-center whitespace-nowrap ${
                            active
                              ? 'border-[#15803D] bg-[#15803D] text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-[#F0FDF4]'
                          }`}
                        >
                          {lang === 'bn' ? pref.labelBn : pref.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'গ্রাহকের নাম (Customer Name) *' : 'Customer Name *'}
                </label>
                <input
                  type="text"
                  required
                  data-testid="movie-customer-name"
                  value={movieCustomerName}
                  onChange={(e) => setMovieCustomerName(e.target.value)}
                  placeholder={lang === 'bn' ? 'আপনার পূর্ণ নাম' : 'Your Full Name'}
                  className="w-full sm:max-w-md rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* ========================================================== */}
          {/* SHARED SECTION: CONTACT MOBILE & PAYMENT OPTION            */}
          {/* ========================================================== */}
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-[#14532D] border-b border-emerald-100 pb-2.5">
              <Smartphone className="w-4 h-4 text-[#15803D]" />
              <span>
                {lang === 'bn'
                  ? activeTab === 'movie'
                    ? '২. যোগাযোগ ও পেমেন্ট'
                    : '৩. যোগাযোগ ও পেমেন্ট'
                  : activeTab === 'movie'
                    ? '2. Contact Mobile & Payment Method'
                    : '3. Contact Mobile & Payment Option'}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn'
                    ? 'মোবাইল নম্বর (WhatsApp আপডেটের জন্য) *'
                    : 'Contact Mobile Number (10 digits) *'}
                </label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  data-testid="train-contact-mobile"
                  value={contactMobile}
                  onChange={(e) => setContactMobile(sanitizeMobile10(e.target.value))}
                  placeholder="9832XXXXXX"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-mono text-slate-900 focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {lang === 'bn' ? 'পেমেন্টের মাধ্যম' : 'Payment Method'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="train-pay-shop-btn"
                    onClick={() => setPaymentOption('PAY_AT_SHOP')}
                    className={`rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors text-center ${
                      paymentOption === 'PAY_AT_SHOP'
                        ? 'border-[#15803D] bg-[#15803D] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-[#F0FDF4]'
                    }`}
                  >
                    {lang === 'bn' ? 'দোকানে পেমেন্ট (Cash/UPI)' : 'Pay at Shop (Cash/UPI)'}
                  </button>
                  <button
                    type="button"
                    data-testid="train-pay-upi-btn"
                    onClick={() => setPaymentOption('UPI_PREPAID')}
                    className={`rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors text-center ${
                      paymentOption === 'UPI_PREPAID'
                        ? 'border-[#15803D] bg-[#15803D] text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-[#F0FDF4]'
                    }`}
                  >
                    {lang === 'bn' ? 'UPI প্রিপেইড (অ্যাডভান্স)' : 'UPI Prepaid (Advance)'}
                  </button>
                </div>
              </div>
            </div>

            {paymentOption === 'UPI_PREPAID' && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-[#F0FDF4] p-4 grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#14532D] mb-1">
                      {lang === 'bn'
                        ? 'অ্যাডভান্স পেমেন্ট পরিমাণ (₹)'
                        : 'Advance UPI Payment Amount (₹)'}
                    </label>
                    <input
                      type="number"
                      min={10}
                      data-testid="train-upi-amount"
                      value={estimatedAmount}
                      onChange={(e) => setEstimatedAmount(e.target.value)}
                      className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                    <p className="text-[11px] text-slate-600 mt-1">
                      {lang === 'bn'
                        ? `সার্ভিস চার্জ (₹${defaultFee}) বা আনুমানিক টিকিট ভাড়া সহ UPI পাঠান।`
                        : `Pay booking service fee (₹${defaultFee}) or estimated ticket fare via UPI.`}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#14532D] mb-1">
                      {lang === 'bn'
                        ? '১২-ডিজিট UPI UTR / রেফারেন্স নম্বর *'
                        : '12-Digit UPI UTR / Transaction ID *'}
                    </label>
                    <input
                      type="text"
                      maxLength={12}
                      data-testid="train-utr-input"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(sanitizeUtrInput(e.target.value))}
                      placeholder="e.g. 431822990112"
                      className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2.5 text-sm font-mono tracking-wider text-slate-900 focus:border-[#15803D] focus:outline-none"
                    />
                    {utrNumber && !isValidUtrNumber(utrNumber) && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {lang === 'bn' ? 'ঠিক ১২ সংখ্যার UTR নম্বর দিন।' : 'Enter exactly 12 digits.'}
                      </p>
                    )}
                  </div>
                </div>

                <UpiQrCard
                  amount={upiAmount}
                  billNo={`${billPrefix}-${Date.now().toString().slice(-4)}`}
                  lang={lang}
                  compact
                />
              </div>
            )}
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100">
            <p className="text-xs text-slate-600">
              {lang === 'bn'
                ? 'বুকিং কনফার্ম হলে আপনি WhatsApp ও নিচের "আমার টিকিট" তালিকায় PNR / সিট ও ই-টিকিট পাবেন।'
                : 'Once booked by our desk, your PNR / Seat numbers & downloadable E-Ticket appear instantly below.'}
            </p>
            <button
              type="submit"
              disabled={submitting}
              data-testid="train-submit-btn"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] hover:bg-[#14532D] px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>
                {submitting
                  ? lang === 'bn'
                    ? 'জমা হচ্ছে...'
                    : 'Submitting...'
                  : lang === 'bn'
                    ? `${getTicketTypeLabel(activeTab, 'bn')} অনুরোধ পাঠান`
                    : `Submit ${getTicketTypeLabel(activeTab, 'en')} Request`}
              </span>
            </button>
          </div>
        </form>

        {/* ========================================================== */}
        {/* UNIFIED "MY TICKET REQUESTS & STATUS"                      */}
        {/* ========================================================== */}
        <section
          data-testid="unified-ticket-tracker"
          className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Ticket className="w-4 h-4 text-[#15803D]" />
                <span>
                  {lang === 'bn'
                    ? 'আমার টিকিট অনুরোধ ও স্ট্যাটাস'
                    : 'My Ticket Requests & Status'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'bn'
                  ? 'বুকিং আইডি (TRN / BUS / FLT / MOV), PNR বা মোবাইল দিয়ে খুঁজুন'
                  : 'Search by Booking ID (TRN / BUS / FLT / MOV), PNR/Ref, or Mobile Number'}
              </p>
            </div>
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                data-testid="ticket-tracker-search"
                value={trackerSearch}
                onChange={(e) => setTrackerSearch(e.target.value)}
                placeholder={
                  lang === 'bn'
                    ? 'TRN / BUS / FLT / MOV / PNR...'
                    : 'TRN / BUS / FLT / MOV / PNR / Mobile...'
                }
                className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-[#15803D] focus:outline-none"
              />
            </div>
          </div>

          {/* Interactive Category Filter Bar */}
          <div className="flex flex-wrap items-center gap-1.5 mb-4">
            {(
              [
                { key: 'ALL', labelEn: 'All', labelBn: 'সবগুলো' },
                { key: 'train', labelEn: 'Train', labelBn: 'ট্রেন' },
                { key: 'bus', labelEn: 'Bus', labelBn: 'বাস' },
                { key: 'flight', labelEn: 'Flight', labelBn: 'ফ্লাইট' },
                { key: 'movie', labelEn: 'Movie', labelBn: 'সিনেমা' },
              ] as const
            ).map((f) => {
              const active = trackerTypeFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  data-testid={`tracker-filter-${f.key.toLowerCase()}`}
                  onClick={() => setTrackerTypeFilter(f.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#15803D] bg-[#15803D] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-[#F0FDF4]'
                  }`}
                >
                  {f.key !== 'ALL' && <TicketTypeIcon type={f.key} className="w-3.5 h-3.5" />}
                  <span>{lang === 'bn' ? f.labelBn : f.labelEn}</span>
                </button>
              );
            })}
          </div>

          {myBookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              {lang === 'bn'
                ? 'এই বিভাগে এখনো কোনো টিকিট অনুরোধ পাওয়া যায়নি।'
                : 'No ticket requests found for this filter yet.'}
            </div>
          ) : (
            <div className="space-y-3">
              {myBookings.map((b) => {
                const bType = getTicketType(b);
                const totalFare = (b.actualTicketFare || 0) + (b.serviceCharge || 0);
                return (
                  <div
                    key={b.id}
                    data-testid={`customer-train-card-${b.bookingCode}`}
                    className="rounded-xl border border-slate-200 p-4 hover:border-emerald-300 transition-colors"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <span className="inline-flex items-center gap-1 font-bold text-[#15803D]">
                            <TicketTypeIcon type={bType} className="w-3.5 h-3.5" />
                            <span>{getTicketTypeLabel(bType, lang)}</span>
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-mono font-extrabold text-sm text-[#14532D]">
                            {b.bookingCode}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${getStatusTextClass(
                              b.status
                            )}`}
                          >
                            {getTrainStatusLabel(b.status, lang)}
                          </span>
                        </div>

                        <div className="text-sm font-bold text-slate-900">
                          {getTicketPrimaryTitle(b)}
                        </div>

                        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="font-mono">
                            {b.journeyDate}
                            {bType === 'flight' && b.returnDate ? ` → ${b.returnDate}` : ''}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span>{getTicketCountLabel(b, lang)}</span>
                          {bType === 'train' && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span>
                                {b.travelClass} / {b.quota}
                              </span>
                            </>
                          )}
                          {bType === 'bus' && b.busType && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span>
                                {b.busType} ({b.preferredDepartureSlot || 'Night'})
                              </span>
                            </>
                          )}
                          {bType === 'flight' && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span>
                                {b.tripType || 'One Way'} / {b.cabinClass || 'Economy'}
                              </span>
                            </>
                          )}
                          {bType === 'movie' && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span>
                                {b.showTime || 'Evening'} / {b.seatCategory || 'Gold'}
                              </span>
                            </>
                          )}
                        </div>

                        {(b.trainNoAndName || b.seatOrScreenInfo || b.departureTime) && (
                          <div className="text-xs text-[#14532D] font-semibold">
                            {[b.trainNoAndName, b.seatOrScreenInfo, b.departureTime]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        {b.pnrNumber && (
                          <div className="rounded-lg bg-[#F0FDF4] border border-emerald-200 px-3 py-1 text-right">
                            <div className="text-[10px] font-bold text-[#15803D]">
                              {bType === 'train' ? 'PNR' : 'PNR / Ref'}
                            </div>
                            <div
                              data-testid={`customer-train-pnr-${b.bookingCode}`}
                              className="font-mono text-sm font-extrabold text-[#14532D] tracking-wider"
                            >
                              {b.pnrNumber}
                            </div>
                          </div>
                        )}
                        {totalFare > 0 && (
                          <div className="text-xs font-mono tabular-nums text-slate-700 font-bold">
                            {lang === 'bn' ? 'মোট ভাড়া:' : 'Total Fare:'} {formatINR(totalFare)}
                          </div>
                        )}
                      </div>
                    </div>

                    {b.ownerNote && (
                      <div className="mt-2.5 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
                        <FileText className="w-3.5 h-3.5 inline mr-1.5 text-[#15803D]" />
                        {b.ownerNote}
                      </div>
                    )}

                    {b.eTicketFile && (
                      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-slate-600 truncate max-w-xs">
                          {b.eTicketFile.fileName}
                        </span>
                        <button
                          type="button"
                          data-testid={`customer-download-eticket-${b.bookingCode}`}
                          onClick={() => handleDownloadETicket(b)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] hover:bg-[#14532D] px-3.5 py-2 text-xs font-bold text-white transition-colors whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'bn' ? 'ই-টিকিট ডাউনলোড করুন' : 'Download E-Ticket'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
