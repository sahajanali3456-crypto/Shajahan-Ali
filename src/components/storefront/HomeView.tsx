import React, { useMemo, useState } from 'react';
import {
  Clock,
  FileCheck2,
  Flame,
  Gamepad2,
  Landmark,
  MessageCircle,
  Navigation,
  Phone,
  Tag,
  Train,
  Truck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { t } from '../../data/i18n';
import { STORE_IMAGES, STORE_INFO } from '../../data/storeConfig';
import {
  buildDeliveryPromiseText,
  filterVisibleStorefrontProducts,
  formatINR,
  getDiscountCatalogSummary,
  isStoreOpenAt,
} from '../../utils/storeLogic';
import {
  buildHomeCategoryShelves,
  countProductsByCategory,
  getActiveProductCategories,
} from '../../utils/categoryLogic';
import { HomeAdboard } from './HomeAdboard';
import { HorizontalProductCarousel } from './HorizontalProductCarousel';
import { ProductImage } from '../shared/ProductImage';
import { CategoryIcon } from '../shared/CategoryIcon';
import { TOPUP_IMAGES } from '../../utils/gameTopUpLogic';

export interface CategoryFilterSelection {
  category: string;
  search?: string;
}

interface HomeViewProps {
  onSelectCategory: (selection: CategoryFilterSelection) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onSelectCategory }) => {
  const { lang, products, productCategories, featureToggles, deliverySettings, setPage } = useStore();
  const { isOpen } = isStoreOpenAt();
  const deliveryPromise = buildDeliveryPromiseText(deliverySettings, lang);
  const [offerFilter, setOfferFilter] = useState<'all' | 'flash'>('all');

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

  const offersSummary = useMemo(
    () => getDiscountCatalogSummary(visibleProducts),
    [visibleProducts]
  );

  const displayedOfferProducts = useMemo(() => {
    const entries =
      offerFilter === 'flash'
        ? offersSummary.items.filter((entry) => entry.product.isFlashSale)
        : offersSummary.items;
    return entries.map((entry) => entry.product);
  }, [offerFilter, offersSummary.items]);

  const categoryShelves = useMemo(
    () => buildHomeCategoryShelves(visibleProducts, productCategories, 5),
    [productCategories, visibleProducts]
  );

  const popularAndNewItems = useMemo(() => {
    return [...visibleProducts]
      .sort((a, b) => {
        if (a.isPopular !== b.isPopular) return Number(b.isPopular) - Number(a.isPopular);
        return b.updatedAt.localeCompare(a.updatedAt);
      })
      .slice(0, 10);
  }, [visibleProducts]);

  const hasSampleItems = visibleProducts.some((p) => p.isSample);

  const handleBrowseAll = () => {
    onSelectCategory({ category: 'All', search: '' });
    setPage('products');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToOffers = () => {
    const el = document.getElementById('todays-offers');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-12 pb-14">
      {/* 1. Live Offer Ticker / Highlight Strip */}
      <div
        data-testid="live-offer-ticker"
        className="bg-[#14532D] text-white border-b border-emerald-900"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-medium">
          <button
            type="button"
            onClick={scrollToOffers}
            className="inline-flex items-center gap-1.5 font-bold text-amber-300 hover:text-amber-200 transition-colors"
          >
            <span aria-hidden="true">🔥</span>
            <span>
              {lang === 'bn'
                ? `আজকের ফ্ল্যাশ সেল (${offersSummary.topDiscountPercent}% পর্যন্ত ছাড়)`
                : `Today's Flash Sale (Up to ${offersSummary.topDiscountPercent}% OFF)`}
            </span>
          </button>
          <span className="text-emerald-400 hidden sm:inline" aria-hidden="true">
            •
          </span>
          <span
            data-testid="ticker-delivery-promise"
            className="inline-flex items-center gap-1.5 text-emerald-50 font-semibold"
          >
            <Truck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>{deliveryPromise}</span>
          </span>
          <span className="text-emerald-400 hidden sm:inline" aria-hidden="true">
            •
          </span>
          <a
            href={`${STORE_INFO.whatsappBaseUrl}?text=${encodeURIComponent(
              `Hello ${STORE_INFO.name}, I want to check today's offers and place an order.`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-emerald-100 hover:text-white font-semibold"
          >
            <span>
              {lang === 'bn'
                ? `হোয়াটসঅ্যাপ অর্ডার: ${STORE_INFO.phone}`
                : `WhatsApp Order: ${STORE_INFO.phone}`}
            </span>
          </a>
        </div>
      </div>

      {/* 2. Digital Store Adboard Banner Carousel (Top of Home) */}
      <HomeAdboard onBrowseAllProducts={handleBrowseAll} onScrollToOffers={scrollToOffers} />

      {/* 3. Merged All Active Offers & Flash Sale Section (Directly Below Adboard) */}
      <section
        id="todays-offers"
        data-testid="home-offers-section"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 scroll-mt-20"
      >
        {/* Unified Offers Summary Header (Top Discount %, Active Deals, Combined Savings) */}
        <div
          data-testid="offers-summary-card"
          className="rounded-2xl bg-white border border-orange-200 p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#EA580C]">
              <Flame className="w-4 h-4" />
              <span>
                {lang === 'bn'
                  ? 'স্বয়ংক্রিয় ছাড় হিসাব · সরাসরি হোম পেজে সব অফার'
                  : 'Auto-Calculated Daily Discounts · All Offers in One Place'}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#14532D]">
              {lang === 'bn' ? 'আজকের সব সক্রিয় অফার ও ফ্ল্যাশ সেল' : 'All Active Offers & Flash Sale'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">
              {lang === 'bn'
                ? 'প্রতিটি পণ্যে আসল MRP থেকে সরাসরি ছাড়ের শতাংশ (%) এবং মোট সাশ্রয় স্বয়ংক্রিয়ভাবে দেখানো হয়েছে — ১ ক্লিকেই কার্টে যোগ করুন।'
                : 'Every discounted item displays exact % OFF and rupee savings from MRP automatically — add to cart in one tap.'}
            </p>
          </div>

          {/* 3 Tabular KPI Summary Metrics */}
          <div className="grid grid-cols-3 gap-4 sm:gap-6 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6">
            <div>
              <div className="text-[11px] sm:text-xs text-slate-500 font-medium">
                {lang === 'bn' ? 'সর্বোচ্চ ছাড়' : 'Top Discount'}
              </div>
              <div
                data-testid="offers-top-discount"
                className="text-xl sm:text-2xl font-extrabold text-[#DC2626] font-mono tabular-nums mt-0.5"
              >
                {offersSummary.topDiscountPercent}% {t(lang, 'off')}
              </div>
            </div>
            <div>
              <div className="text-[11px] sm:text-xs text-slate-500 font-medium">
                {lang === 'bn' ? 'সক্রিয় অফার' : 'Active Deals'}
              </div>
              <div
                data-testid="offers-active-count"
                className="text-xl sm:text-2xl font-extrabold text-[#15803D] font-mono tabular-nums mt-0.5"
              >
                {offersSummary.activeDealsCount}
              </div>
            </div>
            <div>
              <div className="text-[11px] sm:text-xs text-slate-500 font-medium">
                {lang === 'bn' ? 'সম্মিলিত সাশ্রয়' : 'Combined Savings'}
              </div>
              <div
                data-testid="offers-combined-savings"
                className="text-xl sm:text-2xl font-extrabold text-[#EA580C] font-mono tabular-nums mt-0.5"
              >
                {formatINR(offersSummary.combinedSavings)}
              </div>
            </div>
          </div>
        </div>

        {/* Filter Segmented Control + Catalog Action */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-slate-200"
            role="tablist"
            aria-label={lang === 'bn' ? 'অফার ফিল্টার' : 'Filter offers'}
          >
            <button
              type="button"
              role="tab"
              aria-selected={offerFilter === 'all'}
              onClick={() => setOfferFilter('all')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                offerFilter === 'all'
                  ? 'bg-[#15803D] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'bn'
                ? `সব অফার (${offersSummary.activeDealsCount})`
                : `All Offers (${offersSummary.activeDealsCount})`}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={offerFilter === 'flash'}
              onClick={() => setOfferFilter('flash')}
              className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                offerFilter === 'flash'
                  ? 'bg-[#EA580C] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>
                {lang === 'bn'
                  ? `ফ্ল্যাশ সেল (${offersSummary.flashSaleCount})`
                  : `Flash Sale (${offersSummary.flashSaleCount})`}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleBrowseAll}
            className="text-xs sm:text-sm font-bold text-[#15803D] hover:underline whitespace-nowrap"
          >
            {t(lang, 'viewAllProducts')} →
          </button>
        </div>

        {displayedOfferProducts.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
            <Tag className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="mt-2 text-sm text-slate-600">
              {lang === 'bn' ? 'বর্তমানে কোনো সক্রিয় অফার নেই।' : 'No active offers right now.'}
            </p>
          </div>
        ) : (
          <HorizontalProductCarousel
            products={displayedOfferProducts}
            lang={lang}
            testId="home-offers-carousel"
            ariaLabel={
              lang === 'bn' ? 'আজকের সব সক্রিয় অফার ও ফ্ল্যাশ সেল' : 'All Active Offers and Flash Sale'
            }
          />
        )}
      </section>

      {/* 3B. Category-Wise Horizontal Left-Right Product Shelves */}
      {categoryShelves.length > 0 && (
        <section
          data-testid="home-category-shelves"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8"
        >
          {categoryShelves.map(({ category, products: shelfProducts }) => (
            <div
              key={category.id}
              data-testid={`home-shelf-section-${category.id}`}
              className="space-y-3"
            >
              <HorizontalProductCarousel
                products={shelfProducts}
                lang={lang}
                testId={`home-shelf-${category.id}`}
                ariaLabel={lang === 'bn' ? category.nameBn : category.nameEn}
                headerLeft={
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CategoryIcon
                      iconKey={category.iconKey}
                      imageUrl={category.imageUrl}
                      alt={lang === 'bn' ? category.nameBn : category.nameEn}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <h2 className="text-lg sm:text-xl font-extrabold text-[#14532D] truncate">
                        {lang === 'bn' ? category.nameBn : category.nameEn}
                      </h2>
                      <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
                        <span className="font-mono tabular-nums text-[#15803D] font-semibold">
                          {lang === 'bn'
                            ? `${shelfProducts.length} টি পণ্য`
                            : `${shelfProducts.length} ${shelfProducts.length === 1 ? 'item' : 'items'}`}
                        </span>
                        {(category.subtitleEn || category.subtitleBn) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">
                              {lang === 'bn'
                                ? category.subtitleBn || category.subtitleEn
                                : category.subtitleEn || category.subtitleBn}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                }
                headerRight={
                  <button
                    type="button"
                    data-testid={`home-shelf-see-all-${category.id}`}
                    onClick={() => {
                      onSelectCategory({
                        category: category.nameEn,
                        search: '',
                      });
                      setPage('products');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-xs sm:text-sm font-bold text-[#15803D] hover:underline whitespace-nowrap shrink-0"
                  >
                    {lang === 'bn' ? 'সব দেখুন →' : 'See All →'}
                  </button>
                }
              />
            </div>
          ))}
        </section>
      )}

      {/* 4. Visual Shop by Category Grid (Blinkit / Supermarket Style — 3 cols mobile, 6 cols PC) */}
      <section
        data-testid="home-categories-section"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#14532D] tracking-tight">
              {lang === 'bn' ? 'ক্যাটাগরি অনুযায়ী কেনাকাটা' : 'Shop by Category'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              {lang === 'bn'
                ? 'মিনি সুপার স্টোরের প্রতিটি বিভাগ থেকে সরাসরি পণ্য বেছে নিন'
                : 'Tap any supermarket aisle to browse fresh everyday essentials instantly'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleBrowseAll}
            className="text-xs sm:text-sm font-bold text-[#15803D] hover:underline whitespace-nowrap"
          >
            {t(lang, 'viewAllProducts')} ({visibleProducts.length}) →
          </button>
        </div>

        <div
          data-testid="home-categories-grid"
          className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3.5"
        >
          {activeCategories.map((cat) => {
            const count = categoryCounts[cat.id] ?? categoryCounts[cat.nameEn] ?? 0;
            return (
              <button
                key={cat.id}
                type="button"
                data-testid={`home-category-card-${cat.id}`}
                onClick={() => {
                  onSelectCategory({
                    category: cat.nameEn,
                    search: '',
                  });
                  setPage('products');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="group rounded-2xl bg-white border border-slate-200 p-3 sm:p-4 text-center hover:border-[#15803D] hover:bg-[#F0FDF4]/60 transition-all focus-visible:outline-2 focus-visible:outline-[#15803D] flex flex-col items-center justify-between gap-2.5"
              >
                <CategoryIcon
                  iconKey={cat.iconKey}
                  imageUrl={cat.imageUrl}
                  alt={lang === 'bn' ? cat.nameBn : cat.nameEn}
                  size="lg"
                  className="group-hover:scale-105 transition-transform"
                />

                <div className="space-y-0.5 w-full min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-[#14532D] leading-snug line-clamp-2">
                    {lang === 'bn' ? cat.nameBn : cat.nameEn}
                  </div>
                  <div className="hidden sm:block text-[11px] text-slate-500 truncate">
                    {lang === 'bn' ? cat.nameEn : cat.nameBn}
                  </div>
                  <div
                    data-testid={`home-category-count-${cat.id}`}
                    className="text-[11px] font-semibold font-mono tabular-nums text-[#15803D] pt-0.5"
                  >
                    {lang === 'bn'
                      ? `${count} টি পণ্য`
                      : `${count} ${count === 1 ? 'Item' : 'Items'}`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4B. Dedicated Game Top-Up & Digital Vouchers Banner Card */}
      <section
        data-testid="home-topup-banner"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="rounded-2xl bg-white border border-emerald-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-center space-y-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-extrabold text-[#15803D]">
              <Gamepad2 className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'নতুন ডিজিটাল সার্ভিস · শুধুমাত্র UPI প্রিপেইড'
                  : 'Digital Counter · Instant UPI Prepaid'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#14532D] tracking-tight">
              {lang === 'bn'
                ? 'গেম টপ-আপ, গুগল প্লে রিডিম কোড ও মোবাইল রিচার্জ'
                : 'Game Top-Up, Google Play Codes & Mobile Recharge'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-xl">
              {lang === 'bn'
                ? 'BGMI UC · Free Fire Diamonds · Google Play রিডিম কোড · Jio/Airtel/Vi রিচার্জ। আলাদা ডেডিকেটেড পেজে UPI-তে পেমেন্ট করে দ্রুত টপ-আপ নিন।'
                : 'BGMI UC · Free Fire Diamonds · Google Play Redeem Codes · Prepaid Mobile Recharge. Dedicated digital desk with dynamic UPI QR and live order tracking.'}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="home-open-topup-btn"
                onClick={() => {
                  setPage('topup');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
              >
                <Gamepad2 className="w-4 h-4" />
                <span>{lang === 'bn' ? 'গেম টপ-আপ খুলুন →' : 'Open Game Top-Up →'}</span>
              </button>
              <span className="text-xs text-slate-500 font-medium">
                {lang === 'bn'
                  ? 'স্টোর মালিক দ্বারা দ্রুত যাচাই ও ডেলিভারি'
                  : 'Fast verification & delivery by Store Owner'}
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 min-h-[180px] sm:min-h-[200px] bg-slate-900">
            <img
              src={TOPUP_IMAGES.bannerHero}
              alt={lang === 'bn' ? 'গেম টপ-আপ ব্যানার' : 'Game Top-Up & Digital Vouchers Banner'}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 4C. Cyber Cafe & Online Document Apply Banner Card */}
      <section
        data-testid="home-documents-banner"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="rounded-2xl bg-white border border-emerald-200 p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-extrabold text-[#15803D]">
              <FileCheck2 className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'সাইবার ক্যাফে ও অনলাইন ডকুমেন্ট ডেস্ক · জাঠিগ্রাম'
                  : 'Cyber Cafe & Online Document Desk · Jathigram'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#14532D] tracking-tight">
              {lang === 'bn'
                ? 'অনলাইন ডকুমেন্ট আবেদন — প্যান, ভোটার, রেশন ও সার্টিফিকেট'
                : 'Online Document Apply — PAN, Voter, Ration & Certificates'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {lang === 'bn'
                ? 'PAN কার্ড · Voter ID · রেশন কার্ড · Caste/Income/Domicile সার্টিফিকেট · Aadhaar সার্ভিস · পাসপোর্ট ও স্কলারশিপ ফর্ম। ছবি আপলোড করুন, অনলাইনে ট্র্যাক করুন ও রসিদ ডাউনলোড করুন।'
                : 'PAN Card · Voter ID · Ration Card · Caste/Income/Domicile Certificate · Aadhaar Services · Passport & Scholarship forms. Upload documents online, track status live, and download slips.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              data-testid="home-open-documents-btn"
              onClick={() => {
                setPage('documents');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-3 text-sm font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap shrink-0"
            >
              <FileCheck2 className="w-4 h-4" />
              <span>
                {lang === 'bn' ? 'অনলাইনে আবেদন করুন →' : 'Apply Document Online →'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* 4D. Train Ticket Booking & Mini Banking Quick Cards */}
      <section
        data-testid="home-train-banking-cards"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 4-in-1 Travel & Ticket Booking Hub Card */}
          <div className="rounded-2xl bg-white border border-emerald-200 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#15803D]">
                <Train className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? 'ট্রাভেল ও টিকিট হাব · IRCTC • RedBus • ফ্লাইট • সিনেমা'
                    : 'Travel & Ticket Hub · IRCTC • Bus • Flight • Movie'}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#14532D]">
                {lang === 'bn'
                  ? 'টিকিট বুকিং (ট্রেন • বাস • ফ্লাইট • সিনেমা)'
                  : 'Ticket Booking (Train • Bus • Flight • Movie)'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {lang === 'bn'
                  ? 'ট্রেন (SL/3A/তৎকাল), এসি/ভলভো বাস, ওয়ান-ওয়ে/রাউন্ড-ট্রিপ ফ্লাইট এবং সিনেমার টিকিট এক জায়গা থেকেই বুক করুন। PNR ও ই-টিকিট ডাউনলোড করুন।'
                  : 'Book Train (SL/3A/Tatkal), AC/Volvo Bus, One-Way/Round-Trip Flights & Movie tickets in one place. Track PNR & download E-Tickets.'}
              </p>
            </div>
            <div>
              <button
                type="button"
                data-testid="home-open-train-btn"
                onClick={() => {
                  setPage('train-tickets');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
              >
                <Train className="w-4 h-4" />
                <span>
                  {lang === 'bn' ? 'টিকিট বুকিং হাব খুলুন →' : 'Open Ticket Booking Hub →'}
                </span>
              </button>
            </div>
          </div>

          {/* Mini Banking Card */}
          <div className="rounded-2xl bg-white border border-emerald-200 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#15803D]">
                <Landmark className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'bn'
                    ? 'মিনি ব্যাংকিং ও সিএসপি কাউন্টার · জাঠিগ্রাম'
                    : 'Mini Banking & CSP Counter · Jathigram'}
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#14532D]">
                {lang === 'bn'
                  ? 'টাকা তোলা ও জমা করা (Mini Banking)'
                  : 'Cash Withdrawal & Deposit (Mini Banking)'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {lang === 'bn'
                  ? 'AEPS ফিঙ্গারপ্রিন্ট, মাইক্রো-এটিএম, UPI-to-Cash এবং যেকোনো ব্যাংকে টাকা জমা / মানি ট্রান্সফার। ইনস্ট্যান্ট রসিদ ও হোয়াটসঅ্যাপ শেয়ার।'
                  : 'AEPS Fingerprint withdrawal, Micro-ATM, UPI-to-Cash, and Instant Cash Deposit / Money Transfer (DMT) with printed & PDF receipts.'}
              </p>
            </div>
            <div>
              <button
                type="button"
                data-testid="home-open-banking-btn"
                onClick={() => {
                  setPage('mini-banking');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap"
              >
                <Landmark className="w-4 h-4" />
                <span>
                  {lang === 'bn' ? 'মিনি ব্যাংকিং খুলুন →' : 'Open Mini Banking →'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Popular & Newly Added Products (Horizontal Carousel) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <HorizontalProductCarousel
          products={popularAndNewItems}
          lang={lang}
          testId="home-popular-carousel"
          ariaLabel={
            lang === 'bn' ? 'জনপ্রিয় ও নতুন পণ্যসমূহ' : 'Popular and Newly Added Products'
          }
          headerLeft={
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {lang === 'bn' ? 'জনপ্রিয় ও নতুন পণ্যসমূহ' : 'Popular & Newly Added Products'}
              </h2>
              {hasSampleItems && (
                <p className="text-xs text-slate-500 mt-1">{t(lang, 'sampleNotice')}</p>
              )}
            </div>
          }
          headerRight={
            <button
              type="button"
              onClick={handleBrowseAll}
              className="text-xs sm:text-sm font-bold text-[#15803D] hover:underline whitespace-nowrap shrink-0"
            >
              {t(lang, 'viewAllProducts')} →
            </button>
          }
        />
      </section>

      {/* 6. Store Location & Quick Contact Card */}
      <section
        data-testid="home-store-contact-card"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
      >
        <div className="rounded-2xl bg-white border border-emerald-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
              <span className={isOpen ? 'text-[#15803D]' : 'text-[#DC2626]'}>
                {isOpen ? t(lang, 'openNow') : t(lang, 'closedNow')}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-slate-600">
                <Clock className="w-3.5 h-3.5 text-[#15803D]" />
                <span>{lang === 'bn' ? STORE_INFO.hoursLabelBn : STORE_INFO.hoursLabelEn}</span>
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#14532D]">
              {lang === 'bn' ? 'আমাদের দোকান ও দ্রুত যোগাযোগ' : 'Our Store & Quick Contact'}
            </h2>

            <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
              {lang === 'bn'
                ? 'জাঠিগ্রামে প্রতিদিনের তাজা মুদিখানা, স্ন্যাকস ও গৃহস্থালি পণ্য। সরাসরি হোয়াটসঅ্যাপে অর্ডার করুন অথবা দোকানে যোগাযোগ করুন।'
                : 'Fresh daily groceries, staples, snacks, and household essentials in Jathigram. Order directly on WhatsApp or call our store anytime.'}
            </p>

            {/* Address, Timings & Delivery Promise Strip */}
            <div
              data-testid="home-delivery-promise-banner"
              className="rounded-xl bg-[#F0FDF4] border border-emerald-200 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-[#14532D]"
            >
              <Truck className="w-4 h-4 text-[#15803D] shrink-0" />
              <span>{deliveryPromise}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
              <div className="rounded-xl bg-[#F0FDF4] border border-emerald-100 p-3.5">
                <div className="font-bold text-[#14532D]">
                  {lang === 'bn' ? 'দোকানের ঠিকানা' : 'Store Address'}
                </div>
                <div className="text-slate-700 mt-0.5">
                  {lang === 'bn'
                    ? 'শাহজাহান মিনি সুপার স্টোর, জাঠিগ্রাম, পশ্চিমবঙ্গ, ভারত'
                    : 'SHAJAHAN MINI SUPER STORE, Jathigram, West Bengal, India'}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                <div className="font-bold text-slate-900">
                  {lang === 'bn' ? 'প্রতিদিনের সময়সূচী' : 'Daily Timings'}
                </div>
                <div className="text-slate-700 mt-0.5 font-mono">
                  {lang === 'bn' ? 'সকাল ০৭:০০ – রাত ১০:০০' : '07:00 AM – 10:00 PM'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {lang === 'bn'
                    ? 'সপ্তাহে ৭ দিন খোলা · ₹৫০০+ এ ফ্রি ডেলিভারি'
                    : 'Open 7 Days · Free Delivery ₹500+'}
                </div>
              </div>
            </div>

            {/* Action Buttons: Order on WhatsApp, Call, Directions */}
            <div className="flex flex-wrap gap-2.5 pt-2">
              <a
                href={`${STORE_INFO.whatsappBaseUrl}?text=${encodeURIComponent(
                  `Hello ${STORE_INFO.name}, I would like to place an order or ask about today's offers.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#14532D] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t(lang, 'whatsappOrder')}</span>
              </a>
              <a
                href={`tel:+91${STORE_INFO.phone}`}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:border-[#15803D] hover:text-[#14532D] transition-colors"
              >
                <Phone className="w-4 h-4 text-[#15803D]" />
                <span className="font-mono">{STORE_INFO.phone}</span>
              </a>
              <a
                href={STORE_INFO.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <Navigation className="w-4 h-4 text-[#15803D]" />
                <span>{t(lang, 'getDirections')}</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 min-h-[230px]">
            <ProductImage
              src={STORE_IMAGES.pickupBanner}
              alt="SHAJAHAN MINI SUPER STORE counter in Jathigram"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>
    </div>
  );
};
