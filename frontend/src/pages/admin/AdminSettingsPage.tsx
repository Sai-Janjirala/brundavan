import {
  ChevronRight,
  History,
  LogOut,
  RefreshCw,
  Store,
  Tags,
  Truck,
  UserRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Spinner } from '../../components/common/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { errorMessage, isAbortError } from '../../lib/api';
import { initialsOf } from '../../lib/format';
import { adminService } from '../../services/admin.service';
import type { ShippingStatus } from '../../types';

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        ok
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-amber-200 bg-amber-50 text-amber-800'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-500'}`}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

export function AdminSettingsPage() {
  useDocumentTitle('Settings · Admin');

  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [shippingStatus, setShippingStatus] = useState<ShippingStatus | null>(null);
  const [shippingLoading, setShippingLoading] = useState(true);
  const [shippingError, setShippingError] = useState('');
  const [shippingReloadKey, setShippingReloadKey] = useState(0);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setShippingLoading(true);
    setShippingError('');
    adminService
      .getShippingStatus()
      .then((result) => {
        if (active) setShippingStatus(result);
      })
      .catch((err: unknown) => {
        if (!active || isAbortError(err)) return;
        setShippingError(errorMessage(err));
      })
      .finally(() => {
        if (active) setShippingLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [shippingReloadKey]);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      showToast('Signed out.', 'info');
      navigate('/');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 sm:space-y-6">
      <header>
        <p className="eyebrow">Shop admin</p>
        <h1 className="mt-0.5 font-display text-2xl font-bold text-plum-950 sm:text-3xl">
          Settings
        </h1>
        <p className="mt-0.5 text-xs text-plum-600 sm:text-sm">
          Account, NimbusPost shipping, categories and inventory logs.
        </p>
      </header>

      <section className="card p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-plum-950 sm:text-xl">
          <UserRound className="h-5 w-5 text-plum-600" aria-hidden="true" />
          Account
        </h2>
        {user ? (
          <div className="mt-3 flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-plum-800 text-sm font-bold text-gold-300">
              {initialsOf(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-plum-950">{user.name}</p>
              <p className="truncate text-xs text-plum-500">{user.email || user.phone}</p>
              <span className="mt-1 inline-flex rounded-full border border-plum-200 bg-plum-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-plum-700 uppercase">
                Administrator
              </span>
            </div>
          </div>
        ) : null}
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Link to="/" className="btn-outline h-10 text-xs">
            <Store className="h-4 w-4" aria-hidden="true" />
            View storefront
          </Link>
          <button
            type="button"
            className="btn-outline h-10 text-xs hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            disabled={signingOut}
            onClick={() => void handleLogout()}
          >
            {signingOut ? (
              <Spinner className="h-4 w-4" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
            Sign out
          </button>
        </div>
      </section>

      <section className="card p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-plum-950 sm:text-xl">
              <Truck className="h-5 w-5 text-plum-600" aria-hidden="true" />
              NimbusPost shipping
            </h2>
            <p className="mt-0.5 text-[11px] text-plum-500 sm:text-xs">
              Shipment booking, labels and tracking status.
            </p>
          </div>
          <button
            type="button"
            className="btn-outline h-8 px-3 text-xs"
            onClick={() => setShippingReloadKey((key) => key + 1)}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        {shippingLoading ? (
          <div className="mt-4 flex items-center gap-2 text-xs text-plum-500">
            <Spinner className="h-4 w-4" />
            Checking NimbusPost configuration…
          </div>
        ) : shippingError ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800">
            <p>{shippingError}</p>
            <button
              type="button"
              className="link-quiet mt-1.5 text-xs"
              onClick={() => setShippingReloadKey((key) => key + 1)}
            >
              Try again
            </button>
          </div>
        ) : shippingStatus ? (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              <StatusPill
                ok={shippingStatus.configured}
                label={shippingStatus.configured ? 'API keys configured' : 'API keys missing'}
              />
              <StatusPill
                ok={shippingStatus.warehouseConfigured}
                label={
                  shippingStatus.warehouseConfigured
                    ? `Warehouse: ${shippingStatus.warehouseName}`
                    : 'Warehouse missing'
                }
              />
              <StatusPill
                ok={shippingStatus.webhookConfigured}
                label={shippingStatus.webhookConfigured ? 'Webhook ready' : 'Webhook not set'}
              />
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-cream-50 px-3.5 py-3 text-xs">
              <div>
                <dt className="font-bold tracking-wide text-plum-500 uppercase">Provider</dt>
                <dd className="mt-0.5 font-semibold text-plum-900">{shippingStatus.provider}</dd>
              </div>
              <div>
                <dt className="font-bold tracking-wide text-plum-500 uppercase">Pickup pincode</dt>
                <dd className="mt-0.5 font-semibold text-plum-900">
                  {shippingStatus.pickupPincode || 'Not set'}
                </dd>
              </div>
            </dl>
            {!shippingStatus.configured ? (
              <p className="text-[11px] leading-relaxed text-amber-800">
                Add NimbusPost credentials in the backend environment to book shipments from the
                Orders tab.
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="card overflow-hidden">
        <h2 className="border-b border-plum-900/10 px-4 py-3.5 font-display text-lg font-bold text-plum-950 sm:px-5 sm:text-xl">
          Store management
        </h2>
        <div className="divide-y divide-plum-900/10">
          <Link
            to="/admin/categories"
            className="flex items-center gap-3 px-4 py-4 transition hover:bg-cream-50 sm:px-5"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-100 text-gold-800">
              <Tags className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-plum-950">Categories</span>
              <span className="mt-0.5 block text-xs text-plum-500">
                Add, edit, reorder and hide storefront categories.
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-plum-400" aria-hidden="true" />
          </Link>
          <Link
            to="/admin/inventory"
            className="flex items-center gap-3 px-4 py-4 transition hover:bg-cream-50 sm:px-5"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-plum-100 text-plum-700">
              <History className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-plum-950">Inventory logs</span>
              <span className="mt-0.5 block text-xs text-plum-500">
                Review stock restocks, adjustments and order movements.
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-plum-400" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
