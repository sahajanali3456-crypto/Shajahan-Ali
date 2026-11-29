import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  LogOut,
  Package,
  Pencil,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STORE_INFO } from '../../data/storeConfig';
import { formatRowsToCsv } from '../../utils/storeLogic';
import { formatPosPaymentLabel } from '../../utils/posAnalyticsLogic';
import {
  buildBackupFileName,
  buildStoreBackupJsonPayload,
  classifyDriveMimeType,
  DriveFileItem,
  formatFileSize,
  parseAndValidateStoreBackupJson,
  STORE_DRIVE_FOLDER_NAME,
  StoreBackupKind,
  StoreDriveBackupPayload,
} from '../../utils/driveLogic';
import {
  clearGoogleDriveAccessToken,
  deleteDriveFile,
  downloadDriveFileBlob,
  downloadDriveFileText,
  DriveAuthError,
  ensureStoreBackupFolder,
  getGoogleDriveAccessToken,
  initGoogleDriveAuth,
  listDriveFiles,
  renameDriveFile,
  signInWithGoogleDrive,
  uploadBinaryFileToDrive,
  uploadTextFileToDrive,
} from '../../lib/googleDrive';
import { GoogleSignInButton } from '../shared/GoogleSignInButton';

type PendingDriveMutation =
  | {
      kind: 'backup';
      backupKind: StoreBackupKind;
      fileName: string;
      mimeType: string;
      content: string;
      summary: string;
      existingFileId?: string | null;
    }
  | {
      kind: 'upload-file';
      file: File;
    }
  | {
      kind: 'rename';
      file: DriveFileItem;
      newName: string;
    }
  | {
      kind: 'delete';
      file: DriveFileItem;
    };

