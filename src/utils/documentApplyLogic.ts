import {
  CustomerSession,
  DOCUMENT_PROGRESS_STAGES,
  DocumentApplication,
  DocumentApplicationStatus,
  DocumentAttachment,
  DocumentPaymentMode,
  DocumentPaymentOption,
  DocumentPaymentStatus,
  DocumentService,
  DocumentServiceCategory,
  Lang,
  LiveOtpStatus,
  MobileVerificationMethod,
} from '../types/store';
import { STORE_INFO } from '../data/storeConfig';

export const DEFAULT_DOCUMENT_ADDRESS = 'Jathigram, West Bengal';
export const DOCUMENT_WHATSAPP_NUMBER = '918001700176';
export const MAX_FIRESTORE_INLINE_DATA_URL_LEN = 120_000;
export const OTP_RESEND_SECONDS = 60;

export function generateSixDigitOtp(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const num = 100000 + (arr[0] % 900000);
    return String(num);
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function isValidSixDigitOtp(code: string): boolean {
  return /^[0-9]{6}$/.test(code.trim());
}

export function isValidLiveOtpCode(code: string): boolean {
  return /^[0-9]{4,8}$/.test(code.trim());
}

export function maskMobileNumber(mobile: string): string {
  const digits = mobile.replace(/\D/g, '').slice(-10);
  if (digits.length < 4) return mobile;
  return `+91 ******${digits.slice(-4)}`;
}

export const DEFAULT_DOCUMENT_SERVICES: DocumentService[] = [
  {
    id: 'doc-pan-card',
    category: 'identity',
    nameEn: 'PAN Card (New / Correction)',
    nameBn: 'প্যান কার্ড (নতুন / সংশোধন)',
    subtitleEn: 'NSDL / UTIITSL e-PAN & Physical PAN Card',
    subtitleBn: 'NSDL / UTIITSL ই-প্যান ও ফিজিক্যাল প্যান কার্ড',
    fee: 220,
    processingTimeEn: '7–15 Days (e-PAN in 3 days)',
    processingTimeBn: '৭–১৫ দিন (ই-প্যান ৩ দিনে)',
    requiredDocsEn: ['Aadhaar Card (Front & Back)', '2 Passport Size Photos', 'Signature on White Paper'],
    requiredDocsBn: ['আধার কার্ড (সামনে ও পেছনে)', '২ কপি পাসপোর্ট সাইজ ছবি', 'সাদা কাগজে স্বাক্ষর'],
    enabled: true,
    sortOrder: 1,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'doc-voter-id',
    category: 'identity',
    nameEn: 'Voter ID (New / Address Correction)',
    nameBn: 'ভোটার আইডি (নতুন / ঠিকানা সংশোধন)',
    subtitleEn: 'Form 6 New EPIC, Form 8 Correction & PVC Card Order',
    subtitleBn: 'ফর্ম ৬ নতুন ভোটার, ফর্ম ৮ সংশোধন ও পিভিসি কার্ড',
    fee: 100,
    processingTimeEn: '15–30 Days',
    processingTimeBn: '১৫–৩০ দিন',
    requiredDocsEn: ['Passport Photo', 'Aadhaar Card', 'Age Proof (Birth Cert / Admit)', 'Family Member Voter ID'],
    requiredDocsBn: ['পাসপোর্ট ছবি', 'আধার কার্ড', 'বয়সের প্রমাণ (জন্ম সনদ / অ্যাডমিট)', 'পরিবারের সদস্যের ভোটার কার্ড'],
    enabled: true,
    sortOrder: 2,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'doc-ration-card',
    category: 'welfare',
    nameEn: 'Ration Card (New / Member Add / Transfer)',
    nameBn: 'রেশন কার্ড (নতুন / সদস্য যোগ / ট্রান্সফার)',
    subtitleEn: 'West Bengal Food & Supplies Digital Ration Card (Form 3/4/5/6/14)',
    subtitleBn: 'পশ্চিমবঙ্গ ডিজিটাল রেশন কার্ড (ফর্ম ৩/৪/৫/৬/১৪)',
    fee: 120,
    processingTimeEn: '15–45 Days',
    processingTimeBn: '১৫–৪৫ দিন',
    requiredDocsEn: ['Applicant Aadhaar Card', 'Head of Family Ration Card', 'Mobile Number Linked with Ration', 'Marriage / Birth Certificate (if applicable)'],
    requiredDocsBn: ['আবেদনকারীর আধার কার্ড', 'পরিবার প্রধানের রেশন কার্ড', 'রেশনের সাথে লিঙ্কড মোবাইল নম্বর', 'বিবাহ / জন্ম সনদ (প্রযোজ্য ক্ষেত্রে)'],
    enabled: true,
    sortOrder: 3,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'doc-caste-income-domicile',
    category: 'certificate',
    nameEn: 'Caste / Income / Domicile Certificate',
    nameBn: 'জাতিগত / আয় / আবাসিক সার্টিফিকেট',
    subtitleEn: 'SC / ST / OBC Caste, BDO Income & SDO Domicile Certificate',
    subtitleBn: 'SC / ST / OBC, BDO ইনকাম ও SDO ডোমিসাইল সার্টিফিকেট',
    fee: 180,
    processingTimeEn: '7–21 Days',
    processingTimeBn: '৭–২১ দিন',
    requiredDocsEn: ['Aadhaar Card & Voter ID', 'Passport Photo', 'Panchayat / Local Residential Proof', 'Parents Proof / Lineage Certificate'],
    requiredDocsBn: ['আধার কার্ড ও ভোটার কার্ড', 'পাসপোর্ট ছবি', 'পঞ্চায়েত / স্থানীয় প্রমাণপত্র', 'মা-বাবার প্রমাণপত্র / বংশতালিকা'],
    enabled: true,
    sortOrder: 4,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'doc-aadhaar-services',
    category: 'identity',
    nameEn: 'Aadhaar Services (Address Update / PVC / Download)',
    nameBn: 'আধার সার্ভিস (ঠিকানা আপডেট / পিভিসি / ডাউনলোড)',
    subtitleEn: 'Online Address Update, Official PVC Card Order & e-Aadhaar Print',
    subtitleBn: 'অনলাইন ঠিকানা আপডেট, অফিসিয়াল পিভিসি কার্ড ও ই-আধার প্রিন্ট',
    fee: 110,
    processingTimeEn: 'Same Day – 10 Days',
    processingTimeBn: 'একই দিন – ১০ দিন',
    requiredDocsEn: ['Aadhaar Number (Mobile Linked)', 'Valid Address Proof (Voter / Ration / Panchayat)'],
    requiredDocsBn: ['আধার নম্বর (মোবাইল লিঙ্কড)', 'বৈধ ঠিকানার প্রমাণ (ভোটার / রেশন / পঞ্চায়েত)'],
    enabled: true,
    sortOrder: 5,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'doc-passport-dl',
    category: 'travel_license',
    nameEn: 'Passport / Driving License Apply',
    nameBn: 'পাসপোর্ট / ড্রাইভিং লাইসেন্স আবেদন',
    subtitleEn: 'Fresh / Re-issue Passport Appointment & Learner / Driving License',
    subtitleBn: 'নতুন / রিনিউ পাসপোর্ট অ্যাপয়েন্টমেন্ট ও লার্নার / ড্রাইভিং লাইসেন্স',
    fee: 350,
    processingTimeEn: '15–30 Days',
    processingTimeBn: '১৫–৩০ দিন',
    requiredDocsEn: ['Aadhaar Card & PAN / Voter ID', 'Birth Proof / Madhyamik Admit', 'Passport Photo & Signature', 'Blood Group Report (for DL)'],
    requiredDocsBn: ['আধার কার্ড ও প্যান / ভোটার কার্ড', 'জন্ম প্রমাণ / মাধ্যমিক অ্যাডমিট', 'পাসপোর্ট ছবি ও স্বাক্ষর', 'ব্লাড গ্রুপ রিপোর্ট (DL-এর জন্য)'],
    enabled: true,
    sortOrder: 6,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'doc-trade-scholarship-exam',
    category: 'education_business',
    nameEn: 'Trade License / Scholarship & Exam Forms',
    nameBn: 'ট্রেড লাইসেন্স / স্কলারশিপ ও পরীক্ষার ফর্ম',
    subtitleEn: 'Panchayat Trade NOC, SVMCM / Aikyashree / Oasis & Govt Job Forms',
    subtitleBn: 'পঞ্চায়েত ট্রেড লাইসেন্স, স্বামী বিবেকানন্দ / ঐক্যশ্রী ও চাকরির ফর্ম',
    fee: 150,
    processingTimeEn: '1–5 Days',
    processingTimeBn: '১–৫ দিন',
    requiredDocsEn: ['Aadhaar Card & Photo', 'Bank Passbook Copy', 'Last Marksheet / Shop Land Deed (as applicable)'],
    requiredDocsBn: ['আধার কার্ড ও ছবি', 'ব্যাংক পাসবইয়ের কপি', 'শেষ মার্কশিট / দোকানের দলিল (প্রযোজ্য ক্ষেত্রে)'],
    enabled: true,
    sortOrder: 7,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

export const SAMPLE_DOCUMENT_APPLICATION_IDS = new Set<string>(['docapp-sample-1', 'docapp-sample-2']);

export function buildSampleDocumentApplications(): DocumentApplication[] {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 22 * 60 * 60 * 1000).toISOString();
  const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();

  return [
    {
      id: 'docapp-sample-1',
      applicationCode: 'DOC-2026-001',
      serviceId: 'doc-pan-card',
      serviceNameEn: 'PAN Card (New / Correction)',
      serviceNameBn: 'প্যান কার্ড (নতুন / সংশোধন)',
      applicantName: 'Subrata Mondal',
      parentName: 'Haradhan Mondal',
      dob: '1998-06-14',
      mobile: '9832445511',
      mobileVerified: true,
      mobileVerifiedAt: yesterday,
      mobileVerificationMethod: 'instant_otp',
      address: 'Jathigram Paschim Para, West Bengal',
      notes: 'New PAN card with father name printed.',
      fee: 220,
      paymentOption: 'UPI_PREPAID',
      paymentMode: 'UPI',
      paymentStatus: 'Paid',
      utrNumber: '428911223344',
      status: 'Ready for Pickup',
      liveOtpStatus: 'Idle',
      govtRefNumber: 'NSDL-881209441022112',
      ownerNote: 'e-PAN acknowledgement slip is ready. Collect laminated copy from shop.',
      attachments: [
        {
          id: 'att-sample-1',
          label: 'Aadhaar Card',
          fileName: 'aadhaar_front_subrata.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 42800,
          uploadedAt: yesterday,
        },
      ],
      finalDocument: {
        id: 'final-sample-1',
        label: 'Official PAN Acknowledgement Slip',
        fileName: 'PAN_Ack_DOC-2026-001.txt',
        mimeType: 'text/plain',
        sizeBytes: 256,
        uploadedAt: twoHoursAgo,
        dataUrl:
          'data:text/plain;base64,' +
          (typeof btoa === 'function'
            ? btoa(
                'SHAJAHAN MINI SUPER STORE - CYBER CAFE\nApplication ID: DOC-2026-001\nService: PAN Card (New / Correction)\nApplicant: Subrata Mondal\nGovt Ref: NSDL-881209441022112\nStatus: Ready for Pickup\n'
              )
            : ''),
      },
      createdAt: yesterday,
      updatedAt: twoHoursAgo,
      synced: true,
    },
    {
      id: 'docapp-sample-2',
      applicationCode: 'DOC-2026-002',
      serviceId: 'doc-caste-income-domicile',
      serviceNameEn: 'Caste / Income / Domicile Certificate',
      serviceNameBn: 'জাতিগত / আয় / আবাসিক সার্টিফিকেট',
      applicantName: 'Nasrin Khatun',
      parentName: 'Rejaul Karim',
      dob: '2003-03-21',
      mobile: '9733112200',
      mobileVerified: true,
      mobileVerifiedAt: twoHoursAgo,
      mobileVerificationMethod: 'instant_otp',
      address: 'Jathigram Bazar Road, West Bengal',
      notes: 'BDO Income Certificate for SVMCM Scholarship.',
      fee: 180,
      paymentOption: 'PAY_AT_SHOP',
      paymentMode: 'CASH',
      paymentStatus: 'Pending',
      status: 'Submitted',
      liveOtpStatus: 'Idle',
      attachments: [
        {
          id: 'att-sample-2',
          label: 'Panchayat Income Proof',
          fileName: 'panchayat_proof_nasrin.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 51200,
          uploadedAt: twoHoursAgo,
        },
      ],
      createdAt: twoHoursAgo,
      updatedAt: twoHoursAgo,
      synced: true,
    },
  ];
}

export function generateDocumentApplicationCode(
  existingApps: Pick<DocumentApplication, 'applicationCode'>[],
  year = new Date().getFullYear()
): string {
  const prefix = `DOC-${year}-`;
  let maxSeq = 0;
  for (const app of existingApps) {
    const code = String(app.applicationCode || '').trim().toUpperCase();
    if (code.startsWith(prefix)) {
      const seq = parseInt(code.slice(prefix.length), 10);
      if (Number.isFinite(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export interface DocumentApplicationFormInput {
  service: DocumentService | null | undefined;
  applicantName: string;
  parentName: string;
  dob: string;
  mobile: string;
  mobileVerified?: boolean;
  requireMobileVerification?: boolean;
  address: string;
  paymentOption: DocumentPaymentOption;
  utrNumber?: string;
}

export function validateDocumentApplicationInput(
  input: DocumentApplicationFormInput
): { valid: boolean; errorEn?: string; errorBn?: string; cleanMobile: string; cleanUtr: string } {
  const cleanMobile = input.mobile.replace(/\D/g, '').slice(-10);
  const cleanUtr = (input.utrNumber || '').replace(/\D/g, '');

  if (!input.service || !input.service.enabled) {
    return {
      valid: false,
      errorEn: 'Please select an active document service.',
      errorBn: 'অনুগ্রহ করে একটি সক্রিয় ডকুমেন্ট সার্ভিস নির্বাচন করুন।',
      cleanMobile,
      cleanUtr,
    };
  }
  if (!input.applicantName.trim() || input.applicantName.trim().length < 2) {
    return {
      valid: false,
      errorEn: 'Please enter the applicant full name.',
      errorBn: 'অনুগ্রহ করে আবেদনকারীর পুরো নাম লিখুন।',
      cleanMobile,
      cleanUtr,
    };
  }
  if (!input.parentName.trim() || input.parentName.trim().length < 2) {
    return {
      valid: false,
      errorEn: "Please enter Father's or Mother's full name.",
      errorBn: 'অনুগ্রহ করে পিতা বা মাতার নাম লিখুন।',
      cleanMobile,
      cleanUtr,
    };
  }
  if (!input.dob.trim()) {
    return {
      valid: false,
      errorEn: 'Please select Date of Birth.',
      errorBn: 'অনুগ্রহ করে জন্ম তারিখ নির্বাচন করুন।',
      cleanMobile,
      cleanUtr,
    };
  }
  if (cleanMobile.length !== 10) {
    return {
      valid: false,
      errorEn: 'Please enter a valid 10-digit mobile number.',
      errorBn: 'অনুগ্রহ করে সঠিক ১০ সংখ্যার মোবাইল নম্বর দিন।',
      cleanMobile,
      cleanUtr,
    };
  }
  if (input.requireMobileVerification !== false && input.mobileVerified !== true) {
    return {
      valid: false,
      errorEn: 'Please verify your 10-digit mobile number with the 6-digit OTP before submitting.',
      errorBn: 'আবেদন জমা দেওয়ার আগে অনুগ্রহ করে ৬ সংখ্যার OTP দিয়ে মোবাইল নম্বর ভেরিফাই করুন।',
      cleanMobile,
      cleanUtr,
    };
  }
  if (!input.address.trim() || input.address.trim().length < 3) {
    return {
      valid: false,
      errorEn: 'Please enter village / full address.',
      errorBn: 'অনুগ্রহ করে গ্রাম / সম্পূর্ণ ঠিকানা লিখুন।',
      cleanMobile,
      cleanUtr,
    };
  }
  if (input.paymentOption === 'UPI_PREPAID' && !/^[0-9]{12}$/.test(cleanUtr)) {
    return {
      valid: false,
      errorEn: 'Please enter a valid 12-digit UPI UTR / Transaction ID.',
      errorBn: 'অনুগ্রহ করে সঠিক ১২ সংখ্যার UPI UTR / ট্রানজ্যাকশন আইডি লিখুন।',
      cleanMobile,
      cleanUtr,
    };
  }
  return { valid: true, cleanMobile, cleanUtr };
}

export interface DocumentApplyMetrics {
  total: number;
  submittedCount: number;
  waitingOtpCount: number;
  otpSubmittedCount: number;
  inProgressCount: number;
  actionNeededCount: number;
  readyCount: number;
  completedCount: number;
  paidCount: number;
  unpaidCount: number;
  paidRevenue: number;
  cashCollected: number;
  upiCollected: number;
}

export function computeDocumentApplyMetrics(apps: DocumentApplication[]): DocumentApplyMetrics {
  let submittedCount = 0;
  let waitingOtpCount = 0;
  let otpSubmittedCount = 0;
  let inProgressCount = 0;
  let actionNeededCount = 0;
  let readyCount = 0;
  let completedCount = 0;
  let paidCount = 0;
  let unpaidCount = 0;
  let paidRevenue = 0;
  let cashCollected = 0;
  let upiCollected = 0;

  for (const app of apps) {
    if (app.status === 'Submitted') submittedCount += 1;
    else if (app.status === 'Waiting for Customer OTP') {
      waitingOtpCount += 1;
      if (app.liveOtpStatus === 'Submitted' && app.liveOtpCode) {
        otpSubmittedCount += 1;
      }
    } else if (app.status === 'Docs Verified' || app.status === 'Applied Online') {
      inProgressCount += 1;
    } else if (app.status === 'Action Needed') actionNeededCount += 1;
    else if (app.status === 'Ready for Pickup') readyCount += 1;
    else if (app.status === 'Completed') completedCount += 1;

    const fee = Math.max(0, Number(app.fee) || 0);
    if (app.paymentStatus === 'Paid') {
      paidCount += 1;
      paidRevenue += fee;
      if (app.paymentMode === 'UPI') upiCollected += fee;
      else cashCollected += fee;
    } else {
      unpaidCount += 1;
    }
  }

  return {
    total: apps.length,
    submittedCount,
    waitingOtpCount,
    otpSubmittedCount,
    inProgressCount,
    actionNeededCount,
    readyCount,
    completedCount,
    paidCount,
    unpaidCount,
    paidRevenue: Number(paidRevenue.toFixed(2)),
    cashCollected: Number(cashCollected.toFixed(2)),
    upiCollected: Number(upiCollected.toFixed(2)),
  };
}

const STATUS_QUEUE_WEIGHT: Record<DocumentApplicationStatus, number> = {
  'Waiting for Customer OTP': 0,
  'Action Needed': 1,
  Submitted: 2,
  'Docs Verified': 3,
  'Applied Online': 4,
  'Ready for Pickup': 5,
  Completed: 6,
};

export function sortDocumentApplicationsQueue(apps: DocumentApplication[]): DocumentApplication[] {
  return [...apps].sort((a, b) => {
    const wa = STATUS_QUEUE_WEIGHT[a.status] ?? 9;
    const wb = STATUS_QUEUE_WEIGHT[b.status] ?? 9;
    if (wa !== wb) return wa - wb;
    // Within Waiting for Customer OTP, prioritize apps where customer has already submitted the OTP
    if (a.status === 'Waiting for Customer OTP' && b.status === 'Waiting for Customer OTP') {
      const aSub = a.liveOtpStatus === 'Submitted' ? 0 : 1;
      const bSub = b.liveOtpStatus === 'Submitted' ? 0 : 1;
      if (aSub !== bSub) return aSub - bSub;
    }
    return (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt);
  });
}

export function getDocumentProgressStepIndex(status: DocumentApplicationStatus): number {
  if (status === 'Action Needed') return 0;
  if (status === 'Waiting for Customer OTP') return 2;
  const idx = DOCUMENT_PROGRESS_STAGES.indexOf(status);
  return idx >= 0 ? idx : 0;
}

export function filterCustomerDocumentApplications(
  apps: DocumentApplication[],
  customerSession: CustomerSession | null,
  localAppIds: string[] = [],
  searchQuery = ''
): DocumentApplication[] {
  const localSet = new Set(localAppIds);
  const cleanPhone = customerSession?.phone ? customerSession.phone.replace(/\D/g, '').slice(-10) : '';
  const q = searchQuery.trim().toLowerCase();

  return [...apps]
    .filter((app) => {
      if (q) {
        const cleanAppMobile = app.mobile.replace(/\D/g, '').slice(-10);
        const qDigits = q.replace(/\D/g, '');
        return (
          app.applicationCode.toLowerCase().includes(q) ||
          app.applicantName.toLowerCase().includes(q) ||
          app.serviceNameEn.toLowerCase().includes(q) ||
          (qDigits.length >= 4 && cleanAppMobile.includes(qDigits))
        );
      }
      if (localSet.has(app.id)) return true;
      if (customerSession?.id && app.ownerUid && app.ownerUid === customerSession.id) return true;
      if (cleanPhone && app.mobile.replace(/\D/g, '').slice(-10) === cleanPhone) return true;
      return false;
    })
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export function buildDocumentWhatsAppSendDocsUrl(
  service: DocumentService | null | undefined,
  applicant: { applicantName: string; mobile: string; address?: string; applicationCode?: string },
  lang: Lang
): string {
  const serviceName = service ? (lang === 'bn' ? service.nameBn || service.nameEn : service.nameEn) : 'Online Document';
  const lines =
    lang === 'bn'
      ? [
          `নমস্কার ${STORE_INFO.nameBn} (সাইবার ক্যাফে),`,
          `আমি *${serviceName}* আবেদনের জন্য প্রয়োজনীয় ডকুমেন্ট পাঠাচ্ছি।`,
          applicant.applicationCode ? `আবেদন আইডি: ${applicant.applicationCode}` : '',
          applicant.applicantName ? `আবেদনকারীর নাম: ${applicant.applicantName}` : '',
          applicant.mobile ? `মোবাইল: ${applicant.mobile}` : '',
          applicant.address ? `ঠিকানা: ${applicant.address}` : '',
        ].filter(Boolean)
      : [
          `Hello ${STORE_INFO.name} (Cyber Cafe),`,
          `Sending required documents for *${serviceName}* application.`,
          applicant.applicationCode ? `Application ID: ${applicant.applicationCode}` : '',
          applicant.applicantName ? `Applicant Name: ${applicant.applicantName}` : '',
          applicant.mobile ? `Mobile: ${applicant.mobile}` : '',
          applicant.address ? `Address: ${applicant.address}` : '',
        ].filter(Boolean);

  return `https://wa.me/${DOCUMENT_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildDocumentStatusWhatsAppUrl(app: DocumentApplication, lang: Lang): string {
  const digits = app.mobile.replace(/\D/g, '').slice(-10);
  const waTarget = digits.length === 10 ? `91${digits}` : DOCUMENT_WHATSAPP_NUMBER;
  const serviceName = lang === 'bn' ? app.serviceNameBn || app.serviceNameEn : app.serviceNameEn;

  const lines =
    lang === 'bn'
      ? [
          `নমস্কার ${app.applicantName},`,
          `${STORE_INFO.nameBn} (অনলাইন ডকুমেন্ট ডেস্ক) থেকে আপডেট:`,
          `• আবেদন আইডি: *${app.applicationCode}*`,
          `• ডকুমেন্ট: ${serviceName}`,
          `• বর্তমান অবস্থা: *${app.status}*`,
          `• পেমেন্ট: ${app.paymentStatus === 'Paid' ? `পরিশোধিত (₹${app.fee} · ${app.paymentMode})` : `বাকি (₹${app.fee})`}`,
          app.govtRefNumber ? `• সরকারি রেফারেন্স নং: *${app.govtRefNumber}*` : '',
          app.ownerNote ? `• বার্তা: ${app.ownerNote}` : '',
          app.status === 'Ready for Pickup'
            ? 'আপনার ডকুমেন্ট / রসিদ তৈরি হয়ে গেছে। দোকান থেকে সংগ্রহ করুন অথবা অ্যাপে ডাউনলোড করুন।'
            : '',
        ].filter(Boolean)
      : [
          `Hello ${app.applicantName},`,
          `Update from ${STORE_INFO.name} (Online Document Desk):`,
          `• Application ID: *${app.applicationCode}*`,
          `• Document: ${serviceName}`,
          `• Current Status: *${app.status}*`,
          `• Payment: ${app.paymentStatus === 'Paid' ? `Paid (₹${app.fee} · ${app.paymentMode})` : `Pending (₹${app.fee})`}`,
          app.govtRefNumber ? `• Govt Ref / Ack No: *${app.govtRefNumber}*` : '',
          app.ownerNote ? `• Note: ${app.ownerNote}` : '',
          app.status === 'Ready for Pickup'
            ? 'Your document / acknowledgement slip is ready! Collect from shop or download from My Profile.'
            : '',
        ].filter(Boolean);

  return `https://wa.me/${waTarget}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildVerificationOtpWhatsAppUrl(
  mobile: string,
  otpCode: string,
  lang: Lang
): string {
  const digits = mobile.replace(/\D/g, '').slice(-10);
  const waTarget = digits.length === 10 ? `91${digits}` : DOCUMENT_WHATSAPP_NUMBER;
  const text =
    lang === 'bn'
      ? `${STORE_INFO.nameBn} — অনলাইন ডকুমেন্ট আবেদন মোবাইল ভেরিফিকেশন OTP: *${otpCode}*\nঅনুগ্রহ করে এই ৬ সংখ্যার কোডটি আবেদন ফর্মে লিখুন।`
      : `${STORE_INFO.name} — Online Document Apply Mobile Verification OTP: *${otpCode}*\nEnter this 6-digit code in the application form to verify your mobile number.`;
  return `https://wa.me/${waTarget}?text=${encodeURIComponent(text)}`;
}

export function buildLiveOtpRequestWhatsAppUrl(app: DocumentApplication, lang: Lang): string {
  const digits = app.mobile.replace(/\D/g, '').slice(-10);
  const waTarget = digits.length === 10 ? `91${digits}` : DOCUMENT_WHATSAPP_NUMBER;
  const serviceName = lang === 'bn' ? app.serviceNameBn || app.serviceNameEn : app.serviceNameEn;
  const purposeLine = app.liveOtpPurpose ? app.liveOtpPurpose : '';

  const lines =
    lang === 'bn'
      ? [
          `নমস্কার ${app.applicantName},`,
          `🔐 *লাইভ OTP অনুরোধ* — ${STORE_INFO.nameBn} (অনলাইন ডকুমেন্ট ডেস্ক)`,
          `আমরা এখন আপনার *${serviceName}* (আইডি: *${app.applicationCode}*) সরকারি পোর্টালে ফর্ম পূরণ করছি।`,
          purposeLine ? `• পোর্টাল ধাপ: ${purposeLine}` : '',
          `অনুগ্রহ করে অ্যাপে *আমার প্রোফাইল → আমার ডকুমেন্ট আবেদন* খুলে আপনার মোবাইলে আসা OTP জমা দিন।`,
          `⚠️ নিরাপত্তা সতর্কতা: শুধুমাত্র শাহজাহান মিনি সুপার স্টোর আপনার আবেদন প্রসেস করার সময়ই OTP শেয়ার করুন।`,
        ].filter(Boolean)
      : [
          `Hello ${app.applicantName},`,
          `🔐 *Live OTP Request* — ${STORE_INFO.name} (Online Document Desk)`,
          `We are currently filling your official portal form for *${serviceName}* (ID: *${app.applicationCode}*).`,
          purposeLine ? `• Portal Step: ${purposeLine}` : '',
          `Please open *My Profile → My Document Applications* in the app and submit the OTP received on your phone.`,
          `⚠️ Privacy Notice: Share OTP only when your application is being processed by Shajahan Mini Super Store.`,
        ].filter(Boolean);

  return `https://wa.me/${waTarget}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildDocumentAcknowledgementHtml(app: DocumentApplication, lang: Lang): string {
  const createdStr = new Date(app.createdAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const title = lang === 'bn' ? 'অনলাইন ডকুমেন্ট আবেদন প্রাপ্তি রসিদ' : 'Online Document Application Acknowledgement';
  const serviceName = lang === 'bn' ? app.serviceNameBn || app.serviceNameEn : app.serviceNameEn;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(app.applicationCode)} - ${escapeHtml(STORE_INFO.name)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #111827; margin: 24px; background: #fff; }
    .receipt { max-width: 680px; margin: 0 auto; border: 1.5px solid #15803D; border-radius: 12px; padding: 24px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px dashed #d1d5db; padding-bottom: 14px; margin-bottom: 16px; }
    .brand { font-size: 20px; font-weight: 800; color: #14532D; margin: 0; }
    .sub { font-size: 12px; color: #4b5563; margin: 4px 0 0; }
    .code { font-family: monospace; font-size: 16px; font-weight: 800; color: #15803D; background: #F0FDF4; padding: 6px 12px; border: 1px solid #bbf7d0; border-radius: 8px; }
    .verified { display: inline-block; margin-left: 8px; font-size: 11px; font-weight: 700; color: #15803D; background: #F0FDF4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 2px 7px; }
    h2 { font-size: 15px; margin: 0 0 14px; color: #14532D; text-transform: uppercase; letter-spacing: 0.04em; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 16px; }
    td { padding: 8px 6px; border-bottom: 1px solid #f3f4f6; vertical-align: top; }
    td.label { width: 38%; color: #4b5563; font-weight: 600; }
    td.val { color: #111827; font-weight: 600; }
    .footer { font-size: 11px; color: #6b7280; border-top: 1px dashed #d1d5db; padding-top: 12px; display: flex; justify-content: space-between; }
    @media print { body { margin: 0; } .receipt { border: none; } }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <div>
        <p class="brand">${escapeHtml(STORE_INFO.name)}</p>
        <p class="sub">${escapeHtml(STORE_INFO.location)} · Phone / WhatsApp: ${escapeHtml(STORE_INFO.phone)}</p>
      </div>
      <div class="code">${escapeHtml(app.applicationCode)}</div>
    </div>
    <h2>${escapeHtml(title)}</h2>
    <table>
      <tr><td class="label">Document Service</td><td class="val">${escapeHtml(serviceName)}</td></tr>
      <tr><td class="label">Applicant Name</td><td class="val">${escapeHtml(app.applicantName)}</td></tr>
      <tr><td class="label">Father / Mother Name</td><td class="val">${escapeHtml(app.parentName)}</td></tr>
      <tr><td class="label">Date of Birth</td><td class="val">${escapeHtml(app.dob)}</td></tr>
      <tr><td class="label">Mobile Number</td><td class="val">${escapeHtml(app.mobile)}${app.mobileVerified ? '<span class="verified">Mobile Verified ✓</span>' : ''}</td></tr>
      <tr><td class="label">Village / Address</td><td class="val">${escapeHtml(app.address)}</td></tr>
      <tr><td class="label">Service Fee</td><td class="val">₹${Number(app.fee || 0).toFixed(0)} (${escapeHtml(app.paymentOption === 'UPI_PREPAID' ? 'UPI Prepaid' : 'Pay at Shop')} · ${escapeHtml(app.paymentStatus)})</td></tr>
      ${app.utrNumber ? `<tr><td class="label">UPI UTR / Ref</td><td class="val">${escapeHtml(app.utrNumber)}</td></tr>` : ''}
      ${app.govtRefNumber ? `<tr><td class="label">Govt Portal Ref No</td><td class="val">${escapeHtml(app.govtRefNumber)}</td></tr>` : ''}
      <tr><td class="label">Uploaded Proofs</td><td class="val">${app.attachments.length} file(s)${app.attachments.length > 0 ? ': ' + escapeHtml(app.attachments.map((a) => a.label).join(', ')) : ''}</td></tr>
      <tr><td class="label">Application Status</td><td class="val">${escapeHtml(app.status)}</td></tr>
      <tr><td class="label">Submitted On</td><td class="val">${escapeHtml(createdStr)}</td></tr>
    </table>
    <div class="footer">
      <span>Keep this slip safe to track or collect your document.</span>
      <span>WhatsApp Desk: +91 80017 00176</span>
    </div>
  </div>
</body>
</html>`;
}

function sanitizeAttachmentForFirestore(att: DocumentAttachment): Record<string, unknown> {
  const base: Record<string, unknown> = {
    id: String(att.id || '').slice(0, 128),
    label: String(att.label || 'Document').slice(0, 80),
    fileName: String(att.fileName || 'file').slice(0, 180),
    mimeType: String(att.mimeType || 'application/octet-stream').slice(0, 80),
    sizeBytes: Math.max(0, Math.min(20_000_000, Number(att.sizeBytes) || 0)),
    uploadedAt: String(att.uploadedAt || new Date().toISOString()).slice(0, 64),
  };
  if (att.dataUrl && att.dataUrl.length <= MAX_FIRESTORE_INLINE_DATA_URL_LEN) {
    base.dataUrl = att.dataUrl;
  }
  return base;
}

export function buildFirestoreDocumentServicePayload(service: DocumentService): Record<string, unknown> {
  return {
    id: service.id,
    category: service.category,
    nameEn: service.nameEn.slice(0, 120),
    nameBn: (service.nameBn || service.nameEn).slice(0, 120),
    subtitleEn: (service.subtitleEn || '').slice(0, 200),
    subtitleBn: (service.subtitleBn || '').slice(0, 200),
    fee: Math.max(0, Math.min(100_000, Number(service.fee) || 0)),
    processingTimeEn: (service.processingTimeEn || '7 Days').slice(0, 80),
    processingTimeBn: (service.processingTimeBn || service.processingTimeEn || '৭ দিন').slice(0, 80),
    requiredDocsEn: (service.requiredDocsEn || []).slice(0, 12).map((d) => String(d).slice(0, 120)),
    requiredDocsBn: (service.requiredDocsBn || []).slice(0, 12).map((d) => String(d).slice(0, 120)),
    enabled: Boolean(service.enabled),
    sortOrder: Math.max(0, Math.min(1000, Number(service.sortOrder) || 0)),
    updatedAt: service.updatedAt || new Date().toISOString(),
  };
}

export function mapFirestoreDocToDocumentService(
  docId: string,
  raw: Record<string, unknown>
): DocumentService | null {
  if (!raw || typeof raw.nameEn !== 'string') return null;
  const validCats: DocumentServiceCategory[] = [
    'identity',
    'certificate',
    'welfare',
    'travel_license',
    'education_business',
  ];
  const category: DocumentServiceCategory = validCats.includes(raw.category as DocumentServiceCategory)
    ? (raw.category as DocumentServiceCategory)
    : 'identity';
  return {
    id: String(raw.id || docId),
    category,
    nameEn: raw.nameEn,
    nameBn: typeof raw.nameBn === 'string' && raw.nameBn ? raw.nameBn : raw.nameEn,
    subtitleEn: typeof raw.subtitleEn === 'string' ? raw.subtitleEn : '',
    subtitleBn: typeof raw.subtitleBn === 'string' ? raw.subtitleBn : '',
    fee: Math.max(0, Number(raw.fee) || 0),
    processingTimeEn: typeof raw.processingTimeEn === 'string' ? raw.processingTimeEn : '7 Days',
    processingTimeBn:
      typeof raw.processingTimeBn === 'string' && raw.processingTimeBn
        ? raw.processingTimeBn
        : typeof raw.processingTimeEn === 'string'
        ? raw.processingTimeEn
        : '৭ দিন',
    requiredDocsEn: Array.isArray(raw.requiredDocsEn)
      ? raw.requiredDocsEn.map((x) => String(x)).filter(Boolean)
      : [],
    requiredDocsBn: Array.isArray(raw.requiredDocsBn)
      ? raw.requiredDocsBn.map((x) => String(x)).filter(Boolean)
      : [],
    enabled: raw.enabled !== false,
    sortOrder: Number(raw.sortOrder) || 0,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

export function buildFirestoreDocumentApplicationPayload(
  app: DocumentApplication
): Record<string, unknown> {
  const normalizedLiveOtpStatus: LiveOtpStatus =
    app.liveOtpStatus === 'Requested' ||
    app.liveOtpStatus === 'Submitted' ||
    app.liveOtpStatus === 'Cleared'
      ? app.liveOtpStatus
      : 'Idle';

  const payload: Record<string, unknown> = {
    id: app.id,
    applicationCode: app.applicationCode.slice(0, 32),
    serviceId: app.serviceId.slice(0, 128),
    serviceNameEn: app.serviceNameEn.slice(0, 120),
    serviceNameBn: (app.serviceNameBn || app.serviceNameEn).slice(0, 120),
    applicantName: app.applicantName.slice(0, 120),
    parentName: app.parentName.slice(0, 120),
    dob: app.dob.slice(0, 32),
    mobile: app.mobile.slice(0, 20),
    mobileVerified: Boolean(app.mobileVerified),
    address: app.address.slice(0, 300),
    fee: Math.max(0, Math.min(100_000, Number(app.fee) || 0)),
    paymentOption: app.paymentOption,
    paymentMode: app.paymentMode,
    paymentStatus: app.paymentStatus,
    status: app.status,
    liveOtpStatus: normalizedLiveOtpStatus,
    attachments: (app.attachments || []).slice(0, 10).map(sanitizeAttachmentForFirestore),
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
  };
  if (app.mobileVerifiedAt) payload.mobileVerifiedAt = app.mobileVerifiedAt.slice(0, 64);
  if (
    app.mobileVerificationMethod === 'firebase_phone' ||
    app.mobileVerificationMethod === 'instant_otp'
  ) {
    payload.mobileVerificationMethod = app.mobileVerificationMethod;
  }
  // Strict privacy: ONLY include temporary liveOtpCode while status is Submitted
  if (
    normalizedLiveOtpStatus === 'Submitted' &&
    typeof app.liveOtpCode === 'string' &&
    isValidLiveOtpCode(app.liveOtpCode)
  ) {
    payload.liveOtpCode = app.liveOtpCode.trim();
  }
  if (app.liveOtpRequestedAt) payload.liveOtpRequestedAt = app.liveOtpRequestedAt.slice(0, 64);
  if (app.liveOtpSubmittedAt) payload.liveOtpSubmittedAt = app.liveOtpSubmittedAt.slice(0, 64);
  if (app.liveOtpPurpose) payload.liveOtpPurpose = app.liveOtpPurpose.slice(0, 120);
  if (app.notes) payload.notes = app.notes.slice(0, 400);
  if (app.utrNumber) payload.utrNumber = app.utrNumber.slice(0, 32);
  if (app.govtRefNumber) payload.govtRefNumber = app.govtRefNumber.slice(0, 100);
  if (app.ownerNote) payload.ownerNote = app.ownerNote.slice(0, 400);
  if (app.finalDocument) payload.finalDocument = sanitizeAttachmentForFirestore(app.finalDocument);
  if (app.ownerUid) payload.ownerUid = app.ownerUid.slice(0, 128);
  if (app.updatedBy) payload.updatedBy = app.updatedBy.slice(0, 120);
  return payload;
}

function mapRawAttachment(raw: unknown): DocumentAttachment | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || typeof r.fileName !== 'string') return null;
  return {
    id: r.id,
    label: typeof r.label === 'string' ? r.label : 'Document',
    fileName: r.fileName,
    mimeType: typeof r.mimeType === 'string' ? r.mimeType : 'application/octet-stream',
    sizeBytes: Number(r.sizeBytes) || 0,
    uploadedAt: typeof r.uploadedAt === 'string' ? r.uploadedAt : new Date().toISOString(),
    dataUrl: typeof r.dataUrl === 'string' ? r.dataUrl : undefined,
  };
}

export function mapFirestoreDocToDocumentApplication(
  docId: string,
  raw: Record<string, unknown>
): DocumentApplication | null {
  if (!raw || typeof raw.applicantName !== 'string' || typeof raw.applicationCode !== 'string') {
    return null;
  }
  const validStatuses: DocumentApplicationStatus[] = [
    'Submitted',
    'Docs Verified',
    'Waiting for Customer OTP',
    'Applied Online',
    'Ready for Pickup',
    'Completed',
    'Action Needed',
  ];
  const status: DocumentApplicationStatus = validStatuses.includes(
    raw.status as DocumentApplicationStatus
  )
    ? (raw.status as DocumentApplicationStatus)
    : 'Submitted';

  const paymentOption: DocumentPaymentOption =
    raw.paymentOption === 'UPI_PREPAID' ? 'UPI_PREPAID' : 'PAY_AT_SHOP';
  const paymentMode: DocumentPaymentMode = raw.paymentMode === 'UPI' ? 'UPI' : 'CASH';
  const paymentStatus: DocumentPaymentStatus = raw.paymentStatus === 'Paid' ? 'Paid' : 'Pending';

  const attachments: DocumentAttachment[] = Array.isArray(raw.attachments)
    ? raw.attachments.map(mapRawAttachment).filter((x): x is DocumentAttachment => x !== null)
    : [];

  const finalDocument = mapRawAttachment(raw.finalDocument) || undefined;

  const validLiveOtpStatuses: LiveOtpStatus[] = ['Idle', 'Requested', 'Submitted', 'Cleared'];
  const liveOtpStatus: LiveOtpStatus = validLiveOtpStatuses.includes(
    raw.liveOtpStatus as LiveOtpStatus
  )
    ? (raw.liveOtpStatus as LiveOtpStatus)
    : 'Idle';

  const mobileVerificationMethod: MobileVerificationMethod | undefined =
    raw.mobileVerificationMethod === 'firebase_phone' ||
    raw.mobileVerificationMethod === 'instant_otp'
      ? raw.mobileVerificationMethod
      : undefined;

  return {
    id: String(raw.id || docId),
    applicationCode: raw.applicationCode,
    serviceId: typeof raw.serviceId === 'string' ? raw.serviceId : '',
    serviceNameEn: typeof raw.serviceNameEn === 'string' ? raw.serviceNameEn : 'Document Service',
    serviceNameBn:
      typeof raw.serviceNameBn === 'string' && raw.serviceNameBn
        ? raw.serviceNameBn
        : typeof raw.serviceNameEn === 'string'
        ? raw.serviceNameEn
        : 'ডকুমেন্ট সার্ভিস',
    applicantName: raw.applicantName,
    parentName: typeof raw.parentName === 'string' ? raw.parentName : '',
    dob: typeof raw.dob === 'string' ? raw.dob : '',
    mobile: typeof raw.mobile === 'string' ? raw.mobile : '',
    mobileVerified: raw.mobileVerified === true,
    mobileVerifiedAt: typeof raw.mobileVerifiedAt === 'string' ? raw.mobileVerifiedAt : undefined,
    mobileVerificationMethod,
    address: typeof raw.address === 'string' ? raw.address : '',
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    fee: Math.max(0, Number(raw.fee) || 0),
    paymentOption,
    paymentMode,
    paymentStatus,
    utrNumber: typeof raw.utrNumber === 'string' ? raw.utrNumber : undefined,
    status,
    liveOtpStatus,
    liveOtpCode:
      liveOtpStatus === 'Submitted' && typeof raw.liveOtpCode === 'string'
        ? raw.liveOtpCode
        : undefined,
    liveOtpRequestedAt:
      typeof raw.liveOtpRequestedAt === 'string' ? raw.liveOtpRequestedAt : undefined,
    liveOtpSubmittedAt:
      typeof raw.liveOtpSubmittedAt === 'string' ? raw.liveOtpSubmittedAt : undefined,
    liveOtpPurpose: typeof raw.liveOtpPurpose === 'string' ? raw.liveOtpPurpose : undefined,
    govtRefNumber: typeof raw.govtRefNumber === 'string' ? raw.govtRefNumber : undefined,
    ownerNote: typeof raw.ownerNote === 'string' ? raw.ownerNote : undefined,
    attachments,
    finalDocument,
    ownerUid: typeof raw.ownerUid === 'string' ? raw.ownerUid : undefined,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    synced: true,
  };
}

export function mergeRemoteDocumentServicesWithLocal(
  remote: DocumentService[],
  local: DocumentService[]
): DocumentService[] {
  if (remote.length === 0) return local;
  const merged = new Map<string, DocumentService>();
  for (const s of local) merged.set(s.id, s);
  for (const r of remote) {
    const existing = merged.get(r.id);
    if (!existing || (r.updatedAt || '') >= (existing.updatedAt || '')) {
      merged.set(r.id, r);
    }
  }
  return Array.from(merged.values()).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
}

export function mergeRemoteDocumentApplicationsWithLocal(
  remote: DocumentApplication[],
  local: DocumentApplication[]
): DocumentApplication[] {
  const merged = new Map<string, DocumentApplication>();
  for (const l of local) merged.set(l.id, l);
  for (const r of remote) {
    const existing = merged.get(r.id);
    if (!existing) {
      merged.set(r.id, { ...r, synced: true });
    } else if (existing.synced !== false || (r.updatedAt || '') > (existing.updatedAt || '')) {
      // Preserve locally cached inline dataUrls if remote stripped large blobs
      const localAttMap = new Map(existing.attachments.map((a) => [a.id, a]));
      const mergedAtts = r.attachments.map((att) => {
        if (!att.dataUrl) {
          const cached = localAttMap.get(att.id);
          if (cached?.dataUrl) return { ...att, dataUrl: cached.dataUrl };
        }
        return att;
      });
      const mergedFinal =
        r.finalDocument && !r.finalDocument.dataUrl && existing.finalDocument?.id === r.finalDocument.id
          ? { ...r.finalDocument, dataUrl: existing.finalDocument.dataUrl }
          : r.finalDocument;
      merged.set(r.id, {
        ...r,
        attachments: mergedAtts,
        finalDocument: mergedFinal,
        synced: true,
      });
    }
  }
  return Array.from(merged.values()).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}
