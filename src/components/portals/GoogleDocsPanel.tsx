import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ExternalLink,
  FilePlus2,
  FileText,
  FolderOpen,
  LogOut,
  PlusCircle,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  DriveAuthError,
  clearGoogleDriveAccessToken,
  initGoogleDriveAuth,
  signInWithGoogleDrive,
} from '../../lib/googleDrive';
import { signOutFirebase } from '../../lib/firebase';
import {
  appendTextToGoogleDoc,
  createGoogleDoc,
  getGoogleDoc,
  listGoogleDocsFromDrive,
} from '../../lib/googleDocs';
import {
  GoogleDocListItem,
  ParsedGoogleDocContent,
  StoreDocTemplate,
  extractGoogleDocId,
  extractPlainTextFromGoogleDoc,
  getStoreDocTemplates,
} from '../../utils/docsLogic';
import { calculateFinancialSummary } from '../../utils/storeLogic';
import { GoogleSignInButton } from '../shared/GoogleSignInButton';

type PendingConfirmAction =
  | {
      kind: 'create-template';
      template: StoreDocTemplate;
    }
  | {
      kind: 'create-custom';
      title: string;
      bodyText: string;
    }
  | {
      kind: 'append-text';
      documentId: string;
      docTitle: string;
      textToAppend: string;
      endIndex: number;
    };

