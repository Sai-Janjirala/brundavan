import { Search, ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  EmptyState,
  ErrorState,
  Pagination,
  StatusBadge,
} from '../../components/common/ui';
import { useDebounce } from '../../hooks/useDebounce';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { errorMessage } from '../../lib/api';
import { formatCurrency, formatShortDateTime } from '../../lib/format';
import { adminService } from '../../services/admin.service';
import type {
  AdminOrderSort,
  AdminOrdersQuery,
  Order,
  OrderStatus,
  Pagination as PaginationType,
  PaymentMethod,
  PaymentStatus,
} from '../../types';

const PAGE_LIMIT = 20;

const ORDER_STATUSES: OrderStatus[] = ['Placed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
const PAYMENT_STATUSES: PaymentStatus[] = ['Pending', 'Paid', 'Failed', 'Refunded'];
const PAYMENT_METHODS: PaymentMethod[] = ['Razorpay', 'COD'];

const SORT_OPTIONS: { value: AdminOrderSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'total_desc', label: 'Total: high to low' },
  { value: 'total_asc', label: 'Total: low to high' },
];

function customerName(order: Order): string {
  if (order.customer && typeof order.customer === 'object') {
    return order.customer.name || 'Customer';
  }
  return order.shippingAddress.fullName || 'Customer';
}

function customerMeta(order: Order): string {
  if (order.customer && typeof order.customer === 'object') {
    return [order.customer.phone, order.customer.email].filter(Boolean).join(' · ');
  }
  return order.shippingAddress.phone || '';
}

function itemCountOf(order: Order): number {
  return order.itemCount ?? order.items.reduce((sum, item) => sum + item.quantity, 0);
}

