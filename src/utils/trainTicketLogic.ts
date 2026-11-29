import { STORE_INFO } from '../data/storeConfig';
import {
  BusDepartureSlot,
  BusSeatPreference,
  BusType,
  CustomerSession,
  DocumentAttachment,
  DocumentPaymentMode,
  DocumentPaymentOption,
  DocumentPaymentStatus,
  FlightCabinClass,
  FlightPassengerCategory,
  FlightTripType,
  Lang,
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
} from '../types/store';
import { isValidUtrNumber, sanitizeUtrInput } from './gameTopUpLogic';
import { toIstDateKey } from './storeLogic';

export const TICKET_BOOKING_TYPES: {
  type: TicketBookingType;
  prefix: string;
  labelEn: string;
  labelBn: string;
  portalName: string;
}[] = [
  { type: 'train', prefix: 'TRN', labelEn: 'Train Ticket', labelBn: 'ট্রেন টিকিট', portalName: 'IRCTC' },
  { type: 'bus', prefix: 'BUS', labelEn: 'Bus Booking', labelBn: 'বাস বুকিং', portalName: 'RedBus' },
  { type: 'flight', prefix: 'FLT', labelEn: 'Flight Booking', labelBn: 'ফ্লাইট বুকিং', portalName: 'Airline' },
  { type: 'movie', prefix: 'MOV', labelEn: 'Movie Ticket', labelBn: 'সিনেমা টিকিট', portalName: 'BookMyShow' },
];

export const TRAIN_CLASSES: { code: TrainTravelClass; labelEn: string; labelBn: string }[] = [
  { code: 'SL', labelEn: 'SL (Sleeper)', labelBn: 'SL (স্লিপার)' },
  { code: '3A', labelEn: '3A (AC 3 Tier)', labelBn: '3A (এসি ৩ টায়ার)' },
  { code: '2A', labelEn: '2A (AC 2 Tier)', labelBn: '2A (এসি ২ টায়ার)' },
  { code: '1A', labelEn: '1A (AC First)', labelBn: '1A (এসি ফার্স্ট)' },
  { code: 'CC', labelEn: 'CC (AC Chair Car)', labelBn: 'CC (এসি চেয়ার কার)' },
  { code: '2S', labelEn: '2S (Second Sitting)', labelBn: '2S (সেকেন্ড সিটিং)' },
];

export const TRAIN_QUOTAS: { value: TrainQuota; labelEn: string; labelBn: string }[] = [
  { value: 'General', labelEn: 'General', labelBn: 'জেনারেল' },
  { value: 'Tatkal', labelEn: 'Tatkal', labelBn: 'তৎকাল' },
  { value: 'Ladies', labelEn: 'Ladies', labelBn: 'লেডিস' },
  { value: 'Senior Citizen', labelEn: 'Senior Citizen', labelBn: 'সিনিয়র সিটিজেন' },
];

export const TRAIN_BERTH_PREFERENCES: {
  value: TrainBerthPreference;
  labelEn: string;
  labelBn: string;
}[] = [
  { value: 'No Preference', labelEn: 'No Preference', labelBn: 'কোনো পছন্দ নেই' },
  { value: 'Lower', labelEn: 'Lower', labelBn: 'লোয়ার বার্থ' },
  { value: 'Middle', labelEn: 'Middle', labelBn: 'মিডল বার্থ' },
  { value: 'Upper', labelEn: 'Upper', labelBn: 'আপার বার্থ' },
  { value: 'Side Lower', labelEn: 'Side Lower', labelBn: 'সাইড লোয়ার' },
];

export const BUS_TYPES: { value: BusType; labelEn: string; labelBn: string }[] = [
  { value: 'AC Sleeper', labelEn: 'AC Sleeper', labelBn: 'এসি স্লিপার' },
  { value: 'AC Seater', labelEn: 'AC Seater', labelBn: 'এসি সিটার' },
  { value: 'Non-AC Seater', labelEn: 'Non-AC Seater', labelBn: 'নন-এসি সিটার' },
  { value: 'Volvo / Multi-Axle', labelEn: 'Volvo / Multi-Axle', labelBn: 'ভলভো / মাল্টি-অ্যাক্সেল' },
];

export const BUS_DEPARTURE_SLOTS: { value: BusDepartureSlot; labelEn: string; labelBn: string }[] = [
  { value: 'Morning', labelEn: 'Morning', labelBn: 'সকাল' },
  { value: 'Afternoon', labelEn: 'Afternoon', labelBn: 'দুপুর' },
  { value: 'Evening', labelEn: 'Evening', labelBn: 'সন্ধ্যা' },
  { value: 'Night', labelEn: 'Night', labelBn: 'রাত' },
];

export const BUS_SEAT_PREFERENCES: { value: BusSeatPreference; labelEn: string; labelBn: string }[] = [
  { value: 'Window', labelEn: 'Window', labelBn: 'জানালার সিট' },
  { value: 'Lower Berth', labelEn: 'Lower Berth', labelBn: 'লোয়ার বার্থ' },
  { value: 'Any', labelEn: 'Any', labelBn: 'যেকোনো সিট' },
];

export const FLIGHT_TRIP_TYPES: { value: FlightTripType; labelEn: string; labelBn: string }[] = [
  { value: 'One Way', labelEn: 'One Way', labelBn: 'ওয়ান ওয়ে' },
  { value: 'Round Trip', labelEn: 'Round Trip', labelBn: 'রাউন্ড ট্রিপ (আসা-যাওয়া)' },
];

export const FLIGHT_CABIN_CLASSES: { value: FlightCabinClass; labelEn: string; labelBn: string }[] = [
  { value: 'Economy', labelEn: 'Economy', labelBn: 'ইকোনমি' },
  { value: 'Premium Economy', labelEn: 'Premium Economy', labelBn: 'প্রিমিয়াম ইকোনমি' },
  { value: 'Business', labelEn: 'Business', labelBn: 'বিজনেস' },
];

export const FLIGHT_PASSENGER_CATEGORIES: {
  value: FlightPassengerCategory;
  labelEn: string;
  labelBn: string;
}[] = [
  { value: 'Adult', labelEn: 'Adult (12+ yrs)', labelBn: 'প্রাপ্তবয়স্ক (১২+)' },
  { value: 'Child', labelEn: 'Child (2–11 yrs)', labelBn: 'শিশু (২–১১)' },
  { value: 'Infant', labelEn: 'Infant (<2 yrs)', labelBn: 'নবজাতক (<২)' },
];

export const MOVIE_SHOW_SLOTS: { value: string; labelEn: string; labelBn: string }[] = [
  { value: 'Morning', labelEn: 'Morning (10–12)', labelBn: 'সকাল (১০–১২)' },
  { value: 'Afternoon', labelEn: 'Afternoon (1–4)', labelBn: 'দুপুর (১–৪)' },
  { value: 'Evening', labelEn: 'Evening (5–8)', labelBn: 'সন্ধ্যা (৫–৮)' },
  { value: 'Night', labelEn: 'Night (8:30+)', labelBn: 'রাত (৮:৩০+)' },
];

