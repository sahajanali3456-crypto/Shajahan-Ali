import React from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { t } from '../../data/i18n';
import { formatINR } from '../../utils/storeLogic';
import { ProductImage } from '../shared/ProductImage';

export const CartDrawer: React.FC = () => {
  const {
    lang,
    cart,
    cartOpen,
    setCartOpen,
    products,
    cartSubtotal,
    cartSavings,
    addToCart,
    removeFromCart,
    setPage,
  } = useStore();

  if (!cartOpen) return null;

  const productMap = new Map(products.map((p) => [p.id, p]));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
    >
      <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-slate-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-[#F0FDF4]">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#15803D]" />
            <h2 className="text-base font-bold text-[#14532D]">
              {t(lang, 'cart')} ({cart.reduce((s, c) => s + c.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart drawer"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:bg-emerald-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-12 h-12 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-600">{t(lang, 'emptyCart')}</p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  setPage('products');
                }}
                className="mt-4 rounded-lg bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D]"
              >
                {t(lang, 'browseProducts')}
              </button>
            </div>
          ) : (
            cart.map((item) => {
              const product = productMap.get(item.productId);
              if (!product) return null;
              const name = lang === 'bn' ? product.nameBn : product.nameEn;
              const atMax = item.quantity >= product.stock;

              return (
                <div
                  key={item.productId}
                  className="flex gap-3 pb-4 border-b border-slate-100"
                >
                  <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#F0FDF4] shrink-0">
                    <ProductImage
                      src={product.imageUrl}
                      alt={name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 line-clamp-1">
                          {name}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {product.unit} · {formatINR(product.salePrice)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(product.id)}
                        aria-label={`Remove ${name} from cart`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-slate-200">
                        <button
                          type="button"
                          onClick={() => addToCart(product.id, -1)}
                          aria-label={`Decrease ${name}`}
                          className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center hover:bg-slate-50"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono tabular-nums text-xs font-bold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => addToCart(product.id, 1)}
                          disabled={atMax}
                          aria-label={`Increase ${name}`}
                          className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center hover:bg-slate-50 disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-bold text-[#14532D]">
                        {formatINR(product.salePrice * item.quantity)}
                      </span>
                    </div>
                    {atMax && (
                      <p className="mt-1 text-[11px] font-medium text-[#EA580C]">
                        {t(lang, 'maxStockReached')} ({product.stock})
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-slate-200 p-5 bg-slate-50 space-y-3">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>{t(lang, 'subtotal')}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatINR(cartSubtotal)}
                </span>
              </div>
              {cartSavings > 0 && (
                <div className="flex justify-between text-xs font-semibold text-[#EA580C]">
                  <span>{lang === 'bn' ? 'মোট সাশ্রয়' : 'Total Savings'}</span>
                  <span className="font-mono tabular-nums">-{formatINR(cartSavings)}</span>
                </div>
              )}
              <p className="text-xs text-[#15803D] pt-1">
                {lang === 'bn'
                  ? '₹৫০০+ অর্ডারে ফ্রি হোম ডেলিভারি (জাঠিগ্রাম)'
                  : 'Free Home Delivery on orders ₹500+ in Jathigram'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                setPage('checkout');
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors"
            >
              <span>{t(lang, 'checkoutTitle')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