export function AdminOrdersPage() {
  useDocumentTitle('Orders · Admin');

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState<'' | OrderStatus>('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'' | PaymentStatus>('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<'' | PaymentMethod>('');
  const [sortFilter, setSortFilter] = useState<AdminOrderSort>('newest');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [orders, setOrders] = useState<Order[]>([]);
  const [pagination, setPagination] = useState<PaginationType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const dateRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const hasFilters = Boolean(
    searchInput.trim() ||
      statusFilter ||
      paymentStatusFilter ||
      paymentMethodFilter ||
      dateFrom ||
      dateTo ||
      sortFilter !== 'newest',
  );

  useEffect(() => {
    if (dateRangeInvalid) {
      setOrders([]);
      setPagination(null);
      setError('');
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError('');

    const query: AdminOrdersQuery = {
      page,
      limit: PAGE_LIMIT,
      search: debouncedSearch.trim() || undefined,
      status: statusFilter || undefined,
      paymentStatus: paymentStatusFilter || undefined,
      paymentMethod: paymentMethodFilter || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      sort: sortFilter,
    };

    adminService
      .listOrders(query)
      .then((result) => {
        if (cancelled) return;
        setOrders(result.items || []);
        setPagination(result.pagination || null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(errorMessage(err));
        setOrders([]);
        setPagination(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    page,
    debouncedSearch,
    statusFilter,
    paymentStatusFilter,
    paymentMethodFilter,
    dateFrom,
    dateTo,
    sortFilter,
    dateRangeInvalid,
    reloadKey,
  ]);

  const clearFilters = () => {
    setSearchInput('');
    setStatusFilter('');
    setPaymentStatusFilter('');
    setPaymentMethodFilter('');
    setSortFilter('newest');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const total = pagination?.total ?? orders.length;
  const startIndex = total === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const endIndex = Math.min(page * PAGE_LIMIT, total);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Sales</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-plum-950 sm:text-4xl">Orders</h1>
          <p className="mt-1 text-sm text-plum-600">
            Review orders, update fulfilment status and add shipment tracking.
          </p>
        </div>
      </header>

      <section className="card space-y-3 p-4 sm:p-5">
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-plum-400"
              aria-hidden="true"
            />
            <input
              type="search"
              className="input pl-10"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setPage(1);
              }}
              placeholder="Search order #, customer name, phone or city…"
              aria-label="Search orders"
            />
          </div>
          <select
            className="input lg:col-span-2"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as '' | OrderStatus);
              setPage(1);
            }}
            aria-label="Filter by order status"
          >
            <option value="">All order statuses</option>
            {ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          <select
            className="input lg:col-span-2"
            value={paymentStatusFilter}
            onChange={(event) => {
              setPaymentStatusFilter(event.target.value as '' | PaymentStatus);
              setPage(1);
            }}
            aria-label="Filter by payment status"
          >
            <option value="">All payment statuses</option>
            {PAYMENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          <select
            className="input lg:col-span-2"
            value={paymentMethodFilter}
            onChange={(event) => {
              setPaymentMethodFilter(event.target.value as '' | PaymentMethod);
              setPage(1);
            }}
            aria-label="Filter by payment method"
          >
            <option value="">All payment methods</option>
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {method === 'COD' ? 'Cash on Delivery' : 'Razorpay (online)'}
              </option>
            ))}
          </select>
          <select
            className="input lg:col-span-2"
            value={sortFilter}
            onChange={(event) => {
              setSortFilter(event.target.value as AdminOrderSort);
              setPage(1);
            }}
            aria-label="Sort orders"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-[11px] font-bold tracking-wide text-plum-500 uppercase">
            From date
            <input
              type="date"
              className="input mt-1 w-full font-normal normal-case sm:w-40"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="block text-[11px] font-bold tracking-wide text-plum-500 uppercase">
            To date
            <input
              type="date"
              className="input mt-1 w-full font-normal normal-case sm:w-40"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => {
                setDateTo(event.target.value);
                setPage(1);
              }}
            />
          </label>
          {hasFilters ? (
            <button type="button" className="btn-ghost h-10 text-xs" onClick={clearFilters}>
              Clear filters
            </button>
          ) : null}
          {dateRangeInvalid ? (
            <p className="text-xs font-semibold text-rose-600">
              The “From date” is after the “To date”.
            </p>
          ) : null}
        </div>
      </section>

      {loading ? (
        <div className="card space-y-3 p-5">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex items-center justify-between gap-4">
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-44 rounded-full" />
                <div className="skeleton h-3 w-64 rounded-full" />
              </div>
              <div className="skeleton h-8 w-24 rounded-full" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState
            title="Couldn't load orders"
            message={error}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        </div>
      ) : orders.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<ShoppingBag className="h-7 w-7" aria-hidden="true" />}
            title={hasFilters ? 'No orders match these filters' : 'No orders yet'}
            description={
              hasFilters
                ? 'Try a different status, date range or search term.'
                : 'When customers place orders, they will appear here for you to fulfil.'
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
              {total === 1 ? 'order' : 'orders'}
            </p>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-cream-100/60 text-[11px] font-bold tracking-wide text-plum-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-plum-900/10">
                  {orders.map((order) => {
                    const count = itemCountOf(order);
                    const firstItem = order.items[0];
                    return (
                      <tr key={order.id} className="align-top hover:bg-cream-50">
                        <td className="px-5 py-3.5">
                          <Link
                            to={`/admin/orders/${order.id}`}
                            className="font-bold text-plum-950 hover:text-plum-700"
                          >
                            #{order.orderNumber}
                          </Link>
                          <p className="mt-0.5 text-[11px] text-plum-500">
                            {formatShortDateTime(order.createdAt)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-plum-900">{customerName(order)}</p>
                          <p className="mt-0.5 text-xs text-plum-500">{customerMeta(order)}</p>
                          <p className="mt-0.5 text-[11px] text-plum-500">
                            {order.shippingAddress.city}, {order.shippingAddress.state}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-xs font-semibold text-plum-900">
                            {count} {count === 1 ? 'item' : 'items'}
                          </p>
                          {firstItem ? (
                            <p className="mt-0.5 line-clamp-2 max-w-[200px] text-[11px] text-plum-500">
                              {firstItem.name}
                              {order.items.length > 1 ? ` +${order.items.length - 1} more` : ''}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold whitespace-nowrap text-plum-950">
                          {formatCurrency(order.totalAmount)}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="text-xs font-semibold text-plum-700">
                            {order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Razorpay'}
                          </p>
                          <div className="mt-1">
                            <StatusBadge status={order.paymentStatus} kind="payment" />
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={order.orderStatus} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Link
                            to={`/admin/orders/${order.id}`}
                            className="btn-outline h-8 px-3.5 text-xs"
                          >
                            View
                          </Link>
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
