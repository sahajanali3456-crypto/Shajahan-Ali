import React from 'react';
import {
  Home,
  LayoutGrid,
  Menu,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { t } from '../../data/i18n';
import { StorefrontPage } from '../../types/store';
import { StoreLogo } from '../shared/StoreLogo';

export const Header: React.FC = () => {
  const { lang, setLang, page, setPage, cartCount, cartOpen, setCartOpen, setDrawerOpen } = useStore();

  const desktopNav: { id: StorefrontPage; label: string }[] = [
    { id: 'home', label: t(lang, 'navHome') },
    { id: 'products', label: t(lang, 'navProducts') },
    { id: 'account', label: t(lang, 'navProfile') },
  ];

  const goHome = () => {
    setPage('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <header className="sticky top-0 z-40 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-emerald-100 no-print">
        <div className="max-w-7xl mx-auto h-full px-2.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
          {/* Zone 1: Top-Left ☰ Hamburger Menu Icon + Brand Wordmark */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              data-testid="hamburger-menu-btn"
              aria-label={lang === 'bn' ? 'মেনু খুলুন' : 'Open menu'}
              className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-emerald-200 bg-[#F0FDF4] text-[#14532D] hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-[#15803D] transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={goHome}
              className="inline-flex items-center text-left focus-visible:outline-2 focus-visible:outline-[#15803D] rounded-lg min-w-0 shrink"
              aria-label="SHAJAHAN MINI SUPER STORE Home"
            >
              <StoreLogo size="sm" showText />
            </button>
          </div>

          {/* Zone 2: Clean Customer-Facing Single-Line Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-slate-600 shrink-0"
          >
            {desktopNav.map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`desktop-nav-${item.id}`}
                  onClick={() => {
                    if (item.id === 'home') {
                      goHome();
                    } else {
                      setPage(item.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#15803D] text-[#15803D] font-semibold'
                      : 'border-transparent hover:text-[#14532D]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language Toggle + Primary Cart Action */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <div
              className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5"
              role="group"
              aria-label="Language switcher"
            >
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  lang === 'bn'
                    ? 'bg-[#15803D] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  lang === 'en'
                    ? 'bg-[#15803D] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`${t(lang, 'cart')} (${cartCount})`}
              className="inline-flex items-center gap-1 sm:gap-2 rounded-lg bg-[#15803D] px-2 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#14532D] transition-colors whitespace-nowrap shrink-0 min-h-[36px] sm:min-h-[40px]"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">{t(lang, 'cart')}</span>
              <span className="font-mono tabular-nums">({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Thumb-Friendly Customer Bottom Tab Bar (Home, Products, Profile, Cart) */}
      <nav
        aria-label="Mobile Navigation"
        data-testid="mobile-bottom-nav"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-emerald-100 pb-safe no-print"
      >
        <div className="grid grid-cols-4 h-14">
          <button
            type="button"
            data-testid="mobile-nav-home"
            onClick={goHome}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
              !cartOpen && page === 'home' ? 'text-[#15803D] font-semibold' : 'text-slate-500'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[11px] leading-none whitespace-nowrap">{t(lang, 'navHome')}</span>
          </button>

          <button
            type="button"
            data-testid="mobile-nav-products"
            onClick={() => {
              setPage('products');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
              !cartOpen && page === 'products' ? 'text-[#15803D] font-semibold' : 'text-slate-500'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="text-[11px] leading-none whitespace-nowrap">
              {t(lang, 'navProducts')}
            </span>
          </button>

          <button
            type="button"
            data-testid="mobile-nav-profile"
            onClick={() => {
              setPage('account');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
              !cartOpen && page === 'account' ? 'text-[#15803D] font-semibold' : 'text-slate-500'
            }`}
          >
            <User className="w-5 h-5" />
            <span className="text-[11px] leading-none whitespace-nowrap">
              {t(lang, 'navProfile')}
            </span>
          </button>

          <button
            type="button"
            data-testid="mobile-nav-cart"
            onClick={() => setCartOpen(true)}
            aria-label={`${t(lang, 'cart')} (${cartCount})`}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
              cartOpen ? 'text-[#15803D] font-semibold' : 'text-slate-500'
            }`}
          >
            <span className="relative inline-flex">
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#15803D] text-white text-[9px] font-mono font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </span>
            <span className="text-[11px] leading-none whitespace-nowrap">
              {t(lang, 'cart')}
              {cartCount > 0 ? ` (${cartCount})` : ''}
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};