export const MOVIE_SEAT_CATEGORIES: {
  value: MovieSeatCategory;
  labelEn: string;
  labelBn: string;
}[] = [
  { value: 'Silver', labelEn: 'Silver', labelBn: 'সিলভার' },
  { value: 'Gold', labelEn: 'Gold', labelBn: 'গোল্ড' },
  { value: 'Platinum / Recliner', labelEn: 'Platinum / Recliner', labelBn: 'প্ল্যাটিনাম / রিক্লাইনার' },
];

export const MOVIE_SEAT_PREFERENCES: {
  value: MovieSeatPreference;
  labelEn: string;
  labelBn: string;
}[] = [
  { value: 'Back Row', labelEn: 'Back Row', labelBn: 'পিছনের সারি' },
  { value: 'Middle', labelEn: 'Middle', labelBn: 'মাঝখানের সারি' },
  { value: 'Front', labelEn: 'Front', labelBn: 'সামনের সারি' },
  { value: 'Corner', labelEn: 'Corner', labelBn: 'কর্নার সিট' },
];

export const TRAIN_STATUS_OPTIONS: TrainBookingStatus[] = [
  'Requested',
  'Booking in Progress',
  'Confirmed',
  'Waitlisted',
  'Cancelled',
];

export const POPULAR_STATIONS: string[] = [
  'Howrah Jn (HWH)',
  'Sealdah (SDAH)',
  'Kolkata (KOAA)',
  'Berhampore Court (BPC)',
  'Azimganj Jn (AZ)',
  'Katwa Jn (KWAE)',
  'Krishnanagar City (KNJ)',
  'Malda Town (MLDT)',
  'New Jalpaiguri (NJP)',
  'New Delhi (NDLS)',
  'Anand Vihar (ANVT)',
  'CSMT Mumbai (CSMT)',
  'SMVT Bengaluru (SMVB)',
  'Chennai Central (MAS)',
  'Secunderabad Jn (SC)',
  'Guwahati (GHY)',
  'Puri (PURI)',
  'Digha (DGHA)',
];

export const POPULAR_BUS_CITIES: string[] = [
  'Berhampore',
  'Kolkata (Esplanade / Karunamoyee)',
  'Siliguri',
  'Digha',
  'Malda',
  'Krishnanagar',
  'Durgapur',
  'Asansol',
  'Burdwan',
  'Farakka',
  'Bhubaneswar',
  'Puri',
];

export const POPULAR_AIRPORTS: string[] = [
  'Kolkata - CCU',
  'Delhi - DEL',
  'Bengaluru - BLR',
  'Mumbai - BOM',
  'Hyderabad - HYD',
  'Chennai - MAA',
  'Bagdogra - IXB',
  'Guwahati - GAU',
  'Bhubaneswar - BBI',
  'Ahmedabad - AMD',
  'Pune - PNQ',
  'Jaipur - JAI',
];

export const POPULAR_CINEMAS: string[] = [
  'SVF Cinemas, Berhampore',
  'Surya Talkies, Berhampore',
  'Kalpana Cinema, Berhampore',
  'INOX South City Mall, Kolkata',
  'PVR Mani Square, Kolkata',
  'Nandan Cinema, Kolkata',
  'Star Theatre, Kolkata',
  'SVF Cinemas, Krishnanagar',
];

export const DEFAULT_TRAIN_SERVICE_CHARGE = 50;
export const DEFAULT_BUS_SERVICE_CHARGE = 30;
export const DEFAULT_FLIGHT_SERVICE_CHARGE = 150;
export const DEFAULT_MOVIE_SERVICE_CHARGE = 25;
export const MAX_TRAIN_PASSENGERS = 6;
export const MAX_BUS_PASSENGERS = 6;
export const MAX_FLIGHT_PASSENGERS = 9;
export const MAX_MOVIE_TICKETS = 10;

const STATUS_PRIORITY: Record<TrainBookingStatus, number> = {
  Requested: 0,
  'Booking in Progress': 1,
  Waitlisted: 2,
  Confirmed: 3,
  Cancelled: 4,
};

export function getTicketType(booking: Pick<TrainBooking, 'bookingType' | 'bookingCode'>): TicketBookingType {
  if (
    booking.bookingType === 'train' ||
    booking.bookingType === 'bus' ||
    booking.bookingType === 'flight' ||
    booking.bookingType === 'movie'
  ) {
    return booking.bookingType;
  }
  const code = (booking.bookingCode || '').toUpperCase();
  if (code.startsWith('BUS-')) return 'bus';
  if (code.startsWith('FLT-')) return 'flight';
  if (code.startsWith('MOV-')) return 'movie';
  return 'train';
}

export function getDefaultServiceChargeForType(type: TicketBookingType): number {
  switch (type) {
    case 'bus':
      return DEFAULT_BUS_SERVICE_CHARGE;
    case 'flight':
      return DEFAULT_FLIGHT_SERVICE_CHARGE;
    case 'movie':
      return DEFAULT_MOVIE_SERVICE_CHARGE;
    default:
      return DEFAULT_TRAIN_SERVICE_CHARGE;
  }
}

export function getTicketTypeLabel(type: TicketBookingType, lang: Lang): string {
  const found = TICKET_BOOKING_TYPES.find((t) => t.type === type);
  if (!found) return lang === 'bn' ? 'ট্রেন টিকিট' : 'Train Ticket';
  return lang === 'bn' ? found.labelBn : found.labelEn;
}

export function getTicketPortalName(type: TicketBookingType): string {
  return TICKET_BOOKING_TYPES.find((t) => t.type === type)?.portalName || 'IRCTC';
}

export function getTicketPrimaryTitle(booking: TrainBooking): string {
  const type = getTicketType(booking);
  if (type === 'movie') {
    const movie = booking.movieName || booking.fromStation;
    const hall = booking.cinemaHall || booking.toStation;
    return `${movie} @ ${hall}`;
  }
  return `${booking.fromStation} → ${booking.toStation}`;
}

export function getTicketCountLabel(booking: TrainBooking, lang: Lang): string {
  const type = getTicketType(booking);
  if (type === 'movie') {
    const qty = Math.max(1, Number(booking.ticketCount) || 1);
    return lang === 'bn' ? `${qty} টি টিকিট` : `${qty} ${qty > 1 ? 'Tickets' : 'Ticket'}`;
  }
  const qty = Math.max(1, booking.passengers.length);
  return lang === 'bn' ? `${qty} জন যাত্রী` : `${qty} ${qty > 1 ? 'Passengers' : 'Passenger'}`;
}

export function sanitizeMobile10(raw: string): string {
  return raw.replace(/\D/g, '').slice(-10);
}

export function isValidPnrNumber(pnr: string): boolean {
  return /^\d{10}$/.test(pnr.trim());
}

export function isValidBookingRef(ref: string, bookingType: TicketBookingType = 'train'): boolean {
  const clean = ref.trim();
  if (bookingType === 'train') {
    return isValidPnrNumber(clean);
  }
  return /^[A-Za-z0-9-]{4,24}$/.test(clean);
}

