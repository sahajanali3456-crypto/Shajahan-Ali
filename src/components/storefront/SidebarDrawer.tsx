import React, { useEffect } from 'react';
import {
  Activity,
  Briefcase,
  ClipboardCheck,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  Flame,
  Gamepad2,
  HardDrive,
  Home,
  Landmark,
  LayoutGrid,
  ListTodo,
  LogIn,
  LogOut,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  Store,
  Train,
  Truck,
  UserCheck,
  UserCircle2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STORE_INFO } from '../../data/storeConfig';
import { t } from '../../data/i18n';
import { StorefrontPage } from '../../types/store';
import { StoreLogo } from '../shared/StoreLogo';

export const SidebarDrawer: React.FC = () => {
  const {
    lang,
    setLang,
    page,
    setPage,
    drawerOpen,
    setDrawerOpen,
    isOnline,
    pendingSyncCount,
    staffSession,
    customerSession,
    setActivePortalRole,
    openPortalRole,
    openOperationsDashboard,
    openGoogleDrive,
    openGoogleSheets,
    openGmail,
    openGoogleTasks,
    openGoogleForms,
    openGoogleDocs,
    pickerAssignedCount,
    deliveryActiveCount,
    openLoginPage,
    logoutAll,
  } = useStore();

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [drawerOpen, setDrawerOpen]);

  if (!drawerOpen) return null;

  const navigate = (target: StorefrontPage, scrollToOffers = false) => {
    setPage(target === 'offers' ? 'home' : target);
    setDrawerOpen(false);
    if (scrollToOffers || target === 'offers') {
      window.setTimeout(() => {
        const el = document.getElementById('todays-offers');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openRetailerPortal = () => {
    setDrawerOpen(false);
    if (staffSession && (staffSession.role === 'retailer' || staffSession.role === 'admin' || staffSession.isOwner)) {
      setActivePortalRole('retailer');
      setPage('portal');
    } else {
      openLoginPage('retailer');
    }
  };

  const openStaffPosPortal = () => {
    setDrawerOpen(false);
    if (staffSession && staffSession.role !== 'retailer') {
      setActivePortalRole(staffSession.role === 'admin' ? 'pos' : staffSession.role);
      setPage('portal');
    } else {
      openLoginPage('staff');
    }
  };

  const openOwnerControlPanel = () => {
    setDrawerOpen(false);
    if (staffSession && (staffSession.isOwner || staffSession.role === 'admin')) {
      setActivePortalRole('admin');
      setPage('portal');
    } else {
      openLoginPage('staff');
    }
  };

  const activeUserName = staffSession?.displayName || customerSession?.name || null;
  const activeRoleLabel = staffSession
    ? staffSession.isOwner
      ? lang === 'bn'
        ? 'স্টোর মালিক'
        : 'Owner Admin'
      : staffSession.role === 'retailer'
        ? lang === 'bn'
          ? 'পাইকারি ক্রেতা'
          : 'Retailer'
        : `${lang === 'bn' ? 'স্টাফ' : 'Staff'} · ${staffSession.role.toUpperCase()}`
    : customerSession
      ? lang === 'bn'
        ? 'ক্রেতা'
        : 'Customer'
      : null;

  const customerItems: {
    id: StorefrontPage;
    key: string;
    labelEn: string;
    labelBn: string;
    icon: React.ReactNode;
    scrollToOffers?: boolean;
  }[] = [
    {
      id: 'home',
      key: 'home',
      labelEn: 'Home (Adboard & Offers)',
      labelBn: 'হোম (অ্যাডবোর্ড ও অফার)',
      icon: <Home className="w-4 h-4" />,
    },
    {
      id: 'products',
      key: 'products',
      labelEn: 'All Products',
      labelBn: 'সব পণ্য',
      icon: <LayoutGrid className="w-4 h-4" />,
    },
    {
      id: 'home',
      key: 'offers-jump',
      labelEn: "Today's Offers & Flash Sale",
      labelBn: 'আজকের অফার ও ফ্ল্যাশ সেল',
      icon: <Flame className="w-4 h-4" />,
      scrollToOffers: true,
    },
    {
      id: 'topup',
      key: 'topup',
      labelEn: 'Game Top-Up 🎮',
      labelBn: 'গেম টপ-আপ 🎮',
      icon: <Gamepad2 className="w-4 h-4" />,
    },
    {
      id: 'documents',
      key: 'documents',
      labelEn: 'Online Document Apply',
      labelBn: 'অনলাইন ডকুমেন্ট আবেদন',
      icon: <FileText className="w-4 h-4" />,
    },
    {
      id: 'train-tickets',
      key: 'train-tickets',
      labelEn: 'Ticket Booking (Train • Bus • Flight • Movie)',
      labelBn: 'টিকিট বুকিং (ট্রেন • বাস • ফ্লাইট • সিনেমা)',
      icon: <Train className="w-4 h-4" />,
    },
    {
      id: 'mini-banking',
      key: 'mini-banking',
      labelEn: 'Mini Banking (Cash In/Out)',
      labelBn: 'মিনি ব্যাংকিং (টাকা তোলা ও জমা)',
      icon: <Landmark className="w-4 h-4" />,
    },
    {
      id: 'account',
      key: 'account',
      labelEn: 'My Profile & Orders',
      labelBn: 'আমার প্রোফাইল ও অর্ডার',
      icon: <UserCircle2 className="w-4 h-4" />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex no-print"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'bn' ? 'স্টোর নেভিগেশন মেনু' : 'Store Navigation Menu'}
      data-testid="sidebar-drawer"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] transition-opacity"
        onClick={() => setDrawerOpen(false)}
      />

      {/* Slide-out Left Panel */}
      <aside className="relative z-10 w-[85vw] max-w-[320px] h-full bg-white shadow-2xl border-r border-emerald-100 flex flex-col">
        {/* Top Store Logo + Status + Close */}
        <div className="px-4 py-4 border-b border-emerald-100 bg-[#F0FDF4]/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center gap-2 text-left flex-1 min-w-0 overflow-hidden"
              aria-label="Go to Home"
            >
              <StoreLogo size="sm" showText={false} />
              <span className="font-extrabold tracking-tight text-[#14532D] text-xs leading-tight truncate">
                SHAJAHAN MINI SUPER STORE
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold border ${
                isOnline
                  ? 'bg-emerald-50 text-[#15803D] border-emerald-200'
                  : 'bg-orange-50 text-[#EA580C] border-orange-200'
              }`}
              data-testid="drawer-status-badge"
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>
                {isOnline ? t(lang, 'onlineStatus') : t(lang, 'offlineStatus')}
                {pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ''}
              </span>
            </span>
            <span className="text-[11px] font-medium text-slate-500 truncate">
              {lang === 'bn' ? 'জাঠিগ্রাম, পশ্চিমবঙ্গ' : 'Jathigram, WB'}
            </span>
          </div>

          {/* Active Logged-In User Identity Banner */}
          {activeUserName && activeRoleLabel && (
            <div
              className="rounded-xl bg-white border border-emerald-200 px-3 py-2.5 flex items-center justify-between gap-2"
              data-testid="drawer-user-card"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#15803D] text-white flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{activeUserName}</div>
                  <span className="inline-block mt-0.5 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-[#14532D]">
                    {activeRoleLabel}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logoutAll();
                  setDrawerOpen(false);
                }}
                title={lang === 'bn' ? 'লগআউট' : 'Logout'}
                aria-label={lang === 'bn' ? 'লগআউট' : 'Logout'}
                className="p-2 rounded-lg text-slate-500 hover:text-[#DC2626] hover:bg-red-50 transition-colors shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Organized Sections */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {/* Section 1: Customer Menu */}
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              {lang === 'bn' ? 'ক্রেতা মেনু' : 'Customer Menu'}
            </div>
            {customerItems.map((item) => {
              const active = !item.scrollToOffers && page === item.id;
              return (
                <button
                  key={item.key}
                  type="button"
                  data-testid={`drawer-nav-${item.key}`}
                  onClick={() => navigate(item.id, item.scrollToOffers)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors text-left ${
                    active
                      ? 'bg-[#15803D] text-white'
                      : 'text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D]'
                  }`}
                >
                  <span className={active ? 'text-white' : 'text-[#15803D]'}>{item.icon}</span>
                  <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                </button>
              );
            })}
          </div>

          {/* Section 2: Business & Staff Access */}
          <div className="space-y-1 pt-2 border-t border-slate-100">
            <div className="px-2.5 pb-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              {lang === 'bn' ? 'ব্যবসা ও স্টাফ অ্যাক্সেস' : 'Business & Staff Access'}
            </div>

            <button
              type="button"
              onClick={openRetailerPortal}
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D] transition-colors text-left"
            >
              <Briefcase className="w-4 h-4 text-[#EA580C]" />
              <span>{lang === 'bn' ? 'পাইকারি পোর্টাল (রিটেইলার)' : 'Retailer Wholesale Portal'}</span>
            </button>

            <button
              type="button"
              onClick={openStaffPosPortal}
              data-testid="drawer-staff-pos-btn"
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D] transition-colors text-left"
            >
              <Store className="w-4 h-4 text-[#15803D]" />
              <span>{lang === 'bn' ? 'স্টাফ / POS লগইন' : 'Staff / POS Login'}</span>
            </button>

            <button
              type="button"
              onClick={openOperationsDashboard}
              data-testid="drawer-operations-dashboard-btn"
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D] transition-colors text-left"
            >
              <Activity className="w-4 h-4 text-[#15803D] shrink-0" />
              <span className="truncate">
                {lang === 'bn' ? 'পিকার ও ডেলিভারি ড্যাশবোর্ড' : 'Operations Dashboard'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openPortalRole('picker')}
              data-testid="drawer-picker-panel-btn"
              className="w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D] transition-colors text-left"
            >
              <span className="flex items-center gap-3 min-w-0">
                <ClipboardCheck className="w-4 h-4 text-[#15803D] shrink-0" />
                <span className="truncate">{lang === 'bn' ? 'পিকার প্যানেল' : 'Picker Panel'}</span>
              </span>
              <span
                data-testid="drawer-picker-count-badge"
                className={`inline-flex items-center justify-center min-w-[22px] h-5 rounded-full px-1.5 font-mono text-[11px] font-extrabold shrink-0 ${
                  pickerAssignedCount > 0
                    ? 'bg-emerald-100 text-[#14532D] border border-emerald-200'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {pickerAssignedCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openPortalRole('delivery')}
              data-testid="drawer-delivery-panel-btn"
              className="w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D] transition-colors text-left"
            >
              <span className="flex items-center gap-3 min-w-0">
                <Truck className="w-4 h-4 text-[#15803D] shrink-0" />
                <span className="truncate">{lang === 'bn' ? 'ডেলিভারি প্যানেল' : 'Delivery Panel'}</span>
              </span>
              <span
                data-testid="drawer-delivery-count-badge"
                className={`inline-flex items-center justify-center min-w-[22px] h-5 rounded-full px-1.5 font-mono text-[11px] font-extrabold shrink-0 ${
                  deliveryActiveCount > 0
                    ? 'bg-amber-100 text-amber-800 border border-amber-200'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {deliveryActiveCount}
              </span>
            </button>

            <button
              type="button"
              onClick={openOwnerControlPanel}
              data-testid="drawer-owner-admin-btn"
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D] transition-colors text-left"
            >
              <ShieldCheck className="w-4 h-4 text-[#14532D]" />
              <span>
                {lang === 'bn' ? 'মালিক অ্যাডমিন কন্ট্রোল প্যানেল' : 'Owner Admin Control Panel'}
              </span>
            </button>

            <button
              type="button"
              onClick={openGoogleDrive}
              data-testid="drawer-google-drive-btn"
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D] transition-colors text-left"
            >
              <HardDrive className="w-4 h-4 text-[#15803D]" />
              <span>
                {lang === 'bn' ? 'গুগল ড্রাইভ ব্যাকআপ' : 'Google Drive Backups'}
              </span>
            </button>

            <button
              type="button"
              onClick={openGoogleSheets}
              data-testid="drawer-google-sheets-btn"
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D] transition-colors text-left"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#15803D]" />
              <span>
                {lang === 'bn' ? 'গুগল শিটস সিঙ্ক' : 'Google Sheets Sync'}
              </span>
            </button>

            <button
              type="button"
              onClick={openGmail}
              data-testid="drawer-gmail-btn"
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D] transition-colors text-left"
            >
              <Mail className="w-4 h-4 text-[#15803D]" />
              <span>
                {lang === 'bn' ? 'জিমেইল স্টোর মেইল' : 'Gmail Store Mail'}
              </span>
            </button>

            <button
              type="button"
              onClick={openGoogleTasks}
              data-testid="drawer-google-tasks-btn"
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D] transition-colors text-left"
            >
              <ListTodo className="w-4 h-4 text-[#15803D]" />
              <span>
                {lang === 'bn' ? 'গুগল টাস্কস (টু-ডু)' : 'Google Tasks (To-Do)'}
              </span>
            </button>

            <button
              type="button"
              onClick={openGoogleForms}
              data-testid="drawer-google-forms-btn"
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D] transition-colors text-left"
            >
              <ClipboardList className="w-4 h-4 text-[#15803D]" />
              <span>
                {lang === 'bn' ? 'গুগল ফর্মস (ফিডব্যাক)' : 'Google Forms (Surveys)'}
              </span>
            </button>

            <button
              type="button"
              onClick={openGoogleDocs}
              data-testid="drawer-google-docs-btn"
              className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D] transition-colors text-left"
            >
              <FileText className="w-4 h-4 text-[#15803D]" />
              <span>
                {lang === 'bn' ? 'গুগল ডক্স (রিপোর্ট)' : 'Google Docs (Reports)'}
              </span>
            </button>
          </div>

          {/* Section 3: Quick Actions */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="px-2.5 pb-0.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              {lang === 'bn' ? 'দ্রুত অ্যাকশন' : 'Quick Actions'}
            </div>

            {/* Language Switch */}
            <div className="px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700">
                {lang === 'bn' ? 'ভাষা নির্বাচন' : 'Language'}
              </span>
              <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5">
                <button
                  type="button"
                  onClick={() => setLang('bn')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors ${
                    lang === 'bn' ? 'bg-[#15803D] text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors ${
                    lang === 'en' ? 'bg-[#15803D] text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={`tel:+91${STORE_INFO.phone}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-2.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#15803D]" />
                <span>{STORE_INFO.phone}</span>
              </a>
              <a
                href={`${STORE_INFO.whatsappBaseUrl}?text=${encodeURIComponent(
                  `Hello ${STORE_INFO.name}, I need assistance.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-2.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#15803D]" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Pinned Login / Logout Button */}
        <div className="p-3 border-t border-slate-200 bg-slate-50">
          {activeUserName ? (
            <button
              type="button"
              onClick={async () => {
                await logoutAll();
                setDrawerOpen(false);
              }}
              data-testid="drawer-logout-btn"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-[#DC2626] hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>{lang === 'bn' ? 'লগআউট করুন' : 'Logout'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openLoginPage('customer')}
              data-testid="drawer-login-btn"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#14532D] transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>{lang === 'bn' ? 'লগইন / সাইন আপ করুন' : 'Login / Sign Up'}</span>
            </button>
          )}
        </div>
      </aside>
    </div>
  );
};
