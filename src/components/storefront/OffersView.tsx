import React from 'react';
import { Flame, Tag } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { t } from '../../data/i18n';
import { calculateDiscount, filterVisibleStorefrontProducts, formatINR } from '../../utils/storeLogic';
import { ProductCard } from './ProductCard';

export const OffersView: React.FC = () => {
  const { lang, products, featureToggles } = useStore();

  const visibleProducts = filterVisibleStorefrontProducts(products, featureToggles);

  const discountedProducts = visibleProducts
    .map((p) => ({ product: p, discount: calculateDiscount(p.mrp, p.salePrice) }))
    .filter((entry) => entry.discount.hasDiscount)
    .sort((a, b) => b.discount.discountPercent - a.discount.discountPercent);

  const totalCatalogSavings = discountedProducts.reduce((s, d) => s + d.discount.savings, 0);
  const topPercent = discountedProducts[0]?.discount.discountPercent || 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="rounded-2xl bg-white border border-orange-200 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#EA580C]">
            <Flame className="w-4 h-4" />
            <span>{lang === 'bn' ? 'স্বয়ংক্রিয় ছাড় হিসাব' : 'Auto-Calculated Daily Discounts'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {t(lang, 'todaysOffers')}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {lang === 'bn'
              ? 'প্রতিটি পণ্যে আসল MRP থেকে সরাসরি ছাড়ের শতাংশ (%) এবং মোট সাশ্রয় স্বয়ংক্রিয়ভাবে দেখানো হয়েছে।'
              : 'Every offer automatically calculates exact discount percentage and rupee savings from MRP.'}
          </p>
        </div>

        <div className="flex items-center gap-6 shrink-0 border-t md:border-t-0 md:border-l border-slate-200 pt-4 md:pt-0 md:pl-6">
          <div>
            <div className="text-xs text-slate-500">
              {lang === 'bn' ? 'সর্বোচ্চ ছাড়' : 'Top Discount'}
            </div>
            <div className="text-2xl font-extrabold text-[#DC2626] font-mono tabular-nums">
              {topPercent}% {t(lang, 'off')}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">
              {lang === 'bn' ? 'মোট সক্রিয় অফার' : 'Active Deals'}
            </div>
            <div className="text-2xl font-extrabold text-[#15803D] font-mono tabular-nums">
              {discountedProducts.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">
              {lang === 'bn' ? 'সম্মিলিত সাশ্রয়' : 'Combined Savings'}
            </div>
            <div className="text-2xl font-extrabold text-[#EA580C] font-mono tabular-nums">
              {formatINR(totalCatalogSavings)}
            </div>
          </div>
        </div>
      </div>

      {discountedProducts.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center">
          <Tag className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="mt-2 text-sm text-slate-600">
            {lang === 'bn' ? 'বর্তমানে কোনো সক্রিয় অফার নেই।' : 'No active offers right now.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {discountedProducts.map(({ product }) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};
