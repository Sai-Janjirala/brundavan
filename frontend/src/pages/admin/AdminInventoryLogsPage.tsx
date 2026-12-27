import { History } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  EmptyState,
  ErrorState,
  Pagination,
} from '../../components/common/ui';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { errorMessage } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { adminService } from '../../services/admin.service';
import type {
  InventoryLog,
  InventoryLogType,
  Pagination as PaginationType,
} from '../../types';

const PAGE_LIMIT = 20;

const LOG_TYPES: InventoryLogType[] = [
  'restock',
  'manual_adjustment',
  'order_placed',
  'order_cancelled',
  'order_returned',
  'order_payment_failed',
];

const LOG_TYPE_META: Record<InventoryLogType, { label: string; className: string }> = {
  restock: {
    label: 'Restock',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  manual_adjustment: {
    label: 'Manual adjustment',
    className: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  order_placed: {
    label: 'Order placed',
    className: 'border-plum-200 bg-plum-50 text-plum-700',
  },
  order_cancelled: {
    label: 'Order cancelled',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  order_returned: {
    label: 'Order returned',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  order_payment_failed: {
    label: 'Payment failed',
    className: 'border-rose-200 bg-rose-50 text-rose-700',
  },
};

function productInfo(log: InventoryLog): { id: string; name: string; sku: string } {
  if (log.product && typeof log.product === 'object') {
    return {
      id: log.product.id,
      name: log.product.name || 'Product',
      sku: log.product.sku || '',
    };
  }
  if (typeof log.product === 'string') {
    return { id: log.product, name: 'Product', sku: log.product };
  }
  return { id: '', name: 'Deleted product', sku: '' };
}

export function AdminInventoryLogsPage() {
  useDocumentTitle('Inventory Logs · Admin');

  const [searchParams, setSearchParams] = useSearchParams();
  const [productFilter, setProductFilter] = useState(() => searchParams.get('product') ?? '');
  const [typeFilter, setTypeFilter] = useState<'' | InventoryLogType>('');
  const [page, setPage] = useState(1);

  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [pagination, setPagination] = useState<PaginationType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const urlProduct = searchParams.get('product') ?? '';
  const hasFilters = Boolean(productFilter || typeFilter);

  useEffect(() => {
    setProductFilter((current) => (current === urlProduct ? current : urlProduct));
    setPage(1);
  }, [urlProduct]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    adminService
      .getInventoryLogs({
        page,
        limit: PAGE_LIMIT,
        product: productFilter || undefined,
        type: typeFilter || undefined,
      })
      .then((result) => {
        if (cancelled) return;
        setLogs(result.items || []);
        setPagination(result.pagination || null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(errorMessage(err));
        setLogs([]);
        setPagination(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, productFilter, typeFilter, reloadKey]);

  const clearFilters = () => {
    setProductFilter('');
    setTypeFilter('');
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  const total = pagination?.total ?? logs.length;
  const startIndex = total === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const endIndex = Math.min(page * PAGE_LIMIT, total);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Inventory</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
            Inventory logs
          </h1>
          <p className="mt-1 text-sm text-plum-600">
            Every stock movement — restocks, manual adjustments and order reservations.
          </p>
        </div>
      </header>

      <section className="card flex flex-wrap items-end gap-3 p-4 sm:p-5">
        <label className="block text-[11px] font-bold tracking-wide text-plum-500 uppercase">
          Movement type
          <select
            className="input mt-1 w-full font-normal normal-case sm:w-52"
            value={typeFilter}
            onChange={(event) => {
              setTypeFilter(event.target.value as '' | InventoryLogType);
              setPage(1);
            }}
          >
            <option value="">All movement types</option>
            {LOG_TYPES.map((type) => (
              <option key={type} value={type}>
                {LOG_TYPE_META[type].label}
              </option>
            ))}
          </select>
        </label>

        {productFilter ? (
          <div className="flex items-center gap-2 rounded-xl border border-plum-200 bg-plum-50 px-3 py-2 text-xs text-plum-700">
            <span>
              Single product filter:{' '}
              <span className="font-mono font-semibold" title={productFilter}>
                {productFilter.length > 12
                  ? `${productFilter.slice(0, 6)}…${productFilter.slice(-4)}`
                  : productFilter}
              </span>
            </span>
          </div>
        ) : null}

        {hasFilters ? (
          <button type="button" className="btn-ghost h-10 text-xs" onClick={clearFilters}>
            Clear filters
          </button>
        ) : null}
      </section>

      {loading ? (
        <div className="card space-y-3 p-5">
          {Array.from({ length: 7 }).map((_, index) => (
            <div key={index} className="flex items-center justify-between gap-4">
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-48 rounded-full" />
                <div className="skeleton h-3 w-72 rounded-full" />
              </div>
              <div className="skeleton h-6 w-20 rounded-full" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState
            title="Couldn't load inventory logs"
            message={error}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        </div>
      ) : logs.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<History className="h-7 w-7" aria-hidden="true" />}
            title={hasFilters ? 'No inventory activity matches' : 'No inventory activity yet'}
            description={
              hasFilters
                ? 'Try a different movement type or clear the active filters.'
                : 'Stock changes from orders, restocks and adjustments will appear here.'
            }
            action={
              hasFilters ? (
                <button type="button" className="btn-outline" onClick={clearFilters}>
                  Clear filters
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-plum-500">
            <p>
              Showing <span className="font-bold text-plum-800">{startIndex}</span>–
              <span className="font-bold text-plum-800">{endIndex}</span> of{' '}
              <span className="font-bold text-plum-800">{total}</span>{' '}
              {total === 1 ? 'entry' : 'entries'}
            </p>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-cream-100/60 text-[11px] font-bold tracking-wide text-plum-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">Change</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">By</th>
                    <th className="px-5 py-3">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-plum-900/10">
                  {logs.map((log) => {
                    const info = productInfo(log);
                    const meta = LOG_TYPE_META[log.type] || {
                      label: log.type,
                      className: 'border-plum-200 bg-plum-50 text-plum-700',
                    };
                    const positive = log.delta > 0;
                    return (
                      <tr key={log.id} className="align-top hover:bg-cream-50">
                        <td className="px-5 py-3.5 text-xs whitespace-nowrap text-plum-600">
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="max-w-[200px] text-sm font-semibold text-plum-950">
                            {info.name}
                          </p>
                          {info.sku ? (
                            <p className="mt-0.5 font-mono text-[11px] text-plum-500">{info.sku}</p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide uppercase ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-bold whitespace-nowrap ${
                            positive ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {positive ? `+${log.delta}` : log.delta}
                        </td>
                        <td className="px-4 py-3.5 text-xs whitespace-nowrap text-plum-700">
                          <span className="font-semibold text-plum-900">{log.stockBefore}</span>
                          <span className="mx-1.5 text-plum-400">→</span>
                          <span className="font-semibold text-plum-900">{log.stockAfter}</span>
                        </td>
                        <td className="px-4 py-3.5">
                          {log.order ? (
                            <Link
                              to={`/admin/orders/${encodeURIComponent(log.order)}`}
                              className="link-quiet font-mono text-xs"
                              title={`Order ${log.order}`}
                            >
                              #{log.order.slice(-6)}
                            </Link>
                          ) : (
                            <span className="text-xs text-plum-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-plum-600">
                          {log.actor ? (
                            <>
                              <p className="font-semibold text-plum-900">{log.actor.name || 'Admin'}</p>
                              {log.actor.email ? (
                                <p className="mt-0.5 text-[11px] text-plum-500">{log.actor.email}</p>
                              ) : null}
                            </>
                          ) : (
                            <span className="text-plum-500">System</span>
                          )}
                        </td>
                        <td className="max-w-[240px] px-5 py-3.5 text-xs leading-relaxed text-plum-600">
                          {log.note || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination
            page={pagination?.page ?? page}
            totalPages={pagination?.totalPages ?? 1}
            onChange={(nextPage) => setPage(nextPage)}
          />
        </>
      )}
    </div>
  );
}
