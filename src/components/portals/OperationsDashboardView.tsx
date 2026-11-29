import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  HeartHandshake,
  LocateFixed,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Power,
  Search,
  Truck,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ORDER_STAGES, OrderStatus } from '../../types/store';
import { formatINR, sortOrdersPendingFirst, toBengaliDigits, toIstDateKey } from '../../utils/storeLogic';
import {
  buildDeliveryRiderSummaries,
  buildPickerSummaries,
  buildRiderWhatsAppUrl,
  computeOperationsKpis,
  computeOrderPickingProgress,
  extractVillageFromAddress,
  filterPipelineOrders,
  formatOrderStatusBilingual,
  formatRelativeUpdatedTime,
  PipelineStatusFilter,
} from '../../utils/operationsLogic';
import { LiveRiderMap } from './LiveRiderMap';

const PIPELINE_FILTERS: { id: PipelineStatusFilter; labelEn: string; labelBn: string }[] = [
  { id: 'all', labelEn: 'All Orders', labelBn: 'সব অর্ডার' },
  { id: 'active', labelEn: 'Active', labelBn: 'সক্রিয়' },
  { id: 'Pending', labelEn: 'Pending', labelBn: 'অপেক্ষমাণ' },
  { id: 'Packing', labelEn: 'Packing', labelBn: 'প্যাকিং' },
  { id: 'Ready', labelEn: 'Ready', labelBn: 'প্রস্তুত' },
  { id: 'Out for Delivery', labelEn: 'Out for Delivery', labelBn: 'ডেলিভারির পথে' },
  { id: 'Delivered', labelEn: 'Delivered', labelBn: 'সম্পন্ন' },
];

function getStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'Pending':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Confirmed':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'Packing':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'Ready':
      return 'bg-emerald-50 text-[#15803D] border-emerald-200';
    case 'Out for Delivery':
      return 'bg-orange-50 text-[#EA580C] border-orange-200';
    case 'Delivered':
      return 'bg-[#F0FDF4] text-[#14532D] border-emerald-300';
    case 'Cancelled':
      return 'bg-red-50 text-[#DC2626] border-red-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
}

