import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Lang, Product } from '../../types/store';
import { ProductCard } from './ProductCard';

interface HorizontalProductCarouselProps {
  products: Product[];
  lang: Lang;
  testId: string;
  ariaLabel: string;
  showHeaderArrows?: boolean;
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
}

export const HorizontalProductCarousel: React.FC<HorizontalProductCarouselProps> = ({
  products,
  lang,
  testId,
  ariaLabel,
  showHeaderArrows = true,
  headerLeft,
  headerRight,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScrollLeft = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScrollLeft > 4 && el.scrollLeft < maxScrollLeft - 4);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = trackRef.current;
    if (!el) return undefined;

    const handleScroll = () => updateScrollState();
    el.addEventListener('scroll', handleScroll, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => updateScrollState());
      resizeObserver.observe(el);
    }
    window.addEventListener('resize', updateScrollState);

    return () => {
      el.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', updateScrollState);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [products.length, updateScrollState]);

  const scrollByStep = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(210, Math.round(el.clientWidth * 0.78));
    el.scrollBy({
      left: direction * step,
      behavior: 'smooth',
    });
  };

  const hasOverflow = canScrollLeft || canScrollRight;

  return (
    <div data-testid={testId} className="space-y-3.5">
      {(headerLeft || headerRight || (showHeaderArrows && hasOverflow)) && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-1">{headerLeft}</div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Compact Quick-Tap Mobile/Header Arrows when row scrolls */}
            {showHeaderArrows && hasOverflow && (
              <div className="inline-flex items-center gap-1.5 sm:hidden">
                <button
                  type="button"
                  data-testid={`${testId}-mobile-prev`}
                  onClick={() => scrollByStep(-1)}
                  disabled={!canScrollLeft}
                  aria-label={lang === 'bn' ? 'বামে স্ক্রল করুন' : 'Scroll left'}
                  className="w-8 h-8 rounded-full border border-slate-200 bg-white text-[#14532D] inline-flex items-center justify-center shadow-xs hover:border-[#15803D] hover:bg-[#F0FDF4] disabled:opacity-35 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid={`${testId}-mobile-next`}
                  onClick={() => scrollByStep(1)}
                  disabled={!canScrollRight}
                  aria-label={lang === 'bn' ? 'ডানে স্ক্রল করুন' : 'Scroll right'}
                  className="w-8 h-8 rounded-full border border-slate-200 bg-white text-[#14532D] inline-flex items-center justify-center shadow-xs hover:border-[#15803D] hover:bg-[#F0FDF4] disabled:opacity-35 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
            {headerRight}
          </div>
        </div>
      )}

      {/* Horizontal Carousel Wrapper with Circular Side Arrows */}
      <div className="relative group/carousel">
        {/* Left Circular Arrow Button (Desktop / Tablet side overlay) */}
        <button
          type="button"
          data-testid={`${testId}-prev`}
          onClick={() => scrollByStep(-1)}
          disabled={!canScrollLeft}
          aria-label={lang === 'bn' ? 'আগের পণ্য দেখুন' : 'Scroll products left'}
          className={`hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/95 border border-slate-200 text-[#14532D] shadow-md hover:bg-[#F0FDF4] hover:border-[#15803D] focus-visible:outline-2 focus-visible:outline-[#15803D] absolute -left-3.5 top-1/2 -translate-y-1/2 z-10 transition-all duration-150 ${
            canScrollLeft
              ? 'opacity-90 group-hover/carousel:opacity-100 hover:scale-105 cursor-pointer'
              : 'opacity-0 pointer-events-none'
          }`}
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        {/* Scrollable Track: 165px cards on mobile (2+ peek), 210px on desktop */}
        <div
          ref={trackRef}
          data-testid={`${testId}-track`}
          role="region"
          aria-label={ariaLabel}
          className="flex items-stretch gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar pb-1"
        >
          {products.map((product) => (
            <div
              key={product.id}
              data-testid={`${testId}-item-${product.id}`}
              className="w-[165px] sm:w-[210px] shrink-0 snap-start"
            >
              <ProductCard product={product} compact />
            </div>
          ))}
        </div>

        {/* Right Circular Arrow Button (Desktop / Tablet side overlay) */}
        <button
          type="button"
          data-testid={`${testId}-next`}
          onClick={() => scrollByStep(1)}
          disabled={!canScrollRight}
          aria-label={lang === 'bn' ? 'পরের পণ্য দেখুন' : 'Scroll products right'}
          className={`hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/95 border border-slate-200 text-[#14532D] shadow-md hover:bg-[#F0FDF4] hover:border-[#15803D] focus-visible:outline-2 focus-visible:outline-[#15803D] absolute -right-3.5 top-1/2 -translate-y-1/2 z-10 transition-all duration-150 ${
            canScrollRight
              ? 'opacity-90 group-hover/carousel:opacity-100 hover:scale-105 cursor-pointer'
              : 'opacity-0 pointer-events-none'
          }`}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
