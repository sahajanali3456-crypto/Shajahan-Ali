import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  MessageCircle,
  Pause,
  Phone,
  Play,
  Tag,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { t } from '../../data/i18n';
import { STORE_INFO } from '../../data/storeConfig';
import { AdboardBanner } from '../../types/store';
import { getActiveAdboardBanners, getNextSlideIndex, isStoreOpenAt } from '../../utils/storeLogic';
import { ProductImage } from '../shared/ProductImage';
import { PWAInstallButton } from '../shared/PWAInstallButton';

interface HomeAdboardProps {
  onBrowseAllProducts: () => void;
  onScrollToOffers: () => void;
}

export const HomeAdboard: React.FC<HomeAdboardProps> = ({
  onBrowseAllProducts,
  onScrollToOffers,
}) => {
  const { lang, adboardBanners } = useStore();
  const { isOpen } = isStoreOpenAt();

  const activeBanners = getActiveAdboardBanners(adboardBanners);
  const totalSlides = activeBanners.length;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchDeltaX = useRef<number>(0);

  // Keep slide index within bounds when Owner adds/disables/deletes banners
  const safeIndex = totalSlides > 0 ? Math.min(currentIndex, totalSlides - 1) : 0;

  useEffect(() => {
    if (currentIndex !== safeIndex) {
      setCurrentIndex(safeIndex);
    }
  }, [currentIndex, safeIndex]);

  // Respect prefers-reduced-motion and pause on hover/manual pause
  useEffect(() => {
    if (totalSlides <= 1 || isPaused || isHovered) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => getNextSlideIndex(prev, totalSlides, 1));
    }, 5500);

    return () => window.clearInterval(timer);
  }, [isHovered, isPaused, totalSlides]);

  const goStep = useCallback(
    (delta: number) => {
      setCurrentIndex((prev) => getNextSlideIndex(prev, totalSlides, delta));
    },
    [totalSlides]
  );

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    touchDeltaX.current = 0;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    touchDeltaX.current = (e.touches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null || totalSlides <= 1) return;
    if (touchDeltaX.current <= -45) {
      goStep(1);
    } else if (touchDeltaX.current >= 45) {
      goStep(-1);
    }
    touchStartX.current = null;
    touchDeltaX.current = 0;
  };

  const handleBannerAction = (banner: AdboardBanner) => {
    switch (banner.actionType) {
      case 'offers':
        onScrollToOffers();
        break;
      case 'products':
        onBrowseAllProducts();
        break;
      case 'whatsapp': {
        const msg = `Hello ${STORE_INFO.name}, I saw "${banner.titleEn}" on your store adboard and would like to order.`;
        window.location.href = `${STORE_INFO.whatsappBaseUrl}?text=${encodeURIComponent(msg)}`;
        break;
      }
    }
  };

  const getDefaultCtaLabel = (banner: AdboardBanner) => {
    if (lang === 'bn' && banner.ctaLabelBn) return banner.ctaLabelBn;
    if (lang === 'en' && banner.ctaLabelEn) return banner.ctaLabelEn;
    switch (banner.actionType) {
      case 'offers':
        return lang === 'bn' ? 'আজকের অফার দেখুন' : "View Today's Offers";
      case 'products':
        return lang === 'bn' ? 'সব পণ্য দেখুন' : 'Browse All Products';
      case 'whatsapp':
        return lang === 'bn' ? 'হোয়াটসঅ্যাপে অর্ডার করুন' : 'Order on WhatsApp';
    }
  };

  const activeBanner = activeBanners[safeIndex] || null;

  return (
    <section
      aria-label={lang === 'bn' ? 'স্টোর অ্যাডবোর্ড ও ঘোষণা' : 'Store Digital Adboard & Announcements'}
      data-testid="home-adboard-section"
      className="bg-white border-b border-emerald-100 -mt-12"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-4">
        {/* Compact Store Identity & Hours Context Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-extrabold tracking-tight text-[#14532D]">
              {lang === 'bn'
                ? 'শাহজাহান মিনি সুপার স্টোর — জাঠিগ্রাম'
                : 'SHAJAHAN MINI SUPER STORE — Jathigram'}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className={isOpen ? 'text-[#15803D] font-bold' : 'text-[#DC2626] font-bold'}>
              {isOpen ? t(lang, 'openNow') : t(lang, 'closedNow')}
            </span>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline">
              {lang === 'bn' ? STORE_INFO.hoursLabelBn : STORE_INFO.hoursLabelEn}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <a
              href={`tel:+91${STORE_INFO.phone}`}
              className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-[#15803D] transition-colors"
            >
              <Phone className="w-3.5 h-3.5 text-[#15803D]" />
              <span className="font-mono tabular-nums">{STORE_INFO.phone}</span>
            </a>
            <PWAInstallButton lang={lang} />
          </div>
        </div>

        {/* Digital Store Adboard Carousel */}
        {activeBanner ? (
          <div
            data-testid="adboard-carousel"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="relative rounded-2xl overflow-hidden border border-emerald-200/80 bg-[#0F2F1E] shadow-sm select-none"
          >
            {/* Active Slide Frame */}
            <div className="relative min-h-[290px] sm:min-h-[340px] lg:min-h-[380px] grid grid-cols-1 lg:grid-cols-12 items-stretch">
              {/* Background Poster Image (Full Bleed with Measured Scrim) */}
              <div className="absolute inset-0">
                <ProductImage
                  key={activeBanner.id}
                  src={activeBanner.imageUrl}
                  alt={lang === 'bn' ? activeBanner.titleBn : activeBanner.titleEn}
                  className="w-full h-full object-cover transition-opacity duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#072214]/92 via-[#0B2E1B]/80 to-[#072214]/35 sm:to-[#072214]/25" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#072214]/85 via-transparent to-transparent lg:hidden" />
              </div>

              {/* Slide Content */}
              <div className="relative z-10 lg:col-span-8 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-5 text-white">
                <div className="space-y-3.5 max-w-2xl">
                  {/* Promotional Badge */}
                  {(activeBanner.badgeBn || activeBanner.badgeEn) && (
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#EA580C] px-3 py-1 text-xs font-extrabold tracking-wide text-white shadow-sm">
                      <Flame className="w-3.5 h-3.5 shrink-0" />
                      <span data-testid="adboard-active-badge">
                        {lang === 'bn' ? activeBanner.badgeBn : activeBanner.badgeEn}
                      </span>
                    </div>
                  )}

                  {/* Banner Headline */}
                  <h1
                    data-testid="adboard-active-title"
                    className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-[1.16] text-white"
                    style={{ textWrap: 'balance' }}
                  >
                    {lang === 'bn' ? activeBanner.titleBn : activeBanner.titleEn}
                  </h1>

                  {/* Banner Subtitle */}
                  {(activeBanner.subtitleBn || activeBanner.subtitleEn) && (
                    <p
                      data-testid="adboard-active-subtitle"
                      className="text-sm sm:text-base text-emerald-50/90 leading-relaxed max-w-xl"
                    >
                      {lang === 'bn' ? activeBanner.subtitleBn : activeBanner.subtitleEn}
                    </p>
                  )}
                </div>

                {/* Primary Slide CTA + Quick Store Actions */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleBannerAction(activeBanner)}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-[#14532D] hover:bg-emerald-50 transition-colors whitespace-nowrap min-h-[44px] shadow-sm"
                  >
                    <span>{getDefaultCtaLabel(activeBanner)}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {activeBanner.actionType !== 'products' && (
                    <button
                      type="button"
                      onClick={onBrowseAllProducts}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/35 bg-white/10 backdrop-blur-xs px-4 py-3 text-xs sm:text-sm font-bold text-white hover:bg-white/20 transition-colors whitespace-nowrap min-h-[44px]"
                    >
                      <span>{lang === 'bn' ? 'সব পণ্য' : 'All Products'}</span>
                    </button>
                  )}

                  {activeBanner.actionType !== 'offers' && (
                    <button
                      type="button"
                      onClick={onScrollToOffers}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/35 bg-white/10 backdrop-blur-xs px-4 py-3 text-xs sm:text-sm font-bold text-white hover:bg-white/20 transition-colors whitespace-nowrap min-h-[44px]"
                    >
                      <Tag className="w-3.5 h-3.5 text-amber-300" />
                      <span>{lang === 'bn' ? 'আজকের অফার দেখুন' : "View Today's Offers"}</span>
                    </button>
                  )}

                  {activeBanner.actionType !== 'whatsapp' && (
                    <a
                      href={`${STORE_INFO.whatsappBaseUrl}?text=${encodeURIComponent(
                        `Hello ${STORE_INFO.name}, I would like to place a grocery order.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/35 bg-white/10 backdrop-blur-xs px-4 py-3 text-xs sm:text-sm font-bold text-white hover:bg-white/20 transition-colors whitespace-nowrap min-h-[44px]"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-emerald-300" />
                      <span>{lang === 'bn' ? 'হোয়াটসঅ্যাপে অর্ডার' : 'Order on WhatsApp'}</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Right Column: Slide Controls & Counter (Desktop Bottom-Right / Mobile Bottom Bar) */}
              {totalSlides > 1 && (
                <div className="relative z-10 lg:col-span-4 px-6 pb-5 lg:p-8 flex items-end justify-between lg:justify-end gap-3">
                  {/* Slide Dots */}
                  <div
                    className="flex items-center gap-1.5"
                    role="tablist"
                    aria-label={lang === 'bn' ? 'অ্যাডবোর্ড স্লাইডসমূহ' : 'Adboard slides'}
                  >
                    {activeBanners.map((b, idx) => {
                      const selected = idx === safeIndex;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          aria-label={
                            lang === 'bn'
                              ? `ব্যানার ${idx + 1}: ${b.titleBn}`
                              : `Banner ${idx + 1}: ${b.titleEn}`
                          }
                          onClick={() => setCurrentIndex(idx)}
                          className={`h-2.5 rounded-full transition-all ${
                            selected
                              ? 'w-7 bg-white'
                              : 'w-2.5 bg-white/45 hover:bg-white/75'
                          }`}
                        />
                      );
                    })}
                  </div>

                  {/* Prev / Pause / Next Controls */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      data-testid="adboard-slide-counter"
                      className="text-xs font-mono tabular-nums font-bold text-emerald-100/90 mr-1"
                    >
                      {safeIndex + 1}/{totalSlides}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsPaused((p) => !p)}
                      aria-label={
                        isPaused
                          ? lang === 'bn'
                            ? 'অটো-স্লাইড চালু করুন'
                            : 'Resume auto-slide'
                          : lang === 'bn'
                            ? 'অটো-স্লাইড বিরতি দিন'
                            : 'Pause auto-slide'
                      }
                      className="w-9 h-9 rounded-lg bg-black/35 border border-white/25 text-white hover:bg-black/55 inline-flex items-center justify-center transition-colors"
                    >
                      {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => goStep(-1)}
                      data-testid="adboard-prev-btn"
                      aria-label={lang === 'bn' ? 'আগের ব্যানার' : 'Previous banner'}
                      className="w-9 h-9 rounded-lg bg-black/35 border border-white/25 text-white hover:bg-black/55 inline-flex items-center justify-center transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => goStep(1)}
                      data-testid="adboard-next-btn"
                      aria-label={lang === 'bn' ? 'পরের ব্যানার' : 'Next banner'}
                      className="w-9 h-9 rounded-lg bg-black/35 border border-white/25 text-white hover:bg-black/55 inline-flex items-center justify-center transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Clean Compact Welcome Card when all Adboard banners are turned off by Owner */
          <div className="rounded-2xl bg-[#F0FDF4] border border-emerald-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#14532D]">
                {t(lang, 'heroTitle')}
              </h1>
              <p className="text-sm text-slate-600">{t(lang, 'heroSub')}</p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onScrollToOffers}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#14532D]"
              >
                <Tag className="w-4 h-4" />
                <span>{lang === 'bn' ? 'আজকের অফার' : "Today's Offers"}</span>
              </button>
              <button
                type="button"
                onClick={onBrowseAllProducts}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-sm font-bold text-[#14532D] hover:bg-emerald-50"
              >
                <span>{lang === 'bn' ? 'সব পণ্য দেখুন' : 'Browse Products'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Quick Announcement Pills Strip (Only shows when multiple banners exist for fast 1-tap switching) */}
        {totalSlides > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {activeBanners.map((banner, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={banner.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-[#14532D] text-white border-[#14532D]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300 hover:text-[#14532D]'
                  }`}
                >
                  <span className="font-mono tabular-nums opacity-75">0{idx + 1}</span>
                  <span>{lang === 'bn' ? banner.badgeBn || banner.titleBn : banner.badgeEn || banner.titleEn}</span>
                </button>
              );
            })}
            <a
              href={`${STORE_INFO.whatsappBaseUrl}?text=${encodeURIComponent(
                `Hello ${STORE_INFO.name}, I want to check today's offers and place an order.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto hidden md:inline-flex items-center gap-1.5 text-xs font-bold text-[#15803D] hover:underline whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{t(lang, 'whatsappOrder')}</span>
            </a>
          </div>
        )}
      </div>
    </section>
  );
};
