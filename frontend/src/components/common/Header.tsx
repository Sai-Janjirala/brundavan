import { Menu, Search, ShoppingBag, UserRound, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { hasAdminAccess, useAuth } from '../../context/AuthContext';
import { useAuthModal } from '../../context/AuthModalContext';
import { useCart } from '../../context/CartContext';
import { initialsOf } from '../../lib/format';
import { AdminViewSwitcher } from './AdminViewSwitcher';
import { Logo } from './Logo';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/shop', label: 'Shop All' },
  { to: '/shop?sort=newest', label: 'New Arrivals' },
  { to: '/shop?sort=discount', label: 'Offers' },
];

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { openAuthModal } = useAuthModal();
  const { itemCount } = useCart();

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const onPointerDown = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAccountOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountOpen]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const term = query.trim();
    navigate(term ? `/shop?search=${encodeURIComponent(term)}` : '/shop');
    setMobileOpen(false);
  };

  const isNavLinkActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    if (location.pathname !== '/shop') return false;
    const current = new URLSearchParams(location.search);
    if (to === '/shop') {
      const sort = current.get('sort');
      return !sort || !['newest', 'discount'].includes(sort);
    }
    const targetSort = new URLSearchParams(to.split('?')[1] || '').get('sort');
    return Boolean(targetSort) && current.get('sort') === targetSort;
  };

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-plum-950 px-4 py-1.5 text-center text-[11px] font-medium tracking-wide text-cream-100 sm:text-xs">
        Free shipping on orders above ₹1,999 · Authentic handpicked weaves from Warangal
      </div>
      <div className="border-b border-plum-900/10 bg-cream-50/95 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-1 sm:h-[68px] sm:gap-3">
          <div className="flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-full p-2 text-plum-800 transition hover:bg-plum-100"
              aria-label="Open menu"
              aria-expanded={mobileOpen}
            >
              <Menu className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>

          <Logo />

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                aria-current={isNavLinkActive(link.to) ? 'page' : undefined}
                className={`rounded-full px-3 py-2 text-sm font-semibold transition ${
                  isNavLinkActive(link.to)
                    ? 'bg-plum-100 text-plum-950'
                    : 'text-plum-700 hover:bg-plum-50 hover:text-plum-950'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex flex-1 items-center justify-end gap-0 sm:gap-2.5">
            <form
              onSubmit={submitSearch}
              role="search"
              className="relative hidden max-w-xs flex-1 md:block"
            >
              <label htmlFor="header-search" className="sr-only">
                Search products
              </label>
              <input
                id="header-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search silk, cotton, festive…"
                className="h-10 w-full rounded-full border border-plum-900/15 bg-white pr-10 pl-4 text-sm text-plum-950 placeholder:text-plum-400 focus:border-plum-600 focus:ring-2 focus:ring-plum-600/20 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute top-1/2 right-1 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-plum-700 transition hover:bg-plum-100"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            {user ? (
              <div className="relative" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => setAccountOpen((open) => !open)}
                  className="flex items-center gap-2 rounded-full py-1.5 pr-3 pl-1.5 text-plum-800 transition hover:bg-plum-100"
                  aria-label="Account menu"
                  aria-haspopup="menu"
                  aria-expanded={accountOpen}
                >
                  <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-plum-800 text-xs font-bold text-white">
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      initialsOf(user.name)
                    )}
                  </span>
                  <span className="hidden max-w-[90px] truncate text-sm font-semibold xl:block">
                    {user.name.split(' ')[0]}
                  </span>
                </button>

                {accountOpen ? (
                  <div
                    role="menu"
                    aria-label="Account menu"
                    className="absolute top-full right-0 z-50 mt-2 w-64 max-w-[calc(100vw-5rem)] rounded-2xl border border-plum-900/10 bg-white p-2 shadow-xl"
                  >
                    <div className="px-2.5 py-2">
                      <p className="truncate text-sm font-bold text-plum-950">{user.name}</p>
                      {user.email || user.phone ? (
                        <p className="truncate text-[11px] text-plum-500">
                          {user.email || user.phone}
                        </p>
                      ) : null}
                    </div>
                    <div className="border-t border-plum-900/10 pt-1">
                      <Link
                        to="/account"
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-semibold text-plum-800 transition hover:bg-plum-50"
                      >
                        <UserRound className="h-4 w-4" aria-hidden="true" />
                        My Account
                      </Link>
                      {hasAdminAccess(user) ? (
                        <div className="mt-1 px-1 pb-1">
                          <AdminViewSwitcher onNavigate={() => setAccountOpen(false)} />
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="rounded-full p-2 text-plum-800 transition hover:bg-plum-100"
                aria-label="Sign in"
              >
                <span className="hidden text-sm font-semibold lg:inline">Sign in</span>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  className="h-5 w-5 lg:hidden"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
                </svg>
              </button>
            )}

            <Link
              to="/cart"
              aria-label={`Shopping bag, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
              className="relative rounded-full p-2 text-plum-900 transition hover:bg-plum-100"
            >
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              {itemCount > 0 ? (
                <span className="absolute top-0.5 right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rani-500 px-1 text-[10px] font-bold text-white">
                  {itemCount > 99 ? '99+' : itemCount}
                </span>
              ) : null}
            </Link>
          </div>
        </div>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
          <div
            className="absolute inset-0 bg-plum-950/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="animate-fade-up absolute inset-y-0 left-0 flex w-[min(88vw,22rem)] flex-col overflow-y-auto bg-cream-50 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
          >
            <div className="flex items-center justify-between border-b border-plum-900/10 px-5 py-4">
              <Logo onClick={() => setMobileOpen(false)} />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-full p-2 text-plum-700 transition hover:bg-plum-100"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 px-5 py-5">
              <form onSubmit={submitSearch} role="search" className="relative">
                <label htmlFor="mobile-search" className="sr-only">
                  Search products
                </label>
                <input
                  id="mobile-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search sarees, fabrics, occasions…"
                  className="input pr-11"
                />
                <button
                  type="submit"
                  aria-label="Search"
                  className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-plum-700 hover:bg-plum-100"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              <nav className="mt-5 flex flex-col gap-1" aria-label="Mobile">
                {NAV_LINKS.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl px-3 py-2.5 text-base font-semibold text-plum-900 transition hover:bg-plum-100"
                  >
                    {link.label}
                  </Link>
                ))}
                <Link
                  to="/orders"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-base font-semibold text-plum-900 transition hover:bg-plum-100"
                >
                  My Orders
                </Link>
                <Link
                  to="/cart"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-base font-semibold text-plum-900 transition hover:bg-plum-100"
                >
                  Shopping Bag ({itemCount})
                </Link>
              </nav>

              <div className="mt-6 border-t border-plum-900/10 pt-5">
                {user ? (
                  <div className="space-y-3">
                    <p className="text-sm text-plum-600">
                      Signed in as <span className="font-bold text-plum-950">{user.name}</span>
                    </p>
                    {hasAdminAccess(user) ? (
                      <AdminViewSwitcher onNavigate={() => setMobileOpen(false)} />
                    ) : null}
                    <Link
                      to="/account"
                      onClick={() => setMobileOpen(false)}
                      className="btn-primary w-full"
                    >
                      My Account
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        openAuthModal('login');
                      }}
                      className="btn-primary w-full"
                    >
                      Sign in
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        openAuthModal('register');
                      }}
                      className="btn-outline w-full"
                    >
                      Create an account
                    </button>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </header>
  );
}
