import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Gift,
  Home,
  LogOut,
  MapPin,
  Menu,
  PackagePlus,
  Phone,
  Search,
  ShoppingCart,
  Truck,
  User,
  X,
} from 'lucide-react';
import type { CategoryName } from '../types';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  activeCategory: CategoryName;
  onSelectCategory: (cat: CategoryName) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenAccount: () => void;
  isAdmin: boolean;
  onOpenAdmin: () => void;
  onLogoutAdmin: () => void;
}

const NAV_ITEMS: {
  label: string;
  category?: CategoryName;
  href?: string;
  hasDropdown?: boolean;
}[] = [
  { label: 'Home', category: 'All' },
  { label: 'Sarees', category: 'Sarees', hasDropdown: true },
  { label: 'Maggam Works', category: 'Maggam Works', hasDropdown: true },
  { label: 'Computer Works', category: 'Computer Works', hasDropdown: true },
  { label: 'Blouse Designs', category: 'Blouse Designs', hasDropdown: true },
  { label: 'Lehengas', category: 'Lehengas', hasDropdown: true },
  { label: 'Dress Materials', category: 'Dress Materials', hasDropdown: true },
  { label: 'Offers', category: 'Offers' },
  { label: 'About Us', href: '#about' },
  { label: 'Contact Us', href: '#contact' },
];

