import React, { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { t } from '../../data/i18n';
import { calculateDiscount, filterVisibleStorefrontProducts } from '../../utils/storeLogic';
import {
  countProductsByCategory,
  doesProductMatchCategory,
  getActiveProductCategories,
} from '../../utils/categoryLogic';
import { ProductCard } from './ProductCard';
import { CategoryFilterBar } from '../shared/CategoryFilterBar';

interface ProductsViewProps {
  initialCategory?: string;
  initialSearch?: string;
}

export const ProductsView: React.FC<ProductsViewProps> = ({
  initialCategory = 'All',
  initialSearch = '',
}) => {
  const { lang, products, productCategories, featureToggles } = useStore();
  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [brand, setBrand] = useState('All');
  const [maxPrice, setMaxPrice] = useState<number>(1000);
  const [sortBy, setSortBy] = useState<'popular' | 'price-asc' | 'price-desc' | 'discount'>('popular');

  useEffect(() => {
    setCategory(initialCategory);
    setSearch(initialSearch);
  }, [initialCategory, initialSearch]);

  const visibleProducts = useMemo(
    () => filterVisibleStorefrontProducts(products, featureToggles),
    [featureToggles, products]
  );

  const activeCategories = useMemo(
    () => getActiveProductCategories(productCategories),
    [productCategories]
  );

  const categoryCounts = useMemo(
    () => countProductsByCategory(visibleProducts, productCategories),
    [productCategories, visibleProducts]
  );

  const brands = useMemo(() => {
    const unique = Array.from(new Set(visibleProducts.map((p) => p.brand))).sort();
    return ['All', ...unique];
  }, [visibleProducts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleProducts
      .filter((p) => {
        if (!doesProductMatchCategory(p, category, productCategories)) return false;
        if (brand !== 'All' && p.brand !== brand) return false;
        if (p.salePrice > maxPrice) return false;
        if (!q) return true;
        return (
          p.nameEn.toLowerCase().includes(q) ||
          p.nameBn.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'price-asc') return a.salePrice - b.salePrice;
        if (sortBy === 'price-desc') return b.salePrice - a.salePrice;
        if (sortBy === 'discount') {
          return (
            calculateDiscount(b.mrp, b.salePrice).discountPercent -
            calculateDiscount(a.mrp, a.salePrice).discountPercent
          );
        }
        return Number(b.isPopular) - Number(a.isPopular);
      });
  }, [brand, category, maxPrice, productCategories, visibleProducts, search, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#14532D]">
            {t(lang, 'navProducts')}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {filtered.length} {lang === 'bn' ? 'টি পণ্য পাওয়া গেছে' : 'products found'} ·{' '}
            {t(lang, 'sampleNotice')}
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang, 'searchPlaceholder')}
            aria-label={t(lang, 'searchPlaceholder')}
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:border-[#15803D] focus:outline-none"
          />
        </div>
      </div>

      {/* Horizontal Scrollable Category Filter Bar */}
      <CategoryFilterBar
        categories={activeCategories}
        selectedCategory={category}
        onSelectCategory={(nextCat) => {
          setCategory(nextCat);
          setSearch('');
        }}
        lang={lang}
        totalProductCount={visibleProducts.length}
        countsByCategory={categoryCounts}
        testIdPrefix="shop-cat"
      />

      {/* Brand, Price & Sort Bar */}
      <div className="rounded-xl bg-white border border-slate-200 p-4 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <SlidersHorizontal className="w-4 h-4 text-[#15803D]" />
          <span>{lang === 'bn' ? 'ফিল্টার:' : 'Filters:'}</span>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-600">
          <span>{lang === 'bn' ? 'ব্র্যান্ড' : 'Brand'}</span>
          <select
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800"
          >
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-2 text-xs text-slate-600">
          <span>
            {lang === 'bn' ? 'সর্বোচ্চ দাম:' : 'Max Price:'}{' '}
            <strong className="font-mono text-slate-900">₹{maxPrice}</strong>
          </span>
          <input
            type="range"
            min={30}
            max={1000}
            step={10}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            className="accent-[#15803D] w-28"
          />
        </label>

        <label className="flex items-center gap-2 text-xs text-slate-600 ml-auto">
          <span>{lang === 'bn' ? 'সাজান' : 'Sort'}</span>
          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'popular' | 'price-asc' | 'price-desc' | 'discount')
            }
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="popular">{lang === 'bn' ? 'জনপ্রিয়' : 'Popular'}</option>
            <option value="price-asc">{lang === 'bn' ? 'কম থেকে বেশি দাম' : 'Price: Low to High'}</option>
            <option value="price-desc">{lang === 'bn' ? 'বেশি থেকে কম দাম' : 'Price: High to Low'}</option>
            <option value="discount">{lang === 'bn' ? 'সর্বোচ্চ ছাড়' : 'Biggest Discount'}</option>
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center">
          <p className="text-sm font-medium text-slate-600">
            {lang === 'bn'
              ? 'কোনো পণ্য পাওয়া যায়নি। ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।'
              : 'No products match your filters.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('All');
              setBrand('All');
              setMaxPrice(1000);
            }}
            className="mt-4 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14532D]"
          >
            {lang === 'bn' ? 'ফিল্টার রিসেট করুন' : 'Reset Filters'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};
