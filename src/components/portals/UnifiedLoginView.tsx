import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  UserPlus,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STORE_INFO } from '../../data/storeConfig';
import { LoginTab } from '../../types/store';

interface UnifiedLoginViewProps {
  initialTab?: LoginTab;
  onSuccess?: (role: 'customer' | 'retailer' | 'staff') => void;
}

export const UnifiedLoginView: React.FC<UnifiedLoginViewProps> = ({
  initialTab,
  onSuccess,
}) => {
  const {
    lang,
    loginInitialTab,
    featureToggles,
    setPage,
    loginCustomer,
    registerCustomer,
    loginRetailerAccount,
    registerRetailer,
    loginWithGoogleOwner,
    loginWithEmailPassword,
    loginWithStaffPin,
  } = useStore();

  const [tab, setTab] = useState<LoginTab>(initialTab || loginInitialTab || 'customer');
  const [customerMode, setCustomerMode] = useState<'login' | 'signup'>('login');
  const [retailerMode, setRetailerMode] = useState<'login' | 'register'>('login');
  const [staffSubTab, setStaffSubTab] = useState<'pin' | 'firebase'>('pin');

  // Customer fields
  const [custIdentifier, setCustIdentifier] = useState('');
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');

  // Retailer fields
  const [retIdentifier, setRetIdentifier] = useState('');
  const [retShopName, setRetShopName] = useState('');
  const [retOwnerName, setRetOwnerName] = useState('');
  const [retPhone, setRetPhone] = useState('');
  const [retEmail, setRetEmail] = useState('');

  // Staff / Owner fields
  const [pin, setPin] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
    } else if (loginInitialTab) {
      setTab(loginInitialTab);
    }
  }, [initialTab, loginInitialTab]);

  const switchTab = (next: LoginTab) => {
    setTab(next);
    setError('');
  };

  // Customer handlers
  const handleCustomerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await loginCustomer(custIdentifier);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Unable to sign in.');
      return;
    }
    if (onSuccess) onSuccess('customer');
    else setPage('account');
  };

  const handleCustomerSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await registerCustomer({
      name: custName,
      phone: custPhone,
      email: custEmail,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Unable to create account.');
      return;
    }
    if (onSuccess) onSuccess('customer');
    else setPage('account');
  };

  // Retailer handlers
  const handleRetailerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await loginRetailerAccount(retIdentifier);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Retailer login failed.');
      return;
    }
    if (onSuccess) onSuccess('retailer');
    else setPage('portal');
  };

  const handleRetailerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await registerRetailer({
      shopName: retShopName,
      ownerName: retOwnerName,
      phone: retPhone,
      email: retEmail,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Registration failed.');
      return;
    }
    if (onSuccess) onSuccess('retailer');
    else setPage('portal');
  };

  // Owner & Staff handlers
  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = loginWithStaffPin(pin);
    if (!res.ok) {
      setError(res.error || 'Invalid Staff PIN.');
      return;
    }
    setPin('');
    if (onSuccess) onSuccess('staff');
    else setPage('portal');
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    const res = await loginWithGoogleOwner();
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Google Sign-In failed.');
      return;
    }
    if (onSuccess) onSuccess('staff');
    else setPage('portal');
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError(
        lang === 'bn' ? 'ইমেইল এবং পাসওয়ার্ড উভয়ই লিখুন।' : 'Enter both email and password.'
      );
      return;
    }
    setLoading(true);
    const res = await loginWithEmailPassword(email, password);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Email sign-in failed.');
      return;
    }
    if (onSuccess) onSuccess('staff');
    else setPage('portal');
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-8 sm:py-10" data-testid="unified-login-view">
      <div className="rounded-2xl bg-white border border-emerald-200 p-5 sm:p-8 shadow-sm space-y-6">
        {/* Header */}
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 rounded-xl bg-[#F0FDF4] border border-emerald-200 text-[#15803D] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#14532D]">
            {lang === 'bn' ? 'অ্যাকাউন্ট ও পোর্টাল লগইন' : 'Account & Portal Login'}
          </h1>
          <p className="text-xs text-slate-600">
            {STORE_INFO.name} ·{' '}
            {lang === 'bn'
              ? 'ক্রেতা, পাইকারি রিটেইলার, স্টাফ এবং মালিকের নিরাপদ প্রবেশদ্বার'
              : 'Secure access for Customers, Wholesale Retailers, Staff & Store Owner'}
          </p>
        </div>

        {/* 3 Main Role Tabs */}
        <div
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100"
          role="tablist"
          aria-label="Login account type"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'customer'}
            data-testid="login-tab-customer"
            onClick={() => switchTab('customer')}
            className={`py-2.5 px-2 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
              tab === 'customer'
                ? 'bg-white text-[#14532D] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <User className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'bn' ? 'ক্রেতা' : 'Customer'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'retailer'}
            data-testid="login-tab-retailer"
            onClick={() => switchTab('retailer')}
            className={`py-2.5 px-2 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
              tab === 'retailer'
                ? 'bg-white text-[#14532D] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'bn' ? 'পাইকারি' : 'Retailer'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'staff'}
            data-testid="login-tab-staff"
            onClick={() => switchTab('staff')}
            className={`py-2.5 px-2 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
              tab === 'staff'
                ? 'bg-white text-[#14532D] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{lang === 'bn' ? 'মালিক / স্টাফ' : 'Owner & Staff'}</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-[#DC2626]"
          >
            {error}
          </div>
        )}

        {/* TAB 1: CUSTOMER LOGIN / SIGN UP */}
        {tab === 'customer' && (
          <div className="space-y-4">
            <div className="flex items-center justify-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setCustomerMode('login');
                  setError('');
                }}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  customerMode === 'login'
                    ? 'bg-[#F0FDF4] text-[#15803D] border border-emerald-200'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {lang === 'bn' ? 'সাইন ইন' : 'Sign In'}
              </button>
              <button
                type="button"
                data-testid="customer-signup-switch"
                onClick={() => {
                  setCustomerMode('signup');
                  setError('');
                }}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  customerMode === 'signup'
                    ? 'bg-[#F0FDF4] text-[#15803D] border border-emerald-200'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {lang === 'bn' ? 'নতুন অ্যাকাউন্ট (Sign Up)' : 'Create Account'}
              </button>
            </div>

            {customerMode === 'login' ? (
              <form onSubmit={handleCustomerLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="cust-identifier" className="block text-xs font-semibold text-slate-700">
                    {lang === 'bn' ? 'মোবাইল নম্বর অথবা ইমেইল' : 'Mobile Number or Email'}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="cust-identifier"
                      type="text"
                      value={custIdentifier}
                      onChange={(e) => setCustIdentifier(e.target.value)}
                      placeholder={lang === 'bn' ? '১০ সংখ্যার মোবাইল বা ইমেইল' : '10-digit mobile or email'}
                      className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#15803D] py-3 text-sm font-bold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors"
                >
                  {lang === 'bn' ? 'ক্রেতা হিসেবে লগইন করুন' : 'Sign In as Customer'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleCustomerSignUp} className="space-y-3.5">
                <div className="space-y-1">
                  <label htmlFor="cust-name" className="block text-xs font-semibold text-slate-700">
                    {lang === 'bn' ? 'আপনার পুরো নাম *' : 'Full Name *'}
                  </label>
                  <input
                    id="cust-name"
                    type="text"
                    required
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: সুমন দাস' : 'e.g., Suman Das'}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="cust-phone" className="block text-xs font-semibold text-slate-700">
                    {lang === 'bn' ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
                  </label>
                  <input
                    id="cust-phone"
                    type="tel"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="cust-email" className="block text-xs font-semibold text-slate-700">
                    {lang === 'bn' ? 'ইমেইল (ঐচ্ছিক)' : 'Email Address (Optional)'}
                  </label>
                  <input
                    id="cust-email"
                    type="email"
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] py-3 text-sm font-bold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{lang === 'bn' ? 'অ্যাকাউন্ট তৈরি করুন' : 'Create Customer Account'}</span>
                </button>
              </form>
            )}

            {featureToggles.guestCheckout && (
              <div className="pt-3 border-t border-slate-100 text-center space-y-2">
                <p className="text-[11px] text-slate-500">
                  {lang === 'bn'
                    ? 'অ্যাকাউন্ট ছাড়াই কেনাকাটা ও অর্ডার করতে চান?'
                    : 'Prefer to shop without signing in? Guest checkout is enabled.'}
                </p>
                <button
                  type="button"
                  onClick={() => setPage('products')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#15803D] hover:underline"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'গেস্ট হিসেবে কেনাকাটা চালিয়ে যান →' : 'Continue as Guest →'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: RETAILER WHOLESALE LOGIN & REGISTRATION */}
        {tab === 'retailer' && (
          <div className="space-y-4">
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[11px] font-medium text-amber-900">
              {lang === 'bn'
                ? 'পাইকারি মূল্য (Wholesale Rates) শুধুমাত্র স্টোর মালিকের অনুমোদনের পর আনলক হয়।'
                : 'Wholesale rates & MOQ bulk ordering unlock only after Store Owner approval.'}
            </div>

            <div className="flex items-center justify-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setRetailerMode('login');
                  setError('');
                }}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  retailerMode === 'login'
                    ? 'bg-[#F0FDF4] text-[#15803D] border border-emerald-200'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {lang === 'bn' ? 'রিটেইলার লগইন' : 'Retailer Login'}
              </button>
              <button
                type="button"
                data-testid="retailer-register-switch"
                onClick={() => {
                  setRetailerMode('register');
                  setError('');
                }}
                className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                  retailerMode === 'register'
                    ? 'bg-[#F0FDF4] text-[#15803D] border border-emerald-200'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {lang === 'bn' ? 'নতুন পাইকারি রেজিস্ট্রেশন' : 'New Wholesale Registration'}
              </button>
            </div>

            {retailerMode === 'login' ? (
              <form onSubmit={handleRetailerLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="ret-identifier" className="block text-xs font-semibold text-slate-700">
                    {lang === 'bn' ? 'নিবন্ধিত মোবাইল নম্বর বা ইমেইল' : 'Registered Retailer Mobile or Email'}
                  </label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="ret-identifier"
                      type="text"
                      value={retIdentifier}
                      onChange={(e) => setRetIdentifier(e.target.value)}
                      placeholder={lang === 'bn' ? 'দোকানের মোবাইল বা ইমেইল' : 'Shop mobile or email'}
                      className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#15803D] py-3 text-sm font-bold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors"
                >
                  {lang === 'bn' ? 'পাইকারি পোর্টালে প্রবেশ করুন' : 'Open Retailer Wholesale Portal'}
                </button>
              </form>
            ) : !featureToggles.retailerRegistration ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 text-center space-y-2">
                <p className="text-xs font-bold text-slate-800">
                  {lang === 'bn'
                    ? 'নতুন পাইকারি রেজিস্ট্রেশন বর্তমানে বন্ধ আছে।'
                    : 'New Retailer Registration is Currently Paused'}
                </p>
                <p className="text-xs text-slate-500">
                  {lang === 'bn'
                    ? `পাইকারি অ্যাকাউন্টের জন্য সরাসরি কল করুন: ${STORE_INFO.phone}`
                    : `Please call ${STORE_INFO.phone} to request wholesale account activation.`}
                </p>
              </div>
            ) : (
              <form onSubmit={handleRetailerRegister} className="space-y-3">
                <div className="space-y-1">
                  <label htmlFor="ret-shop" className="block text-xs font-semibold text-slate-700">
                    {lang === 'bn' ? 'দোকানের নাম *' : 'Shop / Business Name *'}
                  </label>
                  <input
                    id="ret-shop"
                    type="text"
                    required
                    value={retShopName}
                    onChange={(e) => setRetShopName(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: মা তারা ভ্যারাইটি স্টোর' : 'e.g., Ma Tara Kirana Store'}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="ret-owner" className="block text-xs font-semibold text-slate-700">
                      {lang === 'bn' ? 'মালিকের নাম *' : 'Owner Name *'}
                    </label>
                    <input
                      id="ret-owner"
                      type="text"
                      required
                      value={retOwnerName}
                      onChange={(e) => setRetOwnerName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="ret-phone" className="block text-xs font-semibold text-slate-700">
                      {lang === 'bn' ? 'মোবাইল নম্বর *' : 'Mobile Number *'}
                    </label>
                    <input
                      id="ret-phone"
                      type="tel"
                      required
                      value={retPhone}
                      onChange={(e) => setRetPhone(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label htmlFor="ret-email" className="block text-xs font-semibold text-slate-700">
                    {lang === 'bn' ? 'ইমেইল (ঐচ্ছিক)' : 'Business Email (Optional)'}
                  </label>
                  <input
                    id="ret-email"
                    type="email"
                    value={retEmail}
                    onChange={(e) => setRetEmail(e.target.value)}
                    placeholder="shop@example.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#15803D] py-3 text-sm font-bold text-white hover:bg-[#14532D] disabled:opacity-60 transition-colors"
                >
                  {lang === 'bn' ? 'অনুমোদনের জন্য আবেদন করুন' : 'Submit for Owner Approval'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* TAB 3: OWNER & STAFF LOGIN (NO PUBLIC DEMO PINS!) */}
        {tab === 'staff' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => {
                  setStaffSubTab('pin');
                  setError('');
                }}
                className={`py-2 text-xs font-bold rounded-lg transition-colors ${
                  staffSubTab === 'pin'
                    ? 'bg-white text-[#14532D] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'bn' ? 'অফলাইন ৪-ডিজিট স্টাফ পিন' : 'Offline 4-Digit Staff PIN'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStaffSubTab('firebase');
                  setError('');
                }}
                className={`py-2 text-xs font-bold rounded-lg transition-colors ${
                  staffSubTab === 'firebase'
                    ? 'bg-white text-[#14532D] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang === 'bn' ? 'মালিক Firebase লগইন' : 'Owner Firebase Auth'}
              </button>
            </div>

            {staffSubTab === 'pin' ? (
              <form onSubmit={handlePinSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="staff-pin-input" className="block text-xs font-semibold text-slate-700">
                    {lang === 'bn'
                      ? 'আপনার গোপন ৪-সংখ্যার স্টাফ পিন লিখুন (১০০% অফলাইনে কাজ করে)'
                      : 'Enter Your Private 4-Digit Staff PIN (Works 100% Offline)'}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="staff-pin-input"
                      data-testid="staff-pin-input"
                      type="password"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={4}
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="••••"
                      className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-3 text-lg font-mono tracking-[0.4em] focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {lang === 'bn'
                      ? 'নিরাপত্তার স্বার্থে স্টাফ পিন শুধুমাত্র অনুমোদিত কর্মীদের জন্য। পিন রিসেট করতে স্টোর মালিকের সাথে যোগাযোগ করুন।'
                      : 'Authorized personnel only. Staff PINs are managed securely by the Store Owner.'}
                  </p>
                </div>

                <button
                  type="submit"
                  data-testid="staff-pin-submit"
                  className="w-full rounded-xl bg-[#15803D] py-3 text-sm font-bold text-white hover:bg-[#14532D] transition-colors"
                >
                  {lang === 'bn' ? 'পোর্টাল আনলক করুন' : 'Unlock Staff Portal'}
                </button>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGoogleSignIn}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>
                      {lang === 'bn'
                        ? 'Google দিয়ে সাইন ইন (শুধুমাত্র মালিক)'
                        : 'Sign in with Google (Owner Only)'}
                    </span>
                  </button>
                  <p className="text-[11px] text-slate-500 text-center">
                    {lang === 'bn'
                      ? 'Google সাইন-ইন শুধুমাত্র স্টোর মালিকের জন্য সীমাবদ্ধ:'
                      : 'Google Sign-In is restricted strictly to store owner'}{' '}
                    <span className="font-mono text-slate-700">{STORE_INFO.ownerEmail}</span>
                  </p>
                </div>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-white px-2 text-slate-400">
                      {lang === 'bn' ? 'অথবা ইমেইল ও পাসওয়ার্ড' : 'Or Email & Password'}
                    </span>
                  </div>
                </div>

                <form onSubmit={handleEmailSignIn} className="space-y-3">
                  <div className="space-y-1">
                    <label htmlFor="fb-email" className="block text-xs font-semibold text-slate-700">
                      {lang === 'bn' ? 'ইমেইল' : 'Email'}
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="fb-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={STORE_INFO.ownerEmail}
                        className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="fb-pass" className="block text-xs font-semibold text-slate-700">
                      {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
                    </label>
                    <input
                      id="fb-pass"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-xl bg-[#15803D] py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] disabled:opacity-60"
                  >
                    {loading
                      ? lang === 'bn'
                        ? 'সাইন ইন হচ্ছে...'
                        : 'Signing in...'
                      : lang === 'bn'
                        ? 'ইমেইল দিয়ে সাইন ইন করুন'
                        : 'Sign in with Email'}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
