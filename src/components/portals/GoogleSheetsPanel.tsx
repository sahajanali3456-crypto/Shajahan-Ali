import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Table,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STORE_IMAGES } from '../../data/storeConfig';
import {
  clearGoogleDriveAccessToken,
  DriveAuthError,
  getGoogleDriveAccessToken,
  initGoogleDriveAuth,
  signInWithGoogleDrive,
} from '../../lib/googleDrive';
import {
  appendSheetTabValues,
  createStoreLedgerSpreadsheet,
  getSpreadsheetDetails,
  listGoogleSpreadsheets,
  readSheetTabValues,
  replaceSheetTabValues,
} from '../../lib/googleSheets';
import {
  buildDatasetSheetRows,
  buildExpensesSheetRows,
  buildMasterLedgerTitle,
  buildOrdersAndSalesSheetRows,
  buildProductsSheetRows,
  buildUdharSheetRows,
  ParsedImportedProductRow,
  parseProductsFromSheetValues,
  SheetSyncDataset,
  SpreadsheetDetails,
  SpreadsheetSummary,
} from '../../utils/sheetsLogic';
import { GoogleSignInButton } from '../shared/GoogleSignInButton';

type PendingSheetsMutation =
  | {
      kind: 'create-master';
      title: string;
    }
  | {
      kind: 'write-tab';
      mode: 'replace' | 'append';
      dataset: SheetSyncDataset;
      spreadsheetId: string;
      spreadsheetTitle: string;
      sheetTitle: string;
      rows: (string | number)[][];
    }
  | {
      kind: 'import-products';
      spreadsheetTitle: string;
      sheetTitle: string;
      rows: ParsedImportedProductRow[];
    };

