import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STORE_INFO } from '../../data/storeConfig';
import {
  PortalRole,
  StaffAccount,
  StaffPermission,
  StoreFeatureToggles,
} from '../../types/store';
import { getDefaultPermissionsForRole } from '../../utils/storeLogic';
import {
  getActiveFirebaseConfig,
  saveCustomFirebaseConfig,
  testFirestoreConnection,
} from '../../lib/firebase';
import { DeliverySettingsCard } from './DeliverySettingsCard';

const ALL_PERMISSIONS: { id: StaffPermission; labelEn: string; labelBn: string }[] = [
  { id: 'pos', labelEn: 'POS Billing', labelBn: 'POS বিলিং' },
  { id: 'stock', labelEn: 'Stock Manager', labelBn: 'স্টক ম্যানেজার' },
  { id: 'orders', labelEn: 'Orders', labelBn: 'অর্ডারসমূহ' },
  { id: 'picker', labelEn: 'Order Picker', labelBn: 'অর্ডার পিকার' },
  { id: 'delivery', labelEn: 'Delivery', labelBn: 'ডেলিভারি' },
  { id: 'reports', labelEn: 'Sales Reports', labelBn: 'বিক্রয় রিপোর্ট' },
];

const STAFF_ROLES: { id: Exclude<PortalRole, 'retailer'>; labelEn: string; labelBn: string }[] = [
  { id: 'pos', labelEn: 'Cashier / POS', labelBn: 'ক্যাশিয়ার / POS' },
  { id: 'stock', labelEn: 'Quick Stock', labelBn: 'স্টক সুপারভাইজার' },
  { id: 'picker', labelEn: 'Order Picker', labelBn: 'অর্ডার পিকার' },
  { id: 'delivery', labelEn: 'Delivery Boy', labelBn: 'ডেলিভারি কর্মী' },
  { id: 'admin', labelEn: 'Store Admin', labelBn: 'স্টোর অ্যাডমিন' },
];

const FEATURE_SWITCHES: {
  key: keyof StoreFeatureToggles;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
}[] = [
  {
    key: 'homeDelivery',
    titleEn: 'Home Delivery',
    titleBn: 'হোম ডেলিভারি',
    descEn: 'Allow customers to choose home delivery at checkout.',
    descBn: 'চেকআউটে ক্রেতাদের হোম ডেলিভারি বেছে নেওয়ার সুযোগ দিন।',
  },
  {
    key: 'onlineUpiPayment',
    titleEn: 'Online UPI Payment',
    titleBn: 'অনলাইন UPI পেমেন্ট',
    descEn: `Accept instant UPI QR payments (${STORE_INFO.upiId}) during checkout.`,
    descBn: `চেকআউটে সরাসরি UPI QR (${STORE_INFO.upiId}) পেমেন্ট গ্রহণ করুন।`,
  },
  {
    key: 'cashOnDelivery',
    titleEn: 'Cash on Delivery (COD)',
    titleBn: 'ক্যাশ অন ডেলিভারি (COD)',
    descEn: 'Allow cash payment upon home delivery.',
    descBn: 'হোম ডেলিভারিতে নগদ টাকা দেওয়ার সুবিধা।',
  },
  {
    key: 'guestCheckout',
    titleEn: 'Guest Checkout',
    titleBn: 'গেস্ট চেকআউট',
    descEn: 'Allow ordering without signing into a customer account.',
    descBn: 'লগইন ছাড়াই ক্রেতাদের সরাসরি অর্ডার করার অনুমতি দিন।',
  },
  {
    key: 'retailerRegistration',
    titleEn: 'Retailer Wholesale Registration',
    titleBn: 'পাইকারি রিটেইলার রেজিস্ট্রেশন',
    descEn: 'Allow new retail shops to apply for wholesale accounts.',
    descBn: 'নতুন রিটেইলারদের পাইকারি অ্যাকাউন্টের জন্য আবেদনের সুযোগ।',
  },
  {
    key: 'showSampleProducts',
    titleEn: 'Sample Products Visibility',
    titleBn: 'নমুনা পণ্য প্রদর্শন',
    descEn: 'Show or hide sample demo catalog items on the public storefront.',
    descBn: 'পাবলিক স্টোরে নমুনা পণ্যগুলো দেখাবেন নাকি লুকিয়ে রাখবেন।',
  },
];

