import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  FileText,
  KeyRound,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  DocumentApplication,
  DocumentApplicationStatus,
  DocumentAttachment,
  DocumentPaymentMode,
  DocumentPaymentStatus,
  DocumentService,
  DocumentServiceCategory,
} from '../../types/store';
import { formatINR } from '../../utils/storeLogic';
import {
  buildDocumentStatusWhatsAppUrl,
  buildLiveOtpRequestWhatsAppUrl,
  computeDocumentApplyMetrics,
  sortDocumentApplicationsQueue,
} from '../../utils/documentApplyLogic';
import {
  downloadDocumentAttachment,
  fileToDocumentAttachment,
  formatFileSize,
  resolveAttachmentDataUrl,
} from '../../utils/documentFileHelper';

const STATUS_FILTERS: { id: 'All' | DocumentApplicationStatus; en: string; bn: string }[] = [
  { id: 'All', en: 'All', bn: 'সব' },
  { id: 'Waiting for Customer OTP', en: 'Waiting OTP', bn: 'OTP অপেক্ষায়' },
  { id: 'Submitted', en: 'New', bn: 'নতুন' },
  { id: 'Action Needed', en: 'Action Needed', bn: 'অ্যাকশন প্রয়োজন' },
  { id: 'Docs Verified', en: 'Docs Verified', bn: 'যাচাইকৃত' },
  { id: 'Applied Online', en: 'Applied', bn: 'আবেদন করা' },
  { id: 'Ready for Pickup', en: 'Ready', bn: 'তৈরি' },
  { id: 'Completed', en: 'Completed', bn: 'সম্পন্ন' },
];

const ALL_STATUSES: DocumentApplicationStatus[] = [
  'Submitted',
  'Docs Verified',
  'Waiting for Customer OTP',
  'Applied Online',
  'Ready for Pickup',
  'Completed',
  'Action Needed',
];

const CATEGORY_OPTIONS: { id: DocumentServiceCategory; en: string; bn: string }[] = [
  { id: 'identity', en: 'Identity (PAN/Voter/Aadhaar)', bn: 'পরিচয়পত্র (প্যান/ভোটার/আধার)' },
  { id: 'certificate', en: 'Certificates (Caste/Income)', bn: 'সার্টিফিকেট (কাস্ট/ইনকাম)' },
  { id: 'welfare', en: 'Welfare (Ration Card)', bn: 'রেশন ও সরকারি প্রকল্প' },
  { id: 'travel_license', en: 'Passport & Driving License', bn: 'পাসপোর্ট ও ড্রাইভিং লাইসেন্স' },
  { id: 'education_business', en: 'Trade License & Forms', bn: 'ট্রেড লাইসেন্স ও ফর্ম' },
];

