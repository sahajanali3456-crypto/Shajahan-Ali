import React, { useEffect } from 'react';
import {
  LogOut,
  RefreshCw,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PortalRole } from '../../types/store';
import { t } from '../../data/i18n';
import { getAllowedPortalRolesForSession } from '../../utils/storeLogic';
import { UnifiedLoginView } from './UnifiedLoginView';

interface PortalAuthGateProps {
  children: React.ReactNode;
}

const PORTAL_TABS: { id: PortalRole; labelEn: string; labelBn: string }[] = [
  { id: 'pos', labelEn: 'Offline POS', labelBn: 'অফলাইন POS' },
  { id: 'admin', labelEn: 'Admin Panel', labelBn: 'অ্যাডমিন প্যানেল' },
  { id: 'stock', labelEn: 'Quick Stock', labelBn: 'দ্রুত স্টক' },
  { id: 'picker', labelEn: 'Picker', labelBn: 'পিকার' },
  { id: 'delivery', labelEn: 'Delivery', labelBn: 'ডেলিভারি' },
  { id: 'retailer', labelEn: 'Retailer Wholesale', labelBn: 'পাইকারি পোর্টাল' },
];

export const PortalAuthGate: React.FC<PortalAuthGateProps> = ({ children }) => {
  const {
    lang,
    staffSession,
    activePortalRole,
    setActivePortalRole,
    logoutPortal,
    isOnline,
    isSyncing,
    pendingSyncCount,
    syncNow,
  } = useStore();

  const allowedRoleIds = getAllowedPortalRolesForSession(staffSession);
  const allowedTabs = PORTAL_TABS.filter((tab) => allowedRoleIds.includes(tab.id));

  // Ensure activePortalRole is always one of the session's permitted roles
  useEffect(() => {
    if (staffSession && allowedRoleIds.length > 0 && !allowedRoleIds.includes(activePortalRole)) {
      setActivePortalRole(allowedRoleIds[0]);
    }
  }, [activePortalRole, allowedRoleIds, setActivePortalRole, staffSession]);

  if (!staffSession) {
    return <UnifiedLoginView initialTab="staff" />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5">
      {/* Portal Top Utility Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-[#14532D]">{staffSession.displayName}</span>
          <span className="text-slate-300">·</span>
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] text-[#14532D] uppercase font-mono font-bold">
            {staffSession.isOwner && <ShieldCheck className="w-3 h-3 text-[#15803D]" />}
            <span>{staffSession.isOwner ? 'OWNER ADMIN' : staffSession.role}</span>
          </span>
          <span className="text-slate-300">·</span>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
              isOnline ? 'text-[#15803D]' : 'text-[#EA580C]'
            }`}
          >
            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>
              {isOnline ? t(lang, 'onlineStatus') : t(lang, 'offlineStatus')}
              {pendingSyncCount > 0
                ? ` (${pendingSyncCount} ${t(lang, 'pendingSync')})`
                : ''}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pendingSyncCount > 0 && isOnline && (
            <button
              type="button"
              onClick={() => syncNow()}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 py-1.5 text-xs font-semibold text-[#15803D] hover:bg-emerald-100"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{t(lang, 'syncNow')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => logoutPortal()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'সাইন আউট' : 'Sign Out'}</span>
          </button>
        </div>
      </div>

      {/* Role Switcher Tabs (filtered strictly by assigned role/permissions) */}
      {allowedTabs.length > 1 && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Store Portals"
        >
          {allowedTabs.map((tab) => {
            const active = activePortalRole === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActivePortalRole(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#15803D] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-emerald-300'
                }`}
              >
                {lang === 'bn' ? tab.labelBn : tab.labelEn}
              </button>
            );
          })}
        </div>
      )}

      {children}
    </div>
  );
};

