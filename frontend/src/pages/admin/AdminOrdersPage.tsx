import {
  ExternalLink,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  Search,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  EmptyState,
  ErrorState,
  Pagination,
  Spinner,
  StatusBadge,
} from '../../components/common/ui';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { errorMessage } from '../../lib/api';
import {
  customerWhatsAppUrl,
  formatCurrency,
  formatShortDateTime,
} from '../../lib/format';
import { adminService } from '../../services/admin.service';
import type {
  AdminOrdersQuery,
  Order,
  OrderStatus,
  Pagination as PaginationType,
} from '../../types';

const PAGE_LIMIT = 10;

type OrderFilter = 'all' | 'Placed' | 'Paid' | 'COD' | 'Packed' | 'Shipped' | 'Delivered';

const FILTERS: { value: OrderFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'Paid', label: 'Paid' },
  { value: 'COD', label: 'COD' },
  { value: 'Placed', label: 'To pack' },
  { value: 'Packed', label: 'Packed' },
  { value: 'Shipped', label: 'Shipped' },
  { value: 'Delivered', label: 'Delivered' },
];

function customerName(order: Order): string {
  if (order.customer && typeof order.customer === 'object') {
    return order.customer.name || 'Customer';
  }
  return order.shippingAddress.fullName || 'Customer';
}

function customerPhone(order: Order): string {
  if (order.customer && typeof order.customer === 'object') {
    return order.customer.phone || order.shippingAddress.phone || '';
  }
  return order.shippingAddress.phone || '';
}

function itemCountOf(order: Order): number {
  return order.itemCount ?? order.items.reduce((sum, item) => sum + item.quantity, 0);
}

