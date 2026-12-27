import {
  History,
  LayoutDashboard,
  LogOut,
  Package,
  ShoppingBag,
  Store,
  Tags,
} from 'lucide-react';
import { Suspense, useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { initialsOf } from '../../lib/format';
import { Logo } from '../common/Logo';
import { PageLoader } from '../common/ui';

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Products', icon: Package, end: false },
  { to: '/admin/categories', label: 'Categories', icon: Tags, end: false },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag, end: false },
  { to: '/admin/inventory', label: 'Inventory logs', icon: History, end: false },
];

function navClass({ isActive }: { isActive: boolean }) {
  return `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
    isActive
      ? 'bg-gold-400 text-plum-950 shadow-sm'
      : 'text-cream-100/85 hover:bg-white/10 hover:text-white'
  }`;
}

function mobileNavClass({ isActive }: { isActive: boolean }) {
  return `shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${
    isActive
      ? 'bg-plum-800 text-white'
      : 'border border-plum-900/10 bg-white text-plum-700 hover:bg-plum-50'
  }`;
}

export function AdminLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const handleLogout = async () => {
    await logout();
    showToast('Signed out.', 'info');
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-cream-50 text-plum-950 lg:flex">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-plum-900/10 bg-plum-950 text-cream-50 lg:flex">
        <div className="border-b border-white/10 px-5 py-6">
          <span className="[&_a]:pointer-events-none">
            <Logo light />
          </span>
          <p className="mt-2 text-[10px] font-bold tracking-[0.24em] text-gold-300 uppercase">
            Admin Studio
          </p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-white/10 p-4">
          {user ? (
            <div className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-400 text-xs font-bold text-plum-950">
                {initialsOf(user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                <p className="truncate text-[11px] text-cream-200/70">{user.email || user.phone}</p>
              </div>
            </div>
          ) : null}
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-cream-100/85 transition hover:bg-white/10 hover:text-white"
          >
            <Store className="h-4 w-4" aria-hidden="true" />
            View storefront
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-cream-100/85 transition hover:bg-rose-500/20 hover:text-rose-200"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-plum-900/10 bg-cream-50/95 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2">
            <div className="scale-90 origin-left">
              <Logo />
            </div>
            <div className="flex items-center gap-1">
              <Link
                to="/"
                aria-label="View storefront"
                className="flex h-9 w-9 items-center justify-center rounded-full text-plum-700 transition hover:bg-plum-100"
              >
                <Store className="h-4 w-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                aria-label="Sign out"
                className="flex h-9 w-9 items-center justify-center rounded-full text-plum-700 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
          <nav
            className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3"
            aria-label="Admin navigation"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={mobileNavClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense
            fallback={
              <div className="mx-auto max-w-7xl">
                <PageLoader label="Loading admin view…" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
