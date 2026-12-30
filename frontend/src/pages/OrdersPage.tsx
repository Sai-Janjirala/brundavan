import { Package, ShoppingBag, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthGate } from '../components/common/AuthGate';
import {
  EmptyState,
  ErrorState,
  Pagination,
  StatusBadge,
} from '../components/common/ui';
import { CancelOrderModal } from '../components/orders/CancelOrderModal';
import { useToast } from '../context/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { errorMessage } from '../lib/api';
import { formatCurrency, formatDate } from '../lib/format';
import { orderService } from '../services/order.service';
import type { Order, OrderStatus, Pagination as PaginationType } from '../types';

const STATUS_TABS: { value: '' | OrderStatus; label: string }[] = [
  { value: '', label: 'All orders' },
  { value: 'Placed', label: 'Placed' },
  { value: 'Packed', label: 'Packed' },
  { value: 'Shipped', label: 'Shipped' },
  { value: 'Delivered', label: 'Delivered' },
  { value: 'Cancelled', label: 'Cancelled' },
];

const PAGE_LIMIT = 8;

function OrdersContent() {
  const { showToast } = useToast();
  const [status, setStatus] = useState<'' | OrderStatus>('');
  const [page, setPage] = useState(1);
  const [orders, setOrders] = useState<Order[]>([]);
  const [pagination, setPagination] = useState<PaginationType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [cancelOrder, setCancelOrder] = useState<Order | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await orderService.listMine({
        page,
        limit: PAGE_LIMIT,
        status: status || undefined,
      });
      setOrders(result.items || []);
      setPagination(result.pagination || null);
    } catch (err) {
      setError(errorMessage(err));
      setOrders([]);
      setPagination(null);
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  const handleTabChange = (next: '' | OrderStatus) => {
    setStatus(next);
    setPage(1);
  };

  const handleCancelled = (updated: Order) => {
    setCancelOrder(null);
    showToast(`Order ${updated.orderNumber} has been cancelled.`, 'info');
    setReloadKey((key) => key + 1);
  };

  const changePage = (nextPage: number) => {
    setPage(nextPage);
    window.scrollTo(0, 0);
  };

  return (
    <div className="container-page py-8">
      <h1 className="font-display text-3xl font-bold text-plum-950 sm:text-4xl">My Orders</h1>
      <p className="mt-1 text-sm text-plum-600">
        Track your sarees from our boutique to your doorstep.
      </p>

      <div
        className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Filter orders by status"
      >
        {STATUS_TABS.map((tab) => {
          const active = status === tab.value;
          return (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTabChange(tab.value)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-plum-800 text-white'
                  : 'border border-plum-900/10 bg-white text-plum-700 hover:bg-plum-50'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="card space-y-3 p-5">
                <div className="skeleton h-4 w-40 rounded-full" />
                <div className="skeleton h-3 w-56 rounded-full" />
                <div className="flex gap-3">
                  <div className="skeleton h-20 w-16 rounded-xl" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="skeleton h-4 w-3/4 rounded-full" />
                    <div className="skeleton h-3 w-1/3 rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="card">
            <ErrorState
              title="Couldn't load your orders"
              message={error}
              onRetry={() => setReloadKey((key) => key + 1)}
            />
          </div>
        ) : orders.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<Package className="h-7 w-7" aria-hidden="true" />}
              title={status ? `No ${status.toLowerCase()} orders` : 'No orders yet'}
              description={
                status
                  ? 'There are no orders with this status. Try viewing all your orders.'
                  : 'When you place an order, it will appear here with live status updates.'
              }
              action={
                status ? (
                  <button type="button" onClick={() => handleTabChange('')} className="btn-outline">
                    View all orders
                  </button>
                ) : (
                  <Link to="/shop" className="btn-primary">
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    Start shopping
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {orders.map((order) => {
                const totalItems = order.itemCount ?? order.items.reduce((sum, item) => sum + item.quantity, 0);
                const previews = order.items.slice(0, 3);
                const firstItem = order.items[0];
                return (
                  <article key={order.id} className="card p-5 transition hover:shadow-md">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-display text-lg font-bold text-plum-950">
                          Order #{order.orderNumber}
                        </h2>
                        <p className="mt-0.5 text-xs text-plum-500">
                          Placed on {formatDate(order.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={order.orderStatus} />
                        <StatusBadge status={order.paymentStatus} kind="payment" />
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-2">
                        {previews.map((item, index) => (
                          <div
                            key={`${order.id}-${item.product}-${index}`}
                            className="h-20 w-16 overflow-hidden rounded-xl border border-plum-900/10 bg-plum-100"
                          >
                            {item.image ? (
                              <img
                                src={item.image}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-plum-100 to-gold-100 p-1.5">
                                <img
                                  src="/images/logo-mark.png"
                                  alt=""
                                  width={320}
                                  height={260}
                                  className="h-auto w-10 opacity-85"
                                />
                              </div>
                            )}
                          </div>
                        ))}
                        {totalItems > previews.length && previews.length > 0 ? (
                          <span className="text-xs font-semibold text-plum-500">
                            +{totalItems - previews.length}
                          </span>
                        ) : null}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-semibold text-plum-950">
                          {firstItem ? firstItem.name : 'Order items'}
                        </p>
                        <p className="mt-1 text-xs text-plum-500">
                          {totalItems} {totalItems === 1 ? 'item' : 'items'} ·{' '}
                          {order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Paid online'}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-[11px] font-semibold tracking-wide text-plum-500 uppercase">
                          Total
                        </p>
                        <p className="text-lg font-bold text-plum-950">
                          {formatCurrency(order.totalAmount)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-plum-900/10 pt-4">
                      <p className="text-xs text-plum-500">
                        {order.orderStatus === 'Cancelled' && order.cancelledAt
                          ? `Cancelled on ${formatDate(order.cancelledAt)}`
                          : order.orderStatus === 'Delivered' && order.deliveredAt
                            ? `Delivered on ${formatDate(order.deliveredAt)}`
                            : `Last updated ${formatDate(order.updatedAt)}`}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        {order.canBeCancelled ? (
                          <button
                            type="button"
                            onClick={() => setCancelOrder(order)}
                            className="btn-outline h-9 px-4 text-xs text-rose-600 hover:border-rose-200 hover:bg-rose-50"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Cancel order
                          </button>
                        ) : null}
                        <Link
                          to={`/orders/${order.id}`}
                          className="btn-primary h-9 px-4 text-xs"
                        >
                          View details
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <Pagination
              page={pagination?.page ?? page}
              totalPages={pagination?.totalPages ?? 1}
              onChange={changePage}
            />
          </>
        )}
      </div>

      {cancelOrder ? (
        <CancelOrderModal
          order={cancelOrder}
          onClose={() => setCancelOrder(null)}
          onCancelled={handleCancelled}
        />
      ) : null}
    </div>
  );
}

export function OrdersPage() {
  useDocumentTitle('My Orders');
  return (
    <AuthGate
      title="Sign in to view your orders"
      description="Sign in to track your sarees and see your order history."
    >
      <OrdersContent />
    </AuthGate>
  );
}
