import React, { useEffect, useState } from 'react';
import { MessageCircle, WifiOff } from 'lucide-react';
import { StoreProvider, useStore } from './context/StoreContext';
import { STORE_INFO } from './data/storeConfig';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { Header } from './components/storefront/Header';
import { SidebarDrawer } from './components/storefront/SidebarDrawer';
import { Footer } from './components/storefront/Footer';
import { CartDrawer } from './components/storefront/CartDrawer';
import { ProductDetailModal } from './components/storefront/ProductDetailModal';
import { CategoryFilterSelection, HomeView } from './components/storefront/HomeView';
import { ProductsView } from './components/storefront/ProductsView';
import { CheckoutView } from './components/storefront/CheckoutView';
import { ContactView } from './components/storefront/ContactView';
import { AccountView } from './components/storefront/AccountView';
import { TopUpView } from './components/storefront/TopUpView';
import { DocumentApplyView } from './components/storefront/DocumentApplyView';
import { TrainTicketView } from './components/storefront/TrainTicketView';
import { MiniBankingView } from './components/storefront/MiniBankingView';
import { UnifiedLoginView } from './components/portals/UnifiedLoginView';
import { PortalWorkspace } from './components/portals/PortalWorkspace';
import { NewOrderAlertBanner } from './components/shared/NewOrderAlertBanner';

const AppShell: React.FC = () => {
  const { page, isHydrated, isOnline, pendingSyncCount, toasts, lang } = useStore();
  const [categoryPreset, setCategoryPreset] = useState<CategoryFilterSelection>({
    category: 'All',
    search: '',
  });
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F0FDF4] text-slate-900">
      {mapsQuotaExceeded && (
        <div
          role="alert"
          data-testid="gmp-quota-banner"
          className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm no-print"
        >
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <Header />
      <SidebarDrawer />
      <NewOrderAlertBanner />

      {!isOnline && (
        <div
          role="status"
          className="bg-amber-600 text-white text-xs font-semibold px-4 py-2 flex items-center justify-center gap-2 no-print"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>
            {lang === 'bn'
              ? `অফলাইন মোড চালু — POS ও স্টোর ক্যাশ থেকে কাজ করছে (${pendingSyncCount} সিঙ্ক বাকি)`
              : `Offline Mode Active — POS & Catalog running from IndexedDB (${pendingSyncCount} pending sync)`}
          </span>
        </div>
      )}

      <main className="flex-1">
        {!isHydrated ? (
          <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-slate-500">
            Loading SHAJAHAN MINI SUPER STORE...
          </div>
        ) : (
          <>
            {(page === 'home' || page === 'offers') && (
              <HomeView onSelectCategory={setCategoryPreset} />
            )}
            {page === 'products' && (
              <ProductsView
                initialCategory={categoryPreset.category}
                initialSearch={categoryPreset.search}
              />
            )}
            {page === 'checkout' && <CheckoutView />}
            {page === 'contact' && <ContactView />}
            {page === 'topup' && <TopUpView />}
            {page === 'documents' && <DocumentApplyView />}
            {page === 'train-tickets' && <TrainTicketView />}
            {page === 'mini-banking' && <MiniBankingView />}
            {page === 'account' && <AccountView />}
            {page === 'login' && <UnifiedLoginView />}
            {page === 'portal' && <PortalWorkspace />}
          </>
        )}
      </main>

      <Footer />
      <CartDrawer />
      <ProductDetailModal />

      {/* Floating WhatsApp Quick-Chat Button (Storefront Pages) */}
      {page !== 'portal' && page !== 'login' && (
        <a
          href={`${STORE_INFO.whatsappBaseUrl}?text=${encodeURIComponent(
            `Hello ${STORE_INFO.name}, I would like to ask about today's offers.`
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="floating-whatsapp-btn"
          aria-label={
            lang === 'bn'
              ? 'হোয়াটসঅ্যাপে অফার সম্পর্কে জিজ্ঞাসা করুন'
              : 'Ask about offers on WhatsApp'
          }
          title={lang === 'bn' ? 'হোয়াটসঅ্যাপে চ্যাট করুন' : 'Chat on WhatsApp'}
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 inline-flex items-center gap-2 rounded-full bg-[#15803D] text-white shadow-lg border-2 border-white px-3.5 py-3 hover:bg-[#14532D] active:scale-95 transition no-print"
        >
          <MessageCircle className="w-5 h-5" />
          <span className="hidden sm:inline text-xs font-bold pr-0.5">
            {lang === 'bn' ? 'হোয়াটসঅ্যাপ' : 'WhatsApp'}
          </span>
        </a>
      )}

      {/* Lightweight Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-36 md:bottom-20 right-4 z-50 space-y-2 max-w-xs no-print"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg ${
                toast.tone === 'error'
                  ? 'bg-[#DC2626]'
                  : toast.tone === 'warning'
                    ? 'bg-[#EA580C]'
                    : 'bg-[#14532D]'
              }`}
            >
              {toast.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
