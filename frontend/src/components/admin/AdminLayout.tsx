import {
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { Suspense, useEffect } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { initialsOf } from '../../lib/format';
import { Logo } from '../common/Logo';
import { PageLoader } from '../common/ui';

const NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

function isNavActive(pathname: string, to: string): boolean {
  if (to === '/admin') return pathname === '/admin' || pathname === '/admin/';
  if (to === '/admin/settings') {
    return (
      pathname.startsWith('/admin/settings') ||
      pathname.startsWith('/admin/categories') ||
      pathname.startsWith('/admin/inventory')
    );
  }
  return pathname === to || pathname.startsWith(`${to}/`);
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
            Shop Admin
          </p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(pathname, item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-sm font-semibold transition ${
                  active
                    ? 'bg-gold-400 text-plum-950 shadow-sm'
                    : 'text-cream-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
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
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <div className="origin-left scale-90">
                <Logo />
              </div>
              <span className="rounded-full bg-plum-800 px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-gold-200 uppercase">
                Admin
              </span>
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
        </header>

        <main className="flex-1 px-3 pt-4 pb-24 sm:px-5 sm:pt-6 lg:px-8 lg:pt-8 lg:pb-8">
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

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-plum-900/10 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-18px_rgba(42,13,53,0.35)] backdrop-blur lg:hidden"
        aria-label="Admin tabs"
      >
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(pathname, item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-1 px-2 py-2.5 text-[11px] font-semibold transition ${
                  active
                    ? 'text-plum-900'
                    : 'text-plum-500 hover:text-plum-800'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition ${
                    active ? 'bg-gold-300/70 text-plum-950' : 'bg-transparent'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