export function generateTicketBookingCode(
  existing: TrainBooking[],
  bookingType: TicketBookingType = 'train'
): string {
  const prefix =
    bookingType === 'bus'
      ? 'BUS'
      : bookingType === 'flight'
        ? 'FLT'
        : bookingType === 'movie'
          ? 'MOV'
          : 'TRN';
  const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  let maxNum = 1000;
  for (const item of existing) {
    const match = regex.exec((item.bookingCode || '').trim());
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${maxNum + 1}`;
}

export function generateTrainBookingCode(existing: TrainBooking[]): string {
  return generateTicketBookingCode(existing, 'train');
}

export function getTrainStatusLabel(status: TrainBookingStatus, lang: Lang): string {
  if (lang === 'bn') {
    switch (status) {
      case 'Requested':
        return 'অনুরোধ জমা হয়েছে';
      case 'Booking in Progress':
        return 'বুকিং চলছে';
      case 'Confirmed':
        return 'কনফার্মড ✓';
      case 'Waitlisted':
        return 'ওয়েটলিস্টেড';
      case 'Cancelled':
        return 'বাতিল';
    }
  }
  return status === 'Confirmed' ? 'Confirmed ✓' : status;
}

export interface TrainBookingValidationInput {
  bookingType?: TicketBookingType;
  fromStation: string;
  toStation: string;
  journeyDate: string;
  preferredTrain?: string;
  travelClass?: TrainTravelClass;
  quota?: TrainQuota;
  // Bus
  busType?: BusType;
  preferredDepartureSlot?: BusDepartureSlot;
  boardingPoint?: string;
  droppingPoint?: string;
  // Flight
  tripType?: FlightTripType;
  returnDate?: string;
  cabinClass?: FlightCabinClass;
  preferredAirline?: string;
  contactEmail?: string;
  // Movie
  movieName?: string;
  cinemaHall?: string;
  showTime?: string;
  seatCategory?: MovieSeatCategory;
  ticketCount?: number;
  seatPreference?: MovieSeatPreference;
  customerName?: string;
  passengers: TrainPassenger[];
  contactMobile: string;
  paymentOption: DocumentPaymentOption;
  utrNumber?: string;
  estimatedAmount?: number;
}

export interface TrainBookingValidationResult {
  valid: boolean;
  errorEn?: string;
  errorBn?: string;
  cleanMobile: string;
  cleanUtr?: string;
}

export function validateTicketBookingInput(
  input: TrainBookingValidationInput
): TrainBookingValidationResult {
  const type: TicketBookingType = input.bookingType || 'train';
  const date = (input.journeyDate || '').trim();
  const cleanMobile = sanitizeMobile10(input.contactMobile || '');
  const cleanUtr = input.utrNumber ? sanitizeUtrInput(input.utrNumber) : '';

  if (type === 'movie') {
    const movie = (input.movieName || input.fromStation || '').trim();
    const hall = (input.cinemaHall || input.toStation || '').trim();
    const custName = (input.customerName || input.passengers?.[0]?.fullName || '').trim();
    const count = Number(input.ticketCount || 0);

    if (movie.length < 2) {
      return {
        valid: false,
        cleanMobile,
        errorEn: 'Please enter the Movie Name.',
        errorBn: 'অনুগ্রহ করে সিনেমার নাম লিখুন।',
      };
    }
    if (hall.length < 2) {
      return {
        valid: false,
        cleanMobile,
        errorEn: 'Please enter the Cinema Hall / Theatre Name & City.',
        errorBn: 'অনুগ্রহ করে সিনেমা হল / থিয়েটার ও শহরের নাম লিখুন।',
      };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return {
        valid: false,
        cleanMobile,
        errorEn: 'Please select a valid Show Date.',
        errorBn: 'অনুগ্রহ করে সঠিক শো-এর তারিখ নির্বাচন করুন।',
      };
    }
    if (!Number.isFinite(count) || count < 1 || count > MAX_MOVIE_TICKETS) {
      return {
        valid: false,
        cleanMobile,
        errorEn: `Number of movie tickets must be between 1 and ${MAX_MOVIE_TICKETS}.`,
        errorBn: `সিনেমা টিকিটের সংখ্যা ১ থেকে ${MAX_MOVIE_TICKETS}-এর মধ্যে হতে হবে।`,
      };
    }
    if (custName.length < 2) {
      return {
        valid: false,
        cleanMobile,
        errorEn: 'Please enter the Customer Name.',
        errorBn: 'অনুগ্রহ করে গ্রাহকের নাম লিখুন।',
      };
    }
  } else {
    const from = (input.fromStation || '').trim();
    const to = (input.toStation || '').trim();
    const fromLabelEn =
      type === 'bus' ? 'From City/Stop' : type === 'flight' ? 'From Airport/City' : 'From Station';
    const toLabelEn =
      type === 'bus' ? 'To City' : type === 'flight' ? 'To Airport/City' : 'To Station';

    if (from.length < 2) {
      return {
        valid: false,
        cleanMobile,
        errorEn: `Please enter the ${fromLabelEn}.`,
        errorBn: `অনুগ্রহ করে যাত্রা শুরুর স্থান (${fromLabelEn}) লিখুন।`,
      };
    }
    if (to.length < 2) {
      return {
        valid: false,
        cleanMobile,
        errorEn: `Please enter the ${toLabelEn}.`,
        errorBn: `অনুগ্রহ করে গন্তব্য (${toLabelEn}) লিখুন।`,
      };
    }
    if (from.toLowerCase() === to.toLowerCase()) {
      return {
        valid: false,
        cleanMobile,
        errorEn: `${fromLabelEn} and ${toLabelEn} cannot be the same.`,
        errorBn: 'যাত্রা শুরুর স্থান এবং গন্তব্য একই হতে পারে না।',
      };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return {
        valid: false,
        cleanMobile,
        errorEn: 'Please select a valid Journey / Departure Date.',
        errorBn: 'অনুগ্রহ করে সঠিক যাত্রার তারিখ নির্বাচন করুন।',
      };
    }
    if (type === 'flight' && input.tripType === 'Round Trip') {
      const ret = (input.returnDate || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ret) || ret < date) {
        return {
          valid: false,
          cleanMobile,
          errorEn: 'Please select a valid Return Date on or after Departure Date.',
          errorBn: 'রাউন্ড ট্রিপের জন্য যাত্রার তারিখের পরের একটি সঠিক রিটার্ন তারিখ নির্বাচন করুন।',
        };
      }
    }
    if (type === 'flight' && input.contactEmail && input.contactEmail.trim()) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.contactEmail.trim())) {
        return {
          valid: false,
          cleanMobile,
          errorEn: 'Please enter a valid Email address for your Flight E-Ticket.',
          errorBn: 'ফ্লাইট ই-টিকিটের জন্য সঠিক ইমেইল ঠিকানা লিখুন।',
        };
      }
    }

    const maxPax =
      type === 'flight'
        ? MAX_FLIGHT_PASSENGERS
        : type === 'bus'
          ? MAX_BUS_PASSENGERS
          : MAX_TRAIN_PASSENGERS;

    if (!Array.isArray(input.passengers) || input.passengers.length < 1) {
      return {
        valid: false,
        cleanMobile,
        errorEn: 'Please add at least 1 passenger.',
        errorBn: 'অন্তত ১ জন যাত্রীর তথ্য যোগ করুন।',
      };
    }
    if (input.passengers.length > maxPax) {
      return {
        valid: false,
        cleanMobile,
        errorEn: `Maximum ${maxPax} passengers allowed per booking.`,
        errorBn: `প্রতি বুকিংয়ে সর্বোচ্চ ${maxPax} জন যাত্রী যোগ করা যাবে।`,
      };
    }
    for (let i = 0; i < input.passengers.length; i += 1) {
      const p = input.passengers[i];
      if (!p.fullName || p.fullName.trim().length < 2) {
        return {
          valid: false,
          cleanMobile,
          errorEn: `Enter full name for Passenger #${i + 1}.`,
          errorBn: `যাত্রী #${i + 1}-এর সম্পূর্ণ নাম লিখুন।`,
        };
      }
      const age = Number(p.age);
      if (!Number.isFinite(age) || age < 1 || age > 120) {
        return {
          valid: false,
          cleanMobile,
          errorEn: `Enter a valid age (1–120) for Passenger #${i + 1}.`,
          errorBn: `যাত্রী #${i + 1}-এর সঠিক বয়স (১–১২০) লিখুন।`,
        };
      }
    }
  }

  if (cleanMobile.length !== 10) {
    return {
      valid: false,
      cleanMobile,
      errorEn: 'Please enter a valid 10-digit Contact Mobile Number.',
      errorBn: 'অনুগ্রহ করে সঠিক ১০ সংখ্যার মোবাইল নম্বর লিখুন।',
    };
  }
  if (input.paymentOption === 'UPI_PREPAID') {
    if (!isValidUtrNumber(cleanUtr)) {
      return {
        valid: false,
        cleanMobile,
        errorEn: 'Enter the 12-digit UPI UTR / Transaction ID for UPI Prepaid booking.',
        errorBn: 'UPI প্রিপেইড বুকিংয়ের জন্য ১২ সংখ্যার UTR / ট্রানজ্যাকশন আইডি লিখুন।',
      };
    }
  }

  return {
    valid: true,
    cleanMobile,
    cleanUtr: cleanUtr || undefined,
  };
}

