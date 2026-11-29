import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  FileText,
  Inbox,
  LogOut,
  Mail,
  MailOpen,
  Package,
  PenSquare,
  RefreshCw,
  Reply,
  Search,
  Send,
  ShoppingBag,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STORE_INFO } from '../../data/storeConfig';
import { calculateFinancialSummary, computeUdharSummary } from '../../utils/storeLogic';
import {
  clearGoogleDriveAccessToken,
  DriveAuthError,
  getGoogleDriveAccessToken,
  initGoogleDriveAuth,
  signInWithGoogleDrive,
} from '../../lib/googleDrive';
import {
  createGmailDraft,
  getGmailMessageFull,
  getGmailProfile,
  GmailProfile,
  listGmailMessages,
  modifyGmailMessageLabels,
  sendGmailMessage,
  trashGmailMessage,
} from '../../lib/googleGmail';
import {
  buildDailyStoreSummaryEmailTemplate,
  buildOrderReceiptEmailTemplate,
  buildSupplierRestockEmailTemplate,
  ComposeEmailPayload,
  extractEmailAddress,
  GmailMessageSummary,
  validateEmailRecipient,
} from '../../utils/gmailLogic';
import { GoogleSignInButton } from '../shared/GoogleSignInButton';

type MailFolder = 'INBOX' | 'SENT' | 'STARRED' | 'DRAFT' | 'ALL';

type PendingGmailMutation =
  | { kind: 'send'; payload: ComposeEmailPayload }
  | { kind: 'draft'; payload: ComposeEmailPayload }
  | { kind: 'trash'; message: GmailMessageSummary }
  | { kind: 'archive'; message: GmailMessageSummary }
  | { kind: 'toggle-read'; message: GmailMessageSummary; markAsRead: boolean }
  | { kind: 'toggle-star'; message: GmailMessageSummary; star: boolean };