export const GoogleDrivePanel: React.FC = () => {
  const {
    lang,
    products = [],
    orders = [],
    posBills = [],
    udharAccounts: udharCustomers = [],
    suppliers = [],
    expenses = [],
    notify,
  } = useStore();

  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() => getGoogleDriveAccessToken());
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getGoogleDriveAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [backupFolder, setBackupFolder] = useState<DriveFileItem | null>(null);
  const [viewScope, setViewScope] = useState<'backups' | 'all'>('backups');
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');

  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Explicit confirmation modal state (mandatory before any Drive mutation/deletion)
  const [pendingMutation, setPendingMutation] = useState<PendingDriveMutation | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Backup JSON inspector modal state
  const [inspectedBackup, setInspectedBackup] = useState<{
    file: DriveFileItem;
    payload: StoreDriveBackupPayload;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsubscribe = initGoogleDriveAuth(
      (user, token) => {
        setDriveUser(user);
        setAccessToken(token);
        setNeedsAuth(false);
      },
      () => {
        setDriveUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
      }
    );
    return unsubscribe;
  }, []);

  const handleAuthExpired = useCallback(
    (err: unknown) => {
      if (err instanceof DriveAuthError) {
        setAccessToken(null);
        setNeedsAuth(true);
        setErrorBanner(
          lang === 'bn'
            ? 'Google Drive সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার Google দিয়ে সাইন ইন করুন।'
            : err.message
        );
        return true;
      }
      const msg = err instanceof Error ? err.message : String(err);
      setErrorBanner(msg);
      return false;
    },
    [lang]
  );

  const loadDriveContents = useCallback(
    async (token: string, scope: 'backups' | 'all', search: string, folderOverride?: DriveFileItem | null) => {
      setLoadingFiles(true);
      setErrorBanner(null);
      try {
        let folder = folderOverride !== undefined ? folderOverride : backupFolder;
        if (!folder) {
          folder = await ensureStoreBackupFolder(token);
          setBackupFolder(folder);
        }
        const list = await listDriveFiles(token, {
          folderId: scope === 'backups' ? folder.id : null,
          search,
          pageSize: 50,
        });
        setFiles(list);
      } catch (err) {
        handleAuthExpired(err);
      } finally {
        setLoadingFiles(false);
      }
    },
    [backupFolder, handleAuthExpired]
  );

  useEffect(() => {
    if (accessToken && !needsAuth) {
      loadDriveContents(accessToken, viewScope, activeSearch);
    }
  }, [accessToken, needsAuth, viewScope, activeSearch, loadDriveContents]);

  const handleGoogleDriveSignIn = async () => {
    setIsLoggingIn(true);
    setErrorBanner(null);
    try {
      const { user, accessToken: token } = await signInWithGoogleDrive();
      setDriveUser(user);
      setAccessToken(token);
      setNeedsAuth(false);
      notify(
        lang === 'bn'
          ? `Google Drive সংযুক্ত হয়েছে (${user.email || user.displayName})`
          : `Connected to Google Drive (${user.email || user.displayName})`,
        'success'
      );
      const folder = await ensureStoreBackupFolder(token);
      setBackupFolder(folder);
      await loadDriveContents(token, viewScope, activeSearch, folder);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorBanner(msg);
      notify(
        lang === 'bn' ? 'Google Drive সাইন-ইন সম্পন্ন হয়নি।' : 'Google Drive sign-in was not completed.',
        'warning'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDisconnectDrive = () => {
    clearGoogleDriveAccessToken();
    setAccessToken(null);
    setNeedsAuth(true);
    setFiles([]);
    setBackupFolder(null);
    setErrorBanner(null);
    notify(
      lang === 'bn' ? 'Google Drive সেশন সংযোগ বিচ্ছিন্ন করা হয়েছে।' : 'Disconnected Google Drive session.',
      'success'
    );
  };

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const prepareStoreBackupMutation = (backupKind: StoreBackupKind) => {
    const fileName = buildBackupFileName(backupKind, todayStr);
    const existing = files.find((f) => f.name === fileName);

    if (backupKind === 'full-backup') {
      const payload = buildStoreBackupJsonPayload({
        storeName: STORE_INFO.name,
        products,
        orders,
        posBills,
        udharCustomers,
        suppliers,
        expenses,
      });
      const content = JSON.stringify(payload, null, 2);
      setPendingMutation({
        kind: 'backup',
        backupKind,
        fileName,
        mimeType: 'application/json',
        content,
        summary:
          lang === 'bn'
            ? `${products.length}টি পণ্য, ${orders.length}টি অর্ডার, ${posBills.length}টি POS বিল এবং ${udharCustomers.length}টি বাকি খাতা অ্যাকাউন্ট`
            : `${products.length} products, ${orders.length} orders, ${posBills.length} POS bills, and ${udharCustomers.length} Udhar accounts`,
        existingFileId: existing?.id || null,
      });
      return;
    }

    if (backupKind === 'products-csv') {
      const content = formatRowsToCsv(
        ['SKU', 'Name (EN)', 'Name (BN)', 'Category', 'MRP', 'Sale Price', 'Cost', 'Wholesale', 'Stock', 'Expiry'],
        products.map((p) => [
          p.sku,
          p.nameEn,
          p.nameBn,
          p.category,
          p.mrp,
          p.salePrice,
          p.purchaseCost,
          p.wholesalePrice,
          p.stock,
          p.expiryDate,
        ])
      );
      setPendingMutation({
        kind: 'backup',
        backupKind,
        fileName,
        mimeType: 'text/csv',
        content,
        summary:
          lang === 'bn'
            ? `${products.length}টি পণ্যের স্টক ও মূল্যের CSV তালিকা`
            : `CSV spreadsheet with ${products.length} products, stock levels, and prices`,
        existingFileId: existing?.id || null,
      });
      return;
    }

    if (backupKind === 'sales-csv') {
      const content = formatRowsToCsv(
        ['Source', 'Order/Bill Code', 'Customer', 'Payment', 'Status', 'Rider Tip (INR)', 'Total (INR)', 'Date'],
        [
          ...orders.map((o) => [
            'Online',
            o.orderCode,
            o.customerName,
            o.paymentMethod,
            o.status,
            o.riderTip || 0,
            o.total,
            o.createdAt,
          ]),
          ...posBills.map((b) => [
            'POS',
            b.billNo,
            b.customerName,
            formatPosPaymentLabel(b, 'en'),
            b.synced ? 'Synced' : 'Offline',
            0,
            b.total,
            b.createdAt,
          ]),
        ]
      );
      setPendingMutation({
        kind: 'backup',
        backupKind,
        fileName,
        mimeType: 'text/csv',
        content,
        summary:
          lang === 'bn'
            ? `${orders.length}টি অনলাইন অর্ডার এবং ${posBills.length}টি POS বিলের বিক্রয় রিপোর্ট`
            : `Sales report containing ${orders.length} online orders and ${posBills.length} POS bills`,
        existingFileId: existing?.id || null,
      });
      return;
    }

    // udhar-csv
    const content = formatRowsToCsv(
      ['Customer Name', 'Mobile', 'Village/Address', 'Current Due (INR)', 'Total Transactions', 'Updated At'],
      udharCustomers.map((c) => [
        c.name,
        c.phone,
        c.village || '',
        c.currentDue,
        c.transactions.length,
        c.updatedAt,
      ])
    );
    setPendingMutation({
      kind: 'backup',
      backupKind,
      fileName,
      mimeType: 'text/csv',
      content,
      summary:
        lang === 'bn'
          ? `${udharCustomers.length}টি ক্রেতার বাকি খাতা (Udhar Khata) হিসাব`
          : `Udhar Khata ledger with ${udharCustomers.length} customer due accounts`,
      existingFileId: existing?.id || null,
    });
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    setPendingMutation({ kind: 'upload-file', file: picked });
  };

  const executeConfirmedMutation = async () => {
    if (!pendingMutation) return;
    const token = getGoogleDriveAccessToken() || accessToken;
    if (!token) {
      setPendingMutation(null);
      setNeedsAuth(true);
      return;
    }

    const mutation = pendingMutation;
    setPendingMutation(null);
    setErrorBanner(null);

    try {
      const folder = backupFolder || (await ensureStoreBackupFolder(token));
      if (!backupFolder) setBackupFolder(folder);

      if (mutation.kind === 'backup') {
        setBusyMessage(
          lang === 'bn'
            ? `"${mutation.fileName}" Google Drive-এ সেভ হচ্ছে...`
            : `Saving "${mutation.fileName}" to Google Drive...`
        );
        await uploadTextFileToDrive(token, {
          name: mutation.fileName,
          content: mutation.content,
          mimeType: mutation.mimeType,
          folderId: folder.id,
          existingFileId: mutation.existingFileId,
        });
        notify(
          lang === 'bn'
            ? `"${mutation.fileName}" Google Drive-এ সেভ হয়েছে!`
            : `Saved "${mutation.fileName}" to Google Drive!`,
          'success'
        );
      } else if (mutation.kind === 'upload-file') {
        setBusyMessage(
          lang === 'bn'
            ? `"${mutation.file.name}" আপলোড হচ্ছে...`
            : `Uploading "${mutation.file.name}" to Google Drive...`
        );
        await uploadBinaryFileToDrive(token, mutation.file, folder.id);
        notify(
          lang === 'bn'
            ? `"${mutation.file.name}" Google Drive-এ আপলোড হয়েছে!`
            : `Uploaded "${mutation.file.name}" to Google Drive!`,
          'success'
        );
      } else if (mutation.kind === 'rename') {
        const cleanName = renameDraft.trim() || mutation.newName.trim();
        if (!cleanName) return;
        setBusyMessage(
          lang === 'bn' ? 'ফাইলের নাম পরিবর্তন হচ্ছে...' : `Renaming "${mutation.file.name}"...`
        );
        await renameDriveFile(token, mutation.file.id, cleanName);
        notify(
          lang === 'bn' ? `ফাইলের নাম "${cleanName}" করা হয়েছে` : `Renamed file to "${cleanName}"`,
          'success'
        );
      } else if (mutation.kind === 'delete') {
        setBusyMessage(
          lang === 'bn'
            ? `"${mutation.file.name}" মুছে ফেলা হচ্ছে...`
            : `Deleting "${mutation.file.name}" from Google Drive...`
        );
        await deleteDriveFile(token, mutation.file.id);
        notify(
          lang === 'bn'
            ? `"${mutation.file.name}" Google Drive থেকে মুছে ফেলা হয়েছে`
            : `Deleted "${mutation.file.name}" from Google Drive`,
          'success'
        );
      }

      await loadDriveContents(token, viewScope, activeSearch, folder);
    } catch (err) {
      handleAuthExpired(err);
    } finally {
      setBusyMessage(null);
    }
  };

  const handleDownloadFile = async (file: DriveFileItem) => {
    const token = getGoogleDriveAccessToken() || accessToken;
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setBusyMessage(
      lang === 'bn' ? `"${file.name}" ডাউনলোড হচ্ছে...` : `Downloading "${file.name}"...`
    );
    try {
      const blob = await downloadDriveFileBlob(token, file.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(url);
      notify(
        lang === 'bn' ? `"${file.name}" ডাউনলোড হয়েছে` : `Downloaded "${file.name}"`,
        'success'
      );
    } catch (err) {
      handleAuthExpired(err);
    } finally {
      setBusyMessage(null);
    }
  };

  const handleInspectJsonBackup = async (file: DriveFileItem) => {
    const token = getGoogleDriveAccessToken() || accessToken;
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setBusyMessage(
      lang === 'bn' ? `"${file.name}" পড়া হচ্ছে...` : `Reading backup "${file.name}"...`
    );
    try {
      const rawText = await downloadDriveFileText(token, file.id);
      const parsed = parseAndValidateStoreBackupJson(rawText);
      if (!parsed.valid) {
        setErrorBanner(parsed.error);
        return;
      }
      setInspectedBackup({ file, payload: parsed.payload });
    } catch (err) {
      handleAuthExpired(err);
    } finally {
      setBusyMessage(null);
    }
  };

  const renderFileIcon = (file: DriveFileItem) => {
    const kind = classifyDriveMimeType(file.mimeType, file.name);
    switch (kind) {
      case 'folder':
        return <Folder className="w-4 h-4 text-amber-600 shrink-0" />;
      case 'spreadsheet':
        return <FileSpreadsheet className="w-4 h-4 text-[#15803D] shrink-0" />;
      case 'pdf':
        return <FileText className="w-4 h-4 text-[#DC2626] shrink-0" />;
      case 'image':
        return <ImageIcon className="w-4 h-4 text-sky-600 shrink-0" />;
      case 'json':
        return <FileCode2 className="w-4 h-4 text-emerald-700 shrink-0" />;
      default:
        return <FileText className="w-4 h-4 text-slate-500 shrink-0" />;
    }
  };

  return (
    <div className="space-y-5" data-testid="google-drive-panel">
      {/* Header Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#F0FDF4] border border-emerald-200 flex items-center justify-center text-[#15803D] shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#14532D] tracking-tight">
                {lang === 'bn'
                  ? 'গুগল ড্রাইভ ব্যাকআপ ও ফাইল ম্যানেজার'
                  : 'Google Drive Backups & File Manager'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed max-w-2xl">
                {lang === 'bn'
                  ? 'আপনার দোকানের পণ্য, অর্ডার, POS বিল, বাকি খাতা ও সাপ্লায়ার ডকুমেন্ট নিরাপদে নিজের Google Drive-এ সংরক্ষণ, অনুসন্ধান ও পরিচালনা করুন।'
                  : 'Back up store products, orders, POS bills, and Udhar Khata ledgers directly to your Google Drive, and browse, search, upload, or manage files securely.'}
              </p>
            </div>
          </div>

          {!needsAuth && driveUser && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 px-3 py-1.5 text-xs">
                <div className="font-bold text-[#14532D] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
                  <span>{driveUser.displayName || 'Google Drive Connected'}</span>
                </div>
                {driveUser.email && (
                  <div className="text-[11px] font-mono text-slate-600">{driveUser.email}</div>
                )}
              </div>
              <button
                type="button"
                onClick={handleDisconnectDrive}
                data-testid="google-drive-disconnect-btn"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'সংযোগ বিচ্ছিন্ন' : 'Disconnect'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Local Store Snapshot Ready for Cloud Backup */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#F0FDF4]/70 border border-emerald-100 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <Package className="w-3.5 h-3.5 text-[#15803D]" />
              <span>{lang === 'bn' ? 'মোট পণ্য' : 'Store Products'}</span>
            </div>
            <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-[#14532D]">
              {products.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#F0FDF4]/70 border border-emerald-100 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <ShoppingBag className="w-3.5 h-3.5 text-[#15803D]" />
              <span>{lang === 'bn' ? 'অনলাইন অর্ডার' : 'Online Orders'}</span>
            </div>
            <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-[#14532D]">
              {orders.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#F0FDF4]/70 border border-emerald-100 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <Database className="w-3.5 h-3.5 text-[#15803D]" />
              <span>{lang === 'bn' ? 'POS বিল' : 'POS Bills'}</span>
            </div>
            <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-[#14532D]">
              {posBills.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#F0FDF4]/70 border border-emerald-100 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <BookOpen className="w-3.5 h-3.5 text-[#15803D]" />
              <span>{lang === 'bn' ? 'বাকি খাতা' : 'Udhar Accounts'}</span>
            </div>
            <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-[#14532D]">
              {udharCustomers.length}
            </div>
          </div>
        </div>
      </div>

      {/* Error / Busy Feedback */}
      {errorBanner && (
        <div
          role="alert"
          data-testid="google-drive-error-banner"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 flex items-start justify-between gap-3 text-xs text-red-900"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
            <span className="font-medium leading-relaxed">{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            aria-label="Dismiss error"
            className="text-red-700 hover:text-red-950 p-0.5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {busyMessage && (
        <div className="rounded-2xl border border-emerald-200 bg-[#F0FDF4] px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-[#14532D]">
          <RefreshCw className="w-4 h-4 animate-spin text-[#15803D] shrink-0" />
          <span>{busyMessage}</span>
        </div>
      )}

      {/* Auth Gate when user has not signed in to Google Drive in this session */}
      {needsAuth ? (
        <div
          data-testid="google-drive-auth-gate"
          className="rounded-2xl bg-white border border-emerald-200 p-6 sm:p-8 text-center space-y-5"
        >
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F0FDF4] border border-emerald-200 flex items-center justify-center text-[#15803D]">
            <FolderOpen className="w-7 h-7" />
          </div>
          <div className="max-w-lg mx-auto space-y-2">
            <h3 className="text-base sm:text-lg font-extrabold text-[#14532D]">
              {lang === 'bn'
                ? 'আপনার Google Drive সংযুক্ত করুন'
                : 'Connect Your Google Drive Account'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {lang === 'bn'
                ? `Google দিয়ে সাইন ইন করলে আপনার ড্রাইভে "${STORE_DRIVE_FOLDER_NAME}" ফোল্ডারে ১-ক্লিকে সম্পূর্ণ স্টোর ব্যাকআপ, পণ্যের তালিকা, বিক্রয় ও বাকি খাতা CSV সংরক্ষণ এবং যেকোনো ফাইল ব্রাউজ ও আপলোড করা যাবে।`
                : `Sign in with Google to save 1-click store backups, Products/Sales/Udhar CSV reports, and supplier bills into your "${STORE_DRIVE_FOLDER_NAME}" folder, or browse and manage your Google Drive files.`}
            </p>
          </div>

          <div className="flex justify-center pt-1">
            <GoogleSignInButton
              onClick={handleGoogleDriveSignIn}
              loading={isLoggingIn}
              label={lang === 'bn' ? 'Google দিয়ে সাইন ইন করুন' : 'Sign in with Google'}
              testId="google-drive-signin-btn"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 text-left max-w-2xl mx-auto">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn' ? '১-ক্লিক স্টোর ব্যাকআপ' : '1-Click Store Backups'}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {lang === 'bn'
                  ? 'সম্পূর্ণ JSON ব্যাকআপ এবং Products, Orders ও বাকি খাতা CSV সরাসরি ড্রাইভে সেভ।'
                  : 'Save full JSON snapshots plus Products, Orders, and Udhar CSVs directly to Drive.'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn' ? 'ফাইল ব্রাউজ ও আপলোড' : 'Browse & Upload Bills'}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {lang === 'bn'
                  ? 'সাপ্লায়ার ইনভয়েস, GST বিল বা ছবি আপলোড করুন এবং যেকোনো সময় ডাউনলোড করুন।'
                  : 'Upload supplier invoices, GST receipts, or photos and search or download anytime.'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn' ? 'নিরাপদ নিশ্চিতকরণ' : 'Safe Confirmation Guard'}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {lang === 'bn'
                  ? 'প্রতিটি আপলোড, নাম পরিবর্তন বা ফাইল ডিলিটের আগে স্পষ্ট অনুমতি চাওয়া হয়।'
                  : 'Every upload, rename, overwrite, or deletion requires your explicit confirmation.'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Quick Cloud Backup & Upload Controls */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#14532D]">
                  {lang === 'bn'
                    ? 'Google Drive-এ স্টোর ব্যাকআপ ও ফাইল আপলোড'
                    : 'Save Store Backups & Upload to Google Drive'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === 'bn'
                    ? `টার্গেট ফোল্ডার: ${STORE_DRIVE_FOLDER_NAME}`
                    : `Target folder: ${STORE_DRIVE_FOLDER_NAME}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {backupFolder?.webViewLink && (
                  <a
                    href={backupFolder.webViewLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-100 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>{lang === 'bn' ? 'ড্রাইভ ফোল্ডার খুলুন' : 'Open Folder in Drive'}</span>
                  </a>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFilePicked}
                  className="hidden"
                  data-testid="google-drive-file-input"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  data-testid="google-drive-upload-file-btn"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#14532D] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'যেকোনো ফাইল আপলোড' : 'Upload File to Drive'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              <button
                type="button"
                data-testid="drive-backup-full-btn"
                onClick={() => prepareStoreBackupMutation('full-backup')}
                className="rounded-xl border border-emerald-200 bg-[#F0FDF4]/60 hover:bg-[#F0FDF4] p-3.5 text-left transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <FileCode2 className="w-4 h-4 text-[#15803D]" />
                  <span className="text-[10px] font-mono font-bold text-[#15803D] bg-white border border-emerald-200 px-1.5 py-0.5 rounded">
                    JSON
                  </span>
                </div>
                <div className="text-xs font-bold text-[#14532D]">
                  {lang === 'bn' ? 'সম্পূর্ণ স্টোর ব্যাকআপ' : 'Full Store Backup'}
                </div>
                <div className="text-[11px] text-slate-600">
                  {lang === 'bn'
                    ? 'পণ্য, অর্ডার, POS বিল ও বাকি খাতা'
                    : 'Products, orders, POS & Udhar'}
                </div>
              </button>

              <button
                type="button"
                data-testid="drive-backup-products-btn"
                onClick={() => prepareStoreBackupMutation('products-csv')}
                className="rounded-xl border border-slate-200 bg-white hover:bg-[#F0FDF4]/50 hover:border-emerald-200 p-3.5 text-left transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <FileSpreadsheet className="w-4 h-4 text-[#15803D]" />
                  <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                    CSV
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-900">
                  {lang === 'bn' ? 'পণ্য ও স্টক শিট' : 'Products & Stock CSV'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {products.length} {lang === 'bn' ? 'টি পণ্য' : 'items in catalog'}
                </div>
              </button>

              <button
                type="button"
                data-testid="drive-backup-sales-btn"
                onClick={() => prepareStoreBackupMutation('sales-csv')}
                className="rounded-xl border border-slate-200 bg-white hover:bg-[#F0FDF4]/50 hover:border-emerald-200 p-3.5 text-left transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <FileSpreadsheet className="w-4 h-4 text-[#15803D]" />
                  <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                    CSV
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-900">
                  {lang === 'bn' ? 'বিক্রয় ও অর্ডার রিপোর্ট' : 'Orders & Sales CSV'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {orders.length + posBills.length}{' '}
                  {lang === 'bn' ? 'টি অর্ডার ও বিল' : 'orders & POS bills'}
                </div>
              </button>

              <button
                type="button"
                data-testid="drive-backup-udhar-btn"
                onClick={() => prepareStoreBackupMutation('udhar-csv')}
                className="rounded-xl border border-slate-200 bg-white hover:bg-[#F0FDF4]/50 hover:border-emerald-200 p-3.5 text-left transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <BookOpen className="w-4 h-4 text-[#15803D]" />
                  <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                    CSV
                  </span>
                </div>
                <div className="text-xs font-bold text-slate-900">
                  {lang === 'bn' ? 'বাকি খাতা লেজার' : 'Udhar Khata CSV'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {udharCustomers.length}{' '}
                  {lang === 'bn' ? 'টি ক্রেতার বাকি হিসাব' : 'customer due ledgers'}
                </div>
              </button>
            </div>
          </div>

          {/* Google Drive File Browser */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewScope('backups')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    viewScope === 'backups'
                      ? 'bg-[#15803D] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-[#14532D]'
                  }`}
                >
                  {lang === 'bn' ? 'স্টোর ব্যাকআপ ফোল্ডার' : 'Store Backups Folder'}
                </button>
                <button
                  type="button"
                  onClick={() => setViewScope('all')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                    viewScope === 'all'
                      ? 'bg-[#15803D] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-[#14532D]'
                  }`}
                >
                  {lang === 'bn' ? 'আমার সম্পূর্ণ ড্রাইভ' : 'All My Drive'}
                </button>
              </div>

              <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setActiveSearch(searchInput.trim());
                  }}
                  className="relative flex-1 sm:w-64"
                >
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={
                      lang === 'bn' ? 'ড্রাইভ ফাইল খুঁজুন...' : 'Search Drive files...'
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:bg-white focus:border-[#15803D] focus:outline-none"
                  />
                </form>

                <button
                  type="button"
                  onClick={() => {
                    if (accessToken) {
                      loadDriveContents(accessToken, viewScope, activeSearch);
                    }
                  }}
                  disabled={loadingFiles}
                  aria-label={lang === 'bn' ? 'ফাইল রিফ্রেশ করুন' : 'Refresh Drive files'}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {loadingFiles ? (
              <div className="py-10 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
                <RefreshCw className="w-5 h-5 animate-spin text-[#15803D]" />
                <span>
                  {lang === 'bn'
                    ? 'Google Drive থেকে ফাইল লোড হচ্ছে...'
                    : 'Loading files from Google Drive...'}
                </span>
              </div>
            ) : files.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 py-10 px-4 text-center space-y-1.5">
                <FolderOpen className="w-6 h-6 text-slate-400 mx-auto" />
                <div className="text-xs font-bold text-slate-700">
                  {lang === 'bn'
                    ? 'কোনো ফাইল পাওয়া যায়নি'
                    : 'No files found in this view'}
                </div>
                <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                  {lang === 'bn'
                    ? 'উপরের ব্যাকআপ বাটন ব্যবহার করে আপনার প্রথম স্টোর ব্যাকআপ Google Drive-এ সংরক্ষণ করুন।'
                    : 'Use any backup button above to save your first store snapshot or CSV to Google Drive.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                {files.map((file) => {
                  const kind = classifyDriveMimeType(file.mimeType, file.name);
                  const isFolder = kind === 'folder';
                  const isJson = kind === 'json';
                  const modifiedLabel = file.modifiedTime
                    ? new Date(file.modifiedTime).toLocaleString(lang === 'bn' ? 'bn-IN' : 'en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '—';

                  return (
                    <div
                      key={file.id}
                      className="px-4 py-3 bg-white hover:bg-[#F0FDF4]/40 transition-colors flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {renderFileIcon(file)}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {file.name}
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                            <span>{modifiedLabel}</span>
                            {!isFolder && (
                              <>
                                <span>·</span>
                                <span className="font-mono">{formatFileSize(file.size)}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {isJson && (
                          <button
                            type="button"
                            onClick={() => handleInspectJsonBackup(file)}
                            className="rounded-lg border border-emerald-200 bg-[#F0FDF4] px-2.5 py-1.5 text-[11px] font-bold text-[#14532D] hover:bg-emerald-100 transition-colors"
                          >
                            {lang === 'bn' ? 'ব্যাকআপ দেখুন' : 'Inspect'}
                          </button>
                        )}

                        {!isFolder && (
                          <button
                            type="button"
                            onClick={() => handleDownloadFile(file)}
                            aria-label={`Download ${file.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">
                              {lang === 'bn' ? 'ডাউনলোড' : 'Download'}
                            </span>
                          </button>
                        )}

                        {file.webViewLink && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Open ${file.name} in Google Drive`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">
                              {lang === 'bn' ? 'খুলুন' : 'Open'}
                            </span>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setRenameDraft(file.name);
                            setPendingMutation({ kind: 'rename', file, newName: file.name });
                          }}
                          aria-label={`Rename ${file.name}`}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#14532D] hover:border-emerald-200 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setPendingMutation({ kind: 'delete', file })}
                          aria-label={`Delete ${file.name}`}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#DC2626] hover:border-red-200 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Mandatory Explicit Confirmation Modal for ALL Mutating / Destructive Drive Actions */}
      {pendingMutation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          data-testid="drive-confirm-modal"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div
              className={`px-5 py-4 border-b flex items-center justify-between ${
                pendingMutation.kind === 'delete'
                  ? 'bg-red-50 border-red-200'
                  : 'bg-[#F0FDF4] border-emerald-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {pendingMutation.kind === 'delete' ? (
                  <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
                ) : (
                  <HardDrive className="w-4 h-4 text-[#15803D]" />
                )}
                <h3
                  className={`text-sm font-extrabold ${
                    pendingMutation.kind === 'delete' ? 'text-red-900' : 'text-[#14532D]'
                  }`}
                >
                  {pendingMutation.kind === 'delete'
                    ? lang === 'bn'
                      ? 'Google Drive থেকে ফাইল মুছবেন?'
                      : 'Delete File from Google Drive?'
                    : pendingMutation.kind === 'rename'
                      ? lang === 'bn'
                        ? 'Google Drive ফাইলের নাম পরিবর্তন'
                        : 'Rename File in Google Drive'
                      : pendingMutation.kind === 'backup' && pendingMutation.existingFileId
                        ? lang === 'bn'
                          ? 'বিদ্যমান ব্যাকআপ আপডেট করবেন?'
                          : 'Overwrite Existing Drive Backup?'
                        : lang === 'bn'
                          ? 'Google Drive-এ সেভ নিশ্চিত করুন'
                          : 'Confirm Upload to Google Drive'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingMutation(null)}
                aria-label="Close confirmation dialog"
                className="p-1 rounded-lg text-slate-500 hover:bg-white/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs text-slate-700 leading-relaxed">
              {pendingMutation.kind === 'delete' && (
                <>
                  <p>
                    {lang === 'bn'
                      ? 'আপনি কি নিশ্চিত যে নিচের ফাইলটি আপনার Google Drive থেকে স্থায়ীভাবে মুছে ফেলতে চান? এই কাজটি আর ফিরিয়ে আনা যাবে না।'
                      : 'Are you sure you want to permanently delete this file from your Google Drive? This action cannot be undone.'}
                  </p>
                  <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 font-mono font-bold text-red-900 break-all">
                    {pendingMutation.file.name}
                  </div>
                </>
              )}

              {pendingMutation.kind === 'rename' && (
                <>
                  <p>
                    {lang === 'bn'
                      ? `Google Drive-এ "${pendingMutation.file.name}" ফাইলটির নতুন নাম লিখুন:`
                      : `Enter the new file name for "${pendingMutation.file.name}" in Google Drive:`}
                  </p>
                  <input
                    type="text"
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 focus:border-[#15803D] focus:outline-none"
                    autoFocus
                  />
                </>
              )}

              {pendingMutation.kind === 'backup' && (
                <>
                  <p>
                    {pendingMutation.existingFileId
                      ? lang === 'bn'
                        ? `আজকের "${pendingMutation.fileName}" ফাইলটি ইতিমধ্যেই "${STORE_DRIVE_FOLDER_NAME}" ফোল্ডারে আছে। আপনি কি নতুন ডেটা দিয়ে এটি আপডেট (ওভাররাইট) করতে চান?`
                        : `"${pendingMutation.fileName}" already exists in "${STORE_DRIVE_FOLDER_NAME}". Do you want to overwrite it with the latest store data?`
                      : lang === 'bn'
                        ? `নিচের ব্যাকআপ ফাইলটি আপনার Google Drive-এর "${STORE_DRIVE_FOLDER_NAME}" ফোল্ডারে তৈরি করা হবে:`
                        : `The following backup file will be uploaded to "${STORE_DRIVE_FOLDER_NAME}" in your Google Drive:`}
                  </p>
                  <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3 space-y-1">
                    <div className="font-mono font-bold text-[#14532D] break-all">
                      {pendingMutation.fileName}
                    </div>
                    <div className="text-[11px] text-slate-600">{pendingMutation.summary}</div>
                  </div>
                </>
              )}

              {pendingMutation.kind === 'upload-file' && (
                <>
                  <p>
                    {lang === 'bn'
                      ? `নিচের ফাইলটি আপনার Google Drive-এর "${STORE_DRIVE_FOLDER_NAME}" ফোল্ডারে আপলোড করা হবে:`
                      : `This file will be uploaded to "${STORE_DRIVE_FOLDER_NAME}" in your Google Drive:`}
                  </p>
                  <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3 space-y-1">
                    <div className="font-mono font-bold text-[#14532D] break-all">
                      {pendingMutation.file.name}
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono">
                      {formatFileSize(pendingMutation.file.size)} ·{' '}
                      {pendingMutation.file.type || 'application/octet-stream'}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingMutation(null)}
                data-testid="drive-confirm-cancel-btn"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={executeConfirmedMutation}
                disabled={pendingMutation.kind === 'rename' && !renameDraft.trim()}
                data-testid="drive-confirm-proceed-btn"
                className={`rounded-xl px-4 py-2 text-xs font-bold text-white transition-colors disabled:opacity-50 ${
                  pendingMutation.kind === 'delete'
                    ? 'bg-[#DC2626] hover:bg-red-700'
                    : 'bg-[#15803D] hover:bg-[#14532D]'
                }`}
              >
                {pendingMutation.kind === 'delete'
                  ? lang === 'bn'
                    ? 'স্থায়ীভাবে মুছে ফেলুন'
                    : 'Delete Permanently'
                  : pendingMutation.kind === 'rename'
                    ? lang === 'bn'
                      ? 'নাম সেভ করুন'
                      : 'Confirm Rename'
                    : lang === 'bn'
                      ? 'নিশ্চিত করুন ও আপলোড করুন'
                      : 'Confirm & Upload'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inspected Store Backup JSON Modal */}
      {inspectedBackup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          data-testid="drive-backup-preview-modal"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-emerald-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#F0FDF4] border-b border-emerald-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-[#14532D]">
                  {lang === 'bn' ? 'ব্যাকআপ ফাইল বিবরণ' : 'Store Backup Summary'}
                </h3>
                <p className="text-[11px] font-mono text-slate-600">{inspectedBackup.file.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedBackup(null)}
                aria-label="Close backup summary"
                className="p-1 rounded-lg text-slate-500 hover:bg-white/70"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                <span className="font-bold text-[#14532D]">{inspectedBackup.payload.storeName}</span>
                <span className="font-mono text-[11px]">
                  {new Date(inspectedBackup.payload.exportedAt).toLocaleString(
                    lang === 'bn' ? 'bn-IN' : 'en-IN'
                  )}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {[
                  { label: lang === 'bn' ? 'পণ্য' : 'Products', val: inspectedBackup.payload.counts.products },
                  { label: lang === 'bn' ? 'অর্ডার' : 'Orders', val: inspectedBackup.payload.counts.orders },
                  { label: lang === 'bn' ? 'POS বিল' : 'POS Bills', val: inspectedBackup.payload.counts.posBills },
                  { label: lang === 'bn' ? 'বাকি খাতা' : 'Udhar Accounts', val: inspectedBackup.payload.counts.udharCustomers },
                  { label: lang === 'bn' ? 'সাপ্লায়ার' : 'Suppliers', val: inspectedBackup.payload.counts.suppliers },
                  { label: lang === 'bn' ? 'খরচ' : 'Expenses', val: inspectedBackup.payload.counts.expenses },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center"
                  >
                    <div className="text-[11px] text-slate-500">{stat.label}</div>
                    <div className="mt-1 text-base font-extrabold font-mono text-[#14532D]">
                      {stat.val}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownloadFile(inspectedBackup.file)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'স্থানীয়ভাবে ডাউনলোড' : 'Download Local Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectedBackup(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                {lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
