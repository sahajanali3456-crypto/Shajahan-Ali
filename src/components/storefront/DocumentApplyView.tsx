import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ConfirmationResult } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Lock,
  MessageCircle,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  DOCUMENT_PROGRESS_STAGES,
  DocumentApplication,
  DocumentAttachment,
  DocumentPaymentOption,
  DocumentService,
  DocumentServiceCategory,
  MobileVerificationMethod,
} from '../../types/store';
import { formatINR } from '../../utils/storeLogic';
import {
  DEFAULT_DOCUMENT_ADDRESS,
  OTP_RESEND_SECONDS,
  buildDocumentWhatsAppSendDocsUrl,
  buildVerificationOtpWhatsAppUrl,
  filterCustomerDocumentApplications,
  generateSixDigitOtp,
  getDocumentProgressStepIndex,
  isValidLiveOtpCode,
  isValidSixDigitOtp,
  maskMobileNumber,
  validateDocumentApplicationInput,
} from '../../utils/documentApplyLogic';
import {
  downloadAcknowledgementReceipt,
  downloadDocumentAttachment,
  fileToDocumentAttachment,
  formatFileSize,
  printAcknowledgementReceipt,
} from '../../utils/documentFileHelper';
import { confirmFirebasePhoneOtp, sendFirebasePhoneOtp } from '../../lib/firebase';
import { UpiQrCard } from '../shared/UpiQrCard';

const CATEGORY_TABS: { id: 'all' | DocumentServiceCategory; en: string; bn: string }[] = [
  { id: 'all', en: 'All Services', bn: 'সকল সার্ভিস' },
  { id: 'identity', en: 'PAN / Voter / Aadhaar', bn: 'প্যান / ভোটার / আধার' },
  { id: 'certificate', en: 'Certificates', bn: 'সার্টিফিকেট' },
  { id: 'welfare', en: 'Ration Card', bn: 'রেশন কার্ড' },
  { id: 'travel_license', en: 'Passport & DL', bn: 'পাসপোর্ট ও DL' },
  { id: 'education_business', en: 'Trade & Forms', bn: 'ট্রেড ও ফর্ম' },
];

const DOC_LABEL_PRESETS = [
  { en: 'Aadhaar Front', bn: 'আধার (সামনে)' },
  { en: 'Aadhaar Back', bn: 'আধার (পেছনে)' },
  { en: 'Passport Photo', bn: 'পাসপোর্ট ছবি' },
  { en: 'Signature', bn: 'স্বাক্ষর' },
  { en: 'Voter / Ration Card', bn: 'ভোটার / রেশন কার্ড' },
  { en: 'Age / Local Proof', bn: 'বয়স / পঞ্চায়েত প্রমাণ' },
];

const STATUS_LABELS: Record<string, { en: string; bn: string }> = {
  Submitted: { en: 'Submitted', bn: 'জমা হয়েছে' },
  'Docs Verified': { en: 'Docs Verified', bn: 'ডকুমেন্ট যাচাই' },
  'Waiting for Customer OTP': { en: 'Waiting for OTP', bn: 'গ্রাহকের OTP অপেক্ষায়' },
  'Applied Online': { en: 'Applied Online', bn: 'অনলাইন আবেদন' },
  'Ready for Pickup': { en: 'Ready / Download', bn: 'তৈরি / ডাউনলোড' },
  Completed: { en: 'Completed', bn: 'সম্পন্ন' },
  'Action Needed': { en: 'Action Needed', bn: 'পুনরায় আপলোড প্রয়োজন' },
};