export const GmailPanel: React.FC = () => {
  const {
    lang,
    products = [],
    orders = [],
    posBills = [],
    udharAccounts = [],
    expenses = [],
    notify,
  } = useStore();

  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() => getGoogleDriveAccessToken());
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getGoogleDriveAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [profile, setProfile] = useState<GmailProfile | null>(null);
  const [folder, setFolder] = useState<MailFolder>('INBOX');
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const [selectedMessage, setSelectedMessage] = useState<GmailMessageSummary | null>(null);
  const [loadingMessage, setLoadingMessage] = useState(false);

  // Compose state
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [selectedOrderIdForTemplate, setSelectedOrderIdForTemplate] = useState<string>(
    orders[0]?.id || ''
  );

  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [pendingMutation, setPendingMutation] = useState<PendingGmailMutation | null>(null);

  const financials = useMemo(
    () => calculateFinancialSummary(orders, posBills, expenses),
    [expenses, orders, posBills]
  );
  const udharSummary = useMemo(() => computeUdharSummary(udharAccounts), [udharAccounts]);
  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= p.lowStockThreshold),
    [products]
  );
  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled').length,
    [orders]
  );

  useEffect(() => {
    const unsubscribe = initGoogleDriveAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
        setNeedsAuth(false);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
      }
    );
    return unsubscribe;
  }, []);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof DriveAuthError) {
        setAccessToken(null);
        setNeedsAuth(true);
        setErrorBanner(
          lang === 'bn'
            ? 'Google সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার Google দিয়ে সাইন ইন করুন।'
            : err.message
        );
        return;
      }
      setErrorBanner(err instanceof Error ? err.message : String(err));
    },
    [lang]
  );

  const loadMailbox = useCallback(
    async (token: string, targetFolder: MailFolder, query: string) => {
      setLoadingList(true);
      setErrorBanner(null);
      try {
        const [prof, msgs] = await Promise.all([
          getGmailProfile(token),
          listGmailMessages(token, {
            labelId: targetFolder,
            query,
            maxResults: 15,
          }),
        ]);
        setProfile(prof);
        setMessages(msgs);
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingList(false);
      }
    },
    [handleApiError]
  );

  useEffect(() => {
    if (accessToken && !needsAuth) {
      void loadMailbox(accessToken, folder, activeSearch);
    }
  }, [accessToken, activeSearch, folder, loadMailbox, needsAuth]);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setErrorBanner(null);
    try {
      const result = await signInWithGoogleDrive();
      setGoogleUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      notify(
        lang === 'bn'
          ? 'Gmail সফলভাবে সংযুক্ত হয়েছে!'
          : 'Connected to Gmail successfully!',
        'success'
      );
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
    setProfile(null);
    setMessages([]);
    setSelectedMessage(null);
    notify(
      lang === 'bn' ? 'Gmail সেশন সংযোগ বিচ্ছিন্ন হয়েছে।' : 'Disconnected Gmail session.',
      'success'
    );
  };

  const handleOpenMessage = async (summary: GmailMessageSummary) => {
    if (!accessToken) return;
    setComposeOpen(false);
    setLoadingMessage(true);
    setErrorBanner(null);
    try {
      const full = await getGmailMessageFull(accessToken, summary.id);
      setSelectedMessage(full);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoadingMessage(false);
    }
  };

  const openTemplateInComposer = (template: ComposeEmailPayload) => {
    setComposeTo(template.to);
    setComposeSubject(template.subject);
    setComposeBody(template.body);
    setSelectedMessage(null);
    setComposeOpen(true);
  };

  const handlePrefillDailyReport = () => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const tpl = buildDailyStoreSummaryEmailTemplate({
      dateStr: todayStr,
      totalRevenue: financials.grossRevenue,
      onlineOrdersCount: orders.length,
      posBillsCount: posBills.length,
      pendingOrdersCount,
      totalUdharDue: udharSummary.totalMarketDue,
      lowStockCount: lowStockProducts.length,
      lang,
    });
    openTemplateInComposer(tpl);
  };

  const handlePrefillOrderBill = () => {
    const targetOrder = orders.find((o) => o.id === selectedOrderIdForTemplate) || orders[0];
    if (!targetOrder) {
      notify(lang === 'bn' ? 'কোনো অর্ডার পাওয়া যায়নি।' : 'No orders available yet.', 'warning');
      return;
    }
    const tpl = buildOrderReceiptEmailTemplate(targetOrder, STORE_INFO.email, lang);
    openTemplateInComposer(tpl);
  };

  const handlePrefillRestock = () => {
    const tpl = buildSupplierRestockEmailTemplate(lowStockProducts, '', lang);
    openTemplateInComposer(tpl);
  };

  const handleRequestComposeAction = (kind: 'send' | 'draft') => {
    setErrorBanner(null);
    if (!validateEmailRecipient(composeTo)) {
      setErrorBanner(
        lang === 'bn'
          ? 'অনুগ্রহ করে সঠিক প্রাপকের ইমেইল ঠিকানা লিখুন।'
          : 'Please enter a valid recipient email address.'
      );
      return;
    }
    if (!composeSubject.trim()) {
      setErrorBanner(
        lang === 'bn'
          ? 'অনুগ্রহ করে ইমেইলের বিষয় (Subject) লিখুন।'
          : 'Please enter an email subject.'
      );
      return;
    }
    setPendingMutation({
      kind,
      payload: {
        to: composeTo.trim(),
        subject: composeSubject.trim(),
        body: composeBody,
      },
    });
  };

  const executeConfirmedMutation = async () => {
    if (!pendingMutation || !accessToken) return;
    const action = pendingMutation;
    setPendingMutation(null);
    setErrorBanner(null);

    try {
      if (action.kind === 'send') {
        setBusyMessage(lang === 'bn' ? 'ইমেইল পাঠানো হচ্ছে...' : 'Sending email via Gmail...');
        await sendGmailMessage(accessToken, action.payload);
        setComposeOpen(false);
        setComposeTo('');
        setComposeSubject('');
        setComposeBody('');
        notify(
          lang === 'bn'
            ? `${action.payload.to}-এ ইমেইল পাঠানো হয়েছে!`
            : `Email sent to ${action.payload.to}!`,
          'success'
        );
        await loadMailbox(accessToken, folder, activeSearch);
      } else if (action.kind === 'draft') {
        setBusyMessage(lang === 'bn' ? 'ড্রাফট সংরক্ষণ হচ্ছে...' : 'Saving Gmail draft...');
        await createGmailDraft(accessToken, action.payload);
        setComposeOpen(false);
        notify(
          lang === 'bn' ? 'Gmail ড্রাফটে সংরক্ষিত হয়েছে।' : 'Saved to Gmail Drafts.',
          'success'
        );
        await loadMailbox(accessToken, folder, activeSearch);
      } else if (action.kind === 'trash') {
        setBusyMessage(lang === 'bn' ? 'ট্র্যাশে পাঠানো হচ্ছে...' : 'Moving message to Trash...');
        await trashGmailMessage(accessToken, action.message.id);
        if (selectedMessage?.id === action.message.id) {
          setSelectedMessage(null);
        }
        notify(
          lang === 'bn' ? 'ইমেইল ট্র্যাশে সরানো হয়েছে।' : 'Message moved to Trash.',
          'success'
        );
        await loadMailbox(accessToken, folder, activeSearch);
      } else if (action.kind === 'archive') {
        setBusyMessage(lang === 'bn' ? 'আর্কাইভ করা হচ্ছে...' : 'Archiving message...');
        await modifyGmailMessageLabels(accessToken, action.message.id, {
          removeLabelIds: ['INBOX'],
        });
        if (selectedMessage?.id === action.message.id) {
          setSelectedMessage(null);
        }
        notify(lang === 'bn' ? 'ইমেইল আর্কাইভ হয়েছে।' : 'Message archived.', 'success');
        await loadMailbox(accessToken, folder, activeSearch);
      } else if (action.kind === 'toggle-read') {
        setBusyMessage(lang === 'bn' ? 'স্ট্যাটাস আপডেট হচ্ছে...' : 'Updating read status...');
        await modifyGmailMessageLabels(accessToken, action.message.id, {
          addLabelIds: action.markAsRead ? [] : ['UNREAD'],
          removeLabelIds: action.markAsRead ? ['UNREAD'] : [],
        });
        if (selectedMessage?.id === action.message.id) {
          setSelectedMessage({ ...selectedMessage, isUnread: !action.markAsRead });
        }
        notify(
          action.markAsRead
            ? lang === 'bn'
              ? 'পঠিত হিসেবে চিহ্নিত হয়েছে।'
              : 'Marked as read.'
            : lang === 'bn'
              ? 'অপঠিত হিসেবে চিহ্নিত হয়েছে।'
              : 'Marked as unread.',
          'success'
        );
        await loadMailbox(accessToken, folder, activeSearch);
      } else if (action.kind === 'toggle-star') {
        setBusyMessage(lang === 'bn' ? 'স্টার আপডেট হচ্ছে...' : 'Updating star...');
        await modifyGmailMessageLabels(accessToken, action.message.id, {
          addLabelIds: action.star ? ['STARRED'] : [],
          removeLabelIds: action.star ? [] : ['STARRED'],
        });
        if (selectedMessage?.id === action.message.id) {
          setSelectedMessage({ ...selectedMessage, isStarred: action.star });
        }
        await loadMailbox(accessToken, folder, activeSearch);
      }
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyMessage(null);
    }
  };

  const folderButtons: { id: MailFolder; labelEn: string; labelBn: string }[] = [
    { id: 'INBOX', labelEn: 'Inbox', labelBn: 'ইনবক্স' },
    { id: 'STARRED', labelEn: 'Starred', labelBn: 'স্টার করা' },
    { id: 'SENT', labelEn: 'Sent', labelBn: 'পাঠানো' },
    { id: 'DRAFT', labelEn: 'Drafts', labelBn: 'ড্রাফট' },
    { id: 'ALL', labelEn: 'All Mail', labelBn: 'সব মেইল' },
  ];

  return (
    <div className="space-y-5" data-testid="gmail-panel">
      {/* Header Banner */}
      <div className="rounded-2xl bg-white border border-emerald-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#F0FDF4] border border-emerald-200 flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5 text-[#15803D]" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#14532D]">
              {lang === 'bn'
                ? 'Gmail স্টোর মেইল ও অটো-রিপোর্ট'
                : 'Gmail Store Mail & Reports'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              {lang === 'bn'
                ? 'ইনবক্স পড়ুন, গ্রাহকদের অর্ডার বিল ইমেইল করুন, সাপ্লায়ারদের রিস্টক অনুরোধ পাঠান এবং দৈনিক সেলস রিপোর্ট পাঠান।'
                : 'Read your store inbox, email customer order invoices, send supplier restock inquiries, and email daily sales summaries.'}
            </p>
          </div>
        </div>

        {!needsAuth && accessToken && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="gmail-compose-open-btn"
              onClick={() => {
                setSelectedMessage(null);
                setComposeOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D] transition-colors"
            >
              <PenSquare className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'নতুন ইমেইল' : 'Compose Email'}</span>
            </button>
            <button
              type="button"
              onClick={() => loadMailbox(accessToken, folder, activeSearch)}
              disabled={loadingList}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-100 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
              <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-[#DC2626] hover:border-red-200"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'বিচ্ছিন্ন' : 'Disconnect'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Error / Busy Status */}
      {errorBanner && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-[#DC2626] flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorBanner}</span>
          </span>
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

      {busyMessage && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-[#14532D] flex items-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-[#15803D]" />
          <span>{busyMessage}</span>
        </div>
      )}

      {/* Sign-In Gate */}
      {needsAuth || !accessToken ? (
        <div
          data-testid="gmail-auth-gate"
          className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-5 max-w-xl mx-auto"
        >
          <div className="w-14 h-14 rounded-2xl bg-[#F0FDF4] border border-emerald-200 text-[#15803D] flex items-center justify-center mx-auto">
            <Mail className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-base font-extrabold text-slate-900">
              {lang === 'bn'
                ? 'Gmail সংযুক্ত করতে Google দিয়ে সাইন ইন করুন'
                : 'Sign in with Google to Connect Gmail'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
              {lang === 'bn'
                ? 'আপনার দোকানের Gmail ইনবক্স দেখুন, গ্রাহকদের অর্ডার বিল ও সাপ্লায়ারদের রিস্টক ইমেইল পাঠান। প্রতিটি ইমেইল পাঠানো বা পরিবর্তনের আগে আপনার অনুমতি নেওয়া হবে।'
                : 'Read your store Gmail inbox, send order bills to customers, and email supplier restock requests. Every send, draft, archive, or delete action requires explicit confirmation.'}
            </p>
          </div>
          <div className="flex justify-center">
            <GoogleSignInButton
              onClick={handleGoogleLogin}
              loading={isLoggingIn}
              label={lang === 'bn' ? 'Google দিয়ে সাইন ইন করুন' : 'Sign in with Google'}
              testId="gmail-google-signin-btn"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-left text-[11px] text-slate-600">
            <div className="rounded-xl bg-[#F0FDF4] p-3">
              <div className="font-bold text-[#14532D]">
                {lang === 'bn' ? 'লাইভ ইনবক্স ও সার্চ' : 'Live Inbox & Search'}
              </div>
              <div className="mt-0.5">
                {lang === 'bn' ? 'ইনবক্স, স্টার, পাঠানো ও ড্রাফট দেখুন' : 'Browse Inbox, Sent, Starred & Drafts'}
              </div>
            </div>
            <div className="rounded-xl bg-[#F0FDF4] p-3">
              <div className="font-bold text-[#14532D]">
                {lang === 'bn' ? '১-ক্লিক স্টোর টেমপ্লেট' : '1-Click Store Templates'}
              </div>
              <div className="mt-0.5">
                {lang === 'bn' ? 'দৈনিক রিপোর্ট, বিল ও রিস্টক মেইল' : 'Daily summary, order bills & restock'}
              </div>
            </div>
            <div className="rounded-xl bg-[#F0FDF4] p-3">
              <div className="font-bold text-[#14532D]">
                {lang === 'bn' ? 'নিরাপদ কনফার্মেশন' : 'Safe Confirmations'}
              </div>
              <div className="mt-0.5">
                {lang === 'bn' ? 'প্রতিটি মেইল পাঠানোর আগে যাচাই' : 'Explicit approval before every send/trash'}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Connected Account & Store Quick Email Templates */}
          <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold text-[#14532D]">
                <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                <span>{profile?.emailAddress || googleUser?.email || STORE_INFO.email}</span>
              </div>
              {profile && (
                <span className="font-mono text-[11px] text-slate-500">
                  {profile.messagesTotal.toLocaleString()} {lang === 'bn' ? 'মোট মেইল' : 'total messages'}
                </span>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mr-1">
                {lang === 'bn' ? 'দ্রুত স্টোর ইমেইল:' : 'Quick Store Emails:'}
              </span>
              <button
                type="button"
                data-testid="gmail-template-daily-btn"
                onClick={handlePrefillDailyReport}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100"
              >
                <FileText className="w-3.5 h-3.5 text-[#15803D]" />
                <span>{lang === 'bn' ? 'দৈনিক রিপোর্ট ইমেইল' : 'Daily Sales Report'}</span>
              </button>

              {orders.length > 0 && (
                <div className="inline-flex items-center gap-1.5">
                  <select
                    aria-label="Select order for email bill"
                    value={selectedOrderIdForTemplate}
                    onChange={(e) => setSelectedOrderIdForTemplate(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono text-slate-700"
                  >
                    {orders.slice(0, 10).map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.orderCode} · {o.customerName}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    data-testid="gmail-template-order-btn"
                    onClick={handlePrefillOrderBill}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>{lang === 'bn' ? 'অর্ডার বিল ইমেইল' : 'Order Bill Email'}</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                data-testid="gmail-template-restock-btn"
                onClick={handlePrefillRestock}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                <Package className="w-3.5 h-3.5 text-amber-700" />
                <span>
                  {lang === 'bn'
                    ? `সাপ্লায়ার রিস্টক (${lowStockProducts.length})`
                    : `Supplier Restock (${lowStockProducts.length})`}
                </span>
              </button>
            </div>
          </div>

          {/* Folder Tabs + Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {folderButtons.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFolder(f.id);
                    setSelectedMessage(null);
                  }}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    folder === f.id
                      ? 'bg-[#15803D] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-[#F0FDF4]'
                  }`}
                >
                  {lang === 'bn' ? f.labelBn : f.labelEn}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setActiveSearch(searchInput.trim());
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={lang === 'bn' ? 'Gmail সার্চ করুন...' : 'Search Gmail messages...'}
                  className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs focus:border-[#15803D] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#14532D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#15803D]"
              >
                {lang === 'bn' ? 'খুঁজুন' : 'Search'}
              </button>
            </form>
          </div>

          {/* Main Split View: Messages List + Reader / Composer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Message List */}
            <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <Inbox className="w-3.5 h-3.5 text-[#15803D]" />
                  <span>{folder}</span>
                </span>
                <span>{messages.length}</span>
              </div>

              {loadingList ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  {lang === 'bn' ? 'ইমেইল লোড হচ্ছে...' : 'Loading Gmail messages...'}
                </div>
              ) : messages.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  {lang === 'bn' ? 'কোনো ইমেইল পাওয়া যায়নি।' : 'No messages found in this view.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
                  {messages.map((msg) => {
                    const isActive = selectedMessage?.id === msg.id;
                    return (
                      <button
                        key={msg.id}
                        type="button"
                        onClick={() => handleOpenMessage(msg)}
                        className={`w-full text-left px-4 py-3 transition-colors space-y-1 ${
                          isActive
                            ? 'bg-[#F0FDF4] border-l-4 border-l-[#15803D]'
                            : msg.isUnread
                              ? 'bg-emerald-50/30 hover:bg-slate-50'
                              : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs truncate ${
                              msg.isUnread
                                ? 'font-extrabold text-slate-900'
                                : 'font-semibold text-slate-700'
                            }`}
                          >
                            {msg.from}
                          </span>
                          {msg.isStarred && (
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                          )}
                        </div>
                        <div
                          className={`text-xs truncate ${
                            msg.isUnread ? 'font-bold text-[#14532D]' : 'text-slate-800'
                          }`}
                        >
                          {msg.subject}
                        </div>
                        <div className="text-[11px] text-slate-500 line-clamp-1">{msg.snippet}</div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Pane: Composer OR Reader */}
            <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 min-h-[380px]">
              {composeOpen ? (
                <div className="space-y-4" data-testid="gmail-composer">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-extrabold text-[#14532D] flex items-center gap-2">
                      <PenSquare className="w-4 h-4 text-[#15803D]" />
                      <span>{lang === 'bn' ? 'ইমেইল লিখুন' : 'Compose Email'}</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setComposeOpen(false)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {lang === 'bn' ? 'প্রাপক (To)' : 'To'} *
                      </label>
                      <input
                        type="email"
                        data-testid="gmail-compose-to"
                        value={composeTo}
                        onChange={(e) => setComposeTo(e.target.value)}
                        placeholder="customer@example.com"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {lang === 'bn' ? 'বিষয় (Subject)' : 'Subject'} *
                      </label>
                      <input
                        type="text"
                        data-testid="gmail-compose-subject"
                        value={composeSubject}
                        onChange={(e) => setComposeSubject(e.target.value)}
                        placeholder="SHAJAHAN MINI SUPER STORE — Order Update"
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        {lang === 'bn' ? 'বার্তা (Message)' : 'Message'}
                      </label>
                      <textarea
                        rows={10}
                        data-testid="gmail-compose-body"
                        value={composeBody}
                        onChange={(e) => setComposeBody(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono leading-relaxed focus:border-[#15803D] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      data-testid="gmail-send-btn"
                      onClick={() => handleRequestComposeAction('send')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{lang === 'bn' ? 'ইমেইল পাঠান' : 'Send Email'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="gmail-save-draft-btn"
                      onClick={() => handleRequestComposeAction('draft')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-4 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-100"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#15803D]" />
                      <span>{lang === 'bn' ? 'ড্রাফটে সেভ করুন' : 'Save Draft'}</span>
                    </button>
                  </div>
                </div>
              ) : loadingMessage ? (
                <div className="py-16 text-center text-xs text-slate-500">
                  {lang === 'bn' ? 'ইমেইল খোলা হচ্ছে...' : 'Loading email content...'}
                </div>
              ) : selectedMessage ? (
                <div className="space-y-4">
                  <div className="border-b border-slate-100 pb-3 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-extrabold text-slate-900">
                        {selectedMessage.subject}
                      </h3>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          title={lang === 'bn' ? 'উত্তর দিন' : 'Reply'}
                          onClick={() => {
                            setComposeTo(extractEmailAddress(selectedMessage.from));
                            setComposeSubject(
                              selectedMessage.subject.startsWith('Re:')
                                ? selectedMessage.subject
                                : `Re: ${selectedMessage.subject}`
                            );
                            setComposeBody('');
                            setComposeOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-2.5 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100"
                        >
                          <Reply className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'রিপ্লাই' : 'Reply'}</span>
                        </button>
                        <button
                          type="button"
                          title={selectedMessage.isStarred ? 'Unstar' : 'Star'}
                          onClick={() =>
                            setPendingMutation({
                              kind: 'toggle-star',
                              message: selectedMessage,
                              star: !selectedMessage.isStarred,
                            })
                          }
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-amber-50"
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              selectedMessage.isStarred
                                ? 'text-amber-500 fill-amber-400'
                                : 'text-slate-500'
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          title={selectedMessage.isUnread ? 'Mark as Read' : 'Mark as Unread'}
                          onClick={() =>
                            setPendingMutation({
                              kind: 'toggle-read',
                              message: selectedMessage,
                              markAsRead: selectedMessage.isUnread,
                            })
                          }
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          <MailOpen className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title={lang === 'bn' ? 'আর্কাইভ' : 'Archive'}
                          onClick={() =>
                            setPendingMutation({ kind: 'archive', message: selectedMessage })
                          }
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title={lang === 'bn' ? 'ট্র্যাশে সরান' : 'Move to Trash'}
                          onClick={() =>
                            setPendingMutation({ kind: 'trash', message: selectedMessage })
                          }
                          className="p-1.5 rounded-lg border border-red-200 text-[#DC2626] hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="text-xs text-slate-600 space-y-0.5">
                      <div>
                        <span className="font-bold text-slate-700">From:</span> {selectedMessage.from}
                      </div>
                      {selectedMessage.to && (
                        <div>
                          <span className="font-bold text-slate-700">To:</span> {selectedMessage.to}
                        </div>
                      )}
                      {selectedMessage.date && (
                        <div className="text-[11px] text-slate-400">{selectedMessage.date}</div>
                      )}
                    </div>
                  </div>

                  <pre className="whitespace-pre-wrap break-words font-sans text-xs text-slate-800 leading-relaxed max-h-[380px] overflow-y-auto bg-slate-50/70 rounded-xl p-4 border border-slate-100">
                    {selectedMessage.bodyText || selectedMessage.snippet || '(Empty message body)'}
                  </pre>
                </div>
              ) : (
                <div className="py-16 text-center space-y-2 text-xs text-slate-500">
                  <Mail className="w-8 h-8 text-emerald-300 mx-auto" />
                  <p>
                    {lang === 'bn'
                      ? 'পড়ার জন্য বাম দিক থেকে একটি ইমেইল নির্বাচন করুন অথবা "নতুন ইমেইল" বাটনে ক্লিক করুন।'
                      : 'Select an email from the list to read it, or click "Compose Email" to write a message.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Mandatory Explicit Confirmation Dialog for all Gmail mutating/sending/deleting operations */}
      {pendingMutation && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          data-testid="gmail-confirm-modal"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900">
                  {pendingMutation.kind === 'send' &&
                    (lang === 'bn' ? 'Gmail থেকে ইমেইল পাঠাবেন?' : 'Send Email via Gmail?')}
                  {pendingMutation.kind === 'draft' &&
                    (lang === 'bn' ? 'Gmail ড্রাফটে সংরক্ষণ করবেন?' : 'Save Draft to Gmail?')}
                  {pendingMutation.kind === 'trash' &&
                    (lang === 'bn' ? 'ইমেইল ট্র্যাশে সরাবেন?' : 'Move Message to Trash?')}
                  {pendingMutation.kind === 'archive' &&
                    (lang === 'bn' ? 'ইমেইল আর্কাইভ করবেন?' : 'Archive This Message?')}
                  {pendingMutation.kind === 'toggle-read' &&
                    (pendingMutation.markAsRead
                      ? lang === 'bn'
                        ? 'পঠিত হিসেবে চিহ্নিত করবেন?'
                        : 'Mark Message as Read?'
                      : lang === 'bn'
                        ? 'অপঠিত হিসেবে চিহ্নিত করবেন?'
                        : 'Mark Message as Unread?')}
                  {pendingMutation.kind === 'toggle-star' &&
                    (pendingMutation.star
                      ? lang === 'bn'
                        ? 'ইমেইলে স্টার যোগ করবেন?'
                        : 'Add Star to Message?'
                      : lang === 'bn'
                        ? 'ইমেইল থেকে স্টার সরাবেন?'
                        : 'Remove Star from Message?')}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {(pendingMutation.kind === 'send' || pendingMutation.kind === 'draft') && (
                    <>
                      <strong>To:</strong> {pendingMutation.payload.to}
                      <br />
                      <strong>Subject:</strong> {pendingMutation.payload.subject}
                    </>
                  )}
                  {(pendingMutation.kind === 'trash' ||
                    pendingMutation.kind === 'archive' ||
                    pendingMutation.kind === 'toggle-read' ||
                    pendingMutation.kind === 'toggle-star') && (
                    <>
                      <strong>Subject:</strong> {pendingMutation.message.subject}
                      <br />
                      <strong>From:</strong> {pendingMutation.message.from}
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPendingMutation(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {lang === 'bn' ? 'বাতিল করুন' : 'Cancel'}
              </button>
              <button
                type="button"
                data-testid="gmail-confirm-proceed-btn"
                onClick={executeConfirmedMutation}
                className={`rounded-xl px-4 py-2 text-xs font-bold text-white ${
                  pendingMutation.kind === 'trash'
                    ? 'bg-[#DC2626] hover:bg-red-700'
                    : 'bg-[#15803D] hover:bg-[#14532D]'
                }`}
              >
                {pendingMutation.kind === 'send'
                  ? lang === 'bn'
                    ? 'নিশ্চিত করে পাঠান'
                    : 'Confirm & Send'
                  : pendingMutation.kind === 'trash'
                    ? lang === 'bn'
                      ? 'ট্র্যাশে সরান'
                      : 'Move to Trash'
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