export function validateTrainBookingInput(
  input: TrainBookingValidationInput
): TrainBookingValidationResult {
  return validateTicketBookingInput({ ...input, bookingType: input.bookingType || 'train' });
}

/**
 * 1-Tap Portal Copy Formatter: clean structured block tailored for IRCTC, RedBus, Airline, or BookMyShow.
 */
export function buildPortalCopyBookingText(booking: TrainBooking): string {
  const type = getTicketType(booking);

  if (type === 'bus') {
    const lines: string[] = [
      `Booking ID: ${booking.bookingCode} [RedBus / Bus]`,
      `Route: ${booking.fromStation} -> ${booking.toStation}`,
      `Date: ${booking.journeyDate} | Bus Type: ${booking.busType || 'AC Sleeper'} | Slot: ${booking.preferredDepartureSlot || 'Night'}`,
    ];
    if (booking.boardingPoint) lines.push(`Boarding: ${booking.boardingPoint}`);
    if (booking.droppingPoint) lines.push(`Dropping: ${booking.droppingPoint}`);
    lines.push(`Mobile: ${booking.contactMobile}`);
    lines.push('Passengers:');
    booking.passengers.forEach((p, idx) => {
      lines.push(
        `${idx + 1}. ${p.fullName.trim()} | Age: ${p.age} | ${p.gender} | Seat Pref: ${p.seatOrMealPreference || 'Any'}`
      );
    });
    return lines.join('\n');
  }

  if (type === 'flight') {
    const lines: string[] = [
      `Booking ID: ${booking.bookingCode} [Airline / Flight]`,
      `Trip: ${booking.tripType || 'One Way'} | Cabin: ${booking.cabinClass || 'Economy'}`,
      `Route: ${booking.fromStation} -> ${booking.toStation}`,
      `Departure: ${booking.journeyDate}${booking.tripType === 'Round Trip' && booking.returnDate ? ` | Return: ${booking.returnDate}` : ''}`,
    ];
    if (booking.preferredAirline) lines.push(`Preferred Airline/Time: ${booking.preferredAirline}`);
    lines.push(`Mobile: ${booking.contactMobile}${booking.contactEmail ? ` | Email: ${booking.contactEmail}` : ''}`);
    lines.push('Passengers (as per Govt ID):');
    booking.passengers.forEach((p, idx) => {
      lines.push(
        `${idx + 1}. [${p.passengerCategory || 'Adult'}] ${p.fullName.trim()} | Age: ${p.age} | ${p.gender}${p.seatOrMealPreference ? ` | Pref: ${p.seatOrMealPreference}` : ''}`
      );
    });
    return lines.join('\n');
  }

  if (type === 'movie') {
    const lines: string[] = [
      `Booking ID: ${booking.bookingCode} [BookMyShow / Movie]`,
      `Movie: ${booking.movieName || booking.fromStation}`,
      `Cinema Hall: ${booking.cinemaHall || booking.toStation}`,
      `Show Date: ${booking.journeyDate} | Show Time: ${booking.showTime || 'Evening'}`,
      `Seats: ${booking.ticketCount || 1} x ${booking.seatCategory || 'Gold'} (Pref: ${booking.seatPreference || 'Back Row'})`,
      `Customer: ${booking.customerName || booking.passengers[0]?.fullName || 'Customer'} | Mobile: ${booking.contactMobile}`,
    ];
    return lines.join('\n');
  }

  // Default: Train (IRCTC) — preserves exact format expected by existing tests
  const lines: string[] = [
    `Booking ID: ${booking.bookingCode}`,
    `Route: ${booking.fromStation} -> ${booking.toStation}`,
    `Date: ${booking.journeyDate} | Class: ${booking.travelClass} | Quota: ${booking.quota}`,
  ];
  if (booking.preferredTrain) {
    lines.push(`Preferred Train: ${booking.preferredTrain}`);
  }
  lines.push(`Mobile: ${booking.contactMobile}`);
  lines.push('Passengers:');
  booking.passengers.forEach((p, idx) => {
    lines.push(
      `${idx + 1}. ${p.fullName.trim()} | Age: ${p.age} | ${p.gender} | Berth: ${p.berthPreference}`
    );
  });
  return lines.join('\n');
}

export function buildIrctcCopyPassengerText(booking: TrainBooking): string {
  return buildPortalCopyBookingText(booking);
}