export const DocumentApplyAdminPanel: React.FC = () => {
  const {
    lang,
    documentServices,
    documentApplications,
    saveDocumentService,
    deleteDocumentService,
    toggleDocumentServiceEnabled,
    updateDocumentApplication,
    requestDocumentLiveOtp,
    clearDocumentLiveOtp,
    loadDocumentFileBlob,
    notify,
  } = useStore();

  const [subTab, setSubTab] = useState<'queue' | 'services'>('queue');
  const [statusFilter, setStatusFilter] = useState<'All' | DocumentApplicationStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedOtpAppId, setCopiedOtpAppId] = useState<string | null>(null);
  const [draftOtpPurpose, setDraftOtpPurpose] = useState('');

  // Drawer state
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const selectedApp = useMemo(
    () => documentApplications.find((a) => a.id === selectedAppId) || null,
    [documentApplications, selectedAppId]
  );

  const [draftStatus, setDraftStatus] = useState<DocumentApplicationStatus>('Submitted');
  const [draftPaymentStatus, setDraftPaymentStatus] = useState<DocumentPaymentStatus>('Pending');
  const [draftPaymentMode, setDraftPaymentMode] = useState<DocumentPaymentMode>('CASH');
  const [draftGovtRef, setDraftGovtRef] = useState('');
  const [draftOwnerNote, setDraftOwnerNote] = useState('');
  const [draftFinalDoc, setDraftFinalDoc] = useState<DocumentAttachment | null | undefined>(
    undefined
  );
  const [savingDrawer, setSavingDrawer] = useState(false);

  // Preview state for uploaded attachments
  const [previewModal, setPreviewModal] = useState<{
    label: string;
    fileName: string;
    mimeType: string;
    dataUrl: string;
  } | null>(null);

  // Service Editor state
  const [editingService, setEditingService] = useState<DocumentService | null>(null);
  const [svcNameEn, setSvcNameEn] = useState('');
  const [svcNameBn, setSvcNameBn] = useState('');
  const [svcSubtitleEn, setSvcSubtitleEn] = useState('');
  const [svcSubtitleBn, setSvcSubtitleBn] = useState('');
  const [svcCategory, setSvcCategory] = useState<DocumentServiceCategory>('identity');
  const [svcFee, setSvcFee] = useState('150');
  const [svcTimeEn, setSvcTimeEn] = useState('7–15 Days');
  const [svcTimeBn, setSvcTimeBn] = useState('৭–১৫ দিন');
  const [svcDocsEnText, setSvcDocsEnText] = useState('');
  const [svcDocsBnText, setSvcDocsBnText] = useState('');

  useEffect(() => {
    if (!selectedApp) return;
    setDraftStatus(selectedApp.status);
    setDraftPaymentStatus(selectedApp.paymentStatus);
    setDraftPaymentMode(selectedApp.paymentMode);
    setDraftGovtRef(selectedApp.govtRefNumber || '');
    setDraftOwnerNote(selectedApp.ownerNote || '');
    setDraftFinalDoc(selectedApp.finalDocument || null);
    setDraftOtpPurpose(
      selectedApp.liveOtpPurpose || `${selectedApp.serviceNameEn} Portal Verification`
    );
  }, [selectedApp]);

  const handleCopyLiveOtp = (appId: string, otpCode: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(otpCode).catch(() => {});
    }
    setCopiedOtpAppId(appId);
    notify(
      lang === 'bn' ? `লাইভ OTP কপি হয়েছে: ${otpCode}` : `Live OTP copied: ${otpCode}`,
      'success'
    );
    window.setTimeout(() => {
      setCopiedOtpAppId((prev) => (prev === appId ? null : prev));
    }, 2000);
  };

  const metrics = useMemo(
    () => computeDocumentApplyMetrics(documentApplications),
    [documentApplications]
  );

  const filteredQueue = useMemo(() => {
    const sorted = sortDocumentApplicationsQueue(documentApplications);
    const q = searchQuery.trim().toLowerCase();
    return sorted.filter((app) => {
      if (statusFilter !== 'All' && app.status !== statusFilter) return false;
      if (!q) return true;
      return (
        app.applicationCode.toLowerCase().includes(q) ||
        app.applicantName.toLowerCase().includes(q) ||
        app.mobile.includes(q) ||
        app.serviceNameEn.toLowerCase().includes(q) ||
        (app.govtRefNumber || '').toLowerCase().includes(q)
      );
    });
  }, [documentApplications, searchQuery, statusFilter]);

  const handleOpenPreview = async (att: DocumentAttachment) => {
    const dataUrl = await resolveAttachmentDataUrl(att, loadDocumentFileBlob);
    if (!dataUrl) {
      notify(
        lang === 'bn'
          ? 'প্রিভিউ ফাইল এই ডিভাইসে ক্যাশ করা নেই।'
          : 'Preview binary not cached locally on this device.',
        'warning'
      );
      return;
    }
    setPreviewModal({
      label: att.label,
      fileName: att.fileName,
      mimeType: att.mimeType,
      dataUrl,
    });
  };

  const handleDownloadAttachment = async (att: DocumentAttachment) => {
    const ok = await downloadDocumentAttachment(att, loadDocumentFileBlob);
    if (!ok) {
      notify(
        lang === 'bn' ? 'ফাইলটি পাওয়া যায়নি।' : 'File data is unavailable on this device.',
        'warning'
      );
    }
  };

  const handleFinalSlipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const att = await fileToDocumentAttachment(file, 'Official Slip / Final Document');
      setDraftFinalDoc(att);
      notify(
        lang === 'bn' ? 'ফাইনাল ডকুমেন্ট যুক্ত হয়েছে — সেভ করুন।' : 'Final document attached — click Save.',
        'success'
      );
    } catch {
      notify(lang === 'bn' ? 'ফাইল পড়া যায়নি।' : 'Failed to read file.', 'error');
    }
    e.target.value = '';
  };

  const handleSaveDrawer = async () => {
    if (!selectedApp) return;
    setSavingDrawer(true);
    try {
      await updateDocumentApplication(selectedApp.id, {
        status: draftStatus,
        paymentStatus: draftPaymentStatus,
        paymentMode: draftPaymentMode,
        govtRefNumber: draftGovtRef,
        ownerNote: draftOwnerNote,
        finalDocument: draftFinalDoc === undefined ? selectedApp.finalDocument : draftFinalDoc,
      });
    } finally {
      setSavingDrawer(false);
    }
  };

  const startNewService = () => {
    const fresh: DocumentService = {
      id: `doc-svc-${Date.now()}`,
      category: 'identity',
      nameEn: '',
      nameBn: '',
      subtitleEn: '',
      subtitleBn: '',
      fee: 150,
      processingTimeEn: '7–15 Days',
      processingTimeBn: '৭–১৫ দিন',
      requiredDocsEn: ['Aadhaar Card', 'Passport Photo'],
      requiredDocsBn: ['আধার কার্ড', 'পাসপোর্ট ছবি'],
      enabled: true,
      sortOrder: documentServices.length + 1,
      updatedAt: new Date().toISOString(),
    };
    setEditingService(fresh);
    setSvcNameEn('');
    setSvcNameBn('');
    setSvcSubtitleEn('');
    setSvcSubtitleBn('');
    setSvcCategory('identity');
    setSvcFee('150');
    setSvcTimeEn('7–15 Days');
    setSvcTimeBn('৭–১৫ দিন');
    setSvcDocsEnText('Aadhaar Card\nPassport Photo');
    setSvcDocsBnText('আধার কার্ড\nপাসপোর্ট ছবি');
  };

  const startEditService = (svc: DocumentService) => {
    setEditingService(svc);
    setSvcNameEn(svc.nameEn);
    setSvcNameBn(svc.nameBn);
    setSvcSubtitleEn(svc.subtitleEn);
    setSvcSubtitleBn(svc.subtitleBn);
    setSvcCategory(svc.category);
    setSvcFee(String(svc.fee));
    setSvcTimeEn(svc.processingTimeEn);
    setSvcTimeBn(svc.processingTimeBn);
    setSvcDocsEnText(svc.requiredDocsEn.join('\n'));
    setSvcDocsBnText(svc.requiredDocsBn.join('\n'));
  };

  const handleSaveServiceForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    if (!svcNameEn.trim()) {
      notify(lang === 'bn' ? 'সার্ভিসের নাম (English) দিন।' : 'Service English name is required.', 'error');
      return;
    }
    const docsEn = svcDocsEnText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const docsBn = svcDocsBnText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    await saveDocumentService({
      ...editingService,
      category: svcCategory,
      nameEn: svcNameEn.trim(),
      nameBn: svcNameBn.trim() || svcNameEn.trim(),
      subtitleEn: svcSubtitleEn.trim(),
      subtitleBn: svcSubtitleBn.trim() || svcSubtitleEn.trim(),
      fee: Math.max(0, Number(svcFee) || 0),
      processingTimeEn: svcTimeEn.trim() || '7 Days',
      processingTimeBn: svcTimeBn.trim() || svcTimeEn.trim() || '৭ দিন',
      requiredDocsEn: docsEn.length > 0 ? docsEn : ['Aadhaar Card'],
      requiredDocsBn: docsBn.length > 0 ? docsBn : docsEn.length > 0 ? docsEn : ['আধার কার্ড'],
      updatedAt: new Date().toISOString(),
    });
    setEditingService(null);
  };

  const statusTone = (status: DocumentApplicationStatus): string => {
    switch (status) {
      case 'Submitted':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'Docs Verified':
        return 'bg-indigo-50 text-indigo-800 border-indigo-200';
      case 'Waiting for Customer OTP':
        return 'bg-orange-50 text-orange-800 border-orange-300';
      case 'Applied Online':
        return 'bg-purple-50 text-purple-800 border-purple-200';
      case 'Ready for Pickup':
        return 'bg-[#F0FDF4] text-[#15803D] border-emerald-200';
      case 'Completed':
        return 'bg-emerald-100 text-[#14532D] border-emerald-300';
      case 'Action Needed':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200';
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="text-xs font-semibold text-gray-500">
            {lang === 'bn' ? 'মোট আবেদন' : 'Total Applications'}
          </div>
          <div className="font-mono tabular-nums text-2xl font-extrabold text-gray-900 mt-1">
            {metrics.total}
          </div>
          <div className="text-[11px] text-gray-500 mt-0.5">
            {metrics.inProgressCount} {lang === 'bn' ? 'প্রক্রিয়াধীন' : 'in progress'}
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
          <div className="text-xs font-semibold text-amber-800">
            {lang === 'bn' ? 'নতুন · OTP অপেক্ষা · অ্যাকশন' : 'New · Live OTP · Action'}
          </div>
          <div className="font-mono tabular-nums text-2xl font-extrabold text-amber-900 mt-1">
            {metrics.submittedCount + metrics.actionNeededCount + metrics.waitingOtpCount}
          </div>
          <div className="text-[11px] text-amber-800 mt-0.5">
            {metrics.submittedCount} {lang === 'bn' ? 'নতুন' : 'new'} · {metrics.waitingOtpCount}{' '}
            {lang === 'bn' ? 'OTP' : 'OTP'}
            {metrics.otpSubmittedCount > 0
              ? ` (${metrics.otpSubmittedCount} ${lang === 'bn' ? 'প্রাপ্ত' : 'ready'})`
              : ''}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-[#F0FDF4]/60 p-4">
          <div className="text-xs font-semibold text-[#14532D]">
            {lang === 'bn' ? 'তৈরি ও সম্পন্ন' : 'Ready & Completed'}
          </div>
          <div className="font-mono tabular-nums text-2xl font-extrabold text-[#15803D] mt-1">
            {metrics.readyCount + metrics.completedCount}
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5">
            {metrics.readyCount} {lang === 'bn' ? 'তৈরি' : 'ready'} · {metrics.completedCount}{' '}
            {lang === 'bn' ? 'সম্পন্ন' : 'completed'}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-white p-4">
          <div className="text-xs font-semibold text-gray-500">
            {lang === 'bn' ? 'আদায়কৃত ডকুমেন্ট ফি' : 'Paid Document Fees'}
          </div>
          <div className="font-mono tabular-nums text-2xl font-extrabold text-[#15803D] mt-1">
            {formatINR(metrics.paidRevenue)}
          </div>
          <div className="text-[11px] text-gray-500 font-mono tabular-nums mt-0.5">
            Cash {formatINR(metrics.cashCollected)} · UPI {formatINR(metrics.upiCollected)}
          </div>
        </div>
      </div>

      {/* Sub-Tabs Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setSubTab('queue')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 ${
              subTab === 'queue'
                ? 'bg-[#15803D] text-white'
                : 'text-gray-700 hover:bg-gray-50'
            }`}
          >
            {lang === 'bn'
              ? `আবেদন তালিকা (${documentApplications.length})`
              : `Applications Queue (${documentApplications.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('services')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 ${
              subTab === 'services'
                ? 'bg-[#15803D] text-white'
                : 'text-gray-700 hover:bg-gray-50'
            }`}
          >
            {lang === 'bn'
              ? `ডকুমেন্ট সার্ভিস ম্যানেজ (${documentServices.length})`
              : `Manage Services (${documentServices.length})`}
          </button>
        </div>

        {subTab === 'services' && (
          <button
            type="button"
            onClick={startNewService}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#15803D] text-white text-xs font-bold hover:bg-[#14532D] transition whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'bn' ? 'নতুন ডকুমেন্ট সার্ভিস যোগ করুন' : 'Add Document Service'}</span>
          </button>
        )}
      </div>

      {/* SUB-TAB 1: LIVE APPLICATIONS QUEUE */}
      {subTab === 'queue' && (
        <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
          <div className="p-4 border-b border-gray-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 border ${
                    statusFilter === f.id
                      ? 'bg-[#15803D] text-white border-[#15803D]'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-emerald-300'
                  }`}
                >
                  {lang === 'bn' ? f.bn : f.en}
                </button>
              ))}
            </div>
            <div className="relative w-full md:w-64">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'আইডি, নাম বা ফোন...' : 'Search ID, name, phone...'}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200 focus:outline-none focus:border-[#15803D]"
              />
            </div>
          </div>

          {filteredQueue.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500">
              {lang === 'bn'
                ? 'এই ফিল্টারে কোনো ডকুমেন্ট আবেদন নেই।'
                : 'No document applications match this filter.'}
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredQueue.map((app) => (
                <div
                  key={app.id}
                  data-testid={`admin-doc-row-${app.applicationCode}`}
                  className="p-4 hover:bg-[#F0FDF4]/40 transition space-y-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono tabular-nums font-extrabold text-sm text-[#14532D]">
                          {app.applicationCode}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${statusTone(
                            app.status
                          )}`}
                        >
                          {app.status}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                            app.paymentStatus === 'Paid'
                              ? 'bg-emerald-100 text-[#14532D]'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {app.paymentStatus === 'Paid'
                            ? `Paid (${app.paymentMode})`
                            : app.paymentOption === 'UPI_PREPAID'
                            ? 'UPI Verify Needed'
                            : 'Pay at Shop'}
                        </span>
                        {app.mobileVerified && (
                          <span
                            data-testid={`admin-doc-mobile-verified-${app.applicationCode}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F0FDF4] border border-emerald-200 text-[11px] font-bold text-[#15803D]"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{lang === 'bn' ? 'মোবাইল ভেরিফায়েড ✓' : 'Mobile Verified ✓'}</span>
                          </span>
                        )}
                      </div>

                      <div className="text-sm font-bold text-gray-900">
                        {lang === 'bn' ? app.serviceNameBn : app.serviceNameEn}
                      </div>
                      <div className="text-xs text-gray-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-gray-800">{app.applicantName}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{app.mobile}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums font-bold text-[#15803D]">
                          {formatINR(app.fee)}
                        </span>
                        <span>·</span>
                        <span>
                          {app.attachments.length} {lang === 'bn' ? 'ফাইল' : 'proofs'}
                        </span>
                        {app.govtRefNumber && (
                          <>
                            <span>·</span>
                            <span className="font-mono text-gray-700">Ref: {app.govtRefNumber}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {app.status !== 'Completed' && (
                        <button
                          type="button"
                          data-testid={`admin-doc-request-otp-${app.applicationCode}`}
                          onClick={() => requestDocumentLiveOtp(app.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold hover:bg-amber-100 transition whitespace-nowrap shrink-0"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>
                            {app.status === 'Waiting for Customer OTP'
                              ? lang === 'bn'
                                ? 'পুনরায় OTP চান'
                                : 'Re-request OTP'
                              : lang === 'bn'
                              ? 'লাইভ OTP অনুরোধ'
                              : 'Request Live OTP'}
                          </span>
                        </button>
                      )}
                      {app.status === 'Waiting for Customer OTP' && (
                        <a
                          href={buildLiveOtpRequestWhatsAppUrl(app, lang)}
                          target="_blank"
                          rel="noopener noreferrer"
                          data-testid={`admin-doc-whatsapp-otp-${app.applicationCode}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition whitespace-nowrap shrink-0"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'bn' ? 'WhatsApp OTP অ্যালার্ট' : 'WhatsApp OTP Alert'}
                          </span>
                        </a>
                      )}
                      <a
                        href={buildDocumentStatusWhatsAppUrl(app, lang)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-white text-[#15803D] text-xs font-bold hover:bg-[#F0FDF4] transition whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        data-testid={`admin-doc-open-${app.applicationCode}`}
                        onClick={() => setSelectedAppId(app.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#15803D] text-white text-xs font-bold hover:bg-[#14532D] transition whitespace-nowrap shrink-0"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'বিস্তারিত ও আপডেট' : 'Manage'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Live Customer OTP Received Strip (1-tap Copy & Mark Used/Clear) */}
                  {app.liveOtpStatus === 'Submitted' && app.liveOtpCode && (
                    <div
                      data-testid={`admin-doc-otp-received-${app.applicationCode}`}
                      className="rounded-xl border-2 border-[#15803D] bg-[#F0FDF4] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-[#15803D] text-white flex items-center justify-center shrink-0">
                          <KeyRound className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-[11px] font-bold text-[#14532D] uppercase tracking-wide">
                            {lang === 'bn'
                              ? 'গ্রাহকের লাইভ OTP পাওয়া গেছে'
                              : 'Customer Live OTP Received'}
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              data-testid={`admin-doc-otp-value-${app.applicationCode}`}
                              className="font-mono tabular-nums text-lg font-extrabold tracking-widest text-[#14532D]"
                            >
                              {app.liveOtpCode}
                            </span>
                            <span className="text-[11px] text-emerald-700">
                              {lang === 'bn'
                                ? 'ব্যবহারের পর মুছে ফেলুন'
                                : 'Clear immediately after use'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-testid={`admin-doc-copy-otp-${app.applicationCode}`}
                          onClick={() => handleCopyLiveOtp(app.id, app.liveOtpCode!)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-[#14532D] text-xs font-bold hover:bg-emerald-50 whitespace-nowrap shrink-0"
                        >
                          {copiedOtpAppId === app.id ? (
                            <Check className="w-3.5 h-3.5 text-[#15803D]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-[#15803D]" />
                          )}
                          <span>
                            {copiedOtpAppId === app.id
                              ? lang === 'bn'
                                ? 'কপি হয়েছে ✓'
                                : 'Copied ✓'
                              : lang === 'bn'
                              ? 'OTP কপি করুন'
                              : 'Copy OTP'}
                          </span>
                        </button>
                        <button
                          type="button"
                          data-testid={`admin-doc-clear-otp-${app.applicationCode}`}
                          onClick={() => clearDocumentLiveOtp(app.id, 'Applied Online')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-bold hover:bg-[#14532D] whitespace-nowrap shrink-0"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'bn'
                              ? 'OTP ব্যবহৃত ও মুছে ফেলুন'
                              : 'Mark OTP Used & Clear'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: MANAGE DOCUMENT SERVICES */}
      {subTab === 'services' && (
        <div className="space-y-4">
          {editingService && (
            <form
              onSubmit={handleSaveServiceForm}
              className="rounded-2xl border-2 border-[#15803D] bg-white p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h3 className="font-extrabold text-[#14532D]">
                  {lang === 'bn' ? 'ডকুমেন্ট সার্ভিস এডিটর' : 'Document Service Editor'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingService(null)}
                  className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Name (English) *</label>
                  <input
                    type="text"
                    value={svcNameEn}
                    onChange={(e) => setSvcNameEn(e.target.value)}
                    placeholder="PAN Card (New / Correction)"
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#15803D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Name (বাংলা)</label>
                  <input
                    type="text"
                    value={svcNameBn}
                    onChange={(e) => setSvcNameBn(e.target.value)}
                    placeholder="প্যান কার্ড (নতুন / সংশোধন)"
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#15803D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Category</label>
                  <select
                    value={svcCategory}
                    onChange={(e) => setSvcCategory(e.target.value as DocumentServiceCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm bg-white focus:outline-none focus:border-[#15803D]"
                  >
                    {CATEGORY_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {lang === 'bn' ? c.bn : c.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Fee (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    value={svcFee}
                    onChange={(e) => setSvcFee(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm font-mono tabular-nums focus:outline-none focus:border-[#15803D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Processing Time (EN)
                  </label>
                  <input
                    type="text"
                    value={svcTimeEn}
                    onChange={(e) => setSvcTimeEn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#15803D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Processing Time (বাংলা)
                  </label>
                  <input
                    type="text"
                    value={svcTimeBn}
                    onChange={(e) => setSvcTimeBn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#15803D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Subtitle (EN)
                  </label>
                  <input
                    type="text"
                    value={svcSubtitleEn}
                    onChange={(e) => setSvcSubtitleEn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#15803D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Subtitle (বাংলা)
                  </label>
                  <input
                    type="text"
                    value={svcSubtitleBn}
                    onChange={(e) => setSvcSubtitleBn(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#15803D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Required Docs Checklist (EN — 1 per line)
                  </label>
                  <textarea
                    rows={4}
                    value={svcDocsEnText}
                    onChange={(e) => setSvcDocsEnText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none focus:border-[#15803D]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Required Docs Checklist (বাংলা — প্রতি লাইনে ১টি)
                  </label>
                  <textarea
                    rows={4}
                    value={svcDocsBnText}
                    onChange={(e) => setSvcDocsBnText(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:outline-none focus:border-[#15803D]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingService(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#15803D] text-white text-xs font-bold hover:bg-[#14532D]"
                >
                  {lang === 'bn' ? 'সার্ভিস সেভ করুন' : 'Save Service'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {documentServices.map((svc) => (
              <div
                key={svc.id}
                className={`rounded-xl border p-4 bg-white space-y-2.5 ${
                  svc.enabled ? 'border-gray-200' : 'border-gray-200 opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-sm text-gray-900">
                      {lang === 'bn' ? svc.nameBn : svc.nameEn}
                    </div>
                    <div className="text-xs text-gray-500">
                      {lang === 'bn' ? svc.processingTimeBn : svc.processingTimeEn} ·{' '}
                      {svc.requiredDocsEn.length} docs
                    </div>
                  </div>
                  <div className="font-mono tabular-nums font-extrabold text-base text-[#15803D]">
                    {formatINR(svc.fee)}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => toggleDocumentServiceEnabled(svc.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-700 hover:text-[#15803D]"
                  >
                    {svc.enabled ? (
                      <ToggleRight className="w-5 h-5 text-[#15803D]" />
                    ) : (
                      <ToggleLeft className="w-5 h-5 text-gray-400" />
                    )}
                    <span>{svc.enabled ? (lang === 'bn' ? 'চালু' : 'Active') : (lang === 'bn' ? 'বন্ধ' : 'Disabled')}</span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEditService(svc)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'এডিট' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDocumentService(svc.id)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50"
                      aria-label="Delete service"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* APPLICATION DETAIL DRAWER (SLIDE-OVER) */}
      {selectedApp && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
          onClick={() => setSelectedAppId(null)}
        >
          <div
            data-testid="admin-doc-detail-drawer"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white h-full overflow-y-auto shadow-2xl flex flex-col"
          >
            {/* Drawer Header */}
            <div className="sticky top-0 z-10 bg-white border-b border-gray-200 px-5 py-4 flex items-center justify-between">
              <div>
                <div className="font-mono tabular-nums text-xs font-bold text-[#15803D]">
                  {selectedApp.applicationCode}
                </div>
                <h3 className="font-extrabold text-base text-gray-900">
                  {lang === 'bn' ? selectedApp.serviceNameBn : selectedApp.serviceNameEn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAppId(null)}
                className="p-2 rounded-xl hover:bg-gray-100 text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5 flex-1">
              {/* Applicant Info Card */}
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-gray-500">{lang === 'bn' ? 'আবেদনকারীর নাম' : 'Applicant Name'}</div>
                  <div className="font-bold text-gray-900 text-sm">{selectedApp.applicantName}</div>
                </div>
                <div>
                  <div className="text-gray-500">{lang === 'bn' ? 'পিতা / মাতা' : 'Father / Mother'}</div>
                  <div className="font-bold text-gray-900 text-sm">{selectedApp.parentName}</div>
                </div>
                <div>
                  <div className="text-gray-500">{lang === 'bn' ? 'জন্ম তারিখ' : 'DOB'}</div>
                  <div className="font-mono font-semibold text-gray-900">{selectedApp.dob}</div>
                </div>
                <div>
                  <div className="text-gray-500">{lang === 'bn' ? 'মোবাইল' : 'Mobile'}</div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-semibold text-gray-900">
                      {selectedApp.mobile}
                    </span>
                    {selectedApp.mobileVerified && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F0FDF4] border border-emerald-200 text-[10px] font-bold text-[#15803D]">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'ভেরিফায়েড ✓' : 'Mobile Verified ✓'}</span>
                      </span>
                    )}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-gray-500">{lang === 'bn' ? 'ঠিকানা' : 'Address'}</div>
                  <div className="font-semibold text-gray-900">{selectedApp.address}</div>
                </div>
                {selectedApp.notes && (
                  <div className="col-span-2">
                    <div className="text-gray-500">{lang === 'bn' ? 'আবেদনকারীর নোট' : 'Applicant Notes'}</div>
                    <div className="text-gray-800">{selectedApp.notes}</div>
                  </div>
                )}
                {selectedApp.utrNumber && (
                  <div className="col-span-2 pt-2 border-t border-gray-200">
                    <div className="text-gray-500">Customer UPI UTR (Verify in Bank/UPI App)</div>
                    <div className="font-mono tabular-nums font-extrabold text-[#15803D] text-sm">
                      {selectedApp.utrNumber}
                    </div>
                  </div>
                )}
              </div>

              {/* Live OTP Coordination Card (Cyber Cafe Portal Form Fill-Up) */}
              <div
                data-testid="admin-drawer-live-otp-panel"
                className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <KeyRound className="w-4 h-4 text-amber-800 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs font-extrabold text-amber-950">
                        {lang === 'bn'
                          ? 'লাইভ OTP সমন্বয় (সরকারি পোর্টাল ফর্ম পূরণ)'
                          : 'Live OTP Coordination (Govt Portal Form Fill-Up)'}
                      </div>
                      <p className="text-[11px] text-amber-900/90 mt-0.5">
                        {lang === 'bn'
                          ? 'সরকারি পোর্টালে ফর্ম ভরার সময় গ্রাহকের কাছ থেকে লাইভ OTP চান এবং ব্যবহার শেষে মুছে ফেলুন।'
                          : 'Request live portal OTP while filling the govt form; clear immediately once submitted.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={draftOtpPurpose}
                    onChange={(e) => setDraftOtpPurpose(e.target.value)}
                    placeholder={
                      lang === 'bn'
                        ? 'যেমন: আধার / প্যান পোর্টাল OTP'
                        : 'e.g. Aadhaar / PAN Portal Verification'
                    }
                    className="flex-1 px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs focus:outline-none focus:border-[#15803D]"
                  />
                  <button
                    type="button"
                    data-testid="admin-drawer-request-otp-btn"
                    onClick={() => requestDocumentLiveOtp(selectedApp.id, draftOtpPurpose)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition whitespace-nowrap shrink-0"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'লাইভ OTP অনুরোধ' : 'Request Live OTP'}</span>
                  </button>
                </div>

                {selectedApp.status === 'Waiting for Customer OTP' && (
                  <div className="space-y-2.5 pt-2 border-t border-amber-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-950">
                        {selectedApp.liveOtpStatus === 'Submitted'
                          ? lang === 'bn'
                            ? '✓ গ্রাহক লাইভ OTP পাঠিয়েছেন:'
                            : '✓ Customer submitted Live OTP:'
                          : lang === 'bn'
                          ? 'গ্রাহকের OTP-এর অপেক্ষায় আছে...'
                          : 'Waiting for customer to submit OTP in My Profile...'}
                      </span>
                      <a
                        href={buildLiveOtpRequestWhatsAppUrl(selectedApp, lang)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>
                          {lang === 'bn' ? 'WhatsApp-এ OTP অ্যালার্ট পাঠান' : 'Send WhatsApp OTP Alert'}
                        </span>
                      </a>
                    </div>

                    {selectedApp.liveOtpStatus === 'Submitted' && selectedApp.liveOtpCode && (
                      <div className="rounded-xl border-2 border-[#15803D] bg-[#F0FDF4] p-3 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="font-mono tabular-nums text-xl font-extrabold tracking-widest text-[#14532D]">
                          {selectedApp.liveOtpCode}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyLiveOtp(selectedApp.id, selectedApp.liveOtpCode!)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-[#14532D] text-xs font-bold hover:bg-emerald-50 whitespace-nowrap shrink-0"
                          >
                            {copiedOtpAppId === selectedApp.id ? (
                              <Check className="w-3.5 h-3.5 text-[#15803D]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#15803D]" />
                            )}
                            <span>
                              {copiedOtpAppId === selectedApp.id
                                ? lang === 'bn'
                                  ? 'কপি হয়েছে ✓'
                                  : 'Copied ✓'
                                : lang === 'bn'
                                ? 'OTP কপি'
                                : 'Copy OTP'}
                            </span>
                          </button>
                          <button
                            type="button"
                            data-testid="admin-drawer-clear-otp-btn"
                            onClick={() => clearDocumentLiveOtp(selectedApp.id, 'Applied Online')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#15803D] text-white text-xs font-bold hover:bg-[#14532D] whitespace-nowrap shrink-0"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>
                              {lang === 'bn'
                                ? 'OTP ব্যবহৃত ও মুছে ফেলুন'
                                : 'Mark OTP Used & Clear'}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Uploaded Customer Proofs */}
              <div className="space-y-2.5">
                <div className="text-xs font-extrabold text-gray-900 uppercase tracking-wide">
                  {lang === 'bn'
                    ? `গ্রাহকের আপলোড করা ডকুমেন্ট (${selectedApp.attachments.length})`
                    : `Uploaded Customer Proofs (${selectedApp.attachments.length})`}
                </div>
                {selectedApp.attachments.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-gray-200 p-4 text-xs text-gray-500 text-center">
                    {lang === 'bn'
                      ? 'কোনো ফাইল আপলোড করা হয়নি (গ্রাহক WhatsApp-এ পাঠিয়ে থাকতে পারেন)।'
                      : 'No files attached in form (customer may have sent proofs via WhatsApp).'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selectedApp.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-gray-200 bg-white"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {att.mimeType.startsWith('image/') && att.dataUrl ? (
                            <img
                              src={att.dataUrl}
                              alt={att.label}
                              className="w-10 h-10 rounded-lg object-cover border border-gray-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-[#F0FDF4] text-[#15803D] flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-gray-900 truncate">
                              {att.label}
                            </div>
                            <div className="text-[11px] text-gray-500 truncate">
                              {att.fileName} · {formatFileSize(att.sizeBytes)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenPreview(att)}
                            className="p-1.5 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50"
                            title="Preview"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadAttachment(att)}
                            className="p-1.5 rounded-lg border border-emerald-200 text-[#15803D] hover:bg-[#F0FDF4]"
                            title="Download"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Status & Payment Controls */}
              <div className="rounded-xl border border-emerald-200 bg-[#F0FDF4]/50 p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      {lang === 'bn' ? 'আবেদনের স্ট্যাটাস' : 'Application Status'}
                    </label>
                    <select
                      data-testid="admin-doc-status-select"
                      value={draftStatus}
                      onChange={(e) => setDraftStatus(e.target.value as DocumentApplicationStatus)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-300 bg-white text-sm font-semibold focus:outline-none focus:border-[#15803D]"
                    >
                      {ALL_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      {lang === 'bn' ? `পেমেন্ট স্ট্যাটাস (${formatINR(selectedApp.fee)})` : `Payment (${formatINR(selectedApp.fee)})`}
                    </label>
                    <div className="flex gap-1.5">
                      <select
                        data-testid="admin-doc-payment-status"
                        value={draftPaymentStatus}
                        onChange={(e) =>
                          setDraftPaymentStatus(e.target.value as DocumentPaymentStatus)
                        }
                        className="flex-1 px-2.5 py-2 rounded-xl border border-gray-300 bg-white text-xs font-bold focus:outline-none focus:border-[#15803D]"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Paid">Paid</option>
                      </select>
                      <select
                        data-testid="admin-doc-payment-mode"
                        value={draftPaymentMode}
                        onChange={(e) => setDraftPaymentMode(e.target.value as DocumentPaymentMode)}
                        className="w-24 px-2.5 py-2 rounded-xl border border-gray-300 bg-white text-xs font-bold focus:outline-none focus:border-[#15803D]"
                      >
                        <option value="UPI">UPI</option>
                        <option value="CASH">CASH</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {lang === 'bn'
                      ? 'সরকারি পোর্টাল রেফারেন্স / অ্যাকনলেজমেন্ট নম্বর'
                      : 'Official Govt Portal Reference / Ack Number'}
                  </label>
                  <input
                    type="text"
                    data-testid="admin-doc-govt-ref"
                    value={draftGovtRef}
                    onChange={(e) => setDraftGovtRef(e.target.value)}
                    placeholder="e.g. NSDL-881209441022112"
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 bg-white text-sm font-mono focus:outline-none focus:border-[#15803D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {lang === 'bn'
                      ? 'দোকানদারের নোট / Missing Doc বার্তা (গ্রাহক দেখতে পাবে)'
                      : 'Owner Note / Missing Document Message (Visible to Customer)'}
                  </label>
                  <textarea
                    rows={2}
                    data-testid="admin-doc-owner-note"
                    value={draftOwnerNote}
                    onChange={(e) => setDraftOwnerNote(e.target.value)}
                    placeholder={
                      lang === 'bn'
                        ? 'যেমন: আধারের পেছনের পরিষ্কার ছবি পুনরায় আপলোড করুন...'
                        : 'e.g. Please upload clearer Aadhaar back photo...'
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs focus:outline-none focus:border-[#15803D]"
                  />
                </div>

                {/* Upload Final Document / Official Slip */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-gray-700">
                    {lang === 'bn'
                      ? 'অফিশিয়াল অ্যাকনলেজমেন্ট স্লিপ / ফাইনাল ডকুমেন্ট আপলোড'
                      : 'Upload Official Acknowledgement Slip / Final Document'}
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#15803D] bg-white text-[#14532D] text-xs font-bold cursor-pointer hover:bg-[#F0FDF4]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {draftFinalDoc
                          ? lang === 'bn'
                            ? 'ফাইল পরিবর্তন করুন'
                            : 'Replace Final File'
                          : lang === 'bn'
                          ? 'ফাইনাল স্লিপ / PDF আপলোড'
                          : 'Upload Final Slip / PDF'}
                      </span>
                      <input
                        type="file"
                        data-testid="admin-doc-final-upload"
                        accept="image/*,application/pdf,.txt"
                        className="hidden"
                        onChange={handleFinalSlipUpload}
                      />
                    </label>
                    {draftFinalDoc && (
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-xs">
                        <FileText className="w-3.5 h-3.5 text-[#15803D]" />
                        <span className="font-semibold text-gray-800 max-w-[180px] truncate">
                          {draftFinalDoc.fileName}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDraftFinalDoc(null)}
                          className="text-red-500 hover:text-red-700"
                          aria-label="Remove final doc"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {draftPaymentStatus === 'Paid' && (
                <div className="flex items-center gap-2 text-xs text-[#15803D] bg-[#F0FDF4] border border-emerald-200 rounded-xl px-3.5 py-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? `ফি (${formatINR(selectedApp.fee)} · ${draftPaymentMode}) স্বয়ংক্রিয়ভাবে দৈনিক আয় ও অ্যাকাউন্টসে যুক্ত হবে।`
                      : `Fee (${formatINR(selectedApp.fee)} · ${draftPaymentMode}) automatically counts in Daily Revenue & Store Accounts.`}
                  </span>
                </div>
              )}

              {draftStatus === 'Action Needed' && (
                <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? 'গ্রাহক তাদের প্রোফাইলে আপনার নোট ও "Re-upload Document" বাটন দেখতে পাবে।'
                      : 'Customer will see your note and an inline "Re-upload Document" button in My Profile.'}
                  </span>
                </div>
              )}
            </div>

            {/* Sticky Drawer Footer */}
            <div className="sticky bottom-0 bg-white border-t border-gray-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <a
                href={buildDocumentStatusWhatsAppUrl(
                  {
                    ...selectedApp,
                    status: draftStatus,
                    paymentStatus: draftPaymentStatus,
                    paymentMode: draftPaymentMode,
                    govtRefNumber: draftGovtRef.trim() || undefined,
                    ownerNote: draftOwnerNote.trim() || undefined,
                  },
                  lang
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-emerald-300 bg-[#F0FDF4] text-[#14532D] text-xs font-bold hover:bg-emerald-100 whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{lang === 'bn' ? 'WhatsApp আপডেট পাঠান' : 'Send WhatsApp Update'}</span>
              </a>

              <button
                type="button"
                data-testid="admin-doc-save-btn"
                onClick={handleSaveDrawer}
                disabled={savingDrawer}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#15803D] text-white text-xs font-extrabold hover:bg-[#14532D] disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {savingDrawer
                    ? lang === 'bn'
                      ? 'সংরক্ষণ হচ্ছে...'
                      : 'Saving...'
                    : lang === 'bn'
                    ? 'আপডেট সংরক্ষণ করুন'
                    : 'Save Changes'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attachment Preview Modal */}
      {previewModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/65 flex items-center justify-center p-4"
          onClick={() => setPreviewModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col"
          >
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <div className="min-w-0">
                <div className="font-bold text-sm text-gray-900 truncate">{previewModal.label}</div>
                <div className="text-xs text-gray-500 truncate">{previewModal.fileName}</div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="p-1.5 rounded-lg hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-auto flex-1 flex items-center justify-center bg-gray-50">
              {previewModal.mimeType.startsWith('image/') ? (
                <img
                  src={previewModal.dataUrl}
                  alt={previewModal.label}
                  className="max-w-full max-h-[68vh] rounded-lg object-contain"
                />
              ) : (
                <iframe
                  title={previewModal.fileName}
                  src={previewModal.dataUrl}
                  className="w-full h-[65vh] rounded-lg border border-gray-200 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