export const GoogleDocsPanel: React.FC = () => {
  const { lang, products, orders, posBills, expenses, notify } = useStore();

  const [needsAuth, setNeedsAuth] = useState(true);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [docsList, setDocsList] = useState<GoogleDocListItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [docUrlInput, setDocUrlInput] = useState('');

  const [activeDoc, setActiveDoc] = useState<ParsedGoogleDocContent | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);

  const [customTitle, setCustomTitle] = useState('');
  const [customBody, setCustomBody] = useState('');
  const [appendText, setAppendText] = useState('');

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);
  const [executingAction, setExecutingAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const financials = useMemo(
    () => calculateFinancialSummary(orders, posBills, expenses),
    [orders, posBills, expenses]
  );

  const templates = useMemo(
    () =>
      getStoreDocTemplates(
        {
          products,
          orders,
          posBills,
          grossRevenue: financials.grossRevenue,
          netProfit: financials.netProfit,
        },
        lang
      ),
    [financials.grossRevenue, financials.netProfit, lang, orders, posBills, products]
  );

  const loadDocsList = useCallback(async (queryText?: string) => {
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const files = await listGoogleDocsFromDrive(queryText);
      setDocsList(files);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsAuth(true);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to list Google Docs');
      }
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    return initGoogleDriveAuth(
      (user) => {
        setAuthUser(user);
        setNeedsAuth(false);
        loadDocsList().catch(() => {});
      },
      () => {
        setAuthUser(null);
        setNeedsAuth(true);
      }
    );
  }, [loadDocsList]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setErrorMsg(null);
    try {
      const result = await signInWithGoogleDrive();
      if (result) {
        setAuthUser(result.user);
        setNeedsAuth(false);
        notify(
          lang === 'bn' ? 'Google Docs সংযুক্ত হয়েছে' : 'Connected to Google Docs',
          'success'
        );
        await loadDocsList();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    clearGoogleDriveAccessToken();
    await signOutFirebase().catch(() => {});
    setAuthUser(null);
    setNeedsAuth(true);
    setDocsList([]);
    setActiveDoc(null);
  };

  const handleOpenDoc = async (documentId: string) => {
    setLoadingDoc(true);
    setErrorMsg(null);
    try {
      const raw = await getGoogleDoc(documentId);
      setActiveDoc(extractPlainTextFromGoogleDoc(raw));
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsAuth(true);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load document');
      }
    } finally {
      setLoadingDoc(false);
    }
  };

  const handleOpenByUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const docId = extractGoogleDocId(docUrlInput);
    if (!docId) {
      setErrorMsg(
        lang === 'bn'
          ? 'সঠিক Google Docs লিংক বা Document ID দিন।'
          : 'Please paste a valid Google Docs URL or Document ID.'
      );
      return;
    }
    await handleOpenDoc(docId);
    setDocUrlInput('');
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirm || executingAction) return;
    setExecutingAction(true);
    setErrorMsg(null);

    try {
      if (pendingConfirm.kind === 'create-template') {
        const created = await createGoogleDoc(
          pendingConfirm.template.title,
          pendingConfirm.template.bodyText
        );
        const parsed = extractPlainTextFromGoogleDoc(created);
        setActiveDoc(parsed);
        notify(
          lang === 'bn'
            ? `"${parsed.title}" Google Docs-এ তৈরি হয়েছে`
            : `Created "${parsed.title}" in Google Docs`,
          'success'
        );
        await loadDocsList(searchQuery);
      } else if (pendingConfirm.kind === 'create-custom') {
        const created = await createGoogleDoc(
          pendingConfirm.title,
          pendingConfirm.bodyText
        );
        const parsed = extractPlainTextFromGoogleDoc(created);
        setActiveDoc(parsed);
        setCustomTitle('');
        setCustomBody('');
        notify(
          lang === 'bn'
            ? `"${parsed.title}" তৈরি হয়েছে`
            : `Created "${parsed.title}" in Google Docs`,
          'success'
        );
        await loadDocsList(searchQuery);
      } else if (pendingConfirm.kind === 'append-text') {
        const updated = await appendTextToGoogleDoc(
          pendingConfirm.documentId,
          pendingConfirm.textToAppend,
          pendingConfirm.endIndex
        );
        setActiveDoc(extractPlainTextFromGoogleDoc(updated));
        setAppendText('');
        notify(
          lang === 'bn'
            ? 'ডকুমেন্টে নতুন লেখা যোগ হয়েছে'
            : 'Appended text to Google Doc',
          'success'
        );
      }
      setPendingConfirm(null);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setNeedsAuth(true);
        setPendingConfirm(null);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Google Docs operation failed');
      }
    } finally {
      setExecutingAction(false);
    }
  };

  return (
    <div data-testid="docs-panel" className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl bg-[#F0FDF4] border border-emerald-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center text-[#15803D] shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#14532D]">
              {lang === 'bn'
                ? 'Google Docs — দোকানের রিপোর্ট ও মেমো'
                : 'Google Docs — Store Reports & Memos'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {lang === 'bn'
                ? 'দৈনিক ক্লোজিং রিপোর্ট, সাপ্লায়ার রিস্টক মেমো এবং পাইকারি রেট কার্ড তৈরি করুন, পড়ুন ও আপডেট করুন।'
                : 'Create daily closing reports, supplier restock memos, and wholesale rate sheets directly in Google Docs.'}
            </p>
          </div>
        </div>

        {!needsAuth && authUser && (
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-lg bg-white border border-emerald-200 px-2.5 py-1 font-semibold text-[#14532D]">
              {authUser.email || authUser.displayName}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-[#DC2626] flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Dismiss error"
            className="text-red-500 hover:text-red-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Auth Gate */}
      {needsAuth ? (
        <div
          data-testid="docs-auth-gate"
          className="rounded-2xl bg-white border border-slate-200 p-8 sm:p-10 text-center max-w-xl mx-auto shadow-xs space-y-5"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#F0FDF4] border border-emerald-200 flex items-center justify-center text-[#15803D] mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-extrabold text-slate-900">
              {lang === 'bn'
                ? 'Google Docs সংযুক্ত করতে Google দিয়ে সাইন ইন করুন'
                : 'Sign in with Google to Connect Google Docs'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
              {lang === 'bn'
                ? 'আপনার দোকানের Google Docs দেখুন, ১-ক্লিকে ক্লোজিং রিপোর্ট বা রিস্টক মেমো তৈরি করুন এবং নোট যোগ করুন। প্রতিটি তৈরি বা সম্পাদনার আগে আপনার অনুমতি নেওয়া হবে।'
                : 'Browse your store documents, generate 1-click closing reports or supplier memos, and append notes safely. Every creation or edit requires explicit confirmation.'}
            </p>
          </div>

          <div className="flex justify-center">
            <GoogleSignInButton
              onClick={handleGoogleSignIn}
              loading={signingIn}
              testId="docs-google-signin-btn"
              label={lang === 'bn' ? 'Google দিয়ে সাইন ইন করুন' : 'Sign in with Google'}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 text-left">
            <div className="rounded-xl bg-[#F0FDF4] p-3">
              <div className="text-xs font-extrabold text-[#14532D]">
                {lang === 'bn' ? '১-ক্লিক স্টোর রিপোর্ট' : '1-Click Store Docs'}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {lang === 'bn'
                  ? 'ক্লোজিং রিপোর্ট, রিস্টক ও রেট কার্ড'
                  : 'Closing report, restock & wholesale list'}
              </div>
            </div>
            <div className="rounded-xl bg-[#F0FDF4] p-3">
              <div className="text-xs font-extrabold text-[#14532D]">
                {lang === 'bn' ? 'ডক রিডার ও নোট' : 'Doc Reader & Notes'}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {lang === 'bn'
                  ? 'ড্রাইভ থেকে পড়ুন ও আপডেট যোগ করুন'
                  : 'Open from Drive & append updates'}
              </div>
            </div>
            <div className="rounded-xl bg-[#F0FDF4] p-3">
              <div className="text-xs font-extrabold text-[#14532D]">
                {lang === 'bn' ? 'নিরাপদ কনফার্মেশন' : 'Safe Confirmations'}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {lang === 'bn'
                  ? 'প্রতিটি পরিবর্তনের আগে যাচাই'
                  : 'Explicit approval before writes'}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* 1-Click Store Document Templates */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#14532D]">
              <Sparkles className="w-4 h-4 text-[#15803D]" />
              <span>
                {lang === 'bn'
                  ? '১-ক্লিক স্টোর ডকুমেন্ট টেমপ্লেট'
                  : '1-Click Store Document Templates'}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-xl border border-emerald-200/80 bg-[#F0FDF4]/60 p-3.5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">{tpl.title}</div>
                    <p className="text-[11px] text-slate-600 mt-1">{tpl.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingConfirm({ kind: 'create-template', template: tpl })}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3 py-2 text-xs font-bold text-white hover:bg-[#14532D] transition-colors"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'Google Doc তৈরি করুন' : 'Create Google Doc'}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Browse Drive Docs + Paste URL + Custom Doc */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                    <FolderOpen className="w-4 h-4 text-[#15803D]" />
                    <span>{lang === 'bn' ? 'আপনার Google Docs' : 'Your Google Docs'}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => loadDocsList(searchQuery)}
                    disabled={loadingList}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingList ? 'animate-spin' : ''}`} />
                    <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    loadDocsList(searchQuery);
                  }}
                  className="flex gap-1.5"
                >
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={lang === 'bn' ? 'ডক খুঁজুন...' : 'Search documents...'}
                      className="w-full rounded-lg border border-slate-200 pl-8 pr-2.5 py-1.5 text-xs focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                  >
                    {lang === 'bn' ? 'খুঁজুন' : 'Search'}
                  </button>
                </form>

                <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                  {loadingList ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading documents...'}
                    </div>
                  ) : docsList.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      {lang === 'bn'
                        ? 'কোনো Google Doc পাওয়া যায়নি।'
                        : 'No Google Docs found yet.'}
                    </div>
                  ) : (
                    docsList.map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => handleOpenDoc(doc.id)}
                        className={`w-full py-2.5 px-2 text-left rounded-lg transition flex items-center justify-between gap-2 ${
                          activeDoc?.documentId === doc.id
                            ? 'bg-[#F0FDF4] text-[#14532D]'
                            : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{doc.name}</div>
                          {doc.modifiedTime && (
                            <div className="text-[10px] text-slate-400">
                              {new Date(doc.modifiedTime).toLocaleString()}
                            </div>
                          )}
                        </div>
                        <FileText className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                      </button>
                    ))
                  )}
                </div>

                {/* Open by URL / ID */}
                <form onSubmit={handleOpenByUrl} className="pt-2 border-t border-slate-100 space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-600">
                    {lang === 'bn' ? 'লিংক বা ডক ID দিয়ে খুলুন' : 'Open by Google Docs URL or ID'}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={docUrlInput}
                      onChange={(e) => setDocUrlInput(e.target.value)}
                      placeholder="https://docs.google.com/document/d/..."
                      className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-[#15803D] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-emerald-300 bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100"
                    >
                      {lang === 'bn' ? 'খুলুন' : 'Open'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Create Custom Document */}
              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                <h3 className="text-xs font-extrabold text-slate-800">
                  {lang === 'bn' ? 'নতুন কাস্টম ডকুমেন্ট তৈরি করুন' : 'Create Custom Document'}
                </h3>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={lang === 'bn' ? 'ডকুমেন্টের শিরোনাম' : 'Document title'}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                />
                <textarea
                  rows={3}
                  value={customBody}
                  onChange={(e) => setCustomBody(e.target.value)}
                  placeholder={
                    lang === 'bn' ? 'প্রাথমিক লেখা (ঐচ্ছিক)...' : 'Initial content (optional)...'
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!customTitle.trim()}
                  onClick={() =>
                    setPendingConfirm({
                      kind: 'create-custom',
                      title: customTitle.trim(),
                      bodyText: customBody.trim(),
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#15803D] px-3 py-2 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-45"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'নতুন ডক তৈরি করুন' : 'Create New Google Doc'}</span>
                </button>
              </div>
            </div>

            {/* Right: Active Document Viewer & Append Form */}
            <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
              {loadingDoc ? (
                <div className="py-16 text-center text-xs text-slate-400">
                  {lang === 'bn' ? 'ডকুমেন্ট লোড হচ্ছে...' : 'Loading Google Doc content...'}
                </div>
              ) : !activeDoc ? (
                <div className="py-16 text-center space-y-2">
                  <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs font-semibold text-slate-500">
                    {lang === 'bn'
                      ? 'বাম দিক থেকে কোনো Google Doc নির্বাচন করুন বা নতুন রিপোর্ট তৈরি করুন।'
                      : 'Select a Google Doc from the list or create a store template to inspect & append notes.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#14532D]">{activeDoc.title}</h3>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {activeDoc.wordCount} {lang === 'bn' ? 'শব্দ' : 'words'} ·{' '}
                        {activeDoc.charCount} {lang === 'bn' ? 'অক্ষর' : 'chars'}
                      </div>
                    </div>
                    <a
                      href={`https://docs.google.com/document/d/${encodeURIComponent(activeDoc.documentId)}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100"
                    >
                      <span>{lang === 'bn' ? 'Google Docs-এ খুলুন' : 'Open in Google Docs'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <pre className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-800 whitespace-pre-wrap font-sans max-h-80 overflow-y-auto leading-relaxed">
                    {activeDoc.plainText ||
                      (lang === 'bn' ? '(ডকুমেন্টটি এখনো খালি আছে)' : '(Document is currently empty)')}
                  </pre>

                  {/* Append Notes Section */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <label className="text-xs font-bold text-slate-700">
                      {lang === 'bn' ? 'ডকুমেন্টের শেষে নতুন নোট যোগ করুন' : 'Append Update / Note to Document'}
                    </label>
                    <textarea
                      rows={3}
                      value={appendText}
                      onChange={(e) => setAppendText(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? 'ডকুমেন্টের শেষে যে তথ্য যোগ করতে চান তা লিখুন...'
                          : 'Write the update or closing note to append...'
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!appendText.trim()}
                      onClick={() =>
                        setPendingConfirm({
                          kind: 'append-text',
                          documentId: activeDoc.documentId,
                          docTitle: activeDoc.title,
                          textToAppend: appendText.trim(),
                          endIndex: activeDoc.endIndex,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-45"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'ডকুমেন্টে যোগ করুন' : 'Append to Google Doc'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Explicit Confirmation Modal before any write/create */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="docs-confirm-modal"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {lang === 'bn' ? 'Google Docs পরিবর্তন নিশ্চিত করুন' : 'Confirm Google Docs Change'}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {pendingConfirm.kind === 'create-template'
                    ? lang === 'bn'
                      ? `আপনার Google Drive-এ "${pendingConfirm.template.title}" নামে নতুন Google Doc তৈরি করা হবে। এগিয়ে যাবেন?`
                      : `This will create a new Google Doc titled "${pendingConfirm.template.title}" in your Google Drive. Proceed?`
                    : pendingConfirm.kind === 'create-custom'
                      ? lang === 'bn'
                        ? `আপনার Google Drive-এ "${pendingConfirm.title}" নামে নতুন Google Doc তৈরি করা হবে। এগিয়ে যাবেন?`
                        : `This will create a new Google Doc titled "${pendingConfirm.title}" in your Google Drive. Proceed?`
                      : lang === 'bn'
                        ? `"${pendingConfirm.docTitle}" ডকুমেন্টের শেষে আপনার নতুন লেখাটি স্থায়ীভাবে যোগ করা হবে। নিশ্চিত করুন।`
                        : `This will append your text to the end of "${pendingConfirm.docTitle}" in Google Docs. Confirm to proceed.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={executingAction}
                onClick={() => setPendingConfirm(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={executingAction}
                onClick={executeConfirmedAction}
                data-testid="docs-confirm-proceed-btn"
                className="rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-50"
              >
                {executingAction
                  ? lang === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : lang === 'bn'
                    ? 'নিশ্চিত করুন'
                    : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
