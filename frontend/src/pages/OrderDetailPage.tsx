import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  MapPin,
  MessageCircle,
  Package,
  RefreshCw,
  Truck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AuthGate } from '../components/common/AuthGate';
import {
  ErrorState,
  PageLoader,
  StatusBadge,
} from '../components/common/ui';
import { CancelOrderModal } from '../components/orders/CancelOrderModal';
import { useToast } from '../context/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { errorMessage } from '../lib/api';
import { formatAddressLine } from '../lib/address';
import { whatsappUrl } from '../lib/config';
import { formatCurrency, formatDate, formatDateTime } from '../lib/format';
import { orderService } from '../services/order.service';
import { shippingService } from '../services/shipping.service';
import type { Order, ShipmentTracking } from '../types';

function OrderDetailContent() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const placed = searchParams.get('placed') === '1';
  const paid = searchParams.get('paid') === '1';
  const { showToast } = useToast();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [bannerVisible, setBannerVisible] = useState(placed || paid);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [liveTracking, setLiveTracking] = useState<ShipmentTracking | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState('');
  const [trackingRefreshKey, setTrackingRefreshKey] = useState(0);

  useDocumentTitle(order ? `Order ${order.orderNumber}` : 'Order Details');

  const trackingAwb = (order?.tracking?.awb || order?.tracking?.trackingNumber || '').trim();

  useEffect(() => {
    setBannerVisible(placed || paid);
  }, [id, placed, paid]);

  useEffect(() => {
    if (!id) {
      setError('Order not found.');
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    orderService
      .getMine(id)
      .then((result) => {
        if (!cancelled) setOrder(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setOrder(null);
          setError(errorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  useEffect(() => {
    if (!trackingAwb) {
      setLiveTracking(null);
      setTrackingLoading(false);
      setTrackingError('');
      return undefined;
    }
    let cancelled = false;
    setLiveTracking(null);
    setTrackingLoading(true);
    setTrackingError('');
    shippingService
      .track(trackingAwb)
      .then((result) => {
        if (!cancelled) setLiveTracking(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setTrackingError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setTrackingLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [trackingAwb, trackingRefreshKey]);

  if (loading) {
    return (
      <div className="container-page">
        <PageLoader label="Loading your order…" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container-page py-10">
        <div className="card">
          <ErrorState
            title="Couldn't load this order"
            message={error || 'This order could not be found.'}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
          <div className="pb-8 text-center">
            <Link to="/orders" className="btn-outline">
              Back to my orders
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const history = [...(order.statusHistory || [])].sort(
    (a, b) => new Date(a.changedAt).getTime() - new Date(b.changedAt).getTime(),
  );
  const totalItems = order.itemCount ?? order.items.reduce((sum, item) => sum + item.quantity, 0);
  const savedTracking = order.tracking;
  const trackingCourier = liveTracking?.courier || savedTracking?.courier || '';
  const trackingNumber = savedTracking?.trackingNumber || trackingAwb;
  const trackingStatus = liveTracking?.status || savedTracking?.shipmentStatus || '';
  const trackingLocation = liveTracking?.location || savedTracking?.lastLocation || '';
  const trackingMessage = liveTracking?.message || savedTracking?.lastMessage || '';
  const trackingEta = liveTracking?.estimatedDeliveryDate || savedTracking?.estimatedDeliveryDate || null;
  const trackingUrl = liveTracking?.trackingUrl || savedTracking?.trackingUrl || '';
  const trackingSyncedAt = liveTracking?.lastSyncedAt || savedTracking?.lastSyncedAt || null;
  const trackingEvents =
    liveTracking?.events && liveTracking.events.length > 0
      ? liveTracking.events
      : savedTracking?.events || [];
  const hasTrackingDetails = Boolean(
    savedTracking &&
      (trackingCourier ||
        trackingNumber ||
        trackingUrl ||
        trackingStatus ||
        trackingEvents.length > 0),
  );
  const helpMessage = whatsappUrl(
    `Hello Brundavan Fashions! I need help with my order #${order.orderNumber}.`,
  );

  const handleCancelled = (updated: Order) => {
    setOrder(updated);
    setCancelOpen(false);
    showToast(`Order ${updated.orderNumber} has been cancelled.`, 'info');
  };

  return (
    <div className="container-page py-8">
      <div className="mb-5">
        <Link
          to="/orders"
          className="link-quiet inline-flex items-center gap-1.5 text-sm font-semibold"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to my orders
        </Link>
      </div>

      {bannerVisible && (placed || paid) ? (
        <div
          role="status"
          className="mb-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-bold">{paid ? 'Payment successful!' : 'Order placed successfully!'}</p>
            <p className="mt-0.5 text-emerald-800">
              {paid
                ? "Your payment is confirmed and we've started preparing your order."
                : "Thank you for shopping with Brundavan Fashions. We'll keep you updated as your order moves."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBannerVisible(false)}
            aria-label="Dismiss message"
            className="rounded-full p-1 text-emerald-700 transition hover:bg-emerald-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-plum-950 sm:text-4xl">
            Order #{order.orderNumber}
          </h1>
          <p className="mt-1 text-sm text-plum-600">
            Placed on {formatDateTime(order.createdAt)} · {totalItems}{' '}
            {totalItems === 1 ? 'item' : 'items'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={order.orderStatus} />
          <StatusBadge status={order.paymentStatus} kind="payment" />
        </div>
      </div>

      {order.orderStatus === 'Cancelled' ? (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
          <div>
            <p className="font-bold">This order was cancelled</p>
            {order.cancelledAt ? (
              <p className="mt-0.5 text-rose-800">Cancelled on {formatDateTime(order.cancelledAt)}</p>
            ) : null}
            {order.cancelReason ? (
              <p className="mt-0.5 text-rose-800">Reason: {order.cancelReason}</p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <h2 className="font-display text-xl font-bold text-plum-950">
              Items in this order
            </h2>
            <ul className="mt-4 divide-y divide-plum-900/10">
              {order.items.map((item, index) => (
                <li
                  key={`${item.product}-${index}`}
                  className="flex gap-4 py-4 first:pt-0 last:pb-0"
                >
                  <Link
                    to={`/product/${item.slug}`}
                    className="h-24 w-20 shrink-0 overflow-hidden rounded-xl bg-plum-100"
                  >
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-plum-100 to-gold-100 p-2">
                        <img
                          src="/images/logo-mark.png"
                          alt=""
                          width={320}
                          height={260}
                          className="h-auto w-12 opacity-85"
                        />
                      </div>
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold tracking-[0.12em] text-plum-500 uppercase">
                      {item.categoryName || 'Saree'}
                    </p>
                    <Link
                      to={`/product/${item.slug}`}
                      className="mt-0.5 block font-display text-base leading-snug font-bold text-plum-950 hover:text-plum-700"
                    >
                      {item.name}
                    </Link>
                    <p className="mt-1 text-xs text-plum-500">
                      {[item.fabric, item.color].filter(Boolean).join(' · ')}
                      {item.sku ? ` · SKU ${item.sku}` : ''}
                    </p>
                    <p className="mt-2 text-sm text-plum-700">
                      Qty {item.quantity} × {formatCurrency(item.price)}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-bold text-plum-950">
                    {formatCurrency(item.lineTotal)}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-plum-950">
              <Clock className="h-5 w-5 text-plum-600" aria-hidden="true" />
              Order journey
            </h2>
            {history.length === 0 ? (
              <p className="mt-3 text-sm text-plum-600">No status updates yet.</p>
            ) : (
              <ol className="mt-5 space-y-5 border-l border-plum-900/10 pl-6">
                {history.map((entry, index) => {
                  const latest = index === history.length - 1;
                  return (
                    <li key={`${entry.status}-${entry.changedAt}-${index}`} className="relative">
                      <span
                        className={`absolute top-1 -left-[31px] h-3 w-3 rounded-full ring-4 ${
                          latest
                            ? 'bg-plum-800 ring-plum-100'
                            : 'bg-plum-300 ring-white'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <p
                          className={`text-sm font-bold ${
                            latest ? 'text-plum-950' : 'text-plum-800'
                          }`}
                        >
                          {entry.status}
                          {latest ? (
                            <span className="ml-2 rounded-full bg-plum-100 px-2 py-0.5 text-[10px] font-bold tracking-wide text-plum-700 uppercase">
                              Latest
                            </span>
                          ) : null}
                        </p>
                        <time className="text-[11px] text-plum-500" dateTime={entry.changedAt}>
                          {formatDateTime(entry.changedAt)}
                        </time>
                      </div>
                      {entry.note ? (
                        <p className="mt-1 text-xs leading-relaxed text-plum-600">{entry.note}</p>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {order.customerNote ? (
            <section className="card p-5 sm:p-6">
              <h2 className="font-display text-xl font-bold text-plum-950">Your order note</h2>
              <p className="mt-2 text-sm leading-relaxed text-plum-700">{order.customerNote}</p>
            </section>
          ) : null}
        </div>

        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="font-display text-xl font-bold text-plum-950">Payment summary</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-plum-600">
                  Subtotal ({totalItems} {totalItems === 1 ? 'item' : 'items'})
                </dt>
                <dd className="font-semibold text-plum-950">{formatCurrency(order.subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-plum-600">Shipping</dt>
                <dd className="font-semibold text-plum-950">
                  {order.shippingFee === 0 ? (
                    <span className="text-emerald-700">Free</span>
                  ) : (
                    formatCurrency(order.shippingFee)
                  )}
                </dd>
              </div>
              {order.codFee > 0 ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-plum-600">COD handling fee</dt>
                  <dd className="font-semibold text-plum-950">{formatCurrency(order.codFee)}</dd>
                </div>
              ) : null}
              {order.discount > 0 ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-plum-600">Discount</dt>
                  <dd className="font-semibold text-emerald-700">
                    -{formatCurrency(order.discount)}
                  </dd>
                </div>
              ) : null}
            </dl>
            <div className="mt-4 flex items-baseline justify-between border-t border-plum-900/10 pt-4">
              <span className="font-bold text-plum-950">Total</span>
              <span className="text-xl font-bold text-plum-950">
                {formatCurrency(order.totalAmount)}
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-plum-50 px-3.5 py-3 text-sm">
              <span className="flex items-center gap-2 font-semibold text-plum-800">
                {order.paymentMethod === 'COD' ? (
                  <Banknote className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                )}
                {order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Online payment'}
              </span>
              <StatusBadge status={order.paymentStatus} kind="payment" />
            </div>
            {order.paidAt ? (
              <p className="mt-2 text-xs text-plum-500">
                Paid on {formatDateTime(order.paidAt)}
              </p>
            ) : order.paymentMethod === 'COD' && order.orderStatus !== 'Cancelled' ? (
              <p className="mt-2 text-xs text-plum-500">
                Pay {formatCurrency(order.totalAmount)} when your order is delivered.
              </p>
            ) : null}
          </section>

          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-plum-950">
              <MapPin className="h-5 w-5 text-plum-600" aria-hidden="true" />
              Delivery address
            </h2>
            <div className="mt-3 text-sm">
              <p className="font-bold text-plum-950">{order.shippingAddress.fullName}</p>
              <p className="mt-0.5 text-xs font-medium text-plum-600">
                {order.shippingAddress.phone}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-plum-600">
                {formatAddressLine(order.shippingAddress)}
              </p>
            </div>
          </section>

          {hasTrackingDetails ? (
            <section className="card p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="flex items-center gap-2 font-display text-xl font-bold text-plum-950">
                  <Truck className="h-5 w-5 text-plum-600" aria-hidden="true" />
                  Shipment tracking
                </h2>
                {trackingAwb ? (
                  <button
                    type="button"
                    onClick={() => setTrackingRefreshKey((key) => key + 1)}
                    disabled={trackingLoading}
                    className="link-quiet inline-flex shrink-0 items-center gap-1 text-xs font-semibold disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${trackingLoading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    {trackingLoading ? 'Updating…' : 'Refresh'}
                  </button>
                ) : null}
              </div>

              <div className="mt-3 space-y-1.5 text-sm">
                {trackingCourier ? (
                  <p className="text-plum-700">
                    Courier: <span className="font-semibold text-plum-950">{trackingCourier}</span>
                  </p>
                ) : null}
                {trackingNumber ? (
                  <p className="text-plum-700">
                    Tracking no:{' '}
                    <span className="font-mono font-semibold text-plum-950">{trackingNumber}</span>
                  </p>
                ) : null}
              </div>

              {trackingStatus && trackingStatus !== 'Unknown' ? (
                <div className="mt-3 rounded-xl bg-plum-50 px-3.5 py-3 text-sm">
                  <p className="text-[10px] font-bold tracking-wide text-plum-500 uppercase">
                    Current status
                  </p>
                  <p className="mt-0.5 font-bold text-plum-950">{trackingStatus}</p>
                  {trackingMessage ? (
                    <p className="mt-1 text-xs leading-relaxed text-plum-600">{trackingMessage}</p>
                  ) : null}
                  {trackingLocation ? (
                    <p className="mt-1 text-xs text-plum-600">Location: {trackingLocation}</p>
                  ) : null}
                  {trackingEta ? (
                    <p className="mt-1 text-xs text-plum-600">
                      Expected delivery: {formatDate(trackingEta)}
                    </p>
                  ) : null}
                </div>
              ) : null}

              {trackingError ? (
                <p className="mt-2 text-xs text-amber-700">
                  Live tracking is temporarily unavailable
                  {trackingStatus ? ' — showing the last saved update' : ''}.
                </p>
              ) : null}

              {trackingEvents.length > 0 ? (
                <ol className="mt-4 space-y-4 border-l border-plum-900/10 pl-5">
                  {trackingEvents.map((event, index) => {
                    const heading = event.status || event.message || 'Shipment update';
                    const detail =
                      event.message && event.message !== heading ? event.message : '';
                    return (
                      <li key={`${event.at || 'event'}-${index}`} className="relative">
                        <span
                          className={`absolute top-1 -left-[25px] h-2.5 w-2.5 rounded-full ring-4 ${
                            index === 0 ? 'bg-plum-800 ring-plum-100' : 'bg-plum-300 ring-white'
                          }`}
                          aria-hidden="true"
                        />
                        <p className="text-xs font-bold text-plum-900">{heading}</p>
                        {event.location || detail ? (
                          <p className="mt-0.5 text-xs leading-relaxed text-plum-600">
                            {[event.location, detail].filter(Boolean).join(' · ')}
                          </p>
                        ) : null}
                        {event.at ? (
                          <p className="mt-0.5 text-[11px] text-plum-500">
                            {formatDateTime(event.at)}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              ) : !trackingLoading && trackingAwb && !trackingStatus ? (
                <p className="mt-3 text-xs text-plum-600">
                  Tracking updates will appear here once the courier scans your parcel.
                </p>
              ) : null}

              {trackingSyncedAt ? (
                <p className="mt-3 text-[11px] text-plum-500">
                  Last updated {formatDateTime(trackingSyncedAt)}
                </p>
              ) : null}

              {trackingUrl ? (
                <a
                  href={trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-quiet mt-3 inline-flex items-center gap-1.5 text-sm font-bold"
                >
                  Track on courier site
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </section>
          ) : null}

          {order.canBeCancelled ? (
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              className="btn-outline w-full text-rose-600 hover:border-rose-200 hover:bg-rose-50"
            >
              Cancel this order
            </button>
          ) : null}

          <a
            href={helpMessage}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-outline w-full"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Need help? WhatsApp us
          </a>

          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-plum-500">
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
            Order ID: <span className="font-mono">{order.id}</span>
          </p>
        </aside>
      </div>

      {cancelOpen ? (
        <CancelOrderModal
          order={order}
          onClose={() => setCancelOpen(false)}
          onCancelled={handleCancelled}
        />
      ) : null}
    </div>
  );
}

export function OrderDetailPage() {
  return (
    <AuthGate
      title="Sign in to view this order"
      description="Sign in to see the details and status of your order."
    >
      <OrderDetailContent />
    </AuthGate>
  );
}
