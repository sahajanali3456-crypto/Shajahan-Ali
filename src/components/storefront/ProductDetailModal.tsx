import React, { useState } from 'react';
import { Calendar, CheckCircle2, Minus, Plus, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { t } from '../../data/i18n';
import { calculateDiscount, clampCartQuantity, formatINR } from '../../utils/storeLogic';
import { ProductImage } from '../shared/ProductImage';

export const ProductDetailModal: React.FC = () => {
  const {
    lang,
    products,
    selectedProductId,
    setSelectedProductId,
    addToCart,
    setPage,
  } = useStore();
  const [qty, setQty] = useState(1);

  const product = products.find((p) => p.id === selectedProductId);
  if (!product) return null;

  const displayName = lang === 'bn' ? product.nameBn : product.nameEn;
  const secondaryName = lang === 'bn' ? product.nameEn : product.nameBn;
  const description = lang === 'bn' ? product.descriptionBn : product.descriptionEn;
  const { savings, discountPercent, hasDiscount } = calculateDiscount(
    product.mrp,
    product.salePrice
  );

  const handleClose = () => {
    setQty(1);
    setSelectedProductId(null);
  };

  const handleAdd = () => {
    addToCart(product.id, qty);
    handleClose();
  };

  const handleBuyNow = () => {
    addToCart(product.id, qty);
    handleClose();
    setPage('checkout');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={displayName}
    >
      <div className="w-full max-w-3xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <span className="text-xs font-medium text-slate-500">
            {product.category} · {product.brand} · SKU {product.sku}
          </span>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close product details"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="relative bg-[#F0FDF4] aspect-[4/3] md:aspect-auto md:h-full">
            <ProductImage
              src={product.imageUrl}
              alt={displayName}
              className="w-full h-full object-cover"
            />
            {hasDiscount && (
              <span className="absolute top-4 left-4 rounded-md bg-[#DC2626] px-2.5 py-1 text-xs font-bold text-white font-mono tabular-nums">
                -{discountPercent}% {t(lang, 'off')}
              </span>
            )}
          </div>

          <div className="p-6 flex flex-col justify-between space-y-5">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 leading-tight">{displayName}</h2>
              <p className="text-sm text-slate-500 mt-1">
                {secondaryName} · {product.unit}
              </p>

              <div className="mt-4 flex items-baseline gap-3">
                <span className="text-3xl font-extrabold text-[#14532D] font-mono tabular-nums">
                  {formatINR(product.salePrice)}
                </span>
                {hasDiscount && (
                  <>
                    <span className="text-sm text-slate-400 line-through font-mono tabular-nums">
                      {formatINR(product.mrp)}
                    </span>
                    <span className="text-sm font-bold text-[#EA580C] font-mono tabular-nums">
                      {t(lang, 'saveAmount')} {formatINR(savings)}
                    </span>
                  </>
                )}
              </div>

              <p className="mt-4 text-sm text-slate-600 leading-relaxed">{description}</p>

              <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
                  <span>
                    {product.stock > 0
                      ? `${t(lang, 'inStock')}: ${product.stock}`
                      : t(lang, 'outOfStock')}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="font-mono">Exp: {product.expiryDate}</span>
                </div>
                <div className="flex items-center gap-1.5 col-span-2">
                  <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" />
                  <span>
                    {lang === 'bn'
                      ? '₹০ দোকানে পিকআপ অথবা জাঠিগ্রামে দ্রুত হোম ডেলিভারি'
                      : '₹0 Express Store Pickup or Fast Home Delivery in Jathigram'}
                  </span>
                </div>
              </div>
            </div>

            {product.stock > 0 ? (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">
                    {lang === 'bn' ? 'পরিমাণ' : 'Quantity'}
                  </span>
                  <div className="inline-flex items-center rounded-lg border border-slate-200 p-1">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md hover:bg-slate-100"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center font-mono tabular-nums text-sm font-bold">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQty((q) => clampCartQuantity(q + 1, product.stock))
                      }
                      aria-label="Increase quantity"
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md hover:bg-slate-100"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleAdd}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#15803D] bg-[#F0FDF4] px-4 py-2.5 text-sm font-semibold text-[#15803D] hover:bg-emerald-100 transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{t(lang, 'addToCart')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    className="inline-flex items-center justify-center rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors"
                  >
                    {lang === 'bn' ? 'এখনই কিনুন' : 'Buy Now'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-[#DC2626] text-center">
                {t(lang, 'outOfStock')}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