export const GoogleSheetsPanel: React.FC = () => {
  const {
    lang,
    products = [],
    orders = [],
    posBills = [],
    udharAccounts = [],
    expenses = [],
    saveProduct,
    notify,
  } = useStore();

  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() => getGoogleDriveAccessToken());
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getGoogleDriveAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [spreadsheets, setSpreadsheets] = useState<SpreadsheetSummary[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [loadingList, setLoadingList] = useState(false);

  const [selectedDetails, setSelectedDetails] = useState<SpreadsheetDetails | null>(null);
  const [selectedTabTitle, setSelectedTabTitle] = useState<string>('');
  const [sheetValues, setSheetValues] = useState<string[][]>([]);
  const [loadingSheet, setLoadingSheet] = useState(false);

  const [syncDataset, setSyncDataset] = useState<SheetSyncDataset>('products');
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Mandatory explicit confirmation modal before any Google Sheets write / create / import
  const [pendingMutation, setPendingMutation] = useState<PendingSheetsMutation | null>(null);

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

  const loadSpreadsheetsList = useCallback(
    async (token: string, search: string) => {
      setLoadingList(true);
      setErrorBanner(null);
      try {
        const list = await listGoogleSpreadsheets(token, search, 30);
        setSpreadsheets(list);
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingList(false);
      }
    },
    [handleApiError]
  );

  const openSpreadsheet = useCallback(
    async (token: string, spreadsheetId: string, preferredTab?: string) => {
      setLoadingSheet(true);
      setErrorBanner(null);
      try {
        const details = await getSpreadsheetDetails(token, spreadsheetId);
        setSelectedDetails(details);
        const targetTab =
          (preferredTab && details.sheets.find((s) => s.title === preferredTab)?.title) ||
          details.sheets[0]?.title ||
          '';
        setSelectedTabTitle(targetTab);
        if (targetTab) {
          const vals = await readSheetTabValues(token, spreadsheetId, targetTab, 'A1:Z100');
          setSheetValues(vals);
        } else {
          setSheetValues([]);
        }
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingSheet(false);
      }
    },
    [handleApiError]
  );

  const handleSwitchSheetTab = async (tabTitle: string) => {
    if (!selectedDetails) return;
    const token = getGoogleDriveAccessToken() || accessToken;
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setSelectedTabTitle(tabTitle);
    setLoadingSheet(true);
    setErrorBanner(null);
    try {
      const vals = await readSheetTabValues(token, selectedDetails.spreadsheetId, tabTitle, 'A1:Z100');
      setSheetValues(vals);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoadingSheet(false);
    }
  };

  useEffect(() => {
    if (accessToken && !needsAuth) {
      loadSpreadsheetsList(accessToken, activeSearch);
    }
  }, [accessToken, needsAuth, activeSearch, loadSpreadsheetsList]);

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setErrorBanner(null);
    try {
      const { user, accessToken: token } = await signInWithGoogleDrive();
      setGoogleUser(user);
      setAccessToken(token);
      setNeedsAuth(false);
      notify(
        lang === 'bn'
          ? `Google Sheets সংযুক্ত হয়েছে (${user.email || user.displayName})`
          : `Connected to Google Sheets (${user.email || user.displayName})`,
        'success'
      );
      await loadSpreadsheetsList(token, activeSearch);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : String(err));
      notify(
        lang === 'bn' ? 'Google সাইন-ইন সম্পন্ন হয়নি।' : 'Google sign-in was not completed.',
        'warning'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDisconnect = () => {
    clearGoogleDriveAccessToken();
    setAccessToken(null);
    setNeedsAuth(true);
    setSpreadsheets([]);
    setSelectedDetails(null);
    setSheetValues([]);
    setErrorBanner(null);
    notify(
      lang === 'bn' ? 'Google Sheets সংযোগ বিচ্ছিন্ন করা হয়েছে।' : 'Disconnected Google Sheets session.',
      'success'
    );
  };

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const datasetLabels: Record<SheetSyncDataset, { en: string; bn: string; count: number }> = {
    products: {
      en: 'Products & Stock',
      bn: 'পণ্য ও স্টক',
      count: products.length,
    },
    orders: {
      en: 'Orders & POS Sales',
      bn: 'অর্ডার ও POS বিক্রয়',
      count: orders.length + posBills.length,
    },
    udhar: {
      en: 'Udhar Khata Ledger',
      bn: 'বাকি খাতা লেজার',
      count: udharAccounts.length,
    },
    expenses: {
      en: 'Store Expenses',
      bn: 'দোকানের খরচ',
      count: expenses.length,
    },
  };

  const prepareWriteMutation = (mode: 'replace' | 'append') => {
    if (!selectedDetails || !selectedTabTitle) return;
    const allRows = buildDatasetSheetRows(syncDataset, {
      products,
      orders,
      posBills,
      udharAccounts,
      expenses,
    });
    const rowsToWrite = mode === 'append' && sheetValues.length > 0 ? allRows.slice(1) : allRows;
    if (rowsToWrite.length === 0) {
      notify(
        lang === 'bn' ? 'সিঙ্ক করার মতো কোনো সারি নেই।' : 'No rows available to sync for this dataset.',
        'warning'
      );
      return;
    }
    setPendingMutation({
      kind: 'write-tab',
      mode,
      dataset: syncDataset,
      spreadsheetId: selectedDetails.spreadsheetId,
      spreadsheetTitle: selectedDetails.title,
      sheetTitle: selectedTabTitle,
      rows: rowsToWrite,
    });
  };

  const prepareImportProducts = () => {
    if (!selectedDetails || !selectedTabTitle) return;
    const { validRows } = parseProductsFromSheetValues(sheetValues);
    if (validRows.length === 0) {
      setErrorBanner(
        lang === 'bn'
          ? 'এই ট্যাবে পণ্য ইম্পোর্ট করার মতো SKU বা Product Name কলাম পাওয়া যায়নি।'
          : 'No importable product columns (SKU / Product Name) were found in the currently selected tab.'
      );
      return;
    }
    setPendingMutation({
      kind: 'import-products',
      spreadsheetTitle: selectedDetails.title,
      sheetTitle: selectedTabTitle,
      rows: validRows,
    });
  };

  const executeConfirmedMutation = async () => {
    if (!pendingMutation) return;
    const token = getGoogleDriveAccessToken() || accessToken;
    if (!token && pendingMutation.kind !== 'import-products') {
      setPendingMutation(null);
      setNeedsAuth(true);
      return;
    }

    const mutation = pendingMutation;
    setPendingMutation(null);
    setErrorBanner(null);

    try {
      if (mutation.kind === 'create-master' && token) {
        setBusyMessage(
          lang === 'bn'
            ? `"${mutation.title}" গুগল শিট তৈরি হচ্ছে...`
            : `Creating "${mutation.title}" in Google Sheets...`
        );
        const created = await createStoreLedgerSpreadsheet(token, mutation.title, [
          { title: 'Products', rows: buildProductsSheetRows(products) },
          { title: 'Orders & Sales', rows: buildOrdersAndSalesSheetRows(orders, posBills) },
          { title: 'Udhar Khata', rows: buildUdharSheetRows(udharAccounts) },
          { title: 'Expenses', rows: buildExpensesSheetRows(expenses) },
        ]);
        notify(
          lang === 'bn'
            ? `নতুন গুগল শিট তৈরি ও সিঙ্ক হয়েছে!`
            : `Created and populated "${created.title}"!`,
          'success'
        );
        await loadSpreadsheetsList(token, activeSearch);
        await openSpreadsheet(token, created.spreadsheetId, created.sheets[0]?.title);
      } else if (mutation.kind === 'write-tab' && token) {
        setBusyMessage(
          lang === 'bn'
            ? `"${mutation.sheetTitle}" ট্যাবে ডেটা আপডেট হচ্ছে...`
            : `Updating "${mutation.sheetTitle}" in "${mutation.spreadsheetTitle}"...`
        );
        if (mutation.mode === 'replace') {
          await replaceSheetTabValues(
            token,
            mutation.spreadsheetId,
            mutation.sheetTitle,
            mutation.rows
          );
        } else {
          await appendSheetTabValues(
            token,
            mutation.spreadsheetId,
            mutation.sheetTitle,
            mutation.rows
          );
        }
        notify(
          lang === 'bn'
            ? `"${mutation.sheetTitle}" ট্যাবে ${mutation.rows.length} সারি সিঙ্ক হয়েছে!`
            : `Synced ${mutation.rows.length} row(s) to "${mutation.sheetTitle}"!`,
          'success'
        );
        await openSpreadsheet(token, mutation.spreadsheetId, mutation.sheetTitle);
      } else if (mutation.kind === 'import-products') {
        setBusyMessage(
          lang === 'bn'
            ? `${mutation.rows.length}টি পণ্য স্টোরে ইম্পোর্ট হচ্ছে...`
            : `Importing ${mutation.rows.length} product(s) into store catalog...`
        );
        const existingBySku = new Map(products.map((p) => [p.sku.toLowerCase(), p]));
        for (let i = 0; i < mutation.rows.length; i++) {
          const row = mutation.rows[i];
          const existing = existingBySku.get(row.sku.toLowerCase());
          await saveProduct({
            id: existing?.id || `prod-sheet-${Date.now()}-${i}`,
            sku: row.sku,
            nameEn: row.nameEn,
            nameBn: row.nameBn,
            brand: existing?.brand || 'Shajahan Select',
            category: row.category,
            unit: row.unit,
            mrp: row.mrp,
            salePrice: row.salePrice,
            purchaseCost: row.purchaseCost,
            wholesalePrice: row.wholesalePrice,
            wholesaleMoq: existing?.wholesaleMoq || 10,
            stock: row.stock,
            lowStockThreshold: existing?.lowStockThreshold || 5,
            batchNo: existing?.batchNo || 'SH-IMP',
            expiryDate: row.expiryDate,
            isFlashSale: existing?.isFlashSale || false,
            isPopular: existing?.isPopular || false,
            isSample: false,
            imageUrl: existing?.imageUrl || STORE_IMAGES.staples,
            descriptionEn: existing?.descriptionEn || '',
            descriptionBn: existing?.descriptionBn || '',
            updatedAt: new Date().toISOString(),
          });
        }
        notify(
          lang === 'bn'
            ? `Google Sheets থেকে ${mutation.rows.length}টি পণ্য আপডেট/যোগ হয়েছে!`
            : `Imported ${mutation.rows.length} product(s) from Google Sheets!`,
          'success'
        );
      }
    } catch (err) {
      handleApiError(err);
    } finally {
      setBusyMessage(null);
    }
  };

  return (
    <div className="space-y-5" data-testid="google-sheets-panel">
      {/* Header Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#F0FDF4] border border-emerald-200 flex items-center justify-center text-[#15803D] shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#14532D] tracking-tight">
                {lang === 'bn'
                  ? 'গুগল শিটস লাইভ লেজার ও সিঙ্ক'
                  : 'Google Sheets Live Ledger & Sync'}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed max-w-2xl">
                {lang === 'bn'
                  ? 'আপনার দোকানের পণ্য, অনলাইন অর্ডার, POS বিল, বাকি খাতা ও খরচ সরাসরি Google Sheets-এ সিঙ্ক করুন এবং যেকোনো স্প্রেডশিট থেকে ডেটা দেখুন বা পণ্য ইম্পোর্ট করুন।'
                  : 'Create multi-tab store workbooks in Google Sheets, browse any spreadsheet tab live, sync Products, Orders, Udhar Khata, or Expenses, and import product sheets into your store.'}
              </p>
            </div>
          </div>

          {!needsAuth && googleUser && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 px-3 py-1.5 text-xs">
                <div className="font-bold text-[#14532D] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
                  <span>{googleUser.displayName || 'Google Sheets Connected'}</span>
                </div>
                {googleUser.email && (
                  <div className="text-[11px] font-mono text-slate-600">{googleUser.email}</div>
                )}
              </div>
              <button
                type="button"
                onClick={handleDisconnect}
                data-testid="google-sheets-disconnect-btn"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'সংযোগ বিচ্ছিন্ন' : 'Disconnect'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Store Datasets Ready to Sync */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#F0FDF4]/70 border border-emerald-100 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <Package className="w-3.5 h-3.5 text-[#15803D]" />
              <span>{lang === 'bn' ? 'পণ্য ও স্টক' : 'Products'}</span>
            </div>
            <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-[#14532D]">
              {products.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#F0FDF4]/70 border border-emerald-100 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <ShoppingBag className="w-3.5 h-3.5 text-[#15803D]" />
              <span>{lang === 'bn' ? 'অর্ডার ও POS' : 'Orders & POS'}</span>
            </div>
            <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-[#14532D]">
              {orders.length + posBills.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#F0FDF4]/70 border border-emerald-100 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <BookOpen className="w-3.5 h-3.5 text-[#15803D]" />
              <span>{lang === 'bn' ? 'বাকি খাতা' : 'Udhar Khata'}</span>
            </div>
            <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-[#14532D]">
              {udharAccounts.length}
            </div>
          </div>
          <div className="rounded-xl bg-[#F0FDF4]/70 border border-emerald-100 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
              <Wallet className="w-3.5 h-3.5 text-[#15803D]" />
              <span>{lang === 'bn' ? 'খরচ' : 'Expenses'}</span>
            </div>
            <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-[#14532D]">
              {expenses.length}
            </div>
          </div>
        </div>
      </div>

      {/* Error / Busy Feedback */}
      {errorBanner && (
        <div
          role="alert"
          data-testid="google-sheets-error-banner"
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

      {/* Auth Gate */}
      {needsAuth ? (
        <div
          data-testid="google-sheets-auth-gate"
          className="rounded-2xl bg-white border border-emerald-200 p-6 sm:p-8 text-center space-y-5"
        >
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F0FDF4] border border-emerald-200 flex items-center justify-center text-[#15803D]">
            <Table className="w-7 h-7" />
          </div>
          <div className="max-w-lg mx-auto space-y-2">
            <h3 className="text-base sm:text-lg font-extrabold text-[#14532D]">
              {lang === 'bn'
                ? 'আপনার Google Sheets অ্যাকাউন্ট সংযুক্ত করুন'
                : 'Connect Your Google Sheets Account'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {lang === 'bn'
                ? 'Google দিয়ে সাইন ইন করে ১-ক্লিকে ৪টি ট্যাবের সম্পূর্ণ স্টোর লেজার স্প্রেডশিট তৈরি করুন, বিদ্যমান শিট পড়ুন, ডেটা সিঙ্ক করুন বা শিট থেকে পণ্য ইম্পোর্ট করুন।'
                : 'Sign in with Google to generate a 4-tab Store Ledger spreadsheet in 1 click, browse and preview any tab from your Google Sheets, push live store updates, or import products from a sheet.'}
            </p>
          </div>

          <div className="flex justify-center pt-1">
            <GoogleSignInButton
              onClick={handleSignIn}
              loading={isLoggingIn}
              label={lang === 'bn' ? 'Google দিয়ে সাইন ইন করুন' : 'Sign in with Google'}
              testId="google-sheets-signin-btn"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 text-left max-w-2xl mx-auto">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn' ? '৪-ট্যাব মাস্টার লেজার' : '4-Tab Master Workbook'}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {lang === 'bn'
                  ? 'Products, Orders & Sales, Udhar Khata ও Expenses আলাদা ফরম্যাটেড ট্যাবে তৈরি হয়।'
                  : 'Creates formatted Products, Orders & Sales, Udhar Khata, and Expenses tabs automatically.'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn' ? 'যেকোনো ট্যাব প্রিভিউ ও সিঙ্ক' : 'Dynamic Tab Picker & Sync'}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {lang === 'bn'
                  ? 'যেকোনো স্প্রেডশিটের আসল ট্যাব নির্বাচন করে ডেটা পড়ুন, রিপ্লেস করুন বা নতুন সারি যোগ করুন।'
                  : 'Inspect real tab names from any spreadsheet, preview rows live, or import products back.'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn' ? 'নিরাপদ নিশ্চিতকরণ' : 'Safe Confirmation Guard'}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {lang === 'bn'
                  ? 'শিট তৈরি, আপডেট বা ইম্পোর্টের আগে স্পষ্ট নিশ্চিতকরণ ডায়ালগ দেখানো হয়।'
                  : 'Every spreadsheet creation, overwrite, append, or import requires explicit confirmation.'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Create Master Workbook Banner */}
          <div className="rounded-2xl bg-white border border-emerald-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h3 className="text-sm font-extrabold text-[#14532D]">
                {lang === 'bn'
                  ? '১-ক্লিকে নতুন সম্পূর্ণ স্টোর লেজার শিট তৈরি করুন'
                  : 'Create 1-Click Master Store Ledger in Google Sheets'}
              </h3>
              <p className="text-xs text-slate-600">
                {lang === 'bn'
                  ? 'Products, Orders & Sales, Udhar Khata এবং Expenses — সব ডেটা এক স্প্রেডশিটে তৈরি হবে।'
                  : 'Generates a formatted 4-tab spreadsheet with Products, Orders & Sales, Udhar Khata, and Expenses.'}
              </p>
            </div>
            <button
              type="button"
              data-testid="sheets-create-master-btn"
              onClick={() =>
                setPendingMutation({
                  kind: 'create-master',
                  title: buildMasterLedgerTitle(todayStr),
                })
              }
              className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>
                {lang === 'bn' ? 'নতুন স্টোর লেজার তৈরি করুন' : 'Create Store Ledger Sheet'}
              </span>
            </button>
          </div>

          {/* Spreadsheet Selector + Live Preview Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Left: Spreadsheets List */}
            <div className="xl:col-span-4 rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#14532D]">
                  {lang === 'bn' ? 'আপনার গুগল স্প্রেডশিট' : 'Your Spreadsheets'}
                </h3>
                <button
                  type="button"
                  onClick={() => accessToken && loadSpreadsheetsList(accessToken, activeSearch)}
                  disabled={loadingList}
                  aria-label="Refresh spreadsheets"
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setActiveSearch(searchInput.trim());
                }}
                className="relative"
              >
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={lang === 'bn' ? 'শিট খুঁজুন...' : 'Search spreadsheets...'}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-xs text-slate-800 focus:bg-white focus:border-[#15803D] focus:outline-none"
                />
              </form>

              {loadingList ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  {lang === 'bn' ? 'স্প্রেডশিট লোড হচ্ছে...' : 'Loading spreadsheets...'}
                </div>
              ) : spreadsheets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  {lang === 'bn'
                    ? 'কোনো Google Sheet পাওয়া যায়নি। উপরে "নতুন স্টোর লেজার তৈরি করুন" চাপুন।'
                    : 'No Google Sheets found yet. Click "Create Store Ledger Sheet" above.'}
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-0.5">
                  {spreadsheets.map((sheet) => {
                    const isSelected = selectedDetails?.spreadsheetId === sheet.id;
                    return (
                      <button
                        key={sheet.id}
                        type="button"
                        onClick={() => accessToken && openSpreadsheet(accessToken, sheet.id)}
                        className={`w-full rounded-xl border p-3 text-left transition-colors ${
                          isSelected
                            ? 'bg-[#F0FDF4] border-[#15803D] text-[#14532D]'
                            : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <FileSpreadsheet className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold truncate">{sheet.name}</div>
                            {sheet.modifiedTime && (
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                {new Date(sheet.modifiedTime).toLocaleDateString(
                                  lang === 'bn' ? 'bn-IN' : 'en-IN',
                                  { day: '2-digit', month: 'short', year: 'numeric' }
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Selected Spreadsheet Tabs, Sync Controls & Live Table */}
            <div className="xl:col-span-8 rounded-2xl bg-white border border-slate-200 p-5 space-y-4 min-w-0">
              {!selectedDetails ? (
                <div className="py-14 text-center space-y-2">
                  <FileSpreadsheet className="w-8 h-8 text-emerald-600/60 mx-auto" />
                  <div className="text-sm font-bold text-slate-800">
                    {lang === 'bn'
                      ? 'বাম দিক থেকে একটি স্প্রেডশিট নির্বাচন করুন'
                      : 'Select a Spreadsheet to Inspect & Sync'}
                  </div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    {lang === 'bn'
                      ? 'যেকোনো Google Sheet-এ ক্লিক করলে তার আসল ট্যাবগুলো লোড হবে এবং আপনি সরাসরি সারি দেখতে, সিঙ্ক করতে বা পণ্য ইম্পোর্ট করতে পারবেন।'
                      : 'Choose any spreadsheet from the list to discover its actual tabs, preview cell values live, sync store data, or import product rows.'}
                  </p>
                </div>
              ) : (
                <>
                  {/* Selected Spreadsheet Title & Open Link */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-[#14532D] truncate">
                        {selectedDetails.title}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        {selectedDetails.sheets.length}{' '}
                        {lang === 'bn' ? 'টি শিট ট্যাব' : 'sheet tab(s)'}
                      </p>
                    </div>
                    <a
                      href={selectedDetails.spreadsheetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#15803D]" />
                      <span>{lang === 'bn' ? 'Google Sheets-এ খুলুন' : 'Open in Google Sheets'}</span>
                    </a>
                  </div>

                  {/* Dynamic Sheet Tabs Bar (never hardcoded to Sheet1) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedDetails.sheets.map((tab) => {
                      const active = tab.title === selectedTabTitle;
                      return (
                        <button
                          key={tab.sheetId}
                          type="button"
                          onClick={() => handleSwitchSheetTab(tab.title)}
                          className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                            active
                              ? 'bg-[#15803D] text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-[#14532D]'
                          }`}
                        >
                          {tab.title}
                        </button>
                      );
                    })}
                  </div>

                  {/* Sync Store Data to This Tab / Import Products Controls */}
                  <div className="rounded-xl bg-[#F0FDF4]/70 border border-emerald-200 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs font-bold text-[#14532D]">
                        <span>{lang === 'bn' ? 'ডেটাসেট নির্বাচন:' : 'Store Dataset:'}</span>
                        <select
                          value={syncDataset}
                          onChange={(e) => setSyncDataset(e.target.value as SheetSyncDataset)}
                          className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
                        >
                          {(Object.keys(datasetLabels) as SheetSyncDataset[]).map((key) => (
                            <option key={key} value={key}>
                              {lang === 'bn' ? datasetLabels[key].bn : datasetLabels[key].en} (
                              {datasetLabels[key].count})
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => prepareWriteMutation('replace')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D] transition-colors"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'bn' ? 'ট্যাবে রিপ্লেস সিঙ্ক' : 'Replace Tab Data'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => prepareWriteMutation('append')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-50 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'নতুন সারি যোগ করুন' : 'Append Rows'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={prepareImportProducts}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5 text-[#15803D]" />
                          <span>
                            {lang === 'bn' ? 'শিট থেকে পণ্য ইম্পোর্ট' : 'Import Products'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Live Cell Preview Table */}
                  {loadingSheet ? (
                    <div className="py-10 text-center text-xs text-slate-500">
                      {lang === 'bn' ? 'ট্যাবের ডেটা লোড হচ্ছে...' : 'Loading sheet rows...'}
                    </div>
                  ) : sheetValues.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
                      {lang === 'bn'
                        ? `"${selectedTabTitle}" ট্যাবটি বর্তমানে খালি। উপরের "ট্যাবে রিপ্লেস সিঙ্ক" বাটন ব্যবহার করে স্টোরের ডেটা লিখুন।`
                        : `"${selectedTabTitle}" is currently empty. Use "Replace Tab Data" above to populate it.`}
                    </div>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="bg-[#14532D] text-white">
                            {sheetValues[0].map((header, hIdx) => (
                              <th
                                key={hIdx}
                                className="px-3 py-2 font-bold whitespace-nowrap border-r border-emerald-800/40 last:border-r-0"
                              >
                                {header || `Col ${hIdx + 1}`}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {sheetValues.slice(1, 51).map((row, rIdx) => (
                            <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                              {sheetValues[0].map((_, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="px-3 py-2 text-slate-700 whitespace-nowrap max-w-[220px] truncate"
                                >
                                  {row[cIdx] ?? ''}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {sheetValues.length > 51 && (
                        <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500">
                          {lang === 'bn'
                            ? `প্রথম ৫০টি সারি দেখানো হচ্ছে (মোট ${sheetValues.length - 1} সারি)`
                            : `Showing first 50 of ${sheetValues.length - 1} data rows`}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}

      {/* Mandatory Explicit Confirmation Modal for ALL Mutating Google Sheets Actions */}
      {pendingMutation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          data-testid="sheets-confirm-modal"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#F0FDF4] border-b border-emerald-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#15803D]" />
                <h3 className="text-sm font-extrabold text-[#14532D]">
                  {pendingMutation.kind === 'create-master'
                    ? lang === 'bn'
                      ? 'নতুন Google Sheet তৈরি নিশ্চিত করুন'
                      : 'Confirm New Google Spreadsheet'
                    : pendingMutation.kind === 'import-products'
                      ? lang === 'bn'
                        ? 'Google Sheet থেকে পণ্য ইম্পোর্ট নিশ্চিত করুন'
                        : 'Confirm Product Import from Sheet'
                      : pendingMutation.mode === 'replace'
                        ? lang === 'bn'
                          ? 'শিট ট্যাবের ডেটা ওভাররাইট করবেন?'
                          : 'Overwrite Sheet Tab Contents?'
                        : lang === 'bn'
                          ? 'শিট ট্যাবে নতুন সারি যোগ করবেন?'
                          : 'Append Rows to Google Sheet?'}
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

            <div className="p-5 space-y-3 text-xs text-slate-700 leading-relaxed">
              {pendingMutation.kind === 'create-master' && (
                <>
                  <p>
                    {lang === 'bn'
                      ? 'আপনার Google Drive / Google Sheets-এ নিচের নামে ৪টি ট্যাবের নতুন স্টোর লেজার স্প্রেডশিট তৈরি করা হবে:'
                      : 'A new 4-tab Google Spreadsheet will be created in your Google account with your current store data:'}
                  </p>
                  <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3 space-y-1">
                    <div className="font-bold text-[#14532D]">{pendingMutation.title}</div>
                    <div className="text-[11px] text-slate-600">
                      Products ({products.length}) · Orders & Sales ({orders.length + posBills.length}) ·
                      Udhar Khata ({udharAccounts.length}) · Expenses ({expenses.length})
                    </div>
                  </div>
                </>
              )}

              {pendingMutation.kind === 'write-tab' && (
                <>
                  <p>
                    {pendingMutation.mode === 'replace'
                      ? lang === 'bn'
                        ? `"${pendingMutation.spreadsheetTitle}" স্প্রেডশিটের "${pendingMutation.sheetTitle}" ট্যাবের পুরনো সব ডেটা মুছে নতুন ${pendingMutation.rows.length}টি সারি লেখা হবে।`
                        : `This will clear existing cells in tab "${pendingMutation.sheetTitle}" of "${pendingMutation.spreadsheetTitle}" and write ${pendingMutation.rows.length} fresh row(s).`
                      : lang === 'bn'
                        ? `"${pendingMutation.spreadsheetTitle}" স্প্রেডশিটের "${pendingMutation.sheetTitle}" ট্যাবের শেষে ${pendingMutation.rows.length}টি নতুন সারি যোগ করা হবে।`
                        : `This will append ${pendingMutation.rows.length} row(s) to the bottom of tab "${pendingMutation.sheetTitle}" in "${pendingMutation.spreadsheetTitle}".`}
                  </p>
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] font-semibold text-amber-900">
                    {lang === 'bn'
                      ? `ট্যাব: ${pendingMutation.sheetTitle} · মোট সারি: ${pendingMutation.rows.length}`
                      : `Target Tab: ${pendingMutation.sheetTitle} · Rows to write: ${pendingMutation.rows.length}`}
                  </div>
                </>
              )}

              {pendingMutation.kind === 'import-products' && (
                <>
                  <p>
                    {lang === 'bn'
                      ? `"${pendingMutation.spreadsheetTitle}" (${pendingMutation.sheetTitle}) থেকে ${pendingMutation.rows.length}টি পণ্য আপনার দোকানের ক্যাটালগে যোগ/আপডেট করা হবে (একই SKU থাকলে মূল্য ও স্টক আপডেট হবে)।`
                      : `Import ${pendingMutation.rows.length} product(s) from "${pendingMutation.spreadsheetTitle}" (${pendingMutation.sheetTitle}) into your store catalog. Existing SKUs will have their price and stock updated.`}
                  </p>
                </>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingMutation(null)}
                data-testid="sheets-confirm-cancel-btn"
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                {lang === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={executeConfirmedMutation}
                data-testid="sheets-confirm-proceed-btn"
                className="rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
              >
                {lang === 'bn' ? 'নিশ্চিত করুন' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