export const OwnerControlPanel: React.FC = () => {
  const {
    lang,
    staffSession,
    staffAccounts,
    featureToggles,
    loginLogs,
    sessionEpoch,
    saveStaffAccount,
    toggleStaffAccount,
    resetStaffPin,
    deleteStaffAccount,
    updateFeatureToggles,
    forceLogoutStaffSessions,
    clearLoginLogs,
    notify,
  } = useStore();

  const [section, setSection] = useState<'staff' | 'features' | 'security'>('staff');

  // Create / Edit Staff Form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<Exclude<PortalRole, 'retailer'>>('pos');
  const [staffPerms, setStaffPerms] = useState<StaffPermission[]>(getDefaultPermissionsForRole('pos'));
  const [staffPin, setStaffPin] = useState('');
  const [staffFormError, setStaffFormError] = useState('');

  // Inline Reset PIN modal/row state
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [newPinValue, setNewPinValue] = useState('');
  const [confirmPinValue, setConfirmPinValue] = useState('');
  const [resetError, setResetError] = useState('');

  // Firebase Config state
  const [fbConfigJson, setFbConfigJson] = useState(() =>
    JSON.stringify(getActiveFirebaseConfig(), null, 2)
  );
  const [fbStatus, setFbStatus] = useState('');

  // Strict Owner-Only Gate
  if (!staffSession?.isOwner) {
    return (
      <div
        className="rounded-2xl bg-white border border-amber-200 p-8 text-center space-y-3"
        data-testid="owner-only-guard"
      >
        <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-extrabold text-slate-900">
          {lang === 'bn' ? 'শুধুমাত্র স্টোর মালিকের অ্যাক্সেস' : 'Store Owner Access Required'}
        </h2>
        <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
          {lang === 'bn'
            ? `কন্ট্রোল সিস্টেম ও অ্যাক্সেস ম্যানেজার শুধুমাত্র স্টোর মালিক (${STORE_INFO.ownerEmail}) দ্বারা পরিচালিত হয়।`
            : `The Control System & Access Manager is restricted strictly to the Store Owner (${STORE_INFO.ownerEmail}).`}
        </p>
      </div>
    );
  }

  const startEditStaff = (acc: StaffAccount) => {
    setEditingId(acc.id);
    setStaffName(acc.name);
    setStaffRole(acc.role);
    setStaffPerms(acc.permissions);
    setStaffPin('');
    setStaffFormError('');
  };

  const resetStaffForm = () => {
    setEditingId(null);
    setStaffName('');
    setStaffRole('pos');
    setStaffPerms(getDefaultPermissionsForRole('pos'));
    setStaffPin('');
    setStaffFormError('');
  };

  const handleRoleChange = (nextRole: Exclude<PortalRole, 'retailer'>) => {
    setStaffRole(nextRole);
    setStaffPerms(getDefaultPermissionsForRole(nextRole));
  };

  const togglePermission = (perm: StaffPermission) => {
    setStaffPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSaveStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffFormError('');
    const res = await saveStaffAccount({
      id: editingId || undefined,
      name: staffName,
      role: staffRole,
      permissions: staffPerms,
      pin: staffPin || undefined,
    });
    if (!res.ok) {
      setStaffFormError(res.error || 'Could not save staff account.');
      return;
    }
    resetStaffForm();
  };

  const handleResetPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTargetId) return;
    setResetError('');
    if (newPinValue !== confirmPinValue) {
      setResetError(lang === 'bn' ? 'দুটি পিন মিলছে না।' : 'PIN entries do not match.');
      return;
    }
    const res = await resetStaffPin(resetTargetId, newPinValue);
    if (!res.ok) {
      setResetError(res.error || 'Failed to update PIN.');
      return;
    }
    setResetTargetId(null);
    setNewPinValue('');
    setConfirmPinValue('');
  };

  const handleSaveFbConfig = () => {
    try {
      const parsed = JSON.parse(fbConfigJson);
      if (!parsed.apiKey || !parsed.projectId) {
        setFbStatus('JSON must contain apiKey and projectId.');
        return;
      }
      saveCustomFirebaseConfig(parsed);
      setFbStatus('Saved custom Firebase configuration.');
      notify('Firebase config saved', 'success');
    } catch {
      setFbStatus('Invalid JSON format.');
    }
  };

  const handleTestFb = async () => {
    setFbStatus('Testing Firestore connection...');
    const res = await testFirestoreConnection();
    setFbStatus(res.ok ? `Connected: ${res.message}` : `Error: ${res.message}`);
  };

  return (
    <div className="space-y-6" data-testid="owner-control-panel">
      {/* Owner Verified Header */}
      <div className="rounded-2xl bg-gradient-to-r from-[#14532D] to-[#15803D] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-200">
            <ShieldCheck className="w-4 h-4" />
            <span>
              {lang === 'bn' ? 'মালিক ভেরিফায়েড কন্ট্রোল সেন্টার' : 'Owner-Verified Control Center'}
            </span>
          </div>
          <h2 className="text-xl font-extrabold">
            {lang === 'bn'
              ? 'কন্ট্রোল সিস্টেম ও অ্যাক্সেস ম্যানেজার'
              : 'Control System & Access Manager'}
          </h2>
          <p className="text-xs text-emerald-100">
            {STORE_INFO.ownerEmail} ·{' '}
            {lang === 'bn'
              ? 'স্টাফ পিন, স্টোর ফিচার সুইচ এবং নিরাপত্তা সেশন নিয়ন্ত্রণ করুন'
              : 'Manage Staff PINs, Store Feature Switches, Login Logs & Session Security'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-white/10 p-1 rounded-xl">
          <button
            type="button"
            data-testid="control-subtab-staff"
            onClick={() => setSection('staff')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 ${
              section === 'staff' ? 'bg-white text-[#14532D]' : 'text-emerald-100 hover:bg-white/10'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'স্টাফ ও পিন' : 'Staff & PINs'}</span>
          </button>
          <button
            type="button"
            data-testid="control-subtab-features"
            onClick={() => setSection('features')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 ${
              section === 'features' ? 'bg-white text-[#14532D]' : 'text-emerald-100 hover:bg-white/10'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'ফিচার টগল' : 'Feature Toggles'}</span>
          </button>
          <button
            type="button"
            data-testid="control-subtab-security"
            onClick={() => setSection('security')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 ${
              section === 'security' ? 'bg-white text-[#14532D]' : 'text-emerald-100 hover:bg-white/10'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'নিরাপত্তা ও সেশন' : 'Security & Sessions'}</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: STAFF & PIN MANAGER */}
      {section === 'staff' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Staff Directory */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {lang === 'bn' ? 'স্টাফ ও মালিক অ্যাকাউন্ট তালিকা' : 'Staff & Owner Accounts'} (
                  {staffAccounts.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  {lang === 'bn'
                    ? 'পিন নিরাপদ হ্যাশ হিসেবে সংরক্ষিত — যেকোনো সময় ৪-সংখ্যার পিন রিসেট করুন'
                    : 'PINs are stored as salted hashes — reset any 4-digit PIN (including Owner offline PIN) anytime'}
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {staffAccounts.map((acc) => (
                <div key={acc.id} className="py-3.5 space-y-2.5" data-testid={`staff-row-${acc.id}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{acc.name}</span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            acc.isOwner
                              ? 'bg-emerald-100 text-[#14532D]'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {acc.isOwner ? 'OWNER ADMIN' : acc.role}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            acc.enabled
                              ? 'bg-emerald-50 text-[#15803D]'
                              : 'bg-red-50 text-[#DC2626]'
                          }`}
                        >
                          {acc.enabled
                            ? lang === 'bn'
                              ? 'সক্রিয়'
                              : 'Active'
                            : lang === 'bn'
                              ? 'নিষ্ক্রিয়'
                              : 'Disabled'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {acc.permissions.map((perm) => (
                          <span
                            key={perm}
                            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-mono text-slate-600"
                          >
                            {perm}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setResetTargetId(resetTargetId === acc.id ? null : acc.id);
                          setNewPinValue('');
                          setConfirmPinValue('');
                          setResetError('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-2.5 py-1.5 text-[11px] font-bold text-[#14532D] hover:bg-emerald-100"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>{lang === 'bn' ? 'পিন বদলান' : 'Change PIN'}</span>
                      </button>

                      {!acc.isOwner && (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditStaff(acc)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            {lang === 'bn' ? 'এডিট' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStaffAccount(acc.id, !acc.enabled)}
                            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                              acc.enabled
                                ? 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                : 'bg-[#15803D] text-white hover:bg-[#14532D]'
                            }`}
                          >
                            {acc.enabled
                              ? lang === 'bn'
                                ? 'বন্ধ করুন'
                                : 'Disable'
                              : lang === 'bn'
                                ? 'চালু করুন'
                                : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteStaffAccount(acc.id)}
                            aria-label={`Delete ${acc.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC2626] hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Inline Reset 4-Digit PIN Panel */}
                  {resetTargetId === acc.id && (
                    <form
                      onSubmit={handleResetPinSubmit}
                      className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3.5 space-y-3"
                    >
                      <div className="text-xs font-bold text-[#14532D]">
                        {lang === 'bn'
                          ? `${acc.name}-এর জন্য নতুন ৪-সংখ্যার পিন সেট করুন`
                          : `Set New 4-Digit Offline PIN for ${acc.name}`}
                      </div>
                      {resetError && (
                        <div className="text-xs font-semibold text-[#DC2626]">{resetError}</div>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={newPinValue}
                          onChange={(e) =>
                            setNewPinValue(e.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                          placeholder={lang === 'bn' ? 'নতুন ৪-ডিজিট পিন' : 'New 4-digit PIN'}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono tracking-widest focus:border-[#15803D] focus:outline-none"
                        />
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={confirmPinValue}
                          onChange={(e) =>
                            setConfirmPinValue(e.target.value.replace(/\D/g, '').slice(0, 4))
                          }
                          placeholder={lang === 'bn' ? 'পিন নিশ্চিত করুন' : 'Confirm 4-digit PIN'}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono tracking-widest focus:border-[#15803D] focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="rounded-lg bg-[#15803D] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
                        >
                          {lang === 'bn' ? 'পিন সংরক্ষণ করুন' : 'Save New PIN'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setResetTargetId(null)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
                        >
                          {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Create / Edit Staff Form */}
          <form
            onSubmit={handleSaveStaffSubmit}
            className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4 text-[#15803D]" />
                <span>
                  {editingId
                    ? lang === 'bn'
                      ? 'স্টাফ অ্যাকাউন্ট এডিট করুন'
                      : 'Edit Staff Account'
                    : lang === 'bn'
                      ? 'নতুন স্টাফ যোগ করুন'
                      : 'Add New Staff Account'}
                </span>
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetStaffForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                >
                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
              )}
            </div>

            {staffFormError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-[#DC2626]">
                {staffFormError}
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="ctrl-staff-name" className="block text-xs font-semibold text-slate-700">
                {lang === 'bn' ? 'স্টাফের নাম *' : 'Staff Full Name *'}
              </label>
              <input
                id="ctrl-staff-name"
                type="text"
                required
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: রফিকুল ইসলাম' : 'e.g., Rafiqul Islam'}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ctrl-staff-role" className="block text-xs font-semibold text-slate-700">
                {lang === 'bn' ? 'পদবী / রোল' : 'Assigned Role'}
              </label>
              <select
                id="ctrl-staff-role"
                value={staffRole}
                onChange={(e) => handleRoleChange(e.target.value as Exclude<PortalRole, 'retailer'>)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:bg-white focus:outline-none"
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {lang === 'bn' ? r.labelBn : r.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">
                {lang === 'bn' ? 'অনুমোদিত পারমিশনসমূহ' : 'Role Permissions'}
              </span>
              <div className="grid grid-cols-2 gap-2">
                {ALL_PERMISSIONS.map((perm) => {
                  const checked = staffPerms.includes(perm.id);
                  return (
                    <label
                      key={perm.id}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-emerald-300 bg-[#F0FDF4] text-[#14532D] font-semibold'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePermission(perm.id)}
                        className="accent-[#15803D]"
                      />
                      <span>{lang === 'bn' ? perm.labelBn : perm.labelEn}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="ctrl-staff-pin" className="block text-xs font-semibold text-slate-700">
                {editingId
                  ? lang === 'bn'
                    ? 'নতুন ৪-সংখ্যার পিন (অপরিবর্তিত রাখতে খালি রাখুন)'
                    : 'New 4-Digit PIN (leave blank to keep current)'
                  : lang === 'bn'
                    ? '৪-সংখ্যার গোপন পিন *'
                    : '4-Digit Secret PIN *'}
              </label>
              <input
                id="ctrl-staff-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                required={!editingId}
                value={staffPin}
                onChange={(e) => setStaffPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono tracking-[0.35em] focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              data-testid="save-staff-btn"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] py-3 text-sm font-bold text-white hover:bg-[#14532D] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>
                {editingId
                  ? lang === 'bn'
                    ? 'পরিবর্তন সংরক্ষণ করুন'
                    : 'Update Staff Account'
                  : lang === 'bn'
                    ? 'স্টাফ অ্যাকাউন্ট তৈরি করুন'
                    : 'Create Staff Account'}
              </span>
            </button>
          </form>
        </div>
      )}

      {/* SECTION 2: STORE FEATURE TOGGLES & DELIVERY AREA SETTINGS */}
      {section === 'features' && (
        <div className="space-y-6">
          <DeliverySettingsCard />

          <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                {lang === 'bn'
                  ? 'স্টোর ফিচার কন্ট্রোল সুইচ (চালু / বন্ধ)'
                  : 'Store Feature Toggles (On / Off Switches)'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'bn'
                  ? 'যেকোনো সুইচ পরিবর্তন করলে সাথে সাথে ক্রেতাদের ওয়েবসাইটে কার্যকর হবে।'
                  : 'Every switch updates customer checkout, registration, and storefront catalog immediately.'}
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {FEATURE_SWITCHES.map((item) => {
                const isOn = featureToggles[item.key];
                return (
                  <div
                    key={item.key}
                    className="py-4 flex items-center justify-between gap-4"
                  >
                    <div className="space-y-0.5">
                      <div className="text-sm font-bold text-slate-900">
                        {lang === 'bn' ? item.titleBn : item.titleEn}
                      </div>
                      <p className="text-xs text-slate-500">
                        {lang === 'bn' ? item.descBn : item.descEn}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isOn}
                      data-testid={`feature-toggle-${item.key}`}
                      onClick={() => updateFeatureToggles({ [item.key]: !isOn })}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-[#15803D] ${
                        isOn ? 'bg-[#15803D]' : 'bg-slate-300'
                      }`}
                    >
                      <span className="sr-only">
                        {lang === 'bn' ? item.titleBn : item.titleEn}
                      </span>
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                          isOn ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: SECURITY & SESSION CONTROL */}
      {section === 'security' && (
        <div className="space-y-6">
          {/* Force Logout Staff Card */}
          <div className="rounded-2xl bg-white border border-red-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#DC2626]">
                <ShieldAlert className="w-4 h-4" />
                <span>
                  {lang === 'bn' ? 'সক্রিয় সেশন নিরাপত্তা' : 'Active Session Security'} · Epoch #
                  {sessionEpoch}
                </span>
              </div>
              <h3 className="text-base font-extrabold text-slate-900">
                {lang === 'bn'
                  ? 'সকল স্টাফ সেশন ফোর্স লগআউট করুন'
                  : 'Force Logout All Staff Sessions'}
              </h3>
              <p className="text-xs text-slate-600 max-w-xl">
                {lang === 'bn'
                  ? 'এতে সকল নন-ওনার স্টাফ ও রিটেইলার সেশন সাথে সাথে বাতিল হয়ে যাবে এবং পুনরায় লগইন করতে হবে। আপনার মালিক সেশন চালু থাকবে।'
                  : 'Immediately revokes all active non-owner staff & retailer sessions and requires fresh sign-in. Your Owner session remains active.'}
              </p>
            </div>
            <button
              type="button"
              data-testid="force-logout-staff-btn"
              onClick={() => forceLogoutStaffSessions()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 py-3 text-xs font-bold text-white hover:bg-red-700 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>
                {lang === 'bn' ? 'স্টাফ সেশন ফোর্স লগআউট' : 'Force Logout Staff Sessions'}
              </span>
            </button>
          </div>

          {/* Login Activity Logs */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-[#15803D]" />
                  <span>
                    {lang === 'bn' ? 'সাম্প্রতিক লগইন অ্যাক্টিভিটি লগ' : 'Recent Login Activity Logs'} (
                    {loginLogs.length})
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  {lang === 'bn'
                    ? 'ক্রেতা, রিটেইলার, স্টাফ এবং মালিকের সকল সাইন-ইন ও নিরাপত্তা রেকর্ড'
                    : 'Audit trail of recent Owner, Staff, Retailer, and Customer authentication events'}
                </p>
              </div>
              {loginLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() => clearLoginLogs()}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {lang === 'bn' ? 'লগ মুছুন' : 'Clear Logs'}
                </button>
              )}
            </div>

            {loginLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {lang === 'bn'
                  ? 'এখনো কোনো লগইন রেকর্ড নেই।'
                  : 'No login activity recorded yet.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 text-left">
                      <th className="py-2 pr-3 font-semibold">User / Actor</th>
                      <th className="py-2 pr-3 font-semibold">Role</th>
                      <th className="py-2 pr-3 font-semibold">Method</th>
                      <th className="py-2 pr-3 font-semibold">Status</th>
                      <th className="py-2 font-semibold">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loginLogs.slice(0, 20).map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-slate-900">{log.actorName}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {log.identifier}
                            {log.note ? ` · ${log.note}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-slate-700">{log.role}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{log.method}</td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                              log.status === 'success'
                                ? 'bg-emerald-50 text-[#15803D]'
                                : log.status === 'blocked'
                                  ? 'bg-amber-50 text-amber-800'
                                  : 'bg-red-50 text-[#DC2626]'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Safe Firebase API Config Section */}
          <div className="rounded-2xl bg-white border border-emerald-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
              <Database className="w-4 h-4" />
              <span>
                {lang === 'bn'
                  ? 'Firebase API কনফিগারেশন ও ক্লাউড সিঙ্ক'
                  : 'Firebase API Configuration & Cloud Sync'}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Google Sign-In is restricted strictly to{' '}
              <strong className="font-mono">{STORE_INFO.ownerEmail}</strong> and uses{' '}
              <code className="font-mono">browserLocalPersistence</code> for offline continuity.
            </p>
            <textarea
              rows={7}
              value={fbConfigJson}
              onChange={(e) => setFbConfigJson(e.target.value)}
              aria-label="Firebase configuration JSON"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 focus:border-[#15803D] focus:bg-white focus:outline-none"
            />
            {fbStatus && (
              <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 px-3.5 py-2 text-xs font-semibold text-[#14532D] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{fbStatus}</span>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleTestFb}
                className="rounded-xl bg-[#15803D] px-4 py-2 text-xs font-bold text-white hover:bg-[#14532D]"
              >
                Test Firestore Connection
              </button>
              <button
                type="button"
                onClick={handleSaveFbConfig}
                className="rounded-xl border border-emerald-200 bg-[#F0FDF4] px-4 py-2 text-xs font-bold text-[#15803D] hover:bg-emerald-100"
              >
                Save Config Override
              </button>
              <button
                type="button"
                onClick={() => {
                  saveCustomFirebaseConfig(null);
                  setFbConfigJson(JSON.stringify(getActiveFirebaseConfig(), null, 2));
                  setFbStatus('Restored default provisioned Firebase configuration.');
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Reset Default
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