export function buildTicketWhatsAppUpdateUrl(booking: TrainBooking, lang: Lang): string {
  const phone = sanitizeMobile10(booking.contactMobile);
  const type = getTicketType(booking);
  const totalPayable = Math.max(0, (booking.actualTicketFare || 0) + (booking.serviceCharge || 0));
  const passengerNames = booking.passengers.map((p) => p.fullName).join(', ');
  const typeLabel = getTicketTypeLabel(type, lang);

  const detailLinesBn: string[] = [];
  const detailLinesEn: string[] = [];

  if (type === 'movie') {
    detailLinesBn.push(
      `সিনেমা: *${booking.movieName || booking.fromStation}*`,
      `হল: ${booking.cinemaHall || booking.toStation}`,
      `তারিখ ও শো: ${booking.journeyDate} (${booking.showTime || booking.departureTime || 'Evening'})`,
      `সিট: ${booking.ticketCount || 1} টি (${booking.seatCategory || 'Gold'})`
    );
    detailLinesEn.push(
      `Movie: *${booking.movieName || booking.fromStation}*`,
      `Cinema Hall: ${booking.cinemaHall || booking.toStation}`,
      `Show: ${booking.journeyDate} (${booking.showTime || booking.departureTime || 'Evening'})`,
      `Tickets: ${booking.ticketCount || 1} x ${booking.seatCategory || 'Gold'}`
    );
  } else if (type === 'bus') {
    detailLinesBn.push(
      `রুট: ${booking.fromStation} → ${booking.toStation}`,
      `যাত্রার তারিখ: ${booking.journeyDate} (${booking.busType || 'AC Sleeper'})`,
      `যাত্রী: ${passengerNames}`
    );
    detailLinesEn.push(
      `Route: ${booking.fromStation} -> ${booking.toStation}`,
      `Journey Date: ${booking.journeyDate} (${booking.busType || 'AC Sleeper'})`,
      `Passengers: ${passengerNames}`
    );
  } else if (type === 'flight') {
    detailLinesBn.push(
      `রুট: ${booking.fromStation} → ${booking.toStation} (${booking.tripType || 'One Way'})`,
      `তারিখ: ${booking.journeyDate}${booking.returnDate ? ` → রিটার্ন ${booking.returnDate}` : ''} (${booking.cabinClass || 'Economy'})`,
      `যাত্রী: ${passengerNames}`
    );
    detailLinesEn.push(
      `Route: ${booking.fromStation} -> ${booking.toStation} (${booking.tripType || 'One Way'})`,
      `Date: ${booking.journeyDate}${booking.returnDate ? ` | Return: ${booking.returnDate}` : ''} (${booking.cabinClass || 'Economy'})`,
      `Passengers: ${passengerNames}`
    );
  } else {
    detailLinesBn.push(
      `রুট: ${booking.fromStation} → ${booking.toStation}`,
      `যাত্রার তারিখ: ${booking.journeyDate} (${booking.travelClass} · ${booking.quota})`,
      `যাত্রী: ${passengerNames}`
    );
    detailLinesEn.push(
      `Route: ${booking.fromStation} -> ${booking.toStation}`,
      `Journey Date: ${booking.journeyDate} (${booking.travelClass} · ${booking.quota})`,
      `Passengers: ${passengerNames}`
    );
  }

  const refLabelEn = type === 'train' ? '10-Digit PNR' : 'PNR / Booking Ref';
  const refLabelBn = type === 'train' ? 'PNR নম্বর' : 'PNR / বুকিং রেফারেন্স';

  const text =
    lang === 'bn'
      ? [
          `নমস্কার! *${STORE_INFO.name}* (${typeLabel} ডেস্ক) থেকে আপনার টিকিটের আপডেট:`,
          `বুকিং আইডি: *${booking.bookingCode}*`,
          ...detailLinesBn,
          `স্ট্যাটাস: *${getTrainStatusLabel(booking.status, 'bn')}*`,
          booking.pnrNumber ? `${refLabelBn}: *${booking.pnrNumber}*` : '',
          booking.trainNoAndName ? `বিস্তারিত: ${booking.trainNoAndName}` : '',
          booking.seatOrScreenInfo ? `সিট / স্ক্রিন / ফ্লাইট নং: *${booking.seatOrScreenInfo}*` : '',
          booking.departureTime ? `সময়: ${booking.departureTime}` : '',
          totalPayable > 0
            ? `টিকিট ভাড়া: ₹${booking.actualTicketFare} + সার্ভিস চার্জ: ₹${booking.serviceCharge} = *মোট ₹${totalPayable}*`
            : '',
          booking.eTicketFile
            ? 'আপনার E-Ticket আপলোড করা হয়েছে। আপনার প্রোফাইলের "My Tickets" থেকে ডাউনলোড করুন।'
            : '',
          booking.ownerNote ? `নোট: ${booking.ownerNote}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : [
          `Hello! ${typeLabel} update from *${STORE_INFO.name}* (Jathigram):`,
          `Booking ID: *${booking.bookingCode}*`,
          ...detailLinesEn,
          `Status: *${getTrainStatusLabel(booking.status, 'en')}*`,
          booking.pnrNumber ? `${refLabelEn}: *${booking.pnrNumber}*` : '',
          booking.trainNoAndName ? `Details: ${booking.trainNoAndName}` : '',
          booking.seatOrScreenInfo ? `Seat / Screen / Flight No: *${booking.seatOrScreenInfo}*` : '',
          booking.departureTime ? `Time: ${booking.departureTime}` : '',
          totalPayable > 0
            ? `Ticket Fare: ₹${booking.actualTicketFare} + Service Charge: ₹${booking.serviceCharge} = *Total ₹${totalPayable}*`
            : '',
          booking.eTicketFile
            ? 'Your Final E-Ticket is ready! Open Profile -> "My Tickets" to download your E-Ticket.'
            : '',
          booking.ownerNote ? `Note: ${booking.ownerNote}` : '',
        ]
          .filter(Boolean)
          .join('\n');

  const target = phone.length === 10 ? `91${phone}` : '';
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}

export function buildTrainWhatsAppUpdateUrl(booking: TrainBooking, lang: Lang): string {
  return buildTicketWhatsAppUpdateUrl(booking, lang);
}

export function sortTrainBookingsQueue(bookings: TrainBooking[]): TrainBooking[] {
  return [...bookings].sort((a, b) => {
    const pDiff = (STATUS_PRIORITY[a.status] ?? 9) - (STATUS_PRIORITY[b.status] ?? 9);
    if (pDiff !== 0) return pDiff;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export interface TrainBookingMetrics {
  total: number;
  requestedCount: number;
  inProgressCount: number;
  confirmedCount: number;
  waitlistedCount: number;
  cancelledCount: number;
  totalFareVolume: number;
  totalServiceChargeEarned: number;
  todayServiceChargeEarned: number;
  totalCollectedAmount: number;
  todayFareVolume: number;
  todayCollectedAmount: number;
  cashCollected: number;
  upiCollected: number;
  byType: Record<TicketBookingType, number>;
}

export function computeTrainBookingMetrics(
  bookings: TrainBooking[],
  todayIst = toIstDateKey(new Date())
): TrainBookingMetrics {
  let requestedCount = 0;
  let inProgressCount = 0;
  let confirmedCount = 0;
  let waitlistedCount = 0;
  let cancelledCount = 0;
  let totalFareVolume = 0;
  let totalServiceChargeEarned = 0;
  let todayServiceChargeEarned = 0;
  let todayFareVolume = 0;
  let cashCollected = 0;
  let upiCollected = 0;
  const byType: Record<TicketBookingType, number> = {
    train: 0,
    bus: 0,
    flight: 0,
    movie: 0,
  };

  for (const b of bookings) {
    const t = getTicketType(b);
    byType[t] += 1;

    if (b.status === 'Requested') requestedCount += 1;
    else if (b.status === 'Booking in Progress') inProgressCount += 1;
    else if (b.status === 'Confirmed') confirmedCount += 1;
    else if (b.status === 'Waitlisted') waitlistedCount += 1;
    else if (b.status === 'Cancelled') cancelledCount += 1;

    if (b.status !== 'Cancelled' && (b.paymentStatus === 'Paid' || b.status === 'Confirmed')) {
      const fare = Math.max(0, Number(b.actualTicketFare) || 0);
      const charge = Math.max(0, Number(b.serviceCharge) || 0);
      const collected = fare + charge;
      totalFareVolume += fare;
      totalServiceChargeEarned += charge;
      if (b.paymentMode === 'UPI') upiCollected += collected;
      else cashCollected += collected;

      if (toIstDateKey(b.updatedAt || b.createdAt) === todayIst) {
        todayServiceChargeEarned += charge;
        todayFareVolume += fare;
      }
    }
  }

  return {
    total: bookings.length,
    requestedCount,
    inProgressCount,
    confirmedCount,
    waitlistedCount,
    cancelledCount,
    totalFareVolume,
    totalServiceChargeEarned,
    todayServiceChargeEarned,
    totalCollectedAmount: totalFareVolume + totalServiceChargeEarned,
    todayFareVolume,
    todayCollectedAmount: todayFareVolume + todayServiceChargeEarned,
    cashCollected,
    upiCollected,
    byType,
  };
}

export function filterCustomerTrainBookings(
  bookings: TrainBooking[],
  customerSession: CustomerSession | null,
  localBookingCodes: string[],
  search = '',
  typeFilter: 'ALL' | TicketBookingType = 'ALL'
): TrainBooking[] {
  const q = search.trim().toLowerCase();
  const cleanCustomerPhone = customerSession?.phone ? sanitizeMobile10(customerSession.phone) : '';
  const codeSet = new Set(localBookingCodes.map((c) => c.trim().toUpperCase()));

  const base = bookings.filter((b) => {
    if (typeFilter !== 'ALL' && getTicketType(b) !== typeFilter) {
      return false;
    }
    if (q) {
      const matchCode = b.bookingCode.toLowerCase().includes(q);
      const matchMobile = sanitizeMobile10(b.contactMobile).includes(q.replace(/\D/g, '') || q);
      const matchPnr = (b.pnrNumber || '').toLowerCase().includes(q);
      const matchRoute = `${b.fromStation} ${b.toStation} ${b.movieName || ''} ${b.cinemaHall || ''} ${b.preferredAirline || ''} ${b.seatOrScreenInfo || ''}`
        .toLowerCase()
        .includes(q);
      const matchPax = b.passengers.some((p) => p.fullName.toLowerCase().includes(q));
      return matchCode || matchMobile || matchPnr || matchRoute || matchPax;
    }
    const phoneMatch =
      cleanCustomerPhone.length === 10 && sanitizeMobile10(b.contactMobile) === cleanCustomerPhone;
    const localMatch = codeSet.has(b.bookingCode.trim().toUpperCase());
    return phoneMatch || localMatch;
  });

  return base.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function buildSampleTrainBookings(): TrainBooking[] {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 22 * 60 * 60 * 1000).toISOString();
  const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const inTenDays = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const sampleTicketText = [
    'IRCTC ELECTRONIC RESERVATION SLIP (E-TICKET)',
    'Booked via: SHAJAHAN MINI SUPER STORE, Jathigram (Ph: 8001700176)',
    'Booking ID: TRN-1001 | PNR: 6428910452',
    'Train: 13103 Bhagirathi Express | Class: CC | Quota: General',
    `Route: Berhampore Court (BPC) -> Sealdah (SDAH) | Date: ${nextWeek} | Dep: 06:00 AM`,
    'Passenger 1: Subrata Mondal (34/M) - CNF / C2 / 41 (Window)',
    'Ticket Fare: Rs. 415 | Service Charge: Rs. 50 | Total: Rs. 465 (PAID)',
  ].join('\n');

  const sampleTicketDataUrl = `data:text/plain;charset=utf-8,${encodeURIComponent(sampleTicketText)}`;

  return [
    {
      id: 'train-sample-1',
      bookingCode: 'TRN-1001',
      bookingType: 'train',
      fromStation: 'Berhampore Court (BPC)',
      toStation: 'Sealdah (SDAH)',
      journeyDate: nextWeek,
      preferredTrain: '13103 Bhagirathi Express',
      travelClass: 'CC',
      quota: 'General',
      passengers: [
        {
          id: 'p-1',
          fullName: 'Subrata Mondal',
          age: 34,
          gender: 'Male',
          berthPreference: 'Lower',
        },
      ],
      contactMobile: '9832445511',
      customerName: 'Subrata Mondal',
      paymentOption: 'UPI_PREPAID',
      paymentMode: 'UPI',
      paymentStatus: 'Paid',
      utrNumber: '431822990112',
      estimatedAmount: 465,
      actualTicketFare: 415,
      serviceCharge: 50,
      status: 'Confirmed',
      pnrNumber: '6428910452',
      trainNoAndName: '13103 Bhagirathi Express',
      seatOrScreenInfo: 'Coach C2 / Seat 41',
      departureTime: '06:00 AM',
      ownerNote: 'Confirmed seat C2/41. Carry Aadhaar/Voter ID during journey.',
      eTicketFile: {
        id: 'eticket-sample-1',
        label: 'IRCTC E-Ticket',
        fileName: 'IRCTC_ETicket_TRN-1001_PNR_6428910452.txt',
        mimeType: 'text/plain',
        sizeBytes: sampleTicketText.length,
        uploadedAt: yesterday,
        dataUrl: sampleTicketDataUrl,
      },
      createdAt: yesterday,
      updatedAt: yesterday,
      synced: true,
    },
    {
      id: 'train-sample-2',
      bookingCode: 'TRN-1002',
      bookingType: 'train',
      fromStation: 'Howrah Jn (HWH)',
      toStation: 'New Delhi (NDLS)',
      journeyDate: inTenDays,
      preferredTrain: '12301 Howrah Rajdhani / Poorva Express',
      travelClass: '3A',
      quota: 'General',
      passengers: [
        {
          id: 'p-2a',
          fullName: 'Nasrin Khatun',
          age: 29,
          gender: 'Female',
          berthPreference: 'Lower',
        },
        {
          id: 'p-2b',
          fullName: 'Arif Sk',
          age: 33,
          gender: 'Male',
          berthPreference: 'Side Lower',
        },
      ],
      contactMobile: '9733112244',
      customerName: 'Nasrin Khatun',
      paymentOption: 'PAY_AT_SHOP',
      paymentMode: 'CASH',
      paymentStatus: 'Pending',
      estimatedAmount: 0,
      actualTicketFare: 0,
      serviceCharge: 60,
      status: 'Requested',
      createdAt: twoHoursAgo,
      updatedAt: twoHoursAgo,
      synced: true,
    },
  ];
}

export function buildFirestoreTrainBookingPayload(booking: TrainBooking): Record<string, unknown> {
  const type = getTicketType(booking);
  const safePassengers = booking.passengers.slice(0, 10).map((p, idx) => {
    const entry: Record<string, unknown> = {
      id: (p.id || `p-${idx + 1}`).slice(0, 64),
      fullName: p.fullName.trim().slice(0, 100),
      age: Math.max(1, Math.min(120, Math.round(Number(p.age) || 18))),
      gender: p.gender,
      berthPreference: p.berthPreference,
    };
    if (p.passengerCategory) entry.passengerCategory = p.passengerCategory;
    if (p.seatOrMealPreference && p.seatOrMealPreference.trim()) {
      entry.seatOrMealPreference = p.seatOrMealPreference.trim().slice(0, 80);
    }
    return entry;
  });

  const payload: Record<string, unknown> = {
    id: booking.id,
    bookingCode: booking.bookingCode.slice(0, 32),
    bookingType: type,
    fromStation: (booking.fromStation || booking.movieName || 'Origin').trim().slice(0, 120),
    toStation: (booking.toStation || booking.cinemaHall || 'Destination').trim().slice(0, 120),
    journeyDate: booking.journeyDate.slice(0, 20),
    travelClass: booking.travelClass || 'SL',
    quota: booking.quota || 'General',
    passengers: safePassengers,
    contactMobile: sanitizeMobile10(booking.contactMobile) || booking.contactMobile.slice(0, 20),
    paymentOption: booking.paymentOption,
    paymentMode: booking.paymentMode,
    paymentStatus: booking.paymentStatus,
    actualTicketFare: Math.max(0, Number(booking.actualTicketFare) || 0),
    serviceCharge: Math.max(0, Number(booking.serviceCharge) || 0),
    status: booking.status,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
  };

  if (booking.preferredTrain && booking.preferredTrain.trim()) {
    payload.preferredTrain = booking.preferredTrain.trim().slice(0, 120);
  }
  // Bus optional fields
  if (booking.busType) payload.busType = booking.busType;
  if (booking.preferredDepartureSlot) payload.preferredDepartureSlot = booking.preferredDepartureSlot;
  if (booking.boardingPoint && booking.boardingPoint.trim()) {
    payload.boardingPoint = booking.boardingPoint.trim().slice(0, 120);
  }
  if (booking.droppingPoint && booking.droppingPoint.trim()) {
    payload.droppingPoint = booking.droppingPoint.trim().slice(0, 120);
  }
  // Flight optional fields
  if (booking.tripType) payload.tripType = booking.tripType;
  if (booking.returnDate && booking.returnDate.trim()) {
    payload.returnDate = booking.returnDate.trim().slice(0, 20);
  }
  if (booking.cabinClass) payload.cabinClass = booking.cabinClass;
  if (booking.preferredAirline && booking.preferredAirline.trim()) {
    payload.preferredAirline = booking.preferredAirline.trim().slice(0, 120);
  }
  if (booking.contactEmail && booking.contactEmail.trim()) {
    payload.contactEmail = booking.contactEmail.trim().slice(0, 120);
  }
  // Movie optional fields
  if (booking.movieName && booking.movieName.trim()) {
    payload.movieName = booking.movieName.trim().slice(0, 120);
  }
  if (booking.cinemaHall && booking.cinemaHall.trim()) {
    payload.cinemaHall = booking.cinemaHall.trim().slice(0, 140);
  }
  if (booking.showTime && booking.showTime.trim()) {
    payload.showTime = booking.showTime.trim().slice(0, 60);
  }
  if (booking.seatCategory) payload.seatCategory = booking.seatCategory;
  if (typeof booking.ticketCount === 'number' && booking.ticketCount >= 1 && booking.ticketCount <= 10) {
    payload.ticketCount = Math.round(booking.ticketCount);
  }
  if (booking.seatPreference) payload.seatPreference = booking.seatPreference;
  if (booking.seatOrScreenInfo && booking.seatOrScreenInfo.trim()) {
    payload.seatOrScreenInfo = booking.seatOrScreenInfo.trim().slice(0, 140);
  }

  if (booking.customerName && booking.customerName.trim()) {
    payload.customerName = booking.customerName.trim().slice(0, 120);
  }
  if (booking.utrNumber && booking.utrNumber.trim()) {
    payload.utrNumber = sanitizeUtrInput(booking.utrNumber).slice(0, 32);
  }
  if (typeof booking.estimatedAmount === 'number' && Number.isFinite(booking.estimatedAmount)) {
    payload.estimatedAmount = Math.max(0, booking.estimatedAmount);
  }
  if (booking.pnrNumber && isValidBookingRef(booking.pnrNumber, type)) {
    payload.pnrNumber = booking.pnrNumber.trim();
  }
  if (booking.trainNoAndName && booking.trainNoAndName.trim()) {
    payload.trainNoAndName = booking.trainNoAndName.trim().slice(0, 140);
  }
  if (booking.departureTime && booking.departureTime.trim()) {
    payload.departureTime = booking.departureTime.trim().slice(0, 60);
  }
  if (booking.ownerNote && booking.ownerNote.trim()) {
    payload.ownerNote = booking.ownerNote.trim().slice(0, 400);
  }
  if (booking.eTicketFile) {
    const f = booking.eTicketFile;
    const safeFile: Record<string, unknown> = {
      id: f.id.slice(0, 128),
      label: f.label.slice(0, 80),
      fileName: f.fileName.slice(0, 180),
      mimeType: f.mimeType.slice(0, 80),
      sizeBytes: Math.max(0, Math.min(20000000, Number(f.sizeBytes) || 0)),
      uploadedAt: f.uploadedAt.slice(0, 64),
    };
    if (f.dataUrl && f.dataUrl.length <= 180000) {
      safeFile.dataUrl = f.dataUrl;
    }
    payload.eTicketFile = safeFile;
  }
  if (booking.ownerUid) payload.ownerUid = booking.ownerUid.slice(0, 128);
  if (booking.updatedBy) payload.updatedBy = booking.updatedBy.slice(0, 120);

  return payload;
}

export function mapFirestoreDocToTrainBooking(
  docId: string,
  data: Record<string, unknown>
): TrainBooking | null {
  const fromStation = typeof data.fromStation === 'string' ? data.fromStation : '';
  const toStation = typeof data.toStation === 'string' ? data.toStation : '';
  const bookingCode = typeof data.bookingCode === 'string' ? data.bookingCode : '';
  if (!fromStation || !toStation || !bookingCode) return null;

  const bookingType = getTicketType({
    bookingType: data.bookingType as TicketBookingType | undefined,
    bookingCode,
  });

  const rawPassengers = Array.isArray(data.passengers) ? data.passengers : [];
  const passengers: TrainPassenger[] = rawPassengers
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .slice(0, 10)
    .map((p, idx) => ({
      id: typeof p.id === 'string' ? p.id : `p-${idx + 1}`,
      fullName: typeof p.fullName === 'string' ? p.fullName : 'Passenger',
      age: Number(p.age) || 18,
      gender: (['Male', 'Female', 'Other'].includes(String(p.gender))
        ? String(p.gender)
        : 'Male') as TrainPassengerGender,
      berthPreference: ([
        'Lower',
        'Middle',
        'Upper',
        'Side Lower',
        'No Preference',
      ].includes(String(p.berthPreference))
        ? String(p.berthPreference)
        : 'No Preference') as TrainBerthPreference,
      passengerCategory: ['Adult', 'Child', 'Infant'].includes(String(p.passengerCategory))
        ? (String(p.passengerCategory) as FlightPassengerCategory)
        : undefined,
      seatOrMealPreference:
        typeof p.seatOrMealPreference === 'string' ? p.seatOrMealPreference : undefined,
    }));

  if (passengers.length === 0) return null;

  const rawFile =
    data.eTicketFile && typeof data.eTicketFile === 'object'
      ? (data.eTicketFile as Record<string, unknown>)
      : null;

  const eTicketFile: DocumentAttachment | undefined =
    rawFile && typeof rawFile.fileName === 'string'
      ? {
          id: typeof rawFile.id === 'string' ? rawFile.id : `eticket-${docId}`,
          label: typeof rawFile.label === 'string' ? rawFile.label : 'E-Ticket',
          fileName: rawFile.fileName,
          mimeType: typeof rawFile.mimeType === 'string' ? rawFile.mimeType : 'application/pdf',
          sizeBytes: Number(rawFile.sizeBytes) || 0,
          uploadedAt:
            typeof rawFile.uploadedAt === 'string'
              ? rawFile.uploadedAt
              : new Date().toISOString(),
          dataUrl: typeof rawFile.dataUrl === 'string' ? rawFile.dataUrl : undefined,
        }
      : undefined;

  const travelClass = (['SL', '3A', '2A', '1A', 'CC', '2S'].includes(String(data.travelClass))
    ? String(data.travelClass)
    : 'SL') as TrainTravelClass;

  const quota = (['General', 'Tatkal', 'Ladies', 'Senior Citizen'].includes(String(data.quota))
    ? String(data.quota)
    : 'General') as TrainQuota;

  const status = (TRAIN_STATUS_OPTIONS.includes(String(data.status) as TrainBookingStatus)
    ? String(data.status)
    : 'Requested') as TrainBookingStatus;

  const paymentOption = (data.paymentOption === 'UPI_PREPAID'
    ? 'UPI_PREPAID'
    : 'PAY_AT_SHOP') as DocumentPaymentOption;

  const paymentMode = (data.paymentMode === 'UPI' ? 'UPI' : 'CASH') as DocumentPaymentMode;
  const paymentStatus = (data.paymentStatus === 'Paid' ? 'Paid' : 'Pending') as DocumentPaymentStatus;

  const nowIso = new Date().toISOString();

  return {
    id: typeof data.id === 'string' ? data.id : docId,
    bookingCode,
    bookingType,
    fromStation,
    toStation,
    journeyDate: typeof data.journeyDate === 'string' ? data.journeyDate : nowIso.slice(0, 10),
    preferredTrain: typeof data.preferredTrain === 'string' ? data.preferredTrain : undefined,
    travelClass,
    quota,
    busType: ['AC Sleeper', 'AC Seater', 'Non-AC Seater', 'Volvo / Multi-Axle'].includes(
      String(data.busType)
    )
      ? (String(data.busType) as BusType)
      : undefined,
    preferredDepartureSlot: ['Morning', 'Afternoon', 'Evening', 'Night'].includes(
      String(data.preferredDepartureSlot)
    )
      ? (String(data.preferredDepartureSlot) as BusDepartureSlot)
      : undefined,
    boardingPoint: typeof data.boardingPoint === 'string' ? data.boardingPoint : undefined,
    droppingPoint: typeof data.droppingPoint === 'string' ? data.droppingPoint : undefined,
    tripType: ['One Way', 'Round Trip'].includes(String(data.tripType))
      ? (String(data.tripType) as FlightTripType)
      : undefined,
    returnDate: typeof data.returnDate === 'string' ? data.returnDate : undefined,
    cabinClass: ['Economy', 'Premium Economy', 'Business'].includes(String(data.cabinClass))
      ? (String(data.cabinClass) as FlightCabinClass)
      : undefined,
    preferredAirline: typeof data.preferredAirline === 'string' ? data.preferredAirline : undefined,
    contactEmail: typeof data.contactEmail === 'string' ? data.contactEmail : undefined,
    movieName: typeof data.movieName === 'string' ? data.movieName : undefined,
    cinemaHall: typeof data.cinemaHall === 'string' ? data.cinemaHall : undefined,
    showTime: typeof data.showTime === 'string' ? data.showTime : undefined,
    seatCategory: ['Silver', 'Gold', 'Platinum / Recliner'].includes(String(data.seatCategory))
      ? (String(data.seatCategory) as MovieSeatCategory)
      : undefined,
    ticketCount: typeof data.ticketCount === 'number' ? data.ticketCount : undefined,
    seatPreference: ['Back Row', 'Middle', 'Front', 'Corner'].includes(String(data.seatPreference))
      ? (String(data.seatPreference) as MovieSeatPreference)
      : undefined,
    seatOrScreenInfo: typeof data.seatOrScreenInfo === 'string' ? data.seatOrScreenInfo : undefined,
    passengers,
    contactMobile: typeof data.contactMobile === 'string' ? data.contactMobile : '',
    customerName: typeof data.customerName === 'string' ? data.customerName : undefined,
    paymentOption,
    paymentMode,
    paymentStatus,
    utrNumber: typeof data.utrNumber === 'string' ? data.utrNumber : undefined,
    estimatedAmount:
      typeof data.estimatedAmount === 'number' ? data.estimatedAmount : undefined,
    actualTicketFare: Number(data.actualTicketFare) || 0,
    serviceCharge: Number(data.serviceCharge) || 0,
    status,
    pnrNumber: typeof data.pnrNumber === 'string' ? data.pnrNumber : undefined,
    trainNoAndName: typeof data.trainNoAndName === 'string' ? data.trainNoAndName : undefined,
    departureTime: typeof data.departureTime === 'string' ? data.departureTime : undefined,
    ownerNote: typeof data.ownerNote === 'string' ? data.ownerNote : undefined,
    eTicketFile,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : nowIso,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : nowIso,
    synced: true,
  };
}

export function mergeRemoteTrainBookingsWithLocal(
  remote: TrainBooking[],
  local: TrainBooking[]
): TrainBooking[] {
  const byId = new Map<string, TrainBooking>();
  for (const b of local) {
    byId.set(b.id, b);
  }
  for (const r of remote) {
    const existing = byId.get(r.id);
    if (!existing) {
      byId.set(r.id, r);
      continue;
    }
    const existingTs = existing.updatedAt || existing.createdAt || '';
    const remoteTs = r.updatedAt || r.createdAt || '';
    if (existing.synced === false && existingTs > remoteTs) {
      byId.set(r.id, existing);
    } else {
      const mergedFile =
        r.eTicketFile && !r.eTicketFile.dataUrl && existing.eTicketFile?.id === r.eTicketFile.id
          ? { ...r.eTicketFile, dataUrl: existing.eTicketFile.dataUrl }
          : r.eTicketFile;
      byId.set(r.id, { ...r, eTicketFile: mergedFile });
    }
  }
  return Array.from(byId.values()).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}
