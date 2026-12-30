import { MessageCircle } from 'lucide-react';
import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { whatsappUrl } from '../../lib/config';
import { AuthModal } from '../auth/AuthModal';
import { Footer } from './Footer';
import { Header } from './Header';
import { ServerWakingBanner } from './ServerWakingBanner';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-cream-50 text-plum-950">
      <ScrollToTop />
      <ServerWakingBanner />
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />

      <a
        href={whatsappUrl('Hello Brundavan Fashions! I would like to know more about your sarees.')}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        className="fixed right-4 bottom-4 z-30 flex h-13 w-13 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-emerald-900/25 transition hover:scale-105 sm:right-6 sm:bottom-6"
      >
        <MessageCircle className="h-6 w-6" aria-hidden="true" />
      </a>

      <AuthModal />
    </div>
  );
}
