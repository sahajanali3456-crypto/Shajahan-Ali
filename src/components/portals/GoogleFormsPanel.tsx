import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  FilePlus2,
  HelpCircle,
  Inbox,
  Link2,
  Loader2,
  LogOut,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  clearGoogleDriveAccessToken,
  DriveAuthError,
  getGoogleDriveAccessToken,
  initGoogleDriveAuth,
  signInWithGoogleDrive,
} from '../../lib/googleDrive';
import {
  addQuestionToGoogleForm,
  batchUpdateGoogleForm,
  createGoogleForm,
  getGoogleForm,
  listGoogleFormResponses,
  listGoogleFormsFromDrive,
} from '../../lib/googleForms';
import {
  buildBatchUpdateRequestsFromBlueprints,
  buildFormWhatsAppShareUrl,
  extractGoogleFormId,
  FormQuestionBlueprint,
  getStoreFormTemplates,
  GoogleFormDetail,
  GoogleFormFileSummary,
  GoogleFormQuestionType,
  GoogleFormResponse,
  parseGoogleFormResponses,
  StoreFormTemplate,
} from '../../utils/formsLogic';
import { GoogleSignInButton } from '../shared/GoogleSignInButton';

type PendingFormMutation =
  | { kind: 'create-template'; template: StoreFormTemplate }
  | { kind: 'create-custom'; title: string; description: string }
  | { kind: 'add-question'; formId: string; formTitle: string; question: FormQuestionBlueprint; insertIndex: number };