export function Header({
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  cartCount,
  onOpenCart,
  onOpenAccount,
  isAdmin,
  onOpenAdmin,
  onLogoutAdmin,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const handleNavClick = (item: (typeof NAV_ITEMS)[number]) => {
    setMobileMenuOpen(false);
    if (item.category) {
      onSelectCategory(item.category);
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
    } else if (item.href) {
      document.querySelector(item.href)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white shadow-sm">
      {/* Top Announcement Bar */}
      <div className="bg-[#4A0E5C] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-1.5 text-xs sm:px-6">
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-1.5 lg:flex">
              <span className="text-white/90">Follow Us :</span>
              <a
                href="https://instagram.com/brundavanfashions_wgl"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram brundavanfashions_wgl"
                className="flex h-5 w-5 items-center justify-center rounded bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-[10px] font-bold"
              >
                IG
              </a>
              <a
                href="https://www.youtube.com/@brundavanfashions1_wgl"
                target="_blank"
                rel="noreferrer"
                aria-label="YouTube brundavanfashions1_wgl"
                className="flex h-5 w-5 items-center justify-center rounded bg-[#FF0000] text-[10px] font-bold"
              >
                YT
              </a>
              <a
                href="https://wa.me/919985109111"
                target="_blank"
                rel="noreferrer"
                aria-label="WhatsApp"
                className="flex h-5 w-5 items-center justify-center rounded bg-[#25D366] text-[10px] font-bold"
              >
                WA
              </a>
            </div>

            <span className="hidden text-white/30 lg:inline">|</span>

            <a
              href="tel:+919985109111"
              className="flex items-center gap-1.5 font-semibold text-[#F3C64F] hover:text-white"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>+91 9985109111</span>
            </a>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 md:flex">
              <Truck className="h-3.5 w-3.5 text-[#F3C64F]" />
              Free Shipping Across India
            </span>
            <span className="hidden text-white/30 md:inline">|</span>
            <span className="hidden items-center gap-1.5 sm:flex">
              <Gift className="h-3.5 w-3.5 text-[#F3C64F]" />
              New Store Visiting Free Gift
            </span>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('All');
                document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#C2185B] to-[#8E24AA] px-3 py-0.5 text-[11px] font-semibold text-white shadow-sm transition hover:brightness-110"
            >
              Shop Now <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Brand Header */}
      <div className="border-b border-[#EFE3D0] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6D6EB] text-[#4A0E5C] lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="shrink-0"
          >
            <BrandLogo />
          </a>

          {/* Store Locations (Desktop) */}
          <div className="hidden items-center gap-4 xl:flex">
            <div className="flex items-center gap-1.5 px-2 py-1">
              <MapPin className="h-5 w-5 text-[#C2185B]" />
              <div className="leading-tight">
                <p className="text-[11px] font-medium text-[#7D5A88]">Chowrastha</p>
                <p className="text-xs font-extrabold tracking-wide text-[#4A0E5C]">
                  WARANGAL
                </p>
              </div>
            </div>
            <div className="h-7 w-[1px] bg-[#E6D6EB]" />
            <div className="flex items-center gap-1.5 px-2 py-1">
              <MapPin className="h-5 w-5 text-[#C2185B]" />
              <div className="leading-tight">
                <p className="text-[11px] font-medium text-[#7D5A88]">Chowrastha</p>
                <p className="text-xs font-extrabold tracking-wide text-[#4A0E5C]">
                  HANAMKONDA
                </p>
              </div>
            </div>
          </div>

          {/* Search Bar (Desktop) */}
          <div className="relative hidden max-w-[210px] flex-1 md:block">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7D5A88]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search SKC or Saree..."
              className="w-full rounded-full border border-[#DFC9E6] bg-[#FDF9FF] py-1.5 pr-3 pl-9 text-xs text-[#2A0D35] placeholder:text-[#8E6F99] focus:border-[#6B1D82] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Action Icons */}
          <div className="flex items-center gap-1 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#4A0E5C] hover:bg-[#F7EEF9] md:hidden"
              aria-label="Search"
            >
              <Search className="h-5 w-5" />
            </button>

            {/* Admin Controls — ONLY visible when logged in as Admin */}
            {isAdmin && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="flex items-center gap-1.5 rounded-full bg-[#4A0E5C] px-3 py-1.5 text-xs font-bold text-[#F3C64F] shadow-sm transition hover:bg-[#6B1D82]"
                >
                  <PackagePlus className="h-4 w-4" />
                  <span className="hidden sm:inline">Manage Products</span>
                </button>
                <button
                  type="button"
                  onClick={onLogoutAdmin}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DFC9E6] text-[#7D5A88] hover:bg-red-50 hover:text-red-600"
                  title="Exit Admin Mode"
                  aria-label="Exit Admin Mode"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenAccount}
              className="hidden flex-col items-center rounded-lg px-2 py-1 text-[#4A0E5C] transition hover:bg-[#F7EEF9] sm:flex"
            >
              <User className="h-5 w-5" />
              <span className="text-[11px] font-medium">Account</span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              className="relative flex flex-col items-center rounded-lg px-2 py-1 text-[#4A0E5C] transition hover:bg-[#F7EEF9]"
              aria-label="Open shopping cart"
            >
              <div className="relative">
                <ShoppingCart className="h-5 w-5" />
                <span className="absolute -top-2 -right-2.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D32F2F] px-1 text-[10px] font-bold text-white shadow">
                  {cartCount}
                </span>
              </div>
              <span className="hidden text-[11px] font-medium sm:block">Cart</span>
            </button>
          </div>
        </div>

        {/* Mobile Expandable Search */}
        {mobileSearchOpen && (
          <div className="border-t border-[#EFE3D0] bg-[#FDF8F0] px-3 py-2 md:hidden">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7D5A88]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search SKC, saree, or color..."
                className="w-full rounded-full border border-[#DFC9E6] bg-white py-2 pr-9 pl-9 text-sm text-[#2A0D35] focus:border-[#6B1D82] focus:outline-none"
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-[#7D5A88]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Purple Navigation Bar */}
      <nav
        className="hidden bg-gradient-to-r from-[#4A0E5C] via-[#5B106E] to-[#4A0E5C] text-white lg:block"
        aria-label="Main navigation"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-1 px-4 py-1.5">
          {NAV_ITEMS.map((item) => {
            const isActive = item.category && activeCategory === item.category;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold tracking-wide transition ${
                  isActive
                    ? 'bg-gradient-to-r from-[#E91E63] to-[#C2185B] text-white shadow-sm'
                    : 'text-white/95 hover:bg-white/15 hover:text-white'
                }`}
              >
                {item.label === 'Home' && <Home className="h-3.5 w-3.5" />}
                <span>{item.label}</span>
                {item.hasDropdown && <ChevronDown className="h-3 w-3 opacity-80" />}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EFE3D0] bg-[#4A0E5C] px-4 py-3 text-white">
              <div>
                <p className="font-display text-lg font-bold">Brundavan Fashions</p>
                <p className="text-[11px] text-[#F3C64F]">Ladies Emporium</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 hover:bg-white/10"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              <div className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const isActive = item.category && activeCategory === item.category;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleNavClick(item)}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                        isActive
                          ? 'bg-[#C2185B] text-white'
                          : 'text-[#4A0E5C] hover:bg-[#F7EEF9]'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ArrowRight className="h-4 w-4 opacity-60" />
                    </button>
                  );
                })}
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAdmin();
                  }}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#4A0E5C] px-4 py-2.5 text-xs font-bold text-white"
                >
                  <PackagePlus className="h-4 w-4 text-[#F3C64F]" />
                  Admin: Manage Products
                </button>
              )}

              <div className="mt-4 rounded-xl bg-[#FDF8F0] p-3.5 ring-1 ring-[#EFE3D0]">
                <p className="text-xs font-bold tracking-wide text-[#4A0E5C] uppercase">
                  Our Showrooms
                </p>
                <div className="mt-2 space-y-2 text-xs text-[#5E4266]">
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C2185B]" />
                    <span>Chowrastha, Warangal</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C2185B]" />
                    <span>Chowrastha, Hanamkonda</span>
                  </div>
                  <div className="flex items-center gap-2 pt-1 font-semibold text-[#4A0E5C]">
                    <Phone className="h-3.5 w-3.5 text-[#C2185B]" />
                    <span>+91 9985109111</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
