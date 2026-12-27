import { useEffect, useState } from 'react';
import { CheckCircle2, Lock, X } from 'lucide-react';
import { BLOUSE_OPTIONS, INITIAL_PRODUCTS } from './data/catalog';
import type { CartItem, CategoryName, Product } from './types';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { CategoryStrip } from './components/CategoryStrip';
import { TrustBar } from './components/TrustBar';
import { ProductCatalog } from './components/ProductCatalog';
import { FoundersSection } from './components/FoundersSection';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { BookingModal } from './components/BookingModal';
import { AdminModal } from './components/AdminModal';
import { Footer } from './components/Footer';
import { MobileBottomBar } from './components/MobileBottomBar';

const STORAGE_KEY = 'brundavan_products_v1';
const ADMIN_SESSION_KEY = 'brundavan_admin_auth';
const ADMIN_PASSCODE = '9985';

export function App() {
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_PRODUCTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    } catch {
      // ignore storage errors
    }
  }, [products]);

  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [activeCategory, setActiveCategory] = useState<CategoryName>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [bookingItems, setBookingItems] = useState<CartItem[] | null>(null);
  const [bookingFromCart, setBookingFromCart] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState('');
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminEditProduct, setAdminEditProduct] = useState<Product | null>(null);

  // Allow opening Admin login prompt via ?admin=true or #admin
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === 'true' || window.location.hash === '#admin') {
      if (isAdmin) {
        setAdminOpen(true);
      } else {
        setShowAccountModal(true);
      }
    }
  }, [isAdmin]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2500);
  };

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passcodeInput.trim() === ADMIN_PASSCODE) {
      setIsAdmin(true);
      try {
        sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
      } catch {
        // ignore
      }
      setPasscodeInput('');
      setPasscodeError('');
      setShowAccountModal(false);
      setAdminOpen(true);
      showToast('Admin Mode enabled');
    } else {
      setPasscodeError('Incorrect passcode. Please try again.');
    }
  };

  const handleLogoutAdmin = () => {
    setIsAdmin(false);
    setAdminOpen(false);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // ignore
    }
    showToast('Switched to Customer View');
  };

  const handleSaveProduct = (product: Product) => {
    if (!isAdmin) return;
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      if (exists) {
        return prev.map((p) => (p.id === product.id ? product : p));
      }
      return [product, ...prev];
    });
    showToast(`Saved "${product.description}" (${product.skc})`);
  };

  const handleDeleteProduct = (id: string) => {
    if (!isAdmin) return;
    setProducts((prev) => prev.filter((p) => p.id !== id));
    setCart((prev) => prev.filter((c) => c.product.id !== id));
    showToast('Product removed');
  };

  const handleOpenAdmin = (editProduct?: Product) => {
    if (!isAdmin) return;
    setAdminEditProduct(editProduct ?? null);
    setAdminOpen(true);
  };

  const handleAddToCart = (
    product: Product,
    option: string = BLOUSE_OPTIONS[0],
    qty: number = 1
  ) => {
    setCart((prev) => {
      const existing = prev.find(
        (item) => item.product.id === product.id && item.option === option
      );
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id && item.option === option
            ? { ...item, quantity: item.quantity + qty }
            : item
        );
      }
      return [...prev, { product, quantity: qty, option }];
    });
    showToast(`Added "${product.description}" to bag`);
  };

  const handleUpdateQty = (productId: string, option: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId && item.option === option
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string, option: string) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.product.id === productId && item.option === option)
      )
    );
  };

  const handleProceedToBookingFromCart = () => {
    setIsCartOpen(false);
    setBookingFromCart(true);
    setBookingItems(cart);
  };

  const handleBookNowSingle = (
    product: Product,
    option: string = BLOUSE_OPTIONS[0],
    qty: number = 1
  ) => {
    setBookingFromCart(false);
    setBookingItems([{ product, quantity: qty, option }]);
  };

  const handleBookingSuccess = () => {
    if (bookingFromCart) {
      setCart([]);
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-[#FDF8F0] text-[#2A0D35]">
      <Header
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        cartCount={cartCount}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenAccount={() => setShowAccountModal(true)}
        isAdmin={isAdmin}
        onOpenAdmin={() => handleOpenAdmin()}
        onLogoutAdmin={handleLogoutAdmin}
      />

      <main>
        <HeroSection
          onShopNow={() =>
            document
              .getElementById('catalog')
              ?.scrollIntoView({ behavior: 'smooth' })
          }
        />

        <CategoryStrip
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
        />

        <TrustBar />

        <ProductCatalog
          products={products}
          activeCategory={activeCategory}
          onSelectCategory={setActiveCategory}
          searchQuery={searchQuery}
          cart={cart}
          onAddToCart={handleAddToCart}
          onUpdateQty={handleUpdateQty}
          onQuickView={(product) => setQuickViewProduct(product)}
          onBookNow={(product) => handleBookNowSingle(product)}
          isAdmin={isAdmin}
          onOpenAdmin={handleOpenAdmin}
        />

        <FoundersSection />
      </main>

      <Footer />

      <MobileBottomBar
        cartCount={cartCount}
        onOpenCart={() => setIsCartOpen(true)}
        onScrollHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onScrollCatalog={() =>
          document
            .getElementById('catalog')
            ?.scrollIntoView({ behavior: 'smooth' })
        }
      />

      <ProductModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={handleAddToCart}
        onBookNow={handleBookNowSingle}
      />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onProceedToBooking={handleProceedToBookingFromCart}
      />

      <BookingModal
        isOpen={bookingItems !== null}
        onClose={() => setBookingItems(null)}
        items={bookingItems ?? []}
        onBookingSuccess={handleBookingSuccess}
      />

      {isAdmin && (
        <AdminModal
          key={adminEditProduct?.id ?? (adminOpen ? 'new' : 'closed')}
          isOpen={adminOpen}
          onClose={() => {
            setAdminOpen(false);
            setAdminEditProduct(null);
          }}
          products={products}
          onSaveProduct={handleSaveProduct}
          onDeleteProduct={handleDeleteProduct}
          initialEditProduct={adminEditProduct}
        />
      )}

      {/* Account / Admin Login Modal */}
      {showAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => {
                setShowAccountModal(false);
                setPasscodeError('');
              }}
              className="absolute top-4 right-4 rounded-full p-1 text-[#7D5A88] hover:bg-[#F7EEF9]"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F7EEF9] text-[#4A0E5C]">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="font-display mt-3 text-xl font-bold text-[#4A0E5C]">
                {isAdmin ? 'Admin Session Active' : 'Store Account'}
              </h3>
              <p className="mt-1 text-xs text-[#7D5A88]">
                {isAdmin
                  ? 'You are signed in as Admin and can add or edit products.'
                  : 'Customers can browse & book directly. Store Admin? Sign in below.'}
              </p>
            </div>

            {isAdmin ? (
              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAccountModal(false);
                    setAdminOpen(true);
                  }}
                  className="w-full rounded-full bg-[#4A0E5C] py-2.5 text-xs font-bold text-white"
                >
                  Open Product Manager
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleLogoutAdmin();
                    setShowAccountModal(false);
                  }}
                  className="w-full rounded-full border border-[#DFC9E6] py-2.5 text-xs font-bold text-[#C2185B]"
                >
                  Exit Admin Mode
                </button>
              </div>
            ) : (
              <form onSubmit={handleAdminLogin} className="mt-5 space-y-3">
                {passcodeError && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
                    {passcodeError}
                  </p>
                )}
                <div>
                  <label className="text-xs font-bold text-[#4A0E5C]">
                    Admin Passcode
                  </label>
                  <input
                    type="password"
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="Enter admin passcode"
                    className="mt-1 w-full rounded-xl border border-[#DFC9E6] px-3.5 py-2.5 text-sm focus:border-[#6B1D82] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-full bg-gradient-to-r from-[#C2185B] to-[#6B1D82] py-2.5 text-xs font-bold text-white shadow"
                >
                  Sign In as Admin
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="fixed right-4 bottom-20 z-50 flex items-center gap-2 rounded-full bg-[#4A0E5C] px-4 py-2.5 text-xs font-semibold text-white shadow-lg ring-1 ring-[#F3C64F]/40 md:bottom-6">
          <CheckCircle2 className="h-4 w-4 text-[#F3C64F]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default App;