export function AdminOrdersPage() {
  useDocumentTitle('Orders · Admin');

  const { showToast } = useToast();
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [activeFilter, setActiveFilter] = useState<OrderFilter>('all');
  const [page, setPage] = useState(1);

  const [orders, setOrders] = useState<Order[]>([]);
  const [pagination, setPagination] = useState<PaginationType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [shippingId, setShippingId] = useState<string | null>(null);
  const [labelRetryId, setLabelRetryId] = useState<string | null>(null);
  const [orderErrors, setOrderErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    const query: AdminOrdersQuery = {
      page,
      limit: PAGE_LIMIT,
      search: debouncedSearch.trim() || undefined,
      sort: 'newest',
    };
    if (activeFilter === 'Paid') query.paymentStatus = 'Paid';
    else if (activeFilter === 'COD') query.paymentMethod = 'COD';
    else if (activeFilter !== 'all') query.status = activeFilter as OrderStatus;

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
  }, [page, debouncedSearch, activeFilter, reloadKey]);

  const setOrderError = (orderId: string, message: string) => {
    setOrderErrors((prev) => {
      if (!message) {
        if (!prev[orderId]) return prev;
        const next = { ...prev };
        delete next[orderId];
        return next;
      }
      return { ...prev, [orderId]: message };
    });
  };

  const handleCreateShipment = async (order: Order) => {
    setShippingId(order.id);
    setOrderError(order.id, '');
    try {
      const result = await adminService.createOrderShipment(order.id, {});
      setOrders((prev) => prev.map((item) => (item.id === order.id ? result.order : item)));
      if (result.shipment.labelPending) {
        showToast(
          `Shipment booked for #${order.orderNumber}. AWB ${result.shipment.awb || '—'}. Label is pending — tap Retry label.`,
          'info',
        );
      } else {
        showToast(
          `Shipment created for #${order.orderNumber}. AWB ${result.shipment.awb || '—'}.`,
          'success',
        );
      }
    } catch (err: unknown) {
      setOrderError(order.id, errorMessage(err));
    } finally {
      setShippingId(null);
    }
  };

  const handleRetryLabel = async (order: Order) => {
    setLabelRetryId(order.id);
    setOrderError(order.id, '');
    try {
      const result = await adminService.retryOrderLabel(order.id);
      setOrders((prev) => prev.map((item) => (item.id === order.id ? result.order : item)));
      showToast(
        result.shipment.labelUrl
          ? `Label ready for #${order.orderNumber}.`
          : `Label still unavailable for #${order.orderNumber}.`,
        result.shipment.labelUrl ? 'success' : 'info',
      );
    } catch (err: unknown) {
      setOrderError(order.id, errorMessage(err));
    } finally {
      setLabelRetryId(null);
    }
  };

  const hasFilters = Boolean(searchInput.trim() || activeFilter !== 'all');
  const clearFilters = () => {
    setSearchInput('');
    setActiveFilter('all');
    setPage(1);
  };

  const total = pagination?.total ?? orders.length;
  const startIndex = total === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const endIndex = Math.min(page * PAGE_LIMIT, total);

  return (
    <div className="mx-auto max-w-4xl space-y-4 sm:space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Sales</p>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-plum-950 sm:text-3xl">
            Orders
          </h1>
          <p className="mt-0.5 text-xs text-plum-600 sm:text-sm">
            Contact customers on WhatsApp, book NimbusPost shipments and track labels.
          </p>
        </div>
        <button
          type="button"
          className="btn-outline h-9 px-3.5 text-xs"
          onClick={() => setReloadKey((key) => key + 1)}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </button>
      </header>

      <section className="card space-y-3 p-3.5 sm:p-4">
        <div className="relative">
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
            placeholder="Search order #, name, phone or city…"
            aria-label="Search orders"
          />
        </div>
        <div className="no-scrollbar -mx-0.5 flex gap-2 overflow-x-auto px-0.5 pb-0.5">
          {FILTERS.map((filter) => {
            const active = activeFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setActiveFilter(filter.value);
                  setPage(1);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-plum-800 text-white shadow-sm'
                    : 'border border-plum-900/10 bg-white text-plum-700 hover:bg-plum-50'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </section>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="card space-y-3 p-4">
              <div className="flex justify-between gap-3">
                <div className="skeleton h-5 w-32 rounded-full" />
                <div className="skeleton h-5 w-20 rounded-full" />
              </div>
              <div className="skeleton h-16 w-full rounded-xl" />
              <div className="skeleton h-9 w-48 rounded-full" />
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
                ? 'Try a different filter or search term.'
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

          <div className="space-y-3">
            {orders.map((order) => {
              const count = itemCountOf(order);
              const phone = customerPhone(order);
              const name = customerName(order);
              const firstItem = order.items[0];
              const tracking = order.tracking;
              const awb = tracking?.awb || tracking?.trackingNumber || '';
              const labelUrl = tracking?.labelUrl || '';
              const trackingUrl = tracking?.trackingUrl || '';
              const isShipping = shippingId === order.id;
              const isRetryingLabel = labelRetryId === order.id;
              const cardError = orderErrors[order.id] || '';
              const canCreateShipment = order.orderStatus !== 'Cancelled' && !awb;
              const labelPending = Boolean(tracking?.labelPending) || (Boolean(awb) && !labelUrl);

              return (
                <article key={order.id} className="card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="font-display text-lg font-bold text-plum-950 hover:text-plum-700"
                      >
                        #{order.orderNumber}
                      </Link>
                      <p className="mt-0.5 text-[11px] text-plum-500">
                        {formatShortDateTime(order.createdAt)} · {count}{' '}
                        {count === 1 ? 'item' : 'items'} ·{' '}
                        {order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Razorpay'}
                      </p>
                    </div>
                    <p className="shrink-0 text-base font-bold whitespace-nowrap text-plum-950">
                      {formatCurrency(order.totalAmount)}
                    </p>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={order.orderStatus} />
                    <StatusBadge status={order.paymentStatus} kind="payment" />
                    {order.orderStatus === 'Placed' ? (
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                        Needs packing
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-3 rounded-xl bg-cream-50 px-3 py-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-plum-950">{name}</p>
                        {phone ? (
                          <a
                            href={`tel:${phone}`}
                            className="mt-0.5 block text-xs font-medium text-plum-600 hover:text-plum-900"
                          >
                            {phone}
                          </a>
                        ) : null}
                        <p className="mt-0.5 text-[11px] text-plum-500">
                          {[
                            order.shippingAddress.line1,
                            order.shippingAddress.city,
                            order.shippingAddress.state,
                            order.shippingAddress.pincode,
                          ]
                            .filter(Boolean)
                            .join(', ')}
                        </p>
                      </div>
                      {phone ? (
                        <a
                          href={customerWhatsAppUrl(
                            phone,
                            `Hello ${name}, this is Brundavan Fashions regarding your order #${order.orderNumber}.`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                        >
                          <MessageCircle className="h-4 w-4" aria-hidden="true" />
                          WhatsApp
                        </a>
                      ) : null}
                    </div>
                  </div>

                  {firstItem ? (
                    <p className="mt-2.5 line-clamp-2 text-xs text-plum-600">
                      {firstItem.name}
                      {order.items.length > 1
                        ? ` · +${order.items.length - 1} more item${order.items.length > 2 ? 's' : ''}`
                        : ''}
                    </p>
                  ) : null}

                  {awb ? (
                    <div className="mt-3 rounded-xl border border-plum-900/10 bg-white px-3 py-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-bold tracking-wide text-plum-500 uppercase">
                            NimbusPost shipment
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs font-bold text-plum-950">
                            <Truck className="h-3.5 w-3.5 text-plum-600" aria-hidden="true" />
                            AWB{' '}
                            <span className="font-mono">{awb}</span>
                            {tracking?.courier ? (
                              <span className="font-normal text-plum-600">
                                · {tracking.courier}
                              </span>
                            ) : null}
                          </p>
                        </div>
                        {tracking?.shipmentStatus ? (
                          <span className="rounded-full border border-plum-200 bg-plum-50 px-2.5 py-1 text-[10px] font-bold text-plum-700">
                            {tracking.shipmentStatus}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {labelUrl ? (
                          <a
                            href={labelUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-plum-800/25 bg-white px-3 text-xs font-semibold text-plum-800 transition hover:bg-plum-50"
                          >
                            Label PDF
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ) : null}
                        {trackingUrl ? (
                          <a
                            href={trackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-plum-800/25 bg-white px-3 text-xs font-semibold text-plum-800 transition hover:bg-plum-50"
                          >
                            Track
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ) : null}
                        {labelPending ? (
                          <button
                            type="button"
                            className="btn-outline h-8 px-3 text-xs"
                            disabled={isRetryingLabel}
                            onClick={() => void handleRetryLabel(order)}
                          >
                            {isRetryingLabel ? (
                              <Spinner className="h-3.5 w-3.5" />
                            ) : (
                              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {labelPending && !labelUrl ? 'Retry label' : 'Refresh label'}
                          </button>
                        ) : null}
                      </div>
                      {tracking?.labelError && labelPending ? (
                        <p className="mt-1.5 text-[11px] text-amber-800">
                          Label error: {tracking.labelError}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {cardError ? (
                    <p className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                      {cardError}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {canCreateShipment ? (
                      <button
                        type="button"
                        className="btn-primary h-9 px-3.5 text-xs"
                        disabled={isShipping}
                        onClick={() => void handleCreateShipment(order)}
                      >
                        {isShipping ? (
                          <Spinner className="h-3.5 w-3.5" />
                        ) : (
                          <PackageCheck className="h-4 w-4" aria-hidden="true" />
                        )}
                        {isShipping ? 'Booking…' : 'Create shipment'}
                      </button>
                    ) : null}
                    <Link
                      to={`/admin/orders/${order.id}`}
                      className="btn-outline h-9 px-3.5 text-xs"
                    >
                      Details &amp; status
                    </Link>
                  </div>
                </article>
              );
            })}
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
