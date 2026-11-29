import React from 'react';
import {
  AlertCircle,
  BellOff,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  CloudOff,
  Power,
  Radio,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Order } from '../../types/store';
import { sortOrdersPendingFirst } from '../../utils/storeLogic';
import { ECommissionWalletCard } from '../shared/ECommissionWalletCard';
import { HighPendingAlarmBanner } from './HighPendingAlarmBanner';

export const PickerPortalView: React.FC = () => {
  const {
    lang,
    orders,
    updateOrderStatus,
    notify,
    firebaseConfigured,
    isOwnerFirebaseAuthed,
    isRealtimeOrdersConnected,
    loginWithGoogleOwner,
    pickerDutyOn,
    setPickerDutyOn,
    staffSession,
    staffAccounts,
  } = useStore();

  const activePickerId =
    staffSession?.role === 'picker' && staffSession.staffId
      ? staffSession.staffId
      : 'staff-picker';
  const activePickerAccount = staffAccounts.find((s) => s.id === activePickerId);
  const activePickerName =
    activePickerAccount?.name ||
    (staffSession?.role === 'picker' ? staffSession.displayName : 'Order Picker (Store Counter)');
  const activePickerPhone = activePickerAccount?.phone;

  const activeOrders = sortOrdersPendingFirst(
    orders.filter(
      (o) => o.status === 'Pending' || o.status === 'Confirmed' || o.status === 'Packing'
    )
  );

  const toggleItemFlag = async (
    order: Order,
    productId: string,
    field: 'picked' | 'unavailable'
  ) => {
    const nextItems = order.items.map((item) => {
      if (item.productId !== productId) return item;
      if (field === 'picked') {
        return { ...item, picked: !item.picked, unavailable: false };
      }
      return { ...item, unavailable: !item.unavailable, picked: false };
    });

    const nextStatus = order.status === 'Pending' ? 'Packing' : order.status;
    await updateOrderStatus(order.id, { items: nextItems, status: nextStatus });
  };

  const markOrderReady = async (order: Order) => {
    await updateOrderStatus(order.id, { status: 'Ready' });
    notify(
      lang === 'bn'
        ? `অর্ডার ${order.orderCode} পিকআপ / ডেলিভারির জন্য প্রস্তুত`
        : `Order ${order.orderCode} marked Ready for Pickup / Dispatch`,
      'success'
    );
  };

  return (
    <div className="space-y-5" data-testid="picker-portal-view">
      {/* Flashing Red High Pending Order Alarm (> 5 Pending Orders) */}
      <HighPendingAlarmBanner />

      {!firebaseConfigured && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-amber-950"
        >
          <CloudOff className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            ⚠️ Local Demo Mode: Orders only save on this device. Add Firebase Config in Settings to receive orders from other phones
          </span>
        </div>
      )}

      {firebaseConfigured && !isOwnerFirebaseAuthed && (
        <div className="rounded-2xl border border-emerald-200 bg-[#F0FDF4] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#14532D]">
          <span className="flex items-center gap-2">
            <Cloud className="w-4 h-4 text-[#15803D] shrink-0" />
            <span>
              {lang === 'bn'
                ? 'অন্য ফোন থেকে রিয়েল-টাইম অর্ডার পেতে মালিকের Google অ্যাকাউন্ট দিয়ে সাইন ইন করুন।'
                : 'Sign in with the Owner Google account to receive cross-device orders in real time.'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => loginWithGoogleOwner()}
            className="rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
          >
            {lang === 'bn' ? 'Google লাইভ সিঙ্ক চালু করুন' : 'Connect Google Live Sync'}
          </button>
        </div>
      )}

      {/* Header with Prominent ON / OFF Duty Switch */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-extrabold text-[#14532D]">
              {lang === 'bn' ? 'পিকার প্যাকিং চেকলিস্ট' : 'Picker Packing Checklist'}
            </h1>
            {!pickerDutyOn && (
              <span
                data-testid="picker-duty-off-badge"
                className="inline-flex items-center gap-1.5 rounded-full bg-red-50 border border-red-200 px-2.5 py-1 text-[11px] font-extrabold text-[#DC2626]"
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'অফলাইন / ডিউটি বন্ধ' : 'Offline / Duty OFF'}</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            {lang === 'bn'
              ? 'প্রতিটি পণ্য যাচাই করুন, স্টক না থাকলে চিহ্নিত করুন এবং অর্ডার প্রস্তুত হিসেবে মার্ক করুন।'
              : 'Verify each item, flag unavailable stock, and mark orders Ready for counter/delivery.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Prominent Green/Red ON / OFF Duty Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={pickerDutyOn}
            data-testid="picker-duty-switch"
            onClick={() => setPickerDutyOn(!pickerDutyOn)}
            className={`inline-flex items-center gap-3 rounded-xl border-2 px-3.5 py-2 text-xs font-extrabold transition-all shadow-sm ${
              pickerDutyOn
                ? 'bg-[#F0FDF4] border-[#15803D] text-[#14532D]'
                : 'bg-red-50 border-[#DC2626] text-[#DC2626]'
            }`}
          >
            <Power className="w-4 h-4 shrink-0" />
            <span>
              {pickerDutyOn
                ? lang === 'bn'
                  ? 'পিকার সক্রিয়: চালু (ON)'
                  : 'Picker Active: ON'
                : lang === 'bn'
                  ? 'পিকার সক্রিয়: বন্ধ (OFF)'
                  : 'Picker Active: OFF'}
            </span>
            <span
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                pickerDutyOn ? 'bg-[#15803D]' : 'bg-[#DC2626]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  pickerDutyOn ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </span>
          </button>

          {isRealtimeOrdersConnected && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F0FDF4] border border-emerald-200 px-2.5 py-1.5 text-[11px] font-bold text-[#15803D]">
              <Radio className="w-3 h-3 animate-pulse" />
              <span>{lang === 'bn' ? 'লাইভ সিঙ্ক' : 'Live Sync'}</span>
            </span>
          )}
          <span className="font-mono text-xs font-bold text-[#15803D]">
            {activeOrders.length} {lang === 'bn' ? 'টি অর্ডার' : 'Assigned Orders'}
          </span>
        </div>
      </div>

      {/* Picker E-Commission Wallet */}
      <ECommissionWalletCard
        memberId={activePickerId}
        memberName={activePickerName}
        memberRole="picker"
        memberPhone={activePickerPhone}
        compact
      />

      {!pickerDutyOn && (
        <div
          data-testid="picker-duty-off-notice"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-red-900"
        >
          <span className="flex items-center gap-2">
            <BellOff className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>
              {lang === 'bn'
                ? 'অফলাইন / ডিউটি বন্ধ: পিকার প্যানেলের নতুন অর্ডার সাউন্ড অ্যালার্ট বিরতিতে আছে। পুনরায় চালু করতে সুইচটি ON করুন।'
                : 'Offline / Duty OFF: New sound alerts for Picker Panel are paused until you switch back ON.'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => setPickerDutyOn(true)}
            className="rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
          >
            {lang === 'bn' ? 'ডিউটি চালু করুন (ON)' : 'Switch Duty ON'}
          </button>
        </div>
      )}

      {activeOrders.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center">
          <ClipboardCheck className="w-10 h-10 text-emerald-300 mx-auto" />
          <p className="mt-2 text-sm font-medium text-slate-600">
            {lang === 'bn'
              ? 'সব অর্ডার প্যাক ও প্রস্তুত করা হয়ে গেছে!'
              : 'All assigned orders are packed and ready!'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {activeOrders.map((order) => {
            const totalItems = order.items.length;
            const pickedCount = order.items.filter((i) => i.picked).length;
            const progressPct = totalItems > 0 ? Math.round((pickedCount / totalItems) * 100) : 0;

            return (
              <div
                key={order.id}
                className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-base font-extrabold text-[#14532D]">
                      {order.orderCode}
                    </div>
                    <div className="text-xs text-slate-600">
                      {order.customerName} ·{' '}
                      {order.fulfillmentType === 'pickup'
                        ? lang === 'bn'
                          ? 'স্টোর পিকআপ'
                          : 'Store Pickup'
                        : lang === 'bn'
                          ? 'হোম ডেলিভারি'
                          : 'Home Delivery'}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#EA580C]">{order.status}</span>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-600">
                    <span>{lang === 'bn' ? 'প্যাকিং অগ্রগতি' : 'Picking Progress'}</span>
                    <span className="font-mono tabular-nums">
                      {pickedCount} / {totalItems} ({progressPct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#15803D] transition-all duration-200"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                {/* Item-by-Item Checklist */}
                <div className="divide-y divide-slate-100 border-y border-slate-100">
                  {order.items.map((item) => (
                    <div
                      key={item.productId}
                      className="py-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div
                          className={`text-sm font-semibold ${
                            item.picked
                              ? 'line-through text-slate-400'
                              : item.unavailable
                                ? 'text-[#DC2626]'
                                : 'text-slate-900'
                          }`}
                        >
                          {lang === 'bn' ? item.nameBn || item.nameEn : item.nameEn}
                        </div>
                        <div className="text-xs text-slate-500 font-mono">
                          {lang === 'bn' ? 'পরিমাণ' : 'Qty'}: {item.quantity} · {item.unit}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleItemFlag(order, item.productId, 'picked')}
                          className={`min-h-[38px] inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                            item.picked
                              ? 'bg-[#15803D] text-white'
                              : 'border border-emerald-200 bg-[#F0FDF4] text-[#15803D] hover:bg-emerald-100'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {item.picked
                              ? lang === 'bn'
                                ? 'প্যাকড ✓'
                                : 'Picked ✓'
                              : lang === 'bn'
                                ? 'প্যাক মার্ক করুন ✓'
                                : 'Mark Picked ✓'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleItemFlag(order, item.productId, 'unavailable')}
                          className={`min-h-[38px] inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                            item.unavailable
                              ? 'bg-[#DC2626] text-white'
                              : 'border border-slate-200 text-slate-600 hover:border-red-300 hover:text-[#DC2626]'
                          }`}
                        >
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'bn' ? 'নেই' : 'Unavailable'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => markOrderReady(order)}
                  className="w-full rounded-xl bg-[#15803D] py-3 text-xs font-bold text-white hover:bg-[#14532D] transition-colors"
                >
                  {lang === 'bn'
                    ? 'অর্ডার প্রস্তুত হিসেবে মার্ক করুন'
                    : 'Mark Order Ready for Pickup / Delivery'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
