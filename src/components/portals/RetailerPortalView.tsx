import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, PackageCheck, ShoppingCart, Wallet } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { CartItem } from '../../types/store';
import { formatINR, validateWholesaleMoq } from '../../utils/storeLogic';
import { UpiQrCard } from '../shared/UpiQrCard';
import { ECommissionWalletCard } from '../shared/ECommissionWalletCard';

export const RetailerPortalView: React.FC = () => {
  const {
    lang,
    products,
    retailers,
    staffSession,
    placeOnlineOrder,
    notify,
  } = useStore();

  const currentRetailer =
    retailers.find((r) => r.uid === staffSession?.retailerId) || retailers[0];

  const [bulkCart, setBulkCart] = useState<CartItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showDueQr, setShowDueQr] = useState(false);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const moqCheck = useMemo(
    () => validateWholesaleMoq(bulkCart, products),
    [bulkCart, products]
  );

  const bulkTotal = useMemo(() => {
    return bulkCart.reduce((sum, item) => {
      const p = productMap.get(item.productId);
      return sum + (p ? p.wholesalePrice * item.quantity : 0);
    }, 0);
  }, [bulkCart, productMap]);

  const setBulkQty = (productId: string, qty: number) => {
    const p = productMap.get(productId);
    if (!p) return;
    const clamped = Math.max(0, Math.min(p.stock, qty));
    setBulkCart((prev) => {
      if (clamped <= 0) return prev.filter((c) => c.productId !== productId);
      const exists = prev.some((c) => c.productId === productId);
      if (exists) return prev.map((c) => (c.productId === productId ? { ...c, quantity: clamped } : c));
      return [...prev, { productId, quantity: clamped }];
    });
  };

  const handlePlaceBulkOrder = async () => {
    if (!currentRetailer?.approved) {
      notify('Account pending Admin approval.', 'warning');
      return;
    }
    if (!moqCheck.valid || bulkCart.length === 0) return;

    setSubmitting(true);
    try {
      const order = await placeOnlineOrder({
        customerName: `${currentRetailer.shopName} (${currentRetailer.ownerName})`,
        customerPhone: currentRetailer.phone,
        address: 'Wholesale Dispatch / Store Pickup — Jathigram',
        fulfillmentType: 'pickup',
        paymentMethod: 'COD',
        notes: 'Retailer Wholesale MOQ Order',
        orderType: 'wholesale',
        customItems: bulkCart.map((c) => {
          const p = productMap.get(c.productId)!;
          return { productId: c.productId, quantity: c.quantity, overridePrice: p.wholesalePrice };
        }),
      });
      setBulkCart([]);
      notify(`Wholesale Order ${order.orderCode} placed (${formatINR(order.total)})`, 'success');
    } finally {
      setSubmitting(false);
    }
  };

  if (!currentRetailer) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-600">
        No retailer profile linked. Ask Admin to register your shop.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Retailer Status & Due Ledger Header */}
      <div className="rounded-2xl bg-white border border-emerald-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-extrabold text-[#14532D]">
              {currentRetailer.shopName}
            </h1>
            <span
              className={`text-xs font-bold ${
                currentRetailer.approved ? 'text-[#15803D]' : 'text-[#EA580C]'
              }`}
            >
              {currentRetailer.approved ? '· Approved Retailer' : '· Pending Admin Approval'}
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            Owner: {currentRetailer.ownerName} · Ph: {currentRetailer.phone} · Exclusive Wholesale Rates
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-slate-500">Current Due Ledger</div>
            <div className="text-2xl font-extrabold font-mono tabular-nums text-[#EA580C]">
              {formatINR(currentRetailer.dueBalance)}
            </div>
          </div>
          {currentRetailer.dueBalance > 0 && (
            <button
              type="button"
              onClick={() => setShowDueQr((v) => !v)}
              className="rounded-xl bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#14532D]"
            >
              Pay Due via UPI
            </button>
          )}
        </div>
      </div>

      {/* Retailer / Agent E-Commission Wallet */}
      <ECommissionWalletCard
        memberId={currentRetailer.uid}
        memberName={currentRetailer.shopName || currentRetailer.ownerName}
        memberRole="retailer"
        memberPhone={currentRetailer.phone}
        compact
      />

      {!currentRetailer.approved && !staffSession?.isOwner && staffSession?.role !== 'admin' ? (
        <div
          className="rounded-2xl bg-amber-50 border border-amber-200 p-6 sm:p-8 text-center space-y-3"
          data-testid="retailer-pending-lock"
        >
          <AlertTriangle className="w-8 h-8 text-amber-600 mx-auto" />
          <h2 className="text-lg font-extrabold text-amber-900">
            {lang === 'bn'
              ? 'পাইকারি মূল্য মালিকের অনুমোদনের অপেক্ষায়'
              : 'Wholesale Rates Locked — Pending Owner Approval'}
          </h2>
          <p className="text-xs text-amber-800 max-w-lg mx-auto leading-relaxed">
            {lang === 'bn'
              ? 'আপনার দোকানের পাইকারি আবেদন জমা হয়েছে। স্টোর মালিক (Sahajan Ali) অনুমোদন করার সাথে সাথেই গোপন পাইকারি রেট এবং MOQ অর্ডারিং আনলক হয়ে যাবে।'
              : 'Your retailer wholesale account has been received. Hidden wholesale prices and MOQ bulk ordering will unlock automatically once Sahajan Ali (Store Owner) approves your shop in the Admin Panel.'}
          </p>
        </div>
      ) : (
        <>
          {showDueQr && currentRetailer.dueBalance > 0 && (
            <div className="max-w-sm">
              <UpiQrCard
                amount={currentRetailer.dueBalance}
                billNo={`DUE-${currentRetailer.uid.slice(-4).toUpperCase()}`}
                lang={lang}
              />
            </div>
          )}

          {/* Wholesale Rate Sheet + Bulk Cart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Hidden Wholesale Price List & MOQ Rules
                </h2>
                <span className="text-xs text-slate-500">
                  Minimum Order Quantity enforced per SKU
                </span>
              </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 text-left font-medium">Product</th>
                  <th className="py-2 text-right font-medium">Retail</th>
                  <th className="py-2 text-right font-medium">Wholesale</th>
                  <th className="py-2 text-right font-medium">MOQ</th>
                  <th className="py-2 text-right font-medium">Stock</th>
                  <th className="py-2 text-right font-medium">Bulk Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => {
                  const inBulk = bulkCart.find((c) => c.productId === p.id)?.quantity || 0;
                  const belowMoq = inBulk > 0 && inBulk < p.wholesaleMoq;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-2">
                        <div className="font-semibold text-slate-900">{p.nameEn}</div>
                        <div className="text-[11px] text-slate-500">{p.unit}</div>
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-slate-400 line-through">
                        {formatINR(p.salePrice)}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums font-bold text-[#15803D]">
                        {formatINR(p.wholesalePrice)}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums font-semibold text-slate-700">
                        {p.wholesaleMoq}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums text-slate-600">
                        {p.stock}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {inBulk === 0 ? (
                            <button
                              type="button"
                              disabled={p.stock < p.wholesaleMoq}
                              onClick={() => setBulkQty(p.id, p.wholesaleMoq)}
                              className="rounded-lg bg-[#F0FDF4] border border-emerald-200 px-2.5 py-1.5 text-[11px] font-bold text-[#15803D] hover:bg-emerald-100 disabled:opacity-40 whitespace-nowrap"
                            >
                              + Add MOQ ({p.wholesaleMoq})
                            </button>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              max={p.stock}
                              value={inBulk}
                              onChange={(e) => setBulkQty(p.id, Number(e.target.value) || 0)}
                              aria-label={`Bulk quantity for ${p.nameEn}`}
                              className={`w-20 rounded-lg border px-2 py-1 text-right font-mono tabular-nums ${
                                belowMoq ? 'border-red-400 bg-red-50' : 'border-emerald-300'
                              }`}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bulk Cart & Due Ledger Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-2xl bg-white border border-emerald-200 p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#14532D]">
              <ShoppingCart className="w-4 h-4" />
              <span>Wholesale Bulk Cart</span>
            </div>

            {bulkCart.length === 0 ? (
              <p className="text-xs text-slate-500">
                Add items at wholesale MOQ to prepare your bulk order.
              </p>
            ) : (
              <>
                <div className="divide-y divide-slate-100 text-xs">
                  {bulkCart.map((c) => {
                    const p = productMap.get(c.productId);
                    if (!p) return null;
                    return (
                      <div key={c.productId} className="py-2 flex justify-between">
                        <span>
                          {p.nameEn} × {c.quantity}
                        </span>
                        <span className="font-mono tabular-nums font-bold">
                          {formatINR(p.wholesalePrice * c.quantity)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {!moqCheck.valid && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-[11px] text-[#DC2626] space-y-1">
                    <div className="font-bold">MOQ Requirement Not Met:</div>
                    {moqCheck.violations.map((v) => (
                      <div key={v.productId}>
                        • {v.productName}: min {v.requiredMoq} units (selected {v.currentQty})
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex justify-between text-base font-extrabold text-[#14532D] pt-2 border-t border-slate-200">
                  <span>Bulk Total</span>
                  <span className="font-mono tabular-nums">{formatINR(bulkTotal)}</span>
                </div>

                <button
                  type="button"
                  disabled={!moqCheck.valid || !currentRetailer.approved || submitting}
                  onClick={handlePlaceBulkOrder}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] py-3 text-xs font-bold text-white hover:bg-[#14532D] disabled:opacity-45"
                >
                  <PackageCheck className="w-4 h-4" />
                  <span>Submit Wholesale Order</span>
                </button>
              </>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Wallet className="w-4 h-4 text-[#15803D]" />
              <span>Due Ledger History</span>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {currentRetailer.ledger.length === 0 ? (
                <p className="text-slate-500 py-2">No ledger transactions yet.</p>
              ) : (
                currentRetailer.ledger.map((entry) => (
                  <div key={entry.id} className="py-2.5 flex justify-between gap-2">
                    <div>
                      <div className="font-medium text-slate-800">{entry.description}</div>
                      <div className="text-[11px] font-mono text-slate-400">{entry.date}</div>
                    </div>
                    <div className="text-right font-mono tabular-nums font-bold">
                      {entry.debit > 0 ? (
                        <span className="text-[#DC2626]">+{formatINR(entry.debit)}</span>
                      ) : (
                        <span className="text-[#15803D] inline-flex items-center gap-0.5">
                          <CheckCircle2 className="w-3 h-3" />-{formatINR(entry.credit)}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