export const DocumentApplyView: React.FC = () => {
  const {
    lang,
    setPage,
    customerSession,
    documentServices,
    documentApplications,
    localDocumentAppIds,
    submitDocumentApplication,
    reuploadApplicationDocuments,
    submitDocumentLiveOtp,
    loadDocumentFileBlob,
    notify,
  } = useStore();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentServiceCategory>('all');
  const [serviceSearch, setServiceSearch] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    () => documentServices.find((s) => s.enabled)?.id || ''
  );

  // Step 2: Applicant Details & Mobile OTP Verification
  const [applicantName, setApplicantName] = useState(customerSession?.name || '');
  const [parentName, setParentName] = useState('');
  const [dob, setDob] = useState('');
  const [mobile, setMobile] = useState(customerSession?.phone || '');
  const [address, setAddress] = useState(
    customerSession?.fullAddress || customerSession?.village || DEFAULT_DOCUMENT_ADDRESS
  );
  const [notes, setNotes] = useState('');

  // Mobile OTP state
  const [verifiedMobile, setVerifiedMobile] = useState('');
  const [verificationMethod, setVerificationMethod] =
    useState<MobileVerificationMethod>('instant_otp');
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [fallbackOtpCode, setFallbackOtpCode] = useState<string | null>(null);
  const [firebaseConfirmation, setFirebaseConfirmation] = useState<ConfirmationResult | null>(null);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);

  // Step 3: Attachments
  const [docLabel, setDocLabel] = useState('Aadhaar Front');
  const [attachments, setAttachments] = useState<DocumentAttachment[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Step 4: Payment & Submit
  const [paymentOption, setPaymentOption] = useState<DocumentPaymentOption>('UPI_PREPAID');
  const [utrNumber, setUtrNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedApp, setSubmittedApp] = useState<DocumentApplication | null>(null);

  // Inline Quick Tracker + Live OTP inputs
  const [trackQuery, setTrackQuery] = useState('');
  const [reuploadingAppId, setReuploadingAppId] = useState<string | null>(null);
  const [liveOtpDrafts, setLiveOtpDrafts] = useState<Record<string, string>>({});
  const [submittingLiveOtpId, setSubmittingLiveOtpId] = useState<string | null>(null);

  const cleanMobile = mobile.replace(/\D/g, '').slice(-10);
  const isMobileVerified = cleanMobile.length === 10 && verifiedMobile === cleanMobile;

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = window.setInterval(() => {
      setResendTimer((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendTimer]);

  const enabledServices = useMemo(
    () =>
      documentServices
        .filter((s) => s.enabled)
        .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
    [documentServices]
  );

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return enabledServices.filter((s) => {
      if (categoryFilter !== 'all' && s.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        s.nameEn.toLowerCase().includes(q) ||
        s.nameBn.toLowerCase().includes(q) ||
        s.subtitleEn.toLowerCase().includes(q) ||
        s.subtitleBn.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, enabledServices, serviceSearch]);

  const selectedService: DocumentService | undefined = useMemo(
    () => enabledServices.find((s) => s.id === selectedServiceId) || enabledServices[0],
    [enabledServices, selectedServiceId]
  );

  const trackedApplications = useMemo(
    () =>
      filterCustomerDocumentApplications(
        documentApplications,
        customerSession,
        localDocumentAppIds,
        trackQuery
      ),
    [customerSession, documentApplications, localDocumentAppIds, trackQuery]
  );

  const handleSelectService = (svc: DocumentService) => {
    setSelectedServiceId(svc.id);
    setFormError(null);
  };

  const handleProceedToStep2 = () => {
    if (!selectedService) {
      setFormError(
        lang === 'bn'
          ? 'অনুগ্রহ করে প্রথমে একটি ডকুমেন্ট সার্ভিস বেছে নিন।'
          : 'Please select a document service first.'
      );
      return;
    }
    setFormError(null);
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMobileChange = (val: string) => {
    const digitsOnly = val.replace(/[^\d+\s-]/g, '').slice(0, 15);
    setMobile(digitsOnly);
    const nextClean = digitsOnly.replace(/\D/g, '').slice(-10);
    if (nextClean !== otpSentTo) {
      setOtpSentTo(null);
      setOtpInput('');
      setFallbackOtpCode(null);
      setFirebaseConfirmation(null);
      setOtpError(null);
      setResendTimer(0);
    }
  };

  const handleSendMobileOtp = async () => {
    if (cleanMobile.length !== 10) {
      setOtpError(
        lang === 'bn'
          ? 'প্রথমে সঠিক ১০ সংখ্যার মোবাইল নম্বর লিখুন।'
          : 'Enter a valid 10-digit mobile number first.'
      );
      return;
    }
    setOtpError(null);
    setOtpSending(true);
    try {
      const fbRes = await sendFirebasePhoneOtp(cleanMobile, 'doc-phone-recaptcha');
      if (fbRes.ok && fbRes.confirmationResult) {
        setFirebaseConfirmation(fbRes.confirmationResult);
        setFallbackOtpCode(null);
        setVerificationMethod('firebase_phone');
        setOtpSentTo(cleanMobile);
        setOtpInput('');
        setResendTimer(OTP_RESEND_SECONDS);
        notify(
          lang === 'bn'
            ? `+91 ${cleanMobile}-এ ৬ সংখ্যার SMS OTP পাঠানো হয়েছে।`
            : `6-digit SMS OTP sent to +91 ${cleanMobile}.`,
          'success'
        );
      } else {
        const instantCode = generateSixDigitOtp();
        setFirebaseConfirmation(null);
        setFallbackOtpCode(instantCode);
        setVerificationMethod('instant_otp');
        setOtpSentTo(cleanMobile);
        setOtpInput('');
        setResendTimer(OTP_RESEND_SECONDS);
        notify(
          lang === 'bn'
            ? `৬ সংখ্যার ভেরিফিকেশন OTP তৈরি হয়েছে: ${instantCode}`
            : `6-digit verification OTP generated: ${instantCode}`,
          'success'
        );
      }
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyMobileOtp = async () => {
    const entered = otpInput.replace(/\D/g, '').trim();
    if (!isValidSixDigitOtp(entered)) {
      setOtpError(
        lang === 'bn'
          ? 'অনুগ্রহ করে সঠিক ৬ সংখ্যার OTP লিখুন।'
          : 'Please enter a valid 6-digit numeric OTP.'
      );
      return;
    }
    setOtpError(null);
    setOtpVerifying(true);
    try {
      if (firebaseConfirmation) {
        const res = await confirmFirebasePhoneOtp(firebaseConfirmation, entered);
        if (!res.ok) {
          setOtpError(
            lang === 'bn'
              ? 'ভুল OTP। অনুগ্রহ করে আবার চেষ্টা করুন।'
              : 'Incorrect OTP. Please try again.'
          );
          return;
        }
        setVerificationMethod('firebase_phone');
      } else {
        if (!fallbackOtpCode || entered !== fallbackOtpCode) {
          setOtpError(
            lang === 'bn'
              ? 'OTP মিলছে না। অনুগ্রহ করে সঠিক ৬ সংখ্যার কোড লিখুন।'
              : 'OTP does not match. Please enter the exact 6-digit code.'
          );
          return;
        }
        setVerificationMethod('instant_otp');
      }
      setVerifiedMobile(cleanMobile);
      setOtpError(null);
      setFormError(null);
      notify(
        lang === 'bn'
          ? `মোবাইল নম্বর ভেরিফাই হয়েছে ✓ (+91 ${cleanMobile})`
          : `Mobile Verified ✓ (+91 ${cleanMobile})`,
        'success'
      );
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleProceedToStep3 = () => {
    const check = validateDocumentApplicationInput({
      service: selectedService,
      applicantName,
      parentName,
      dob,
      mobile,
      mobileVerified: isMobileVerified,
      requireMobileVerification: true,
      address,
      paymentOption: 'PAY_AT_SHOP',
    });
    if (!check.valid) {
      setFormError(lang === 'bn' ? check.errorBn || check.errorEn || null : check.errorEn || null);
      return;
    }
    setFormError(null);
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (attachments.length >= 10) {
      notify(
        lang === 'bn' ? 'সর্বোচ্চ ১০টি ফাইল আপলোড করা যাবে।' : 'Maximum 10 files can be attached.',
        'warning'
      );
      return;
    }
    setUploadingFile(true);
    try {
      const next: DocumentAttachment[] = [];
      const remainingSlots = Math.max(0, 10 - attachments.length);
      for (let i = 0; i < Math.min(files.length, remainingSlots); i += 1) {
        const file = files[i];
        if (file.size > 15 * 1024 * 1024) {
          notify(
            lang === 'bn'
              ? `${file.name} ফাইলটি খুব বড় (সর্বোচ্চ ১৫MB)।`
              : `${file.name} is too large (max 15MB).`,
            'error'
          );
          continue;
        }
        const label =
          files.length === 1 ? docLabel : `${docLabel} ${attachments.length + next.length + 1}`;
        const att = await fileToDocumentAttachment(file, label);
        next.push(att);
      }
      if (next.length > 0) {
        setAttachments((prev) => [...prev, ...next]);
        notify(
          lang === 'bn'
            ? `${next.length}টি ডকুমেন্ট যুক্ত হয়েছে।`
            : `${next.length} document(s) attached.`,
          'success'
        );
      }
    } catch {
      notify(
        lang === 'bn' ? 'ফাইল পড়তে সমস্যা হয়েছে।' : 'Could not read selected file.',
        'error'
      );
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveAttachment = (attId: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== attId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;
    if (!isMobileVerified) {
      setFormError(
        lang === 'bn'
          ? 'আবেদন জমা দেওয়ার আগে ধাপ ২-এ গিয়ে ৬ সংখ্যার OTP দিয়ে মোবাইল নম্বর ভেরিফাই করুন।'
          : 'Please go back to Step 2 and verify your 10-digit mobile number with 6-digit OTP before submitting.'
      );
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await submitDocumentApplication({
        serviceId: selectedService.id,
        applicantName,
        parentName,
        dob,
        mobile,
        mobileVerified: isMobileVerified,
        mobileVerificationMethod: verificationMethod,
        address,
        notes,
        paymentOption,
        utrNumber,
        attachments,
      });
      if (!res.ok || !res.application) {
        setFormError(res.error || 'Could not submit application');
        return;
      }
      setSubmittedApp(res.application);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetWizard = () => {
    setSubmittedApp(null);
    setStep(1);
    setParentName('');
    setDob('');
    setNotes('');
    setAttachments([]);
    setUtrNumber('');
    setVerifiedMobile('');
    setOtpSentTo(null);
    setOtpInput('');
    setFallbackOtpCode(null);
    setFirebaseConfirmation(null);
    setOtpError(null);
    setResendTimer(0);
    setFormError(null);
  };

  const handleTrackerLiveOtpSubmit = async (appId: string) => {
    const code = (liveOtpDrafts[appId] || '').replace(/\D/g, '').trim();
    if (!isValidLiveOtpCode(code)) {
      notify(
        lang === 'bn'
          ? 'অনুগ্রহ করে ৪ থেকে ৮ সংখ্যার সঠিক OTP লিখুন।'
          : 'Please enter a valid 4 to 8 digit OTP.',
        'error'
      );
      return;
    }
    setSubmittingLiveOtpId(appId);
    try {
      const res = await submitDocumentLiveOtp(appId, code);
      if (res.ok) {
        setLiveOtpDrafts((prev) => ({ ...prev, [appId]: '' }));
      }
    } finally {
      setSubmittingLiveOtpId(null);
    }
  };

  const handleQuickReupload = async (appId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setReuploadingAppId(appId);
    try {
      const converted: DocumentAttachment[] = [];
      for (let i = 0; i < Math.min(files.length, 4); i += 1) {
        const att = await fileToDocumentAttachment(files[i], `Re-uploaded Proof ${i + 1}`);
        converted.push(att);
      }
      await reuploadApplicationDocuments(appId, converted);
    } finally {
      setReuploadingAppId(null);
    }
  };

  const handleDownloadFinalDoc = async (app: DocumentApplication) => {
    if (!app.finalDocument) return;
    const ok = await downloadDocumentAttachment(app.finalDocument, loadDocumentFileBlob);
    if (!ok) {
      notify(
        lang === 'bn'
          ? 'ফাইলটি এই ডিভাইসে উপলব্ধ নয় — অনুগ্রহ করে দোকানে যোগাযোগ করুন।'
          : 'Document file is not cached on this device — please contact the shop.',
        'warning'
      );
    }
  };

  const whatsappSendDocsUrl = buildDocumentWhatsAppSendDocsUrl(
    selectedService,
    {
      applicantName,
      mobile,
      address,
      applicationCode: submittedApp?.applicationCode,
    },
    lang
  );

  const stepsMeta = [
    { num: 1 as const, en: 'Document Type', bn: 'ডকুমেন্ট নির্বাচন' },
    { num: 2 as const, en: 'Applicant Info', bn: 'আবেদনকারীর তথ্য' },
    { num: 3 as const, en: 'Upload Docs', bn: 'ডকুমেন্ট আপলোড' },
    { num: 4 as const, en: 'Payment & Submit', bn: 'পেমেন্ট ও জমা' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-[#14532D] to-[#15803D] text-white p-5 sm:p-7">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-100 text-xs font-semibold tracking-wide uppercase">
              <FileCheck2 className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'সাইবার ক্যাফে ও অনলাইন ডকুমেন্ট ডেস্ক · জাঠিগ্রাম'
                  : 'Cyber Cafe & Online Document Desk · Jathigram'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {lang === 'bn' ? 'অনলাইন ডকুমেন্ট আবেদন' : 'Online Document Apply'}
            </h1>
            <p className="text-sm text-emerald-50/90 max-w-2xl">
              {lang === 'bn'
                ? 'প্যান কার্ড, ভোটার আইডি, রেশন কার্ড, কাস্ট/ইনকাম সার্টিফিকেট, আধার, পাসপোর্ট ও স্কলারশিপ ফর্ম — ঘরে বসে আবেদন করুন এবং রসিদ ও ডকুমেন্ট ডাউনলোড করুন।'
                : 'Apply online for PAN Card, Voter ID, Ration Card, Caste/Income Certificates, Aadhaar, Passport & Scholarship forms with transparent fees and live tracking.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={whatsappSendDocsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#14532D] text-xs font-bold hover:bg-emerald-50 transition whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{lang === 'bn' ? 'WhatsApp সহায়তা (8001700176)' : 'WhatsApp Help (8001700176)'}</span>
            </a>
            <button
              type="button"
              onClick={() => setPage('account')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-900/50 border border-emerald-400/40 text-white text-xs font-semibold hover:bg-emerald-900/70 transition whitespace-nowrap shrink-0"
            >
              <UserCheck className="w-4 h-4" />
              <span>{lang === 'bn' ? 'আমার আবেদনসমূহ' : 'My Applications'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Acknowledgement Receipt Success Screen */}
      {submittedApp ? (
        <div
          data-testid="doc-acknowledgement-card"
          className="rounded-2xl border-2 border-[#15803D] bg-white p-5 sm:p-7 space-y-5 shadow-sm"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-emerald-100 pb-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#F0FDF4] text-[#15803D] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#14532D]">
                  {lang === 'bn'
                    ? 'আবেদন সফলভাবে জমা হয়েছে!'
                    : 'Application Submitted Successfully!'}
                </h2>
                <p className="text-xs text-gray-600 mt-0.5">
                  {lang === 'bn'
                    ? 'আপনার প্রাপ্তি রসিদ সংরক্ষণ বা প্রিন্ট করে রাখুন।'
                    : 'Save or print your application acknowledgement slip for tracking.'}
                </p>
              </div>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-[#F0FDF4] border border-emerald-200 text-center">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase">
                {lang === 'bn' ? 'আবেদন আইডি' : 'Application ID'}
              </div>
              <div
                data-testid="doc-application-code"
                className="font-mono tabular-nums text-lg font-extrabold text-[#14532D]"
              >
                {submittedApp.applicationCode}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
              <div className="text-xs text-gray-500">{lang === 'bn' ? 'ডকুমেন্ট সার্ভিস' : 'Document Service'}</div>
              <div className="font-bold text-gray-900 mt-0.5">
                {lang === 'bn' ? submittedApp.serviceNameBn : submittedApp.serviceNameEn}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
              <div className="text-xs text-gray-500">{lang === 'bn' ? 'আবেদনকারী' : 'Applicant'}</div>
              <div className="font-bold text-gray-900 mt-0.5">{submittedApp.applicantName}</div>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                <span className="text-xs text-gray-600 font-mono tabular-nums">
                  {submittedApp.mobile}
                </span>
                {submittedApp.mobileVerified && (
                  <span
                    data-testid="doc-receipt-mobile-verified"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F0FDF4] border border-emerald-200 text-[11px] font-bold text-[#15803D]"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{lang === 'bn' ? 'মোবাইল ভেরিফায়েড ✓' : 'Mobile Verified ✓'}</span>
                  </span>
                )}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
              <div className="text-xs text-gray-500">{lang === 'bn' ? 'ফি ও পেমেন্ট' : 'Fee & Payment'}</div>
              <div className="font-mono tabular-nums font-extrabold text-[#15803D] mt-0.5">
                {formatINR(submittedApp.fee)} ·{' '}
                {submittedApp.paymentOption === 'UPI_PREPAID'
                  ? lang === 'bn'
                    ? 'UPI প্রিপেইড'
                    : 'UPI Prepaid'
                  : lang === 'bn'
                  ? 'দোকানে পেমেন্ট'
                  : 'Pay at Shop'}
              </div>
              {submittedApp.utrNumber && (
                <div className="text-xs text-gray-500 font-mono tabular-nums">
                  UTR: {submittedApp.utrNumber}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => printAcknowledgementReceipt(submittedApp, lang)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#15803D] text-white text-sm font-bold hover:bg-[#14532D] transition whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>{lang === 'bn' ? 'রসিদ প্রিন্ট করুন' : 'Print Receipt'}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadAcknowledgementReceipt(submittedApp, lang)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-300 bg-[#F0FDF4] text-[#14532D] text-sm font-bold hover:bg-emerald-100 transition whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'bn' ? 'রসিদ ডাউনলোড' : 'Download Slip'}</span>
            </button>
            <a
              href={whatsappSendDocsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-200 bg-white text-[#15803D] text-sm font-semibold hover:bg-emerald-50 transition whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{lang === 'bn' ? 'WhatsApp-এ বাড়তি ডকুমেন্ট পাঠান' : 'Send Extra Docs on WhatsApp'}</span>
            </a>
            <button
              type="button"
              onClick={() => setPage('account')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-800 text-sm font-semibold hover:bg-gray-50 transition whitespace-nowrap shrink-0"
            >
              <span>{lang === 'bn' ? 'প্রোফাইলে ট্র্যাক করুন' : 'Track in My Profile'}</span>
            </button>
            <button
              type="button"
              onClick={handleResetWizard}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:text-gray-900 whitespace-nowrap shrink-0"
            >
              <span>{lang === 'bn' ? '+ আরেকটি আবেদন করুন' : '+ Apply Another'}</span>
            </button>
          </div>
        </div>
      ) : (
        /* 4-Step Application Wizard */
        <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-sm">
          {/* Step Indicator */}
          <div className="border-b border-gray-200 bg-[#F0FDF4]/60 px-4 sm:px-6 py-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {stepsMeta.map((s) => {
                const isActive = step === s.num;
                const isDone = step > s.num;
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => {
                      if (s.num < step) {
                        setFormError(null);
                        setStep(s.num);
                      }
                    }}
                    disabled={s.num > step}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition ${
                      isActive
                        ? 'border-[#15803D] bg-white text-[#14532D] shadow-xs'
                        : isDone
                        ? 'border-emerald-200 bg-emerald-50/70 text-[#15803D] cursor-pointer'
                        : 'border-gray-200 bg-white/60 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                        isActive
                          ? 'bg-[#15803D] text-white'
                          : isDone
                          ? 'bg-emerald-600 text-white'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {isDone ? <Check className="w-4 h-4" /> : s.num}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wide opacity-75">
                        {lang === 'bn' ? `ধাপ ${s.num}` : `Step ${s.num}`}
                      </div>
                      <div className="text-xs font-bold truncate">
                        {lang === 'bn' ? s.bn : s.en}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {formError && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* STEP 1: Select Document Type */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-gray-900">
                      {lang === 'bn'
                        ? '১. ডকুমেন্ট সার্ভিস নির্বাচন করুন'
                        : '1. Select Document Service'}
                    </h2>
                    <p className="text-xs text-gray-600 mt-0.5">
                      {lang === 'bn'
                        ? 'সার্ভিস ফি, আনুমানিক সময় ও প্রয়োজনীয় কাগজপত্রের তালিকা দেখে নির্বাচন করুন।'
                        : 'Transparent fees, estimated processing days, and required documents checklist.'}
                    </p>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={serviceSearch}
                      onChange={(e) => setServiceSearch(e.target.value)}
                      placeholder={lang === 'bn' ? 'সার্ভিস খুঁজুন...' : 'Search PAN, Voter, Ration...'}
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:border-[#15803D]"
                    />
                  </div>
                </div>

                {/* Category Filter Bar */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {CATEGORY_TABS.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0 border ${
                        categoryFilter === cat.id
                          ? 'bg-[#15803D] text-white border-[#15803D]'
                          : 'bg-white text-gray-700 border-gray-200 hover:border-emerald-300'
                      }`}
                    >
                      {lang === 'bn' ? cat.bn : cat.en}
                    </button>
                  ))}
                </div>

                {/* Service Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredServices.map((svc) => {
                    const isSelected = selectedService?.id === svc.id;
                    const docs = lang === 'bn' ? svc.requiredDocsBn : svc.requiredDocsEn;
                    return (
                      <div
                        key={svc.id}
                        data-testid={`doc-service-card-${svc.id}`}
                        onClick={() => handleSelectService(svc)}
                        className={`rounded-2xl border-2 p-4 cursor-pointer transition flex flex-col justify-between gap-3 ${
                          isSelected
                            ? 'border-[#15803D] bg-[#F0FDF4]/70 shadow-sm'
                            : 'border-gray-200 bg-white hover:border-emerald-300'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <h3 className="font-extrabold text-gray-900 text-base leading-snug">
                                {lang === 'bn' ? svc.nameBn : svc.nameEn}
                              </h3>
                              <p className="text-xs text-gray-600 mt-0.5">
                                {lang === 'bn' ? svc.subtitleBn : svc.subtitleEn}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono tabular-nums text-lg font-extrabold text-[#15803D]">
                                {formatINR(svc.fee)}
                              </div>
                              <div className="text-[11px] text-gray-500 flex items-center justify-end gap-1 mt-0.5">
                                <Clock className="w-3 h-3" />
                                <span>{lang === 'bn' ? svc.processingTimeBn : svc.processingTimeEn}</span>
                              </div>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-gray-100">
                            <div className="text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1.5">
                              {lang === 'bn' ? 'প্রয়োজনীয় ডকুমেন্ট:' : 'Required Documents:'}
                            </div>
                            <ul className="space-y-1">
                              {docs.map((docItem, idx) => (
                                <li
                                  key={idx}
                                  className="text-xs text-gray-700 flex items-start gap-1.5"
                                >
                                  <Check className="w-3.5 h-3.5 text-[#15803D] mt-0.5 shrink-0" />
                                  <span>{docItem}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-emerald-100/80">
                          <span className="text-xs font-bold text-[#15803D]">
                            {isSelected
                              ? lang === 'bn'
                                ? '✓ নির্বাচিত হয়েছে'
                                : '✓ Selected'
                              : lang === 'bn'
                              ? 'নির্বাচন করতে ট্যাপ করুন'
                              : 'Tap to select'}
                          </span>
                          {isSelected && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleProceedToStep2();
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-bold hover:bg-[#14532D] transition whitespace-nowrap shrink-0"
                            >
                              <span>{lang === 'bn' ? 'আবেদন শুরু করুন' : 'Continue'}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    data-testid="doc-step1-next"
                    onClick={handleProceedToStep2}
                    disabled={!selectedService}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#15803D] text-white text-sm font-bold hover:bg-[#14532D] disabled:opacity-50 transition whitespace-nowrap shrink-0"
                  >
                    <span>
                      {lang === 'bn'
                        ? 'ধাপ ২: আবেদনকারীর তথ্য দিন'
                        : 'Step 2: Enter Applicant Details'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Applicant Details */}
            {step === 2 && selectedService && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F0FDF4] border border-emerald-200 px-4 py-3">
                  <div>
                    <div className="text-[11px] font-semibold text-emerald-700 uppercase">
                      {lang === 'bn' ? 'নির্বাচিত সার্ভিস' : 'Selected Service'}
                    </div>
                    <div className="font-extrabold text-[#14532D]">
                      {lang === 'bn' ? selectedService.nameBn : selectedService.nameEn}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono tabular-nums font-extrabold text-[#15803D]">
                      {formatINR(selectedService.fee)}
                    </div>
                    <div className="text-xs text-emerald-700">
                      {lang === 'bn' ? selectedService.processingTimeBn : selectedService.processingTimeEn}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                      {lang === 'bn' ? 'আবেদনকারীর পুরো নাম *' : 'Applicant Full Name *'}
                    </label>
                    <input
                      type="text"
                      data-testid="doc-input-name"
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: সুমন দাস' : 'e.g. Suman Das'}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#15803D]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                      {lang === 'bn' ? 'পিতা / মাতার নাম *' : "Father's / Mother's Name *"}
                    </label>
                    <input
                      type="text"
                      data-testid="doc-input-parent"
                      value={parentName}
                      onChange={(e) => setParentName(e.target.value)}
                      placeholder={lang === 'bn' ? 'যেমন: তপন দাস' : 'e.g. Tapan Das'}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#15803D]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                      {lang === 'bn' ? 'জন্ম তারিখ *' : 'Date of Birth *'}
                    </label>
                    <input
                      type="date"
                      data-testid="doc-input-dob"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#15803D]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                      {lang === 'bn' ? 'মোবাইল নম্বর (১০ সংখ্যা) *' : 'Mobile Number (10 digits) *'}
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      data-testid="doc-input-mobile"
                      value={mobile}
                      onChange={(e) => handleMobileChange(e.target.value)}
                      placeholder="9832XXXXXX"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm font-mono tabular-nums focus:outline-none focus:border-[#15803D]"
                    />
                  </div>

                  {/* Mobile 6-Digit OTP Verification Panel */}
                  <div
                    data-testid="doc-mobile-otp-card"
                    className={`sm:col-span-2 rounded-xl border p-4 space-y-3 transition ${
                      isMobileVerified
                        ? 'border-emerald-300 bg-[#F0FDF4]'
                        : 'border-emerald-200 bg-gray-50/80'
                    }`}
                  >
                    <div id="doc-phone-recaptcha" className="hidden" />
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isMobileVerified
                              ? 'bg-[#15803D] text-white'
                              : 'bg-emerald-100 text-[#14532D]'
                          }`}
                        >
                          {isMobileVerified ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <Lock className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-extrabold text-[#14532D]">
                            {lang === 'bn'
                              ? 'মোবাইল নম্বর ৬-সংখ্যার OTP ভেরিফিকেশন (বাধ্যতামূলক)'
                              : 'Mobile 6-Digit OTP Verification (Required)'}
                          </div>
                          <p className="text-[11px] text-gray-600 mt-0.5">
                            {isMobileVerified
                              ? lang === 'bn'
                                ? `${maskMobileNumber(cleanMobile)} সফলভাবে যাচাই হয়েছে। এখন আপনি আবেদন জমা দিতে পারবেন।`
                                : `${maskMobileNumber(cleanMobile)} verified successfully. Ready for PAN, Aadhaar, Voter ID & Ration Card apply.`
                              : lang === 'bn'
                              ? 'আধার, প্যান, ভোটার আইডি, রেশন কার্ড বা যেকোনো আবেদন জমা দেওয়ার আগে আপনার মোবাইল নম্বর OTP দিয়ে ভেরিফাই করুন।'
                              : 'Verify your 10-digit mobile number with a 6-digit OTP before submitting Aadhaar, PAN, Voter ID, or Ration Card applications.'}
                          </p>
                        </div>
                      </div>

                      {isMobileVerified ? (
                        <span
                          data-testid="doc-mobile-verified-badge"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-extrabold whitespace-nowrap shrink-0 self-start sm:self-center"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'মোবাইল ভেরিফায়েড ✓' : 'Mobile Verified ✓'}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          data-testid="doc-send-otp-btn"
                          disabled={cleanMobile.length !== 10 || otpSending || resendTimer > 0}
                          onClick={handleSendMobileOtp}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#15803D] text-white text-xs font-bold hover:bg-[#14532D] disabled:opacity-50 transition whitespace-nowrap shrink-0 self-start sm:self-center"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>
                            {otpSending
                              ? lang === 'bn'
                                ? 'OTP পাঠানো হচ্ছে...'
                                : 'Sending OTP...'
                              : resendTimer > 0
                              ? lang === 'bn'
                                ? `${resendTimer} সেকেন্ডে আবার পাঠান`
                                : `Resend OTP in ${resendTimer}s`
                              : otpSentTo === cleanMobile
                              ? lang === 'bn'
                                ? 'আবার OTP পাঠান'
                                : 'Resend 6-Digit OTP'
                              : lang === 'bn'
                              ? '৬ সংখ্যার OTP পাঠান'
                              : 'Send 6-Digit OTP'}
                          </span>
                        </button>
                      )}
                    </div>

                    {!isMobileVerified && otpSentTo === cleanMobile && (
                      <div className="space-y-2.5 pt-2 border-t border-emerald-200/70">
                        {fallbackOtpCode ? (
                          <div className="rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="space-y-0.5">
                              <div className="text-[11px] font-semibold text-gray-600">
                                {lang === 'bn'
                                  ? 'তাৎক্ষণিক ভেরিফিকেশন OTP কোড (অফলাইন / ডেমো সাপোর্ট):'
                                  : 'Instant Verification OTP Code (Built-in / Offline Ready):'}
                              </div>
                              <div className="flex items-center gap-2">
                                <span
                                  data-testid="doc-instant-otp-code"
                                  className="font-mono tabular-nums text-base font-extrabold tracking-widest text-[#14532D] bg-[#F0FDF4] px-2.5 py-0.5 rounded-md border border-emerald-200"
                                >
                                  {fallbackOtpCode}
                                </span>
                                <span className="text-[11px] text-gray-500 font-mono">
                                  {maskMobileNumber(cleanMobile)}
                                </span>
                              </div>
                            </div>
                            <a
                              href={buildVerificationOtpWhatsAppUrl(cleanMobile, fallbackOtpCode, lang)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-[#F0FDF4] text-[#15803D] text-[11px] font-bold hover:bg-emerald-100 whitespace-nowrap shrink-0"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>{lang === 'bn' ? 'WhatsApp-এ OTP' : 'WhatsApp OTP'}</span>
                            </a>
                          </div>
                        ) : (
                          <div className="text-xs font-medium text-[#14532D]">
                            {lang === 'bn'
                              ? `Firebase SMS OTP পাঠানো হয়েছে (+91 ${cleanMobile})। নিচে ৬ সংখ্যার কোড লিখুন।`
                              : `Firebase Phone Auth SMS OTP sent to +91 ${cleanMobile}. Enter the 6-digit code below.`}
                          </div>
                        )}

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            data-testid="doc-otp-input"
                            value={otpInput}
                            onChange={(e) => {
                              setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                              setOtpError(null);
                            }}
                            placeholder={lang === 'bn' ? '৬ সংখ্যার OTP লিখুন' : 'Enter 6-digit OTP'}
                            className="flex-1 px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white text-sm font-mono tabular-nums tracking-widest focus:outline-none focus:border-[#15803D]"
                          />
                          <button
                            type="button"
                            data-testid="doc-verify-otp-btn"
                            disabled={otpVerifying || otpInput.length !== 6}
                            onClick={handleVerifyMobileOtp}
                            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#14532D] text-white text-xs font-extrabold hover:bg-[#15803D] disabled:opacity-50 transition whitespace-nowrap shrink-0"
                          >
                            <ShieldCheck className="w-4 h-4" />
                            <span>
                              {otpVerifying
                                ? lang === 'bn'
                                  ? 'যাচাই হচ্ছে...'
                                  : 'Verifying...'
                                : lang === 'bn'
                                ? 'OTP যাচাই করুন'
                                : 'Verify OTP'}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}

                    {otpError && (
                      <div className="text-xs font-semibold text-red-700 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{otpError}</span>
                      </div>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                      {lang === 'bn' ? 'গ্রাম / সম্পূর্ণ ঠিকানা *' : 'Village / Full Address *'}
                    </label>
                    <input
                      type="text"
                      data-testid="doc-input-address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder={DEFAULT_DOCUMENT_ADDRESS}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#15803D]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                      {lang === 'bn' ? 'অতিরিক্ত নোট (ঐচ্ছিক)' : 'Additional Notes (Optional)'}
                    </label>
                    <textarea
                      rows={2}
                      data-testid="doc-input-notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? 'কোনো সংশোধন বা বিশেষ নির্দেশনা থাকলে লিখুন...'
                          : 'Correction details, preferred card type, or special instructions...'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#15803D]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition whitespace-nowrap shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'পেছনে যান' : 'Back'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="doc-step2-next"
                    onClick={handleProceedToStep3}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#15803D] text-white text-sm font-bold hover:bg-[#14532D] transition whitespace-nowrap shrink-0"
                  >
                    <span>
                      {lang === 'bn' ? 'ধাপ ৩: ডকুমেন্ট আপলোড' : 'Step 3: Upload Documents'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Upload Required Documents */}
            {step === 3 && selectedService && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-extrabold text-gray-900">
                    {lang === 'bn'
                      ? '৩. প্রয়োজনীয় ডকুমেন্ট আপলোড করুন'
                      : '3. Upload Required Documents'}
                  </h2>
                  <p className="text-xs text-gray-600 mt-0.5">
                    {lang === 'bn'
                      ? 'ছবি বা PDF ফাইল আপলোড করুন অথবা সরাসরি WhatsApp (8001700176)-এ পাঠান।'
                      : 'Upload clear photos or PDFs below, or use 1-tap WhatsApp fallback to send proofs directly.'}
                  </p>
                </div>

                {/* Required Checklist Reference */}
                <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-4">
                  <div className="text-xs font-bold text-[#14532D] mb-2">
                    {lang === 'bn'
                      ? `${selectedService.nameBn}-এর জন্য প্রয়োজনীয় কাগজপত্র:`
                      : `Checklist for ${selectedService.nameEn}:`}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                    {(lang === 'bn'
                      ? selectedService.requiredDocsBn
                      : selectedService.requiredDocsEn
                    ).map((item, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 text-xs text-emerald-900 font-medium"
                      >
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        {item}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Upload Controls */}
                <div className="rounded-2xl border border-dashed border-emerald-300 bg-gray-50/70 p-4 sm:p-5 space-y-4">
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-gray-700">
                      {lang === 'bn' ? 'ডকুমেন্টের ধরন বেছে নিন:' : 'Document Label:'}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {DOC_LABEL_PRESETS.map((preset) => (
                        <button
                          key={preset.en}
                          type="button"
                          onClick={() => setDocLabel(preset.en)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition whitespace-nowrap shrink-0 ${
                            docLabel === preset.en
                              ? 'bg-[#15803D] text-white border-[#15803D]'
                              : 'bg-white text-gray-700 border-gray-200 hover:border-emerald-300'
                          }`}
                        >
                          {lang === 'bn' ? preset.bn : preset.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <input
                      ref={fileInputRef}
                      data-testid="doc-file-input"
                      type="file"
                      accept="image/*,application/pdf,.txt"
                      multiple
                      onChange={handleFilesSelected}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingFile}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#15803D] text-white text-sm font-bold hover:bg-[#14532D] transition whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-4 h-4" />
                      <span>
                        {uploadingFile
                          ? lang === 'bn'
                            ? 'প্রসেসিং হচ্ছে...'
                            : 'Processing...'
                          : lang === 'bn'
                          ? 'ছবি / PDF ফাইল নির্বাচন করুন'
                          : 'Choose Photos / PDF Files'}
                      </span>
                    </button>

                    <a
                      href={whatsappSendDocsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="doc-whatsapp-fallback"
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border-2 border-[#15803D] bg-white text-[#14532D] text-sm font-bold hover:bg-[#F0FDF4] transition whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-4 h-4 text-[#15803D]" />
                      <span>
                        {lang === 'bn'
                          ? 'WhatsApp-এ ডকুমেন্ট পাঠান (8001700176)'
                          : 'Send Documents via WhatsApp (8001700176)'}
                      </span>
                    </a>
                  </div>
                </div>

                {/* Attached Files Preview List */}
                {attachments.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-gray-700">
                      {lang === 'bn'
                        ? `আপলোড করা ডকুমেন্ট (${attachments.length}/10):`
                        : `Uploaded Documents (${attachments.length}/10):`}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {attachments.map((att) => {
                        const isImg = att.mimeType.startsWith('image/') && Boolean(att.dataUrl);
                        return (
                          <div
                            key={att.id}
                            className="flex items-center gap-3 p-2.5 rounded-xl border border-gray-200 bg-white"
                          >
                            {isImg ? (
                              <img
                                src={att.dataUrl}
                                alt={att.label}
                                className="w-12 h-12 rounded-lg object-cover border border-gray-200 shrink-0"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-lg bg-[#F0FDF4] text-[#15803D] flex items-center justify-center shrink-0">
                                {att.mimeType.includes('pdf') ? (
                                  <FileText className="w-5 h-5" />
                                ) : (
                                  <ImageIcon className="w-5 h-5" />
                                )}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-gray-900 truncate">
                                {att.label}
                              </div>
                              <div className="text-[11px] text-gray-500 truncate">
                                {att.fileName} · {formatFileSize(att.sizeBytes)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveAttachment(att.id)}
                              aria-label="Remove attachment"
                              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition whitespace-nowrap shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'পেছনে যান' : 'Back'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="doc-step3-next"
                    onClick={() => {
                      setFormError(null);
                      setStep(4);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#15803D] text-white text-sm font-bold hover:bg-[#14532D] transition whitespace-nowrap shrink-0"
                  >
                    <span>
                      {lang === 'bn' ? 'ধাপ ৪: পেমেন্ট ও জমা' : 'Step 4: Payment & Submit'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Payment & Submit */}
            {step === 4 && selectedService && (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <h2 className="text-lg font-extrabold text-gray-900">
                    {lang === 'bn' ? '৪. ফি পেমেন্ট ও আবেদন জমা' : '4. Fee Payment & Submit'}
                  </h2>
                  <p className="text-xs text-gray-600 mt-0.5">
                    {lang === 'bn'
                      ? 'এখনই UPI-এ পেমেন্ট করুন অথবা দোকানে এসে নগদ/UPI-এ পরিশোধ করুন।'
                      : 'Pay online via Dynamic UPI QR now or choose Pay at Shop (Cash / UPI).'}
                  </p>
                </div>

                {/* Application Summary Strip */}
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-gray-500">{lang === 'bn' ? 'ডকুমেন্ট' : 'Document'}</div>
                    <div className="font-bold text-gray-900 text-sm mt-0.5">
                      {lang === 'bn' ? selectedService.nameBn : selectedService.nameEn}
                    </div>
                  </div>
                  <div>
                    <div className="text-gray-500">{lang === 'bn' ? 'আবেদনকারী' : 'Applicant'}</div>
                    <div className="font-bold text-gray-900 text-sm mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>{applicantName} · {cleanMobile || mobile}</span>
                      {isMobileVerified && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F0FDF4] border border-emerald-200 text-[11px] font-bold text-[#15803D]">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{lang === 'bn' ? 'ভেরিফায়েড ✓' : 'Mobile Verified ✓'}</span>
                        </span>
                      )}
                    </div>
                    <div className="text-gray-500">
                      {attachments.length}{' '}
                      {lang === 'bn' ? 'টি ডকুমেন্ট যুক্ত' : 'proof file(s) attached'}
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <div className="text-gray-500">{lang === 'bn' ? 'সার্ভিস ফি' : 'Service Fee'}</div>
                    <div className="font-mono tabular-nums text-xl font-extrabold text-[#15803D]">
                      {formatINR(selectedService.fee)}
                    </div>
                  </div>
                </div>

                {/* Payment Option Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    data-testid="doc-pay-upi"
                    onClick={() => setPaymentOption('UPI_PREPAID')}
                    className={`p-4 rounded-xl border-2 text-left transition ${
                      paymentOption === 'UPI_PREPAID'
                        ? 'border-[#15803D] bg-[#F0FDF4]'
                        : 'border-gray-200 bg-white hover:border-emerald-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-sm text-[#14532D]">
                        {lang === 'bn' ? 'UPI প্রিপেইড (QR স্ক্যান)' : 'UPI Prepaid (Instant QR)'}
                      </span>
                      <ShieldCheck
                        className={`w-5 h-5 ${
                          paymentOption === 'UPI_PREPAID' ? 'text-[#15803D]' : 'text-gray-300'
                        }`}
                      />
                    </div>
                    <p className="text-xs text-gray-600 mt-1">
                      {lang === 'bn'
                        ? 'এখনই UPI QR স্ক্যান করে পেমেন্ট করুন এবং ১২ সংখ্যার UTR দিন।'
                        : 'Pay via UPI QR (s7152854891@slc) now and enter 12-digit UTR.'}
                    </p>
                  </button>

                  <button
                    type="button"
                    data-testid="doc-pay-shop"
                    onClick={() => setPaymentOption('PAY_AT_SHOP')}
                    className={`p-4 rounded-xl border-2 text-left transition ${
                      paymentOption === 'PAY_AT_SHOP'
                        ? 'border-[#15803D] bg-[#F0FDF4]'
                        : 'border-gray-200 bg-white hover:border-emerald-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-sm text-[#14532D]">
                        {lang === 'bn' ? 'দোকানে পেমেন্ট (Cash / UPI)' : 'Pay at Shop (Cash / UPI)'}
                      </span>
                      <Wallet
                        className={`w-5 h-5 ${
                          paymentOption === 'PAY_AT_SHOP' ? 'text-[#15803D]' : 'text-gray-300'
                        }`}
                      />
                    </div>
                    <p className="text-xs text-gray-600 mt-1">
                      {lang === 'bn'
                        ? 'এখনই আবেদন জমা দিন এবং দোকানে এসে নগদ বা UPI-এ ফি দিন।'
                        : 'Submit application now and pay fee in Cash or UPI at the store.'}
                    </p>
                  </button>
                </div>

                {paymentOption === 'UPI_PREPAID' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                    <UpiQrCard
                      amount={selectedService.fee}
                      billNo={`DOC-${selectedService.id.slice(-4).toUpperCase()}`}
                      lang={lang}
                      compact
                    />
                    <div className="rounded-xl border border-emerald-200 bg-[#F0FDF4]/60 p-4 space-y-3">
                      <label className="block text-xs font-bold text-[#14532D]">
                        {lang === 'bn'
                          ? '১২ সংখ্যার UPI UTR / ট্রানজ্যাকশন আইডি *'
                          : '12-Digit UPI UTR / Transaction ID *'}
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        data-testid="doc-input-utr"
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(e.target.value.replace(/\D/g, '').slice(0, 12))}
                        placeholder="e.g. 428911223344"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-white text-sm font-mono tabular-nums tracking-wider focus:outline-none focus:border-[#15803D]"
                      />
                      <p className="text-xs text-gray-600">
                        {lang === 'bn'
                          ? 'PhonePe / GPay / Paytm পেমেন্ট সফল হওয়ার পর ১২ সংখ্যার UTR নম্বর এখানে লিখুন। দোকানদার দ্রুত ভেরিফাই করে আবেদন প্রসেস করবেন।'
                          : 'Copy the 12-digit UTR / Ref number from your UPI app after payment so the owner can verify immediately.'}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition whitespace-nowrap shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'পেছনে যান' : 'Back'}</span>
                  </button>
                  <button
                    type="submit"
                    data-testid="doc-submit-btn"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#15803D] text-white text-sm font-extrabold hover:bg-[#14532D] disabled:opacity-50 transition whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {submitting
                        ? lang === 'bn'
                          ? 'জমা হচ্ছে...'
                          : 'Submitting...'
                        : lang === 'bn'
                        ? 'আবেদন জমা দিন ও রসিদ নিন'
                        : 'Submit Application & Get Slip'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Quick Application Tracker Section */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-gray-900">
              {lang === 'bn' ? 'আবেদনের বর্তমান অবস্থা ট্র্যাক করুন' : 'Track Your Document Application'}
            </h2>
            <p className="text-xs text-gray-600">
              {lang === 'bn'
                ? 'আবেদন আইডি (যেমন DOC-2026-001) বা মোবাইল নম্বর দিয়ে খুঁজুন।'
                : 'Search by Application ID (e.g. DOC-2026-001) or Mobile Number.'}
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={trackQuery}
              onChange={(e) => setTrackQuery(e.target.value)}
              placeholder={lang === 'bn' ? 'DOC-2026-001 বা মোবাইল...' : 'DOC-2026-001 or mobile...'}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:border-[#15803D]"
            />
          </div>
        </div>

        {trackedApplications.length === 0 ? (
          <div className="rounded-xl bg-gray-50 border border-gray-100 p-6 text-center text-sm text-gray-500">
            {lang === 'bn'
              ? 'কোনো ডকুমেন্ট আবেদন পাওয়া যায়নি। উপরে নতুন আবেদন করুন বা সঠিক আইডি দিয়ে খুঁজুন।'
              : 'No document applications found yet. Submit an application above or search with your Application ID.'}
          </div>
        ) : (
          <div className="space-y-3">
            {trackedApplications.slice(0, 5).map((app) => {
              const stepIdx = getDocumentProgressStepIndex(app.status);
              return (
                <div
                  key={app.id}
                  className="rounded-xl border border-gray-200 p-4 space-y-3 bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono tabular-nums font-extrabold text-sm text-[#14532D]">
                          {app.applicationCode}
                        </span>
                        <span className="text-gray-300">·</span>
                        <span className="font-bold text-sm text-gray-900">
                          {lang === 'bn' ? app.serviceNameBn : app.serviceNameEn}
                        </span>
                        {app.mobileVerified && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F0FDF4] border border-emerald-200 text-[10px] font-bold text-[#15803D]">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{lang === 'bn' ? 'মোবাইল ভেরিফায়েড ✓' : 'Mobile Verified ✓'}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {app.applicantName} · {formatINR(app.fee)} ·{' '}
                        <span
                          className={
                            app.paymentStatus === 'Paid'
                              ? 'text-[#15803D] font-semibold'
                              : 'text-amber-700 font-semibold'
                          }
                        >
                          {app.paymentStatus === 'Paid'
                            ? lang === 'bn'
                              ? 'পেমেন্ট সম্পন্ন'
                              : 'Paid'
                            : lang === 'bn'
                            ? 'পেমেন্ট বাকি'
                            : 'Payment Pending'}
                        </span>
                        {app.govtRefNumber && (
                          <>
                            {' '}
                            · <span className="font-mono">Ref: {app.govtRefNumber}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {app.finalDocument && (
                        <button
                          type="button"
                          onClick={() => handleDownloadFinalDoc(app)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-bold hover:bg-[#14532D] transition whitespace-nowrap shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'bn' ? 'ডকুমেন্ট / রসিদ ডাউনলোড' : 'Download Document / Slip'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => downloadAcknowledgementReceipt(app, lang)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 whitespace-nowrap shrink-0"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'রসিদ' : 'Slip'}</span>
                      </button>
                    </div>
                  </div>

                  {/* 5-Step Progress Bar */}
                  <div className="grid grid-cols-5 gap-1.5 pt-1">
                    {DOCUMENT_PROGRESS_STAGES.map((stage, idx) => {
                      const active = app.status !== 'Action Needed' && idx <= stepIdx;
                      const label = STATUS_LABELS[stage];
                      return (
                        <div key={stage} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full ${
                              app.status === 'Action Needed' && idx === 0
                                ? 'bg-amber-500'
                                : app.status === 'Waiting for Customer OTP' && idx === 2
                                ? 'bg-orange-500'
                                : active
                                ? 'bg-[#15803D]'
                                : 'bg-gray-200'
                            }`}
                          />
                          <div
                            className={`text-[10px] leading-tight font-semibold ${
                              active ? 'text-[#14532D]' : 'text-gray-400'
                            }`}
                          >
                            {lang === 'bn' ? label.bn : label.en}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Live OTP Coordination Box when Store Owner requests Live OTP */}
                  {app.status === 'Waiting for Customer OTP' && (
                    <div
                      data-testid={`tracker-live-otp-box-${app.applicationCode}`}
                      className="rounded-xl border-2 border-amber-300 bg-amber-50/80 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start gap-2">
                        <KeyRound className="w-4 h-4 text-amber-800 mt-0.5 shrink-0" />
                        <div className="space-y-0.5">
                          <div className="text-xs font-extrabold text-amber-950">
                            {lang === 'bn'
                              ? '🔐 লাইভ OTP অনুরোধ — সরকারি পোর্টাল ফর্ম পূরণ চলছে'
                              : '🔐 Live OTP Requested — Portal Form Fill-Up In Progress'}
                          </div>
                          {app.liveOtpPurpose && (
                            <div className="text-[11px] font-semibold text-amber-900">
                              {app.liveOtpPurpose}
                            </div>
                          )}
                          <p className="text-[11px] text-amber-900/90">
                            {lang === 'bn'
                              ? 'শুধুমাত্র শাহজাহান মিনি সুপার স্টোর আপনার আবেদন প্রসেস করার সময়ই OTP শেয়ার করুন।'
                              : 'Share OTP only when your application is being processed by Shajahan Mini Super Store.'}
                          </p>
                        </div>
                      </div>

                      {app.liveOtpStatus === 'Submitted' ? (
                        <div className="rounded-lg bg-[#F0FDF4] border border-emerald-200 px-3 py-2 text-xs font-semibold text-[#14532D] flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
                          <span>
                            {lang === 'bn'
                              ? 'অস্থায়ী OTP দোকানে পাঠানো হয়েছে — ব্যবহারের সাথে সাথে মুছে ফেলা হবে।'
                              : 'Temporary OTP shared with Store Owner — it will be permanently cleared as soon as used.'}
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={8}
                            value={liveOtpDrafts[app.id] || ''}
                            onChange={(e) =>
                              setLiveOtpDrafts((prev) => ({
                                ...prev,
                                [app.id]: e.target.value.replace(/\D/g, '').slice(0, 8),
                              }))
                            }
                            placeholder={lang === 'bn' ? 'আপনার মোবাইলে আসা OTP লিখুন' : 'Enter temporary OTP from SMS'}
                            className="flex-1 px-3 py-2 rounded-lg border border-amber-300 bg-white text-sm font-mono tabular-nums tracking-widest focus:outline-none focus:border-[#15803D]"
                          />
                          <button
                            type="button"
                            disabled={submittingLiveOtpId === app.id}
                            onClick={() => handleTrackerLiveOtpSubmit(app.id)}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#15803D] text-white text-xs font-bold hover:bg-[#14532D] disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>
                              {submittingLiveOtpId === app.id
                                ? lang === 'bn'
                                  ? 'পাঠানো হচ্ছে...'
                                  : 'Sending...'
                                : lang === 'bn'
                                ? 'দোকানে OTP পাঠান'
                                : 'Submit Live OTP'}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Owner Missing-Document Note & Re-upload */}
                  {(app.status === 'Action Needed' || app.ownerNote) && (
                    <div
                      className={`rounded-xl p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                        app.status === 'Action Needed'
                          ? 'bg-amber-50 border border-amber-200 text-amber-900'
                          : 'bg-[#F0FDF4] border border-emerald-200 text-[#14532D]'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                        <div>
                          <span className="font-bold">
                            {app.status === 'Action Needed'
                              ? lang === 'bn'
                                ? 'অ্যাকশন প্রয়োজন: '
                                : 'Action Needed: '
                              : lang === 'bn'
                              ? 'দোকানদারের বার্তা: '
                              : 'Owner Note: '}
                          </span>
                          <span>{app.ownerNote || (lang === 'bn' ? 'পরিষ্কার ডকুমেন্ট পুনরায় আপলোড করুন।' : 'Please re-upload clearer documents.')}</span>
                        </div>
                      </div>
                      {app.status === 'Action Needed' && (
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold cursor-pointer hover:bg-amber-700 transition whitespace-nowrap shrink-0">
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {reuploadingAppId === app.id
                              ? lang === 'bn'
                                ? 'আপলোড হচ্ছে...'
                                : 'Uploading...'
                              : lang === 'bn'
                              ? 'ডকুমেন্ট পুনরায় আপলোড'
                              : 'Re-upload Document'}
                          </span>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            multiple
                            className="hidden"
                            onChange={(e) => handleQuickReupload(app.id, e.target.files)}
                          />
                        </label>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