export const OperationsDashboardView: React.FC = () => {
  const {
    lang,
    orders,
    staffAccounts,
    riderLocations,
    deliverySettings,
    updateOrderStatus,
    setStaffMemberDuty,
    settleRiderCodCash,
    openPortalRole,
    notify,
  } = useStore();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [focusedRiderId, setFocusedRiderId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<PipelineStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Keep relative GPS timestamps ("Updated 10s ago") fresh every 10 seconds
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 10000);
    return () => window.clearInterval(id);
  }, []);

  const todayIstKey = useMemo(() => toIstDateKey(new Date(nowMs).toISOString()), [nowMs]);
  const sortedOrders = useMemo(() => sortOrdersPendingFirst(orders), [orders]);

  const pickerSummaries = useMemo(
    () => buildPickerSummaries(staffAccounts, riderLocations, sortedOrders, todayIstKey),
    [riderLocations, sortedOrders, staffAccounts, todayIstKey]
  );

  const riderSummaries = useMemo(
    () => buildDeliveryRiderSummaries(staffAccounts, riderLocations, sortedOrders, todayIstKey),
    [riderLocations, sortedOrders, staffAccounts, todayIstKey]
  );

  const kpis = useMemo(
    () => computeOperationsKpis(pickerSummaries, riderSummaries, sortedOrders, todayIstKey),
    [pickerSummaries, riderSummaries, sortedOrders, todayIstKey]
  );

  const pipelineOrders = useMemo(
    () => filterPipelineOrders(sortedOrders, statusFilter, searchQuery),
    [searchQuery, sortedOrders, statusFilter]
  );

  // Assignable orders for quick Picker assignment dropdown (Pending / Confirmed / Packing)
  const assignablePickerOrders = useMemo(
    () =>
      sortedOrders.filter(
        (o) => o.status === 'Pending' || o.status === 'Confirmed' || o.status === 'Packing'
      ),
    [sortedOrders]
  );

  const activePickerOptions = useMemo(
    () => staffAccounts.filter((s) => s.enabled && s.role === 'picker'),
    [staffAccounts]
  );

  const activeRiderOptions = useMemo(
    () => staffAccounts.filter((s) => s.enabled && s.role === 'delivery'),
    [staffAccounts]
  );

  const handleQuickAssignOrderToPicker = async (pickerName: string, orderId: string) => {
    if (!orderId) return;
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const nextStatus: OrderStatus = order.status === 'Pending' ? 'Packing' : order.status;
    await updateOrderStatus(orderId, {
      assignedPicker: pickerName,
      status: nextStatus,
    });
    notify(
      lang === 'bn'
        ? `${order.orderCode} সফলভাবে ${pickerName}-কে অ্যাসাইন করা হয়েছে`
        : `Assigned ${order.orderCode} to ${pickerName}`,
      'success'
    );
  };

  const handlePipelinePickerChange = async (orderId: string, orderCode: string, pickerName: string) => {
    await updateOrderStatus(orderId, { assignedPicker: pickerName });
    notify(
      lang === 'bn'
        ? `${orderCode} পিকার পরিবর্তন করে ${pickerName} করা হয়েছে`
        : `${orderCode} reassigned to picker ${pickerName}`,
      'success'
    );
  };

  const handlePipelineRiderChange = async (orderId: string, orderCode: string, riderName: string) => {
    await updateOrderStatus(orderId, { assignedDelivery: riderName });
    notify(
      lang === 'bn'
        ? `${orderCode} ডেলিভারি রাইডার পরিবর্তন করে ${riderName} করা হয়েছে`
        : `${orderCode} reassigned to rider ${riderName}`,
      'success'
    );
  };

  const handlePipelineStatusChange = async (orderId: string, orderCode: string, status: OrderStatus) => {
    const updates: Partial<{ status: OrderStatus; paymentStatus: 'Paid' | 'Pending' }> = { status };
    if (status === 'Delivered') {
      updates.paymentStatus = 'Paid';
    }
    await updateOrderStatus(orderId, updates);
    notify(
      lang === 'bn'
        ? `${orderCode} স্ট্যাটাস আপডেট হয়েছে: ${formatOrderStatusBilingual(status, 'bn')}`
        : `${orderCode} status updated to ${status}`,
      'success'
    );
  };

  const formatNum = (n: number) => (lang === 'bn' ? toBengaliDigits(n) : String(n));

  return (
    <div className="space-y-6" data-testid="operations-dashboard-view">
      {/* Header Strip */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h1 className="text-lg sm:text-xl font-extrabold text-[#14532D] tracking-tight">
            {lang === 'bn'
              ? 'পিকার ও ডেলিভারি অপারেশনস ড্যাশবোর্ড'
              : 'Picker & Delivery Operations Dashboard'}
          </h1>
          <p className="text-xs text-slate-600">
            {lang === 'bn'
              ? 'সব পিকার, ডেলিভারি রাইডার, লাইভ GPS লোকেশন ও অর্ডার পাইপলাইন একসাথে মনিটর করুন।'
              : 'Monitor all Pickers, Delivery Riders, live GPS locations, COD cash, and live order pipeline in one place.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openPortalRole('picker')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-100 transition-colors"
          >
            <ClipboardCheck className="w-3.5 h-3.5 text-[#15803D]" />
            <span>{lang === 'bn' ? 'পিকার প্যানেল' : 'Picker Panel'}</span>
          </button>
          <button
            type="button"
            onClick={() => openPortalRole('delivery')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-100 transition-colors"
          >
            <Truck className="w-3.5 h-3.5 text-[#15803D]" />
            <span>{lang === 'bn' ? 'ডেলিভারি প্যানেল' : 'Delivery Panel'}</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: TOP KPI SUMMARY CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div
          className="rounded-xl bg-white border border-slate-200 p-4"
          data-testid="ops-kpi-active-pickers"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
            <span>{lang === 'bn' ? 'সক্রিয় পিকার' : 'Active Pickers'}</span>
            <ClipboardCheck className="w-4 h-4 text-[#15803D] shrink-0" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-extrabold text-[#14532D]">
            {formatNum(kpis.activePickersCount)}
            <span className="text-sm font-semibold text-slate-400">
              /{formatNum(kpis.totalPickersCount)}
            </span>
          </div>
          <div className="mt-1 text-[11px] font-semibold text-[#15803D]">
            {lang === 'bn' ? 'ডিউটি চালু (ON)' : 'ON Duty'}
          </div>
        </div>

        <div
          className="rounded-xl bg-white border border-slate-200 p-4"
          data-testid="ops-kpi-active-riders"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
            <span>{lang === 'bn' ? 'সক্রিয় রাইডার' : 'Active Delivery Riders'}</span>
            <Truck className="w-4 h-4 text-[#15803D] shrink-0" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-extrabold text-[#14532D]">
            {formatNum(kpis.activeRidersCount)}
            <span className="text-sm font-semibold text-slate-400">
              /{formatNum(kpis.totalRidersCount)}
            </span>
          </div>
          <div className="mt-1 text-[11px] font-semibold text-[#15803D]">
            {lang === 'bn' ? 'ডিউটি চালু (ON)' : 'ON Duty'}
          </div>
        </div>

        <div
          className="rounded-xl bg-white border border-slate-200 p-4"
          data-testid="ops-kpi-packing"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
            <span>{lang === 'bn' ? 'প্যাকিং চলছে' : 'Orders Packing'}</span>
            <Package className="w-4 h-4 text-indigo-600 shrink-0" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-extrabold text-slate-900">
            {formatNum(kpis.ordersPackingCount)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {lang === 'bn' ? 'পিকারদের হাতে' : 'Currently packing'}
          </div>
        </div>

        <div
          className="rounded-xl bg-white border border-slate-200 p-4"
          data-testid="ops-kpi-out-for-delivery"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
            <span>{lang === 'bn' ? 'ডেলিভারির পথে' : 'Out for Delivery'}</span>
            <MapPin className="w-4 h-4 text-[#EA580C] shrink-0" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-extrabold text-[#EA580C]">
            {formatNum(kpis.ordersOutForDeliveryCount)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {lang === 'bn' ? 'রাস্তায় আছে' : 'In transit now'}
          </div>
        </div>

        <div
          className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-4"
          data-testid="ops-kpi-rider-tips"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#14532D]">
            <span>{lang === 'bn' ? 'আজকের রাইডার টিপস' : 'Rider Tips Today'}</span>
            <HeartHandshake className="w-4 h-4 text-[#15803D] shrink-0" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-extrabold text-[#15803D]">
            {formatINR(kpis.totalRiderTipsToday)}
          </div>
          <div className="mt-1 text-[11px] font-semibold text-[#14532D]">
            {lang === 'bn' ? 'আলাদাভাবে হিসাবকৃত (সেটেলমেন্টে যুক্ত)' : 'Tracked separately · in settlement'}
          </div>
        </div>

        <div
          className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-4"
          data-testid="ops-kpi-delivered-cod"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#14532D]">
            <span>{lang === 'bn' ? 'আজ ডেলিভারি ও ক্যাশ' : 'Delivered & Cash Settlement'}</span>
            <Banknote className="w-4 h-4 text-[#15803D] shrink-0" />
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono tabular-nums text-2xl font-extrabold text-[#14532D]">
              {formatNum(kpis.deliveredTodayCount)}
            </span>
            <span className="font-mono tabular-nums text-lg font-extrabold text-[#15803D]">
              {formatINR(kpis.totalCodCashWithRiders)}
            </span>
          </div>
          <div className="mt-1 text-[11px] font-semibold text-[#15803D]">
            {lang === 'bn' ? 'রাইডারদের বাকি COD + টিপস' : 'Unsettled COD + Tips with riders'}
          </div>
        </div>
      </div>

      {/* SECTION 2: PICKER MONITORING SECTION */}
      <section className="space-y-3" aria-label="Picker Monitoring">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#14532D]">
              {lang === 'bn' ? 'পিকার মনিটরিং (সকল পিকারের তথ্য)' : 'Picker Monitoring (All Pickers)'}
            </h2>
            <p className="text-xs text-slate-500">
              {lang === 'bn'
                ? 'পিকারদের ডিউটি স্ট্যাটাস, প্যাকিং অগ্রগতি এবং নতুন অর্ডার অ্যাসাইন করুন।'
                : 'Track picker duty status, live packing progress, completed count, and assign pending orders.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pickerSummaries.map((picker) => (
            <div
              key={picker.id}
              data-testid={`ops-picker-card-${picker.id}`}
              className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3.5"
            >
              {/* Picker Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-extrabold text-slate-900 truncate">{picker.name}</h3>
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                        picker.dutyOn
                          ? 'bg-[#F0FDF4] border-emerald-200 text-[#15803D]'
                          : 'bg-red-50 border-red-200 text-[#DC2626]'
                      }`}
                    >
                      {picker.dutyOn
                        ? lang === 'bn'
                          ? 'ডিউটি চালু (ON)'
                          : 'ON Duty'
                        : lang === 'bn'
                          ? 'ডিউটি বন্ধ (OFF)'
                          : 'OFF Duty'}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-600 font-mono">
                    <span>{picker.phone}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={`tel:+91${picker.phone}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-2.5 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-100 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>{lang === 'bn' ? 'কল' : 'Call'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setStaffMemberDuty(picker.id, !picker.dutyOn)}
                    data-testid={`ops-picker-duty-toggle-${picker.id}`}
                    title={lang === 'bn' ? 'ডিউটি পরিবর্তন করুন' : 'Toggle Duty'}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                      picker.dutyOn
                        ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        : 'border-emerald-300 bg-[#15803D] text-white hover:bg-[#14532D]'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{picker.dutyOn ? 'OFF' : 'ON'}</span>
                  </button>
                </div>
              </div>

              {/* Picker KPI Strip */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {lang === 'bn' ? 'অ্যাসাইন করা অর্ডার' : 'Assigned Orders'}
                  </div>
                  <div className="mt-0.5 font-mono tabular-nums text-base font-extrabold text-slate-900">
                    {formatNum(picker.assignedOrders.length)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#F0FDF4] border border-emerald-100 px-3 py-2">
                  <div className="text-[11px] font-semibold text-[#14532D]">
                    {lang === 'bn' ? 'আজ সম্পন্ন অর্ডার' : 'Completed Today'}
                  </div>
                  <div className="mt-0.5 font-mono tabular-nums text-base font-extrabold text-[#15803D]">
                    {formatNum(picker.completedTodayCount)}
                  </div>
                </div>
              </div>

              {/* Overall Live Picking Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">
                    {lang === 'bn' ? 'লাইভ প্যাকিং অগ্রগতি' : 'Live Picking Progress'}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#15803D]">
                    {lang === 'bn'
                      ? picker.overallProgress.labelBn
                      : picker.overallProgress.labelEn}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#15803D] transition-all duration-300"
                    style={{ width: `${picker.overallProgress.percent}%` }}
                  />
                </div>
              </div>

              {/* Assigned Orders List */}
              {picker.assignedOrders.length > 0 ? (
                <div className="space-y-2 border-t border-slate-100 pt-2.5">
                  {picker.assignedOrders.map((order) => {
                    const prog = computeOrderPickingProgress(order);
                    return (
                      <div
                        key={order.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-extrabold text-[#14532D]">
                            {order.orderCode}
                          </span>
                          <span className="text-slate-600 truncate flex-1">{order.customerName}</span>
                          <span
                            className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${getStatusBadgeClass(
                              order.status
                            )}`}
                          >
                            {formatOrderStatusBilingual(order.status, lang)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#15803D]"
                              style={{ width: `${prog.percent}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums text-[11px] font-bold text-slate-600">
                            {prog.pickedCount}/{prog.totalCount}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 px-3 py-2.5 text-xs text-slate-500 text-center">
                  {lang === 'bn'
                    ? 'বর্তমানে কোনো প্যাকিং অর্ডার অ্যাসাইন নেই'
                    : 'No active orders assigned to pack right now'}
                </div>
              )}

              {/* Quick Assign Order Dropdown */}
              <div className="pt-1 border-t border-slate-100">
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  {lang === 'bn' ? 'দ্রুত অর্ডার অ্যাসাইন করুন' : 'Quick Assign Order'}
                </label>
                <select
                  value=""
                  disabled={!picker.dutyOn || assignablePickerOrders.length === 0}
                  data-testid={`ops-assign-picker-select-${picker.id}`}
                  onChange={(e) => {
                    if (e.target.value) {
                      handleQuickAssignOrderToPicker(picker.name, e.target.value);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">
                    {!picker.dutyOn
                      ? lang === 'bn'
                        ? 'পিকার অফলাইন — অ্যাসাইন করতে ডিউটি ON করুন'
                        : 'Picker OFF Duty — turn ON to assign'
                      : assignablePickerOrders.length === 0
                        ? lang === 'bn'
                          ? 'অ্যাসাইন করার মতো পেন্ডিং অর্ডার নেই'
                          : 'No pending orders available to assign'
                        : lang === 'bn'
                          ? 'পেন্ডিং অর্ডার নির্বাচন করুন...'
                          : 'Select an order to assign...'}
                  </option>
                  {assignablePickerOrders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.orderCode} · {order.customerName} ({order.status} · {formatINR(order.total)})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: DELIVERY RIDER MONITORING & LIVE GPS LOCATION */}
      <section className="space-y-4" aria-label="Delivery Rider Monitoring">
        <div>
          <h2 className="text-base font-extrabold text-[#14532D]">
            {lang === 'bn'
              ? 'ডেলিভারি রাইডার মনিটরিং ও লাইভ GPS লোকেশন'
              : 'Delivery Rider Monitoring & Live GPS Location'}
          </h2>
          <p className="text-xs text-slate-500">
            {lang === 'bn'
              ? 'রাইডারদের লাইভ লোকেশন, এক-ট্যাপ Google Maps লিংক, কল/হোয়াটসঅ্যাপ ও COD ক্যাশ হিসাব দেখুন।'
              : 'Track live rider coordinates, interactive map pins, 1-tap Google Maps directions, and daily COD cash settlement.'}
          </p>
        </div>

        {/* Interactive Leaflet + OpenStreetMap Live Rider Map */}
        <LiveRiderMap
          riders={riderSummaries}
          storeLat={deliverySettings.storeLat}
          storeLng={deliverySettings.storeLng}
          deliveryRadiusKm={deliverySettings.deliveryRadiusKm}
          focusedRiderId={focusedRiderId}
          onClearFocus={() => setFocusedRiderId(null)}
          lang={lang}
          nowMs={nowMs}
        />

        {/* Delivery Rider Cards */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {riderSummaries.map((rider) => {
            const relUpdated = formatRelativeUpdatedTime(rider.lastUpdated, lang, nowMs);
            const whatsappUrl = buildRiderWhatsAppUrl(rider.name, rider.phone, lang);

            return (
              <div
                key={rider.id}
                data-testid={`ops-rider-card-${rider.id}`}
                className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3.5"
              >
                {/* Rider Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-extrabold text-slate-900 truncate">
                        {rider.name}
                      </h3>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                          rider.dutyOn
                            ? 'bg-[#F0FDF4] border-emerald-200 text-[#15803D]'
                            : 'bg-red-50 border-red-200 text-[#DC2626]'
                        }`}
                      >
                        {rider.dutyOn
                          ? lang === 'bn'
                            ? 'ডিউটি চালু (ON)'
                            : 'ON Duty'
                          : lang === 'bn'
                            ? 'ডিউটি বন্ধ (OFF)'
                            : 'OFF Duty'}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span className="font-mono">{rider.phone}</span>
                      <span className="font-semibold text-[#15803D]">
                        {formatNum(rider.activeOrders.length)}{' '}
                        {lang === 'bn' ? 'সক্রিয় অর্ডার' : 'Active'}
                      </span>
                      <span className="text-slate-500">
                        {formatNum(rider.deliveredTodayCount)}{' '}
                        {lang === 'bn' ? 'আজ ডেলিভারি' : 'Delivered Today'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setStaffMemberDuty(rider.id, !rider.dutyOn)}
                    data-testid={`ops-rider-duty-toggle-${rider.id}`}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold shrink-0 transition-colors ${
                      rider.dutyOn
                        ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        : 'border-emerald-300 bg-[#15803D] text-white hover:bg-[#14532D]'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{rider.dutyOn ? 'OFF' : 'ON'}</span>
                  </button>
                </div>

                {/* 1-Tap Call & WhatsApp Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`tel:+91${rider.phone}`}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-100 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>{lang === 'bn' ? 'কল করুন' : 'Call Rider'}</span>
                  </a>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-[#14532D] hover:bg-[#F0FDF4] transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>WhatsApp</span>
                  </a>
                </div>

                {/* Live GPS Location Box */}
                <div className="rounded-xl bg-[#F0FDF4]/70 border border-emerald-200 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#14532D]">
                      <MapPin className="w-3.5 h-3.5 text-[#15803D]" />
                      <span>{lang === 'bn' ? 'লাইভ GPS লোকেশন' : 'Live GPS Location'}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>{relUpdated}</span>
                    </span>
                  </div>

                  {rider.lat !== null && rider.lng !== null ? (
                    <>
                      <div
                        data-testid={`ops-rider-coords-${rider.id}`}
                        className="font-mono tabular-nums text-xs font-bold text-slate-800"
                      >
                        {rider.lat.toFixed(6)}, {rider.lng.toFixed(6)}
                        {rider.accuracyMeters !== undefined && (
                          <span className="ml-2 text-[11px] font-normal text-slate-500">
                            (±{rider.accuracyMeters}m)
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setFocusedRiderId(rider.id)}
                          data-testid={`ops-focus-map-${rider.id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#14532D] hover:bg-emerald-50 transition-colors"
                        >
                          <LocateFixed className="w-3.5 h-3.5 text-[#15803D]" />
                          <span>{lang === 'bn' ? 'ম্যাপে দেখুন' : 'Focus on Map'}</span>
                        </button>
                        {rider.googleMapsUrl && (
                          <a
                            href={rider.googleMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-testid={`ops-rider-gmaps-${rider.id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D] transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>
                              {lang === 'bn'
                                ? 'Google Maps-এ লাইভ লোকেশন খুলুন'
                                : 'Open Live Location in Google Maps'}
                            </span>
                          </a>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-500">
                      {lang === 'bn'
                        ? 'রাইডার ডিউটি চালু (ON) করলে লাইভ GPS লোকেশন এখানে দেখাবে।'
                        : 'Live GPS coordinates will appear once the rider turns Duty ON in Delivery Panel.'}
                    </div>
                  )}
                </div>

                {/* Daily Cash Settlement (COD Orders + Separate Rider Tips) */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-white border border-slate-200/80 px-2.5 py-2">
                      <div className="text-[10px] font-semibold text-slate-500">
                        {lang === 'bn' ? 'আজকের COD অর্ডার' : 'COD Orders Today'}
                      </div>
                      <div
                        data-testid={`ops-rider-cod-base-${rider.id}`}
                        className="mt-0.5 font-mono tabular-nums font-extrabold text-slate-900"
                      >
                        {formatINR(rider.codBaseToday)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F0FDF4] border border-emerald-200/80 px-2.5 py-2">
                      <div className="flex items-center gap-1 text-[10px] font-semibold text-[#14532D]">
                        <HeartHandshake className="w-3 h-3 text-[#15803D] shrink-0" />
                        <span>{lang === 'bn' ? 'রাইডার টিপস (আজ)' : 'Rider Tips Today'}</span>
                      </div>
                      <div
                        data-testid={`ops-rider-tips-${rider.id}`}
                        className="mt-0.5 font-mono tabular-nums font-extrabold text-[#15803D]"
                      >
                        +{formatINR(rider.riderTipsToday)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-200/80">
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        {lang === 'bn'
                          ? 'দৈনিক ক্যাশ সেটেলমেন্ট (COD + টিপস)'
                          : 'Daily Cash Settlement (COD + Tips)'}
                      </div>
                      <div className="mt-0.5 flex items-baseline gap-2">
                        <span
                          data-testid={`ops-rider-cash-${rider.id}`}
                          className={`font-mono tabular-nums text-base font-extrabold ${
                            rider.cashInHand > 0 ? 'text-[#EA580C]' : 'text-[#15803D]'
                          }`}
                        >
                          {formatINR(rider.cashInHand)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          ({lang === 'bn' ? 'মোট:' : 'Total:'}{' '}
                          <span className="font-mono font-semibold">
                            {formatINR(rider.dailySettlementTotal)}
                          </span>
                          )
                        </span>
                      </div>
                    </div>

                    {rider.cashInHand > 0 ? (
                      <button
                        type="button"
                        onClick={() => settleRiderCodCash(rider.id, rider.dailySettlementTotal)}
                        data-testid={`ops-settle-cash-${rider.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] px-3 py-2 text-xs font-bold text-white hover:bg-[#14532D] transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'ক্যাশ সেটেল করুন' : 'Settle Cash'}</span>
                      </button>
                    ) : (
                      <span
                        data-testid={`ops-rider-settled-${rider.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#F0FDF4] border border-emerald-200 px-2.5 py-1.5 text-xs font-bold text-[#15803D]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'সেটেলড ✓' : 'Settled ✓'}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Rider's Active Deliveries */}
                {rider.activeOrders.length > 0 && (
                  <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                    <div className="text-[11px] font-bold text-slate-500">
                      {lang === 'bn' ? 'চলমান ডেলিভারি' : 'Active Deliveries'}
                    </div>
                    {rider.activeOrders.map((order) => (
                      <div
                        key={order.id}
                        className="rounded-lg bg-slate-50 border border-slate-100 px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-[#14532D]">
                            {order.orderCode}
                          </span>
                          <span className="mx-1.5 text-slate-300">·</span>
                          <span className="font-semibold text-slate-800">{order.customerName}</span>
                          {(order.riderTip || 0) > 0 && (
                            <span className="ml-1.5 inline-flex items-center rounded bg-[#F0FDF4] border border-emerald-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#15803D]">
                              +{formatINR(order.riderTip || 0)} {lang === 'bn' ? 'টিপ' : 'Tip'}
                            </span>
                          )}
                          <div className="text-[11px] text-slate-500 truncate">
                            {extractVillageFromAddress(order.address)}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums font-bold text-slate-900">
                            {formatINR(order.total)}
                          </div>
                          <span
                            className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${getStatusBadgeClass(
                              order.status
                            )}`}
                          >
                            {formatOrderStatusBilingual(order.status, lang)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 4: UNIFIED LIVE ORDER PIPELINE (ORDER + PICKER + RIDER) */}
      <section
        className="rounded-2xl bg-white border border-slate-200 overflow-hidden"
        data-testid="ops-order-pipeline"
      >
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[#14532D]">
                {lang === 'bn'
                  ? 'ইউনিফাইড লাইভ অর্ডার পাইপলাইন (অর্ডার + পিকার + রাইডার)'
                  : 'Unified Live Order Pipeline (Order + Picker + Rider)'}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'bn'
                  ? 'যেকোনো অর্ডারের পিকার, ডেলিভারি রাইডার বা স্ট্যাটাস সরাসরি পরিবর্তন করুন।'
                  : 'Filter orders and reassign Pickers, Delivery Riders, or update Order Status directly.'}
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                data-testid="ops-pipeline-search"
                placeholder={
                  lang === 'bn' ? 'অর্ডার আইডি, ক্রেতা বা গ্রাম খুঁজুন...' : 'Search order ID, customer, village...'
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs font-medium text-slate-800 focus:bg-white focus:border-[#15803D] focus:outline-none"
              />
            </div>
          </div>

          {/* Filter Buttons */}
          <div className="flex flex-wrap gap-1.5">
            {PIPELINE_FILTERS.map((f) => {
              const active = statusFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  data-testid={`ops-filter-${f.id.toLowerCase().replace(/\s+/g, '-')}`}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors border ${
                    active
                      ? 'bg-[#15803D] border-[#15803D] text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-[#F0FDF4] hover:text-[#14532D]'
                  }`}
                >
                  {lang === 'bn' ? f.labelBn : f.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        {pipelineOrders.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            {lang === 'bn'
              ? 'এই ফিল্টারে কোনো অর্ডার পাওয়া যায়নি।'
              : 'No orders match the current filter.'}
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">{lang === 'bn' ? 'অর্ডার ও সময়' : 'Order & Time'}</th>
                    <th className="px-4 py-3">{lang === 'bn' ? 'ক্রেতা ও গ্রাম' : 'Customer & Village'}</th>
                    <th className="px-4 py-3">{lang === 'bn' ? 'আইটেম ও মোট' : 'Items & Total'}</th>
                    <th className="px-4 py-3">{lang === 'bn' ? 'পেমেন্ট' : 'Payment'}</th>
                    <th className="px-4 py-3">{lang === 'bn' ? 'পিকার ও প্যাকিং' : 'Assigned Picker'}</th>
                    <th className="px-4 py-3">{lang === 'bn' ? 'ডেলিভারি রাইডার ও স্ট্যাটাস' : 'Rider & Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {pipelineOrders.map((order) => {
                    const prog = computeOrderPickingProgress(order);
                    const village = extractVillageFromAddress(order.address);
                    const timeStr = new Date(order.createdAt).toLocaleTimeString(
                      lang === 'bn' ? 'bn-IN' : 'en-IN',
                      { hour: '2-digit', minute: '2-digit' }
                    );
                    const pickerNames = Array.from(
                      new Set([
                        ...activePickerOptions.map((p) => p.name),
                        ...(order.assignedPicker ? [order.assignedPicker] : []),
                      ])
                    );
                    const riderNames = Array.from(
                      new Set([
                        ...activeRiderOptions.map((r) => r.name),
                        ...(order.assignedDelivery ? [order.assignedDelivery] : []),
                      ])
                    );

                    return (
                      <tr
                        key={order.id}
                        data-testid={`ops-pipeline-row-${order.id}`}
                        className="hover:bg-[#F0FDF4]/35 transition-colors align-top"
                      >
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-mono font-extrabold text-[#14532D]">
                            {order.orderCode}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{timeStr}</div>
                        </td>

                        <td className="px-4 py-3 max-w-[200px]">
                          <div className="font-bold text-slate-900 truncate">
                            {order.customerName}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {village}
                          </div>
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-mono tabular-nums font-extrabold text-slate-900">
                            {formatINR(order.total)}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {formatNum(order.items.length)} {lang === 'bn' ? 'আইটেম' : 'items'}
                          </div>
                          {(order.riderTip || 0) > 0 && (
                            <span
                              data-testid={`ops-pipeline-tip-${order.id}`}
                              className="inline-flex items-center gap-1 mt-1 rounded bg-[#F0FDF4] border border-emerald-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#15803D]"
                            >
                              {lang === 'bn' ? 'টিপ:' : 'Tip:'} +{formatINR(order.riderTip || 0)}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="font-bold text-slate-800">{order.paymentMethod}</div>
                          <span
                            className={`inline-block mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              order.paymentStatus === 'Paid'
                                ? 'bg-[#F0FDF4] text-[#15803D]'
                                : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {order.paymentStatus}
                          </span>
                        </td>

                        <td className="px-4 py-3 min-w-[175px]">
                          <select
                            aria-label={`Assign picker for ${order.orderCode}`}
                            data-testid={`ops-pipeline-picker-${order.id}`}
                            value={order.assignedPicker}
                            onChange={(e) =>
                              handlePipelinePickerChange(order.id, order.orderCode, e.target.value)
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
                          >
                            {pickerNames.map((name) => (
                              <option key={name} value={name}>
                                {name}
                              </option>
                            ))}
                          </select>
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#15803D]"
                                style={{ width: `${prog.percent}%` }}
                              />
                            </div>
                            <span className="font-mono tabular-nums text-[10px] font-bold text-slate-600">
                              {prog.pickedCount}/{prog.totalCount}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3 min-w-[205px] space-y-1.5">
                          {order.fulfillmentType === 'delivery' ? (
                            <select
                              aria-label={`Assign delivery rider for ${order.orderCode}`}
                              data-testid={`ops-pipeline-rider-${order.id}`}
                              value={order.assignedDelivery}
                              onChange={(e) =>
                                handlePipelineRiderChange(order.id, order.orderCode, e.target.value)
                              }
                              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 focus:border-[#15803D] focus:outline-none"
                            >
                              {riderNames.map((name) => (
                                <option key={name} value={name}>
                                  {name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">
                              <UserCheck className="w-3 h-3" />
                              <span>{lang === 'bn' ? 'দোকান থেকে পিকআপ' : 'Store Pickup'}</span>
                            </div>
                          )}

                          <select
                            aria-label={`Update status for ${order.orderCode}`}
                            data-testid={`ops-pipeline-status-${order.id}`}
                            value={order.status}
                            onChange={(e) =>
                              handlePipelineStatusChange(
                                order.id,
                                order.orderCode,
                                e.target.value as OrderStatus
                              )
                            }
                            className={`w-full rounded-lg border px-2 py-1.5 text-xs font-bold focus:outline-none ${getStatusBadgeClass(
                              order.status
                            )}`}
                          >
                            {ORDER_STAGES.map((st) => (
                              <option key={st} value={st} className="bg-white text-slate-900">
                                {formatOrderStatusBilingual(st, lang)}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Card View (0 horizontal scroll) */}
            <div className="lg:hidden divide-y divide-slate-100">
              {pipelineOrders.map((order) => {
                const prog = computeOrderPickingProgress(order);
                const village = extractVillageFromAddress(order.address);
                const timeStr = new Date(order.createdAt).toLocaleTimeString(
                  lang === 'bn' ? 'bn-IN' : 'en-IN',
                  { hour: '2-digit', minute: '2-digit' }
                );
                const pickerNames = Array.from(
                  new Set([
                    ...activePickerOptions.map((p) => p.name),
                    ...(order.assignedPicker ? [order.assignedPicker] : []),
                  ])
                );
                const riderNames = Array.from(
                  new Set([
                    ...activeRiderOptions.map((r) => r.name),
                    ...(order.assignedDelivery ? [order.assignedDelivery] : []),
                  ])
                );

                return (
                  <div
                    key={order.id}
                    data-testid={`ops-pipeline-mobile-card-${order.id}`}
                    className="p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-extrabold text-[#14532D]">
                            {order.orderCode}
                          </span>
                          <span className="text-[11px] text-slate-500">{timeStr}</span>
                        </div>
                        <div className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                          {order.customerName}
                        </div>
                        <div className="text-xs text-slate-500 truncate">{village}</div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono tabular-nums text-sm font-extrabold text-slate-900">
                          {formatINR(order.total)}
                        </div>
                        <div className="text-[11px] font-bold text-slate-600 mt-0.5">
                          {order.paymentMethod} · {order.paymentStatus}
                        </div>
                        {(order.riderTip || 0) > 0 && (
                          <div className="mt-1 inline-flex items-center rounded bg-[#F0FDF4] border border-emerald-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#15803D]">
                            {lang === 'bn' ? 'টিপ:' : 'Tip:'} +{formatINR(order.riderTip || 0)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-slate-500">
                        {lang === 'bn' ? 'প্যাকিং:' : 'Picking:'}
                      </span>
                      <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#15803D]"
                          style={{ width: `${prog.percent}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-[11px] font-bold text-[#15803D]">
                        {prog.pickedCount}/{prog.totalCount}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {lang === 'bn' ? 'পিকার' : 'Picker'}
                        </label>
                        <select
                          value={order.assignedPicker}
                          onChange={(e) =>
                            handlePipelinePickerChange(order.id, order.orderCode, e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800"
                        >
                          {pickerNames.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {lang === 'bn' ? 'ডেলিভারি রাইডার' : 'Delivery Rider'}
                        </label>
                        {order.fulfillmentType === 'delivery' ? (
                          <select
                            value={order.assignedDelivery}
                            onChange={(e) =>
                              handlePipelineRiderChange(order.id, order.orderCode, e.target.value)
                            }
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800"
                          >
                            {riderNames.map((name) => (
                              <option key={name} value={name}>
                                {name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-500">
                            {lang === 'bn' ? 'দোকান পিকআপ' : 'Store Pickup'}
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">
                          {lang === 'bn' ? 'অর্ডার স্ট্যাটাস' : 'Status'}
                        </label>
                        <select
                          value={order.status}
                          onChange={(e) =>
                            handlePipelineStatusChange(
                              order.id,
                              order.orderCode,
                              e.target.value as OrderStatus
                            )
                          }
                          className={`w-full rounded-lg border px-2.5 py-2 text-xs font-bold ${getStatusBadgeClass(
                            order.status
                          )}`}
                        >
                          {ORDER_STAGES.map((st) => (
                            <option key={st} value={st} className="bg-white text-slate-900">
                              {formatOrderStatusBilingual(st, lang)}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