export const GoogleFormsPanel: React.FC = () => {
  const { lang, notify } = useStore();

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() => getGoogleDriveAccessToken());
  const [authInitialized, setAuthInitialized] = useState(false);
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getGoogleDriveAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [formsList, setFormsList] = useState<GoogleFormFileSummary[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [formUrlInput, setFormUrlInput] = useState('');
  const [loadingList, setLoadingList] = useState(false);

  const [selectedForm, setSelectedForm] = useState<GoogleFormDetail | null>(null);
  const [rawResponses, setRawResponses] = useState<GoogleFormResponse[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTab, setDetailTab] = useState<'questions' | 'responses'>('questions');

  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Create custom form composer
  const [showCustomFormModal, setShowCustomFormModal] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customDescription, setCustomDescription] = useState('');

  // Add question form
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [qTitle, setQTitle] = useState('');
  const [qType, setQType] = useState<GoogleFormQuestionType>('SHORT_TEXT');
  const [qRequired, setQRequired] = useState(true);
  const [qOptionsText, setQOptionsText] = useState('Option 1, Option 2');

  // Mandatory explicit confirmation modal before every Google Forms write/create
  const [pendingMutation, setPendingMutation] = useState<PendingFormMutation | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  const templates = useMemo(() => getStoreFormTemplates(lang), [lang]);
  const parsedResponses = useMemo(
    () => parseGoogleFormResponses(selectedForm, rawResponses),
    [rawResponses, selectedForm]
  );

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof DriveAuthError) {
        clearGoogleDriveAccessToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setErrorBanner(
          lang === 'bn'
            ? 'Google Forms সেশনের মেয়াদ শেষ হয়েছে। আবার Google দিয়ে সাইন ইন করুন।'
            : 'Google Forms session expired. Please sign in with Google again.'
        );
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'Google Forms অনুরোধ ব্যর্থ হয়েছে।'
            : 'Google Forms request failed.';
      setErrorBanner(message);
    },
    [lang]
  );

  const openFormById = useCallback(
    async (token: string, formId: string) => {
      setLoadingDetail(true);
      setErrorBanner(null);
      try {
        const [detail, responses] = await Promise.all([
          getGoogleForm(token, formId),
          listGoogleFormResponses(token, formId),
        ]);
        setSelectedForm(detail);
        setRawResponses(responses);
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingDetail(false);
      }
    },
    [handleApiError]
  );

  const fetchForms = useCallback(
    async (token: string, query?: string) => {
      setLoadingList(true);
      setErrorBanner(null);
      try {
        const files = await listGoogleFormsFromDrive(token, query);
        setFormsList(files);
        if (files.length > 0 && !selectedForm) {
          await openFormById(token, files[0].id);
        }
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingList(false);
      }
    },
    [handleApiError, openFormById, selectedForm]
  );

  useEffect(() => {
    const unsub = initGoogleDriveAuth((user, token) => {
      setAuthUser(user);
      setAccessToken(token);
      setNeedsAuth(!user || !token);
      setAuthInitialized(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (authInitialized && accessToken && !needsAuth) {
      fetchForms(accessToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authInitialized, accessToken, needsAuth]);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setErrorBanner(null);
    try {
      const result = await signInWithGoogleDrive();
      setAuthUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      notify(
        lang === 'bn'
          ? `Google Forms সংযুক্ত হয়েছে (${result.user.email || result.user.displayName})`
          : `Connected Google Forms (${result.user.email || result.user.displayName})`,
        'success'
      );
      await fetchForms(result.accessToken);
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDisconnect = () => {
    clearGoogleDriveAccessToken();
    setAccessToken(null);
    setNeedsAuth(true);
    setFormsList([]);
    setSelectedForm(null);
    setRawResponses([]);
    notify(
      lang === 'bn' ? 'Google Forms সেশন সংযোগ বিচ্ছিন্ন হয়েছে।' : 'Disconnected Google Forms session.',
      'success'
    );
  };

  const handleOpenByUrlOrId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    const id = extractGoogleFormId(formUrlInput);
    if (!id) {
      notify(
        lang === 'bn'
          ? 'সঠিক Google Form লিংক বা Form ID দিন।'
          : 'Please enter a valid Google Form URL or Form ID.',
        'warning'
      );
      return;
    }
    await openFormById(accessToken, id);
    setFormUrlInput('');
  };

  const handleCopyResponderLink = async (uri: string) => {
    try {
      await navigator.clipboard.writeText(uri);
      notify(
        lang === 'bn' ? 'ফর্ম লিংক কপি করা হয়েছে!' : 'Form share link copied!',
        'success'
      );
    } catch {
      notify(uri, 'success');
    }
  };

  const handleSubmitCustomForm = (e: React.FormEvent) => {
    e.preventDefault();
    const title = customTitle.trim();
    if (!title) {
      notify(lang === 'bn' ? 'ফর্মের শিরোনাম লিখুন।' : 'Please enter a form title.', 'warning');
      return;
    }
    setPendingMutation({
      kind: 'create-custom',
      title,
      description: customDescription.trim(),
    });
  };

  const handleSubmitAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForm) return;
    const title = qTitle.trim();
    if (!title) {
      notify(lang === 'bn' ? 'প্রশ্নটি লিখুন।' : 'Please enter a question.', 'warning');
      return;
    }
    const options =
      qType === 'RADIO' || qType === 'CHECKBOX'
        ? qOptionsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    setPendingMutation({
      kind: 'add-question',
      formId: selectedForm.formId,
      formTitle: selectedForm.info?.title || 'Google Form',
      question: {
        title,
        type: qType,
        required: qRequired,
        options,
        scaleLow: 1,
        scaleHigh: 5,
      },
      insertIndex: selectedForm.items?.length || 0,
    });
  };

  const executeConfirmedMutation = async () => {
    if (!pendingMutation || !accessToken) return;
    setIsMutating(true);
    setErrorBanner(null);
    try {
      if (pendingMutation.kind === 'create-template') {
        const created = await createGoogleForm(accessToken, pendingMutation.template.title);
        const requests = buildBatchUpdateRequestsFromBlueprints(
          pendingMutation.template.description,
          pendingMutation.template.questions
        );
        if (requests.length > 0) {
          await batchUpdateGoogleForm(accessToken, created.formId, requests);
        }
        notify(
          lang === 'bn'
            ? `নতুন Google Form তৈরি হয়েছে: ${pendingMutation.template.title}`
            : `Created Google Form: ${pendingMutation.template.title}`,
          'success'
        );
        await fetchForms(accessToken);
        await openFormById(accessToken, created.formId);
        setDetailTab('questions');
      } else if (pendingMutation.kind === 'create-custom') {
        const created = await createGoogleForm(accessToken, pendingMutation.title);
        if (pendingMutation.description) {
          const requests = buildBatchUpdateRequestsFromBlueprints(pendingMutation.description, []);
          await batchUpdateGoogleForm(accessToken, created.formId, requests);
        }
        setCustomTitle('');
        setCustomDescription('');
        setShowCustomFormModal(false);
        notify(
          lang === 'bn'
            ? `কাস্টম ফর্ম তৈরি হয়েছে: ${pendingMutation.title}`
            : `Created form: ${pendingMutation.title}`,
          'success'
        );
        await fetchForms(accessToken);
        await openFormById(accessToken, created.formId);
      } else if (pendingMutation.kind === 'add-question') {
        await addQuestionToGoogleForm(
          accessToken,
          pendingMutation.formId,
          pendingMutation.question,
          pendingMutation.insertIndex
        );
        setQTitle('');
        setShowAddQuestion(false);
        notify(
          lang === 'bn' ? 'ফর্মে নতুন প্রশ্ন যোগ হয়েছে।' : 'Question added to Google Form.',
          'success'
        );
        await openFormById(accessToken, pendingMutation.formId);
      }
      setPendingMutation(null);
    } catch (err) {
      handleApiError(err);
      setPendingMutation(null);
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="forms-panel">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#F0FDF4] via-white to-[#F0FDF4] border border-emerald-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-100 border border-emerald-200 text-[#15803D] flex items-center justify-center shrink-0">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#14532D] tracking-tight">
              {lang === 'bn'
                ? 'Google Forms — ক্রেতা ফিডব্যাক ও অর্ডার ফর্ম'
                : 'Google Forms — Store Surveys & Request Forms'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              {lang === 'bn'
                ? 'ক্রেতা মতামত, বাল্ক অর্ডার অনুরোধ এবং পাইকারি রিটেইলার ফর্ম তৈরি করুন, হোয়াটসঅ্যাপে শেয়ার করুন এবং লাইভ রেসপন্স দেখুন।'
                : 'Create customer feedback surveys, bulk order request forms, and wholesale onboarding forms, share via WhatsApp, and review live responses.'}
            </p>
          </div>
        </div>

        {!needsAuth && authUser && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => accessToken && fetchForms(accessToken, searchInput)}
              disabled={loadingList || loadingDetail}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingList || loadingDetail ? 'animate-spin' : ''}`}
              />
              <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:text-red-600 hover:border-red-200"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'সংযোগ বিচ্ছিন্ন' : 'Disconnect'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Error Banner */}
      {errorBanner && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start justify-between gap-3 text-xs text-red-800"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-red-500 hover:text-red-700"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Auth Gate */}
      {needsAuth || !accessToken ? (
        <div
          data-testid="forms-auth-gate"
          className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-10 text-center max-w-xl mx-auto space-y-5 shadow-sm"
        >
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F0FDF4] border border-emerald-200 text-[#15803D] flex items-center justify-center">
            <ClipboardList className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-extrabold text-slate-900">
              {lang === 'bn'
                ? 'Google Forms সংযুক্ত করতে Google দিয়ে সাইন ইন করুন'
                : 'Sign in with Google to Connect Google Forms'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
              {lang === 'bn'
                ? 'আপনার দোকানের Google Forms দেখুন, ১-ক্লিকে ফিডব্যাক বা বাল্ক অর্ডার ফর্ম তৈরি করুন এবং ক্রেতাদের উত্তর পড়ুন। প্রতিটি ফর্ম তৈরি বা প্রশ্ন যোগ করার আগে আপনার অনুমতি নেওয়া হবে।'
                : 'Browse your store forms, create feedback or bulk-order forms in one click, and inspect customer submissions. Every form creation or edit requires explicit confirmation.'}
            </p>
          </div>

          <div className="flex justify-center pt-1">
            <GoogleSignInButton
              onClick={handleGoogleSignIn}
              loading={isLoggingIn}
              label={lang === 'bn' ? 'Google দিয়ে সাইন ইন করুন' : 'Sign in with Google'}
              testId="forms-google-signin-btn"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-slate-100 text-left">
            <div className="rounded-xl bg-[#F0FDF4] p-3">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn' ? '১-ক্লিক স্টোর ফর্ম' : '1-Click Store Templates'}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {lang === 'bn'
                  ? 'ফিডব্যাক, বাল্ক ও রিটেইলার ফর্ম'
                  : 'Feedback, bulk orders & retailers'}
              </div>
            </div>
            <div className="rounded-xl bg-[#F0FDF4] p-3">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn' ? 'লাইভ রেসপন্স ভিউ' : 'Live Response Viewer'}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {lang === 'bn'
                  ? 'ক্রেতাদের সব উত্তর সরাসরি দেখুন'
                  : 'Inspect submissions & WhatsApp share'}
              </div>
            </div>
            <div className="rounded-xl bg-[#F0FDF4] p-3">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn' ? 'নিরাপদ কনফার্মেশন' : 'Safe Confirmations'}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {lang === 'bn'
                  ? 'প্রতিটি পরিবর্তনের আগে যাচাই'
                  : 'Explicit approval before changes'}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Connected Forms Workspace */
        <div className="space-y-4">
          {/* Account Bar */}
          <div className="rounded-xl bg-white border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 truncate">
                  {authUser?.displayName || 'Google Account'}
                </div>
                <div className="text-[11px] text-slate-500 truncate">{authUser?.email}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowCustomFormModal((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>{lang === 'bn' ? 'নতুন কাস্টম ফর্ম' : 'New Custom Form'}</span>
            </button>
          </div>

          {/* Inline Custom Form Creator */}
          {showCustomFormModal && (
            <form
              onSubmit={handleSubmitCustomForm}
              className="rounded-2xl bg-[#F0FDF4] border border-emerald-200 p-4 space-y-3"
            >
              <div className="text-xs font-extrabold text-[#14532D]">
                {lang === 'bn' ? 'নতুন Google Form তৈরি করুন' : 'Create a New Google Form'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={
                    lang === 'bn'
                      ? 'ফর্মের নাম (যেমন: পুজো স্পেশাল অফার সার্ভে)'
                      : 'Form title (e.g. Festive Offer Survey)'
                  }
                  className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold focus:border-[#15803D] focus:outline-none"
                  required
                />
                <input
                  type="text"
                  value={customDescription}
                  onChange={(e) => setCustomDescription(e.target.value)}
                  placeholder={
                    lang === 'bn' ? 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)' : 'Short description (optional)'
                  }
                  className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCustomFormModal(false)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#15803D] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
                >
                  {lang === 'bn' ? 'তৈরি করুন' : 'Create Form'}
                </button>
              </div>
            </form>
          )}

          {/* 1-Click Store Form Templates */}
          <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#14532D]">
              <Sparkles className="w-4 h-4 text-[#15803D]" />
              <span>
                {lang === 'bn'
                  ? '১-ক্লিক স্টোর ফর্ম টেমপ্লেট তৈরি করুন'
                  : '1-Click Store Form Templates'}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setPendingMutation({ kind: 'create-template', template: tpl })}
                  className="rounded-xl bg-white border border-emerald-200 p-3 text-left hover:bg-emerald-50 transition-colors space-y-1"
                >
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#14532D]">
                    {tpl.id === 'customer-feedback' && <Users className="w-4 h-4 text-[#15803D] shrink-0" />}
                    {tpl.id === 'product-bulk-request' && <Inbox className="w-4 h-4 text-[#15803D] shrink-0" />}
                    {tpl.id === 'retailer-onboarding' && <Store className="w-4 h-4 text-[#15803D] shrink-0" />}
                    <span className="truncate">
                      {tpl.id === 'customer-feedback'
                        ? lang === 'bn'
                          ? 'ক্রেতা ডেলিভারি ফিডব্যাক'
                          : 'Customer Feedback Form'
                        : tpl.id === 'product-bulk-request'
                          ? lang === 'bn'
                            ? 'বাল্ক ও নতুন পণ্য অনুরোধ'
                            : 'Bulk & Product Request'
                          : lang === 'bn'
                            ? 'পাইকারি রিটেইলার ফর্ম'
                            : 'Retailer Onboarding Form'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                    {tpl.description}
                  </p>
                  <div className="text-[10px] font-bold text-[#15803D]">
                    {tpl.questions.length} {lang === 'bn' ? 'টি রেডি প্রশ্ন' : 'ready questions'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Two-Column Split: My Forms Sidebar + Selected Form Detail */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Sidebar: Forms List + Open by URL */}
            <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-3.5 space-y-3 h-fit">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (accessToken) fetchForms(accessToken, searchInput);
                }}
                className="relative"
              >
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={lang === 'bn' ? 'ফর্ম খুঁজুন...' : 'Search Google Forms...'}
                  className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-1.5 text-xs focus:border-[#15803D] focus:outline-none"
                />
              </form>

              <form onSubmit={handleOpenByUrlOrId} className="flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formUrlInput}
                    onChange={(e) => setFormUrlInput(e.target.value)}
                    placeholder={lang === 'bn' ? 'Form URL বা ID পেস্ট করুন' : 'Paste Form URL or ID'}
                    className="w-full rounded-lg border border-slate-200 pl-7 pr-2 py-1.5 text-[11px] focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-100 border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-emerald-50 hover:text-[#14532D]"
                >
                  {lang === 'bn' ? 'খুলুন' : 'Open'}
                </button>
              </form>

              {loadingList ? (
                <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#15803D]" />
                  <span>{lang === 'bn' ? 'ফর্ম লোড হচ্ছে...' : 'Loading forms...'}</span>
                </div>
              ) : formsList.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  {lang === 'bn'
                    ? 'কোনো Google Form পাওয়া যায়নি। উপরের টেমপ্লেট দিয়ে নতুন ফর্ম তৈরি করুন।'
                    : 'No Google Forms found yet. Use a template above to create one.'}
                </div>
              ) : (
                <div className="space-y-1 max-h-[420px] overflow-y-auto pr-0.5">
                  {formsList.map((file) => {
                    const active = selectedForm?.formId === file.id;
                    return (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => accessToken && openFormById(accessToken, file.id)}
                        className={`w-full rounded-xl px-3 py-2.5 text-left transition-colors ${
                          active
                            ? 'bg-[#15803D] text-white'
                            : 'text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D]'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">{file.name}</div>
                        {file.modifiedTime && (
                          <div
                            className={`text-[10px] mt-0.5 ${
                              active ? 'text-emerald-100' : 'text-slate-400'
                            }`}
                          >
                            {new Date(file.modifiedTime).toLocaleDateString()}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Pane: Selected Form Questions & Responses */}
            <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 p-4 space-y-4">
              {loadingDetail ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-[#15803D]" />
                  <span>{lang === 'bn' ? 'ফর্মের তথ্য লোড হচ্ছে...' : 'Loading form details...'}</span>
                </div>
              ) : !selectedForm ? (
                <div className="py-12 text-center space-y-2 text-xs text-slate-500">
                  <ClipboardList className="w-8 h-8 text-slate-300 mx-auto" />
                  <div>
                    {lang === 'bn'
                      ? 'প্রশ্ন ও উত্তর দেখতে বাম দিক থেকে একটি ফর্ম নির্বাচন করুন।'
                      : 'Select a form from the left or create a store template above.'}
                  </div>
                </div>
              ) : (
                <>
                  {/* Form Title & Share Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="min-w-0">
                      <h3 className="text-base font-extrabold text-slate-900 break-words">
                        {selectedForm.info?.title || 'Untitled Form'}
                      </h3>
                      {selectedForm.info?.description && (
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          {selectedForm.info.description}
                        </p>
                      )}
                    </div>

                    {selectedForm.responderUri && (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyResponderLink(selectedForm.responderUri!)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'কপি' : 'Copy'}</span>
                        </button>
                        <a
                          href={buildFormWhatsAppShareUrl(
                            selectedForm.responderUri,
                            selectedForm.info?.title || 'Store Form',
                            lang
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#14532D]"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                        <a
                          href={selectedForm.responderUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-2.5 py-1.5 text-[11px] font-bold text-[#14532D] hover:bg-emerald-100"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'খুলুন' : 'Open'}</span>
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Sub-tabs: Questions vs Responses */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailTab('questions')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                          detailTab === 'questions'
                            ? 'bg-white text-[#14532D] shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {lang === 'bn' ? 'প্রশ্নসমূহ' : 'Questions'} ({selectedForm.items?.length || 0})
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailTab('responses')}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                          detailTab === 'responses'
                            ? 'bg-white text-[#14532D] shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {lang === 'bn' ? 'উত্তরসমূহ (Responses)' : 'Responses'} ({parsedResponses.length})
                      </button>
                    </div>

                    {detailTab === 'questions' && (
                      <button
                        type="button"
                        onClick={() => setShowAddQuestion((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'প্রশ্ন যোগ করুন' : 'Add Question'}</span>
                      </button>
                    )}
                  </div>

                  {/* Add Question Form */}
                  {detailTab === 'questions' && showAddQuestion && (
                    <form
                      onSubmit={handleSubmitAddQuestion}
                      className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3.5 space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={qTitle}
                          onChange={(e) => setQTitle(e.target.value)}
                          placeholder={
                            lang === 'bn' ? 'নতুন প্রশ্ন লিখুন...' : 'Enter new question...'
                          }
                          className="sm:col-span-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold"
                          required
                        />
                        <select
                          value={qType}
                          onChange={(e) => setQType(e.target.value as GoogleFormQuestionType)}
                          className="rounded-lg border border-emerald-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700"
                        >
                          <option value="SHORT_TEXT">Short Answer</option>
                          <option value="PARAGRAPH">Paragraph</option>
                          <option value="RADIO">Multiple Choice</option>
                          <option value="CHECKBOX">Checkboxes</option>
                          <option value="SCALE">1–5 Rating Scale</option>
                        </select>
                      </div>

                      {(qType === 'RADIO' || qType === 'CHECKBOX') && (
                        <input
                          type="text"
                          value={qOptionsText}
                          onChange={(e) => setQOptionsText(e.target.value)}
                          placeholder={
                            lang === 'bn'
                              ? 'অপশনগুলো কমা দিয়ে লিখুন (যেমন: ভালো, খুব ভালো)'
                              : 'Comma-separated options (e.g. Yes, No, Maybe)'
                          }
                          className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs"
                        />
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={qRequired}
                            onChange={(e) => setQRequired(e.target.checked)}
                            className="rounded border-slate-300 text-[#15803D]"
                          />
                          <span>{lang === 'bn' ? 'আবশ্যিক প্রশ্ন (Required)' : 'Required'}</span>
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setShowAddQuestion(false)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600"
                          >
                            {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                          </button>
                          <button
                            type="submit"
                            className="rounded-lg bg-[#15803D] px-3.5 py-1.5 text-xs font-bold text-white"
                          >
                            {lang === 'bn' ? 'যোগ করুন' : 'Add'}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  {/* Questions List */}
                  {detailTab === 'questions' ? (
                    (selectedForm.items || []).length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-500 rounded-xl border border-dashed border-slate-200">
                        {lang === 'bn'
                          ? 'এই ফর্মে এখনো কোনো প্রশ্ন নেই।'
                          : 'No questions in this form yet.'}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {(selectedForm.items || []).map((item, idx) => {
                          const q = item.questionItem?.question;
                          const typeLabel = q?.choiceQuestion
                            ? q.choiceQuestion.type || 'CHOICE'
                            : q?.scaleQuestion
                              ? `SCALE (${q.scaleQuestion.low ?? 1}–${q.scaleQuestion.high ?? 5})`
                              : q?.textQuestion?.paragraph
                                ? 'PARAGRAPH'
                                : 'SHORT TEXT';
                          return (
                            <div
                              key={item.itemId || idx}
                              className="rounded-xl border border-slate-200 p-3 flex items-start justify-between gap-3"
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <span className="w-6 h-6 rounded-lg bg-[#F0FDF4] border border-emerald-200 text-[#14532D] font-mono text-xs font-extrabold flex items-center justify-center shrink-0">
                                  {idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900">
                                    {item.title || 'Untitled Question'}
                                    {q?.required && (
                                      <span className="text-red-500 ml-1" aria-label="Required">
                                        *
                                      </span>
                                    )}
                                  </div>
                                  {q?.choiceQuestion?.options && (
                                    <div className="mt-1 flex flex-wrap gap-1">
                                      {q.choiceQuestion.options.map((opt, i) => (
                                        <span
                                          key={i}
                                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                                        >
                                          {opt.value}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-[#14532D] shrink-0">
                                {typeLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )
                  ) : parsedResponses.length === 0 ? (
                    <div className="py-8 text-center space-y-1.5 text-xs text-slate-500 rounded-xl border border-dashed border-slate-200">
                      <HelpCircle className="w-7 h-7 text-slate-300 mx-auto" />
                      <div>
                        {lang === 'bn'
                          ? 'এখনো কোনো উত্তর জমা পড়েনি। হোয়াটসঅ্যাপে ফর্ম লিংক শেয়ার করুন।'
                          : 'No responses submitted yet. Share the form link via WhatsApp to collect responses.'}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {parsedResponses.map((row) => (
                        <div
                          key={row.responseId}
                          className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#14532D]">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
                              <span>{row.respondentEmail || `Response #${row.responseId.slice(0, 8)}`}</span>
                            </span>
                            {row.submittedAt && (
                              <span className="text-[11px] font-mono text-slate-500">
                                {new Date(row.submittedAt).toLocaleString()}
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {row.answers.map((ans) => (
                              <div
                                key={ans.questionId}
                                className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-2"
                              >
                                <div className="text-[10px] font-bold text-slate-500">
                                  {ans.questionTitle}
                                </div>
                                <div className="text-xs font-semibold text-slate-900 mt-0.5 break-words">
                                  {ans.value}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal before ANY Google Forms write/create */}
      {pendingMutation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          data-testid="forms-confirm-modal"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#15803D] flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <h4 className="text-sm font-extrabold text-slate-900">
                  {pendingMutation.kind === 'create-template' &&
                    (lang === 'bn'
                      ? 'নতুন Google Form তৈরি করবেন?'
                      : 'Create Store Form in Google Forms?')}
                  {pendingMutation.kind === 'create-custom' &&
                    (lang === 'bn'
                      ? 'কাস্টম Google Form তৈরি করবেন?'
                      : 'Create Custom Google Form?')}
                  {pendingMutation.kind === 'add-question' &&
                    (lang === 'bn' ? 'ফর্মে নতুন প্রশ্ন যোগ করবেন?' : 'Add Question to Google Form?')}
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed break-words">
                  {pendingMutation.kind === 'create-template' && (
                    <>
                      <strong>{pendingMutation.template.title}</strong> (
                      {pendingMutation.template.questions.length}{' '}
                      {lang === 'bn' ? 'টি প্রশ্ন' : 'questions'})
                    </>
                  )}
                  {pendingMutation.kind === 'create-custom' && (
                    <>
                      <strong>{pendingMutation.title}</strong>
                    </>
                  )}
                  {pendingMutation.kind === 'add-question' && (
                    <>
                      <strong>{pendingMutation.question.title}</strong> ({pendingMutation.formTitle})
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isMutating}
                onClick={() => setPendingMutation(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {lang === 'bn' ? 'বাতিল করুন' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={executeConfirmedMutation}
                data-testid="forms-confirm-submit-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-50"
              >
                {isMutating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{lang === 'bn' ? 'নিশ্চিত করুন' : 'Confirm'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
