import { LayoutDashboard, Store } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

export function AdminViewSwitcher({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const onAdmin = pathname === '/admin' || pathname.startsWith('/admin/');

  const baseClass =
    'flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold transition';
  const activeClass = 'bg-plum-800 text-white shadow-sm';
  const inactiveClass = 'text-plum-700 hover:bg-white hover:text-plum-950';

  return (
    <div className="rounded-xl border border-plum-900/10 bg-cream-50 p-1.5">
      <p className="px-1.5 pt-1 pb-1.5 text-[10px] font-bold tracking-wide text-plum-500 uppercase">
        Switch view
      </p>
      <div className="grid grid-cols-2 gap-1" role="group" aria-label="Storefront or admin view">
        <Link
          to="/"
          onClick={onNavigate}
          aria-current={!onAdmin ? 'page' : undefined}
          className={`${baseClass} ${!onAdmin ? activeClass : inactiveClass}`}
        >
          <Store className="h-3.5 w-3.5" aria-hidden="true" />
          Storefront
        </Link>
        <Link
          to="/admin"
          onClick={onNavigate}
          aria-current={onAdmin ? 'page' : undefined}
          className={`${baseClass} ${onAdmin ? activeClass : inactiveClass}`}
        >
          <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
          Admin
        </Link>
      </div>
    </div>
  );
}
