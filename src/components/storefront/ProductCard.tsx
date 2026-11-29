import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { Product } from '../../types/store';
import { useStore } from '../../context/StoreContext';
import { t } from '../../data/i18n';
import { calculateDiscount, formatINR } from '../../utils/storeLogic';
import { ProductImage } from '../shared/ProductImage';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, compact = false }) => {
  const { lang, cart, addToCart, setSelectedProductId } = useStore();
  const cartItem = cart.find((c) => c.productId === product.id);
  const qtyInCart = cartItem?.quantity || 0;
  const { savings, discountPercent, hasDiscount } = calculateDiscount(
    product.mrp,
    product.salePrice
  );
  const displayName = lang === 'bn' ? product.nameBn : product.nameEn;
  const outOfStock = product.stock <= 0;

  return (
    <article
      className={`group flex h-full flex-col rounded-xl bg-white border border-slate-200 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-emerald-300 ${
        compact ? 'shadow-[0_1px_2px_rgba(15,23,42,0.04)]' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => setSelectedProductId(product.id)}
        className={`relative w-full bg-[#F0FDF4] overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-[#15803D] shrink-0 ${
          compact ? 'aspect-[4/3]' : 'aspect-[4/3]'
        }`}
        aria-label={`View details for ${displayName}`}
      >
        <ProductImage
          src={product.imageUrl}
          alt={displayName}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {hasDiscount && (
          <span
            className={`absolute rounded-md bg-[#DC2626] font-bold text-white tracking-tight font-mono tabular-nums ${
              compact
                ? 'top-1.5 left-1.5 px-1.5 py-0.5 text-[10px]'
                : 'top-2.5 left-2.5 px-2 py-0.5 text-[11px]'
            }`}
          >
            -{discountPercent}% {t(lang, 'off')}
          </span>
        )}
        {product.isFlashSale && (
          <span
            className={`absolute rounded-md bg-[#EA580C] font-semibold text-white ${
              compact
                ? 'top-1.5 right-1.5 px-1.5 py-0.5 text-[10px]'
                : 'top-2.5 right-2.5 px-2 py-0.5 text-[11px]'
            }`}
          >
            {t(lang, 'flashSale')}
          </span>
        )}
      </button>

      <div className={`flex flex-1 flex-col ${compact ? 'p-2.5 sm:p-3' : 'p-4'}`}>
        <div
          className={`flex items-center justify-between gap-1.5 text-slate-500 ${
            compact ? 'text-[11px]' : 'text-xs'
          }`}
        >
          <span className="truncate">
            {product.brand} · {product.unit}
          </span>
          {!compact && product.isSample && (
            <span className="text-[11px] text-slate-400 shrink-0">
              {lang === 'bn' ? 'নমুনা' : 'Sample'}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSelectedProductId(product.id)}
          className={`text-left font-semibold text-slate-900 hover:text-[#15803D] line-clamp-2 leading-snug ${
            compact
              ? 'mt-1 text-xs sm:text-sm min-h-[2.3rem] sm:min-h-[2.5rem]'
              : 'mt-1.5 text-base'
          }`}
        >
          {displayName}
        </button>

        <div
          className={`flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 ${
            compact ? 'mt-1.5' : 'mt-2 gap-x-2 gap-y-1'
          }`}
        >
          <span
            className={`font-bold text-[#14532D] font-mono tabular-nums ${
              compact ? 'text-sm sm:text-base' : 'text-lg'
            }`}
          >
            {formatINR(product.salePrice)}
          </span>
          {hasDiscount && (
            <>
              <span
                className={`text-slate-400 line-through font-mono tabular-nums ${
                  compact ? 'text-[11px]' : 'text-xs'
                }`}
              >
                {formatINR(product.mrp)}
              </span>
              {!compact && (
                <span className="rounded bg-orange-50 border border-orange-200 px-1.5 py-0.5 text-[11px] font-bold text-[#EA580C] font-mono tabular-nums">
                  {t(lang, 'saveAmount')} {formatINR(savings)}
                </span>
              )}
            </>
          )}
        </div>

        {compact && hasDiscount && (
          <div className="mt-0.5 text-[10px] font-bold text-[#EA580C] font-mono tabular-nums">
            {t(lang, 'saveAmount')} {formatINR(savings)}
          </div>
        )}

        <div className={`text-slate-500 ${compact ? 'mt-1 text-[11px]' : 'mt-1 text-xs'}`}>
          {outOfStock ? (
            <span className="font-semibold text-[#DC2626]">{t(lang, 'outOfStock')}</span>
          ) : (
            <span>
              {t(lang, 'inStock')}:{' '}
              <span className="font-mono tabular-nums font-medium text-slate-700">
                {product.stock}
              </span>
            </span>
          )}
        </div>

        <div className={`mt-auto ${compact ? 'pt-2.5' : 'pt-4'}`}>
          {outOfStock ? (
            <button
              type="button"
              disabled
              className={`w-full rounded-lg bg-slate-100 text-slate-400 text-xs font-semibold cursor-not-allowed ${
                compact ? 'min-h-[36px]' : 'min-h-[40px]'
              }`}
            >
              {t(lang, 'outOfStock')}
            </button>
          ) : qtyInCart > 0 ? (
            <div className="flex items-center justify-between rounded-lg border border-[#15803D] bg-[#F0FDF4] p-0.5 sm:p-1">
              <button
                type="button"
                onClick={() => addToCart(product.id, -1)}
                aria-label={`Decrease quantity of ${displayName}`}
                className={`${
                  compact ? 'min-h-[32px] min-w-[32px]' : 'min-h-[36px] min-w-[36px]'
                } inline-flex items-center justify-center rounded-md bg-white text-[#15803D] hover:bg-emerald-100 transition-colors`}
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-[#14532D] px-1.5">
                {qtyInCart}
              </span>
              <button
                type="button"
                onClick={() => addToCart(product.id, 1)}
                disabled={qtyInCart >= product.stock}
                aria-label={`Increase quantity of ${displayName}`}
                className={`${
                  compact ? 'min-h-[32px] min-w-[32px]' : 'min-h-[36px] min-w-[36px]'
                } inline-flex items-center justify-center rounded-md bg-[#15803D] text-white hover:bg-[#14532D] disabled:opacity-40 transition-colors`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => addToCart(product.id, 1)}
              className={`w-full rounded-lg bg-[#15803D] font-semibold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap ${
                compact ? 'min-h-[36px] px-2.5 py-1.5 text-xs' : 'min-h-[40px] px-4 py-2 text-xs'
              }`}
            >
              {t(lang, 'addToCart')}
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
