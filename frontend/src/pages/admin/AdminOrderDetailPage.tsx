import {
  ArrowLeft,
  Banknote,
  Clock,
  CreditCard,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  RefreshCw,
  Truck,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { OrderStatusModal } from '../../components/admin/OrderStatusModal';
import {
  ErrorState,
  PageLoader,
  Spinner,
  StatusBadge,
} from '../../components/common/ui';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { errorMessage } from '../../lib/api';
import { formatAddressLine } from '../../lib/address';
import {
  customerWhatsAppUrl,
  formatCurrency,
  formatDateTime,
} from '../../lib/format';
import { adminService } from '../../services/admin.service';
import type { Order, OrderStatus, ShipmentInfo } from '../../types';

const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  Placed: ['Packed', 'Cancelled'],
  Packed: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered', 'Cancelled'],
  Delivered: ['Cancelled'],
  Cancelled: [],
};

export function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [shipping, setShipping] = useState(false);
  const [retryingLabel, setRetryingLabel] = useState(false);
  const [shipmentError, setShipmentError] = useState('');
  const [shipmentInfo, setShipmentInfo] = useState<ShipmentInfo | null>(null);

  useDocumentTitle(order ? `Order ${order.orderNumber} · Admin` : 'Order · Admin');

  useEffect(() => {
    if (!id) {
      setError('Order not found.');
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    adminService
      .getOrder(id)
      .then((result) => {
        if (!cancelled) setOrder(result);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setOrder(null);
        setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  const handleUpdated = (updated: Order) => {
    setOrder(updated);
    setStatusModalOpen(false);
    showToast(`Order #${updated.orderNumber} is now marked as ${updated.orderStatus}.`, 'success');
  };

  const handleCreateShipment = async () => {
    if (!order) return;
    setShipping(true);
    setShipmentError('');
    try {
      const result = await adminService.createOrderShipment(order.id, {});
      setOrder(result.order);
      setShipmentInfo(result.shipment);
      showToast(
        result.shipment.labelPending
          ? `Shipment booked. AWB ${result.shipment.awb || '—'} · label pending — retry below.`
          : `Shipment created. AWB ${result.shipment.awb || '—'}.`,
        result.shipment.labelPending ? 'info' : 'success',
      );
    } catch (err: unknown) {
      setShipmentError(errorMessage(err));
    } finally {
      setShipping(false);
    }
  };

  const handleRetryLabel = async () => {
    if (!order) return;
    setRetryingLabel(true);
    setShipmentError('');
    try {
      const result = await adminService.retryOrderLabel(order.id);
      setOrder(result.order);
      setShipmentInfo(result.shipment);
      showToast(
        result.shipment.labelUrl
          ? `Label ready for order #${order.orderNumber}.`
          : `Label still unavailable for order #${order.orderNumber}.`,
        result.shipment.labelUrl ? 'success' : 'info',
      );
    } catch (err: unknown) {
      setShipmentError(errorMessage(err));
    } finally {
      setRetryingLabel(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl">
        <PageLoader label="Loading order…" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-7xl space-y-5">
        <Link
          to="/admin/orders"
          className="link-quiet inline-flex items-center gap-1.5 text-sm font-semibold"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to orders
        </Link>
        <div className="card">
          <ErrorState
            title="Couldn't load this order"
            message={error || 'This order could not be found.'}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        </div>
      </div>
    );
  }

  const nextStatuses = NEXT_STATUSES[order.orderStatus] || [];
  const history = [...(order.statusHistory || [])].sort(
    (a, b) => new Date(a.changedAt).getTime() - new Date(b.changedAt).getTime(),
  );
  const totalItems = order.itemCount ?? order.items.reduce((sum, item) => sum + item.quantity, 0);
  const customer =
    order.customer && typeof order.customer === 'object' ? order.customer : null;
  const customerName = customer?.name || order.shippingAddress.fullName || 'Customer';
  const customerPhone = customer?.phone || order.shippingAddress.phone || '';
  const trackingAwb = order.tracking?.awb || order.tracking?.trackingNumber || '';
  const trackingLabelUrl = order.tracking?.labelUrl || shipmentInfo?.labelUrl || '';
  const trackingUrl = order.tracking?.trackingUrl || shipmentInfo?.trackingUrl || '';
  const trackingLabelPending =
    Boolean(order.tracking?.labelPending) || Boolean(shipmentInfo?.labelPending);
  const trackingLabelError = order.tracking?.labelError || shipmentInfo?.labelError || '';
  const hasTracking = Boolean(
    order.tracking &&
      (order.tracking.courier ||
        order.tracking.trackingNumber ||
        order.tracking.trackingUrl ||
        order.tracking.awb),
  );
  const onlinePaymentPending =
    order.paymentMethod === 'Razorpay' &&
    order.paymentStatus !== 'Paid' &&
    order.orderStatus !== 'Cancelled';

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <Link
          to="/admin/orders"
          className="link-quiet inline-flex items-center gap-1.5 text-sm font-semibold"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to orders
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Order details</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
            #{order.orderNumber}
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
      </header>

      {order.orderStatus === 'Cancelled' ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-900">
          <p className="font-bold">This order was cancelled</p>
          {order.cancelledAt ? (
            <p className="mt-0.5">Cancelled on {formatDateTime(order.cancelledAt)}</p>
          ) : null}
          {order.cancelReason ? <p className="mt-0.5">Reason: {order.cancelReason}</p> : null}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="card overflow-hidden">
            <div className="border-b border-plum-900/10 px-5 py-4">
              <h2 className="font-display text-xl font-bold text-plum-950">
                Items in this order
              </h2>
            </div>
            <ul className="divide-y divide-plum-900/10 px-5">
              {order.items.map((item, index) => (
                <li key={`${item.product}-${index}`} className="flex gap-4 py-4">
                  <Link
                    to={`/product/${item.slug}`}
                    className="h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-plum-900/10 bg-plum-100"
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
              Status history
            </h2>
            {history.length === 0 ? (
              <p className="mt-3 text-sm text-plum-600">No status updates recorded yet.</p>
            ) : (
              <ol className="mt-5 space-y-5 border-l border-plum-900/10 pl-6">
                {history.map((entry, index) => {
                  const latest = index === history.length - 1;
                  return (
                    <li key={`${entry.status}-${entry.changedAt}-${index}`} className="relative">
                      <span
                        className={`absolute top-1 -left-[31px] h-3 w-3 rounded-full ring-4 ${
                          latest ? 'bg-plum-800 ring-plum-100' : 'bg-plum-300 ring-white'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <p className={`text-sm font-bold ${latest ? 'text-plum-950' : 'text-plum-800'}`}>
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
              <h2 className="font-display text-xl font-bold text-plum-950">Customer note</h2>
              <p className="mt-2 text-sm leading-relaxed text-plum-700">{order.customerNote}</p>
            </section>
          ) : null}
        </div>

        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="font-display text-xl font-bold text-plum-950">Manage order</h2>
            <p className="mt-1 text-xs text-plum-600">
              Current status: <span className="font-bold text-plum-900">{order.orderStatus}</span>
            </p>
            {nextStatuses.length > 0 ? (
              <>
                <p className="mt-3 text-xs text-plum-600">
                  Allowed next statuses:{' '}
                  <span className="font-semibold text-plum-900">{nextStatuses.join(', ')}</span>
                </p>
                <button
                  type="button"
                  className="btn-primary mt-4 w-full"
                  onClick={() => setStatusModalOpen(true)}
                >
                  Update status
                </button>
              </>
            ) : (
              <p className="mt-3 rounded-xl bg-cream-100 px-3.5 py-3 text-xs leading-relaxed text-plum-600">
                This order is cancelled. No further status changes are possible.
              </p>
            )}
            {onlinePaymentPending ? (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900">
                Online payment is still {order.paymentStatus.toLowerCase()}. Fulfilment statuses
                are locked until the payment is confirmed.
              </p>
            ) : null}
          </section>

          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-plum-950">
              <Truck className="h-5 w-5 text-plum-600" aria-hidden="true" />
              NimbusPost shipment
            </h2>
            {trackingAwb ? (
              <div className="mt-3 space-y-2 text-sm">
                <p className="text-plum-700">
                  AWB:{' '}
                  <span className="font-mono font-bold text-plum-950">{trackingAwb}</span>
                </p>
                {order.tracking?.courier ? (
                  <p className="text-xs text-plum-600">
                    Courier: <span className="font-semibold text-plum-900">{order.tracking.courier}</span>
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2 pt-1">
                  {trackingLabelUrl ? (
                    <a
                      href={trackingLabelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-outline h-9 px-3.5 text-xs"
                    >
                      Download label
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="btn-outline h-9 px-3.5 text-xs"
                      disabled={retryingLabel}
                      onClick={() => void handleRetryLabel()}
                    >
                      {retryingLabel ? (
                        <Spinner className="h-3.5 w-3.5" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {retryingLabel ? 'Fetching…' : 'Retry label'}
                    </button>
                  )}
                  {trackingUrl ? (
                    <a
                      href={trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost h-9 px-3 text-xs"
                    >
                      Track
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : null}
                </div>
                {trackingLabelPending && !trackingLabelUrl ? (
                  <p className="text-[11px] text-amber-800">
                    {trackingLabelError || 'Label is pending — retry without re-booking.'}
                  </p>
                ) : null}
              </div>
            ) : order.orderStatus === 'Cancelled' ? (
              <p className="mt-3 rounded-xl bg-cream-100 px-3.5 py-3 text-xs text-plum-600">
                Cancelled orders cannot be shipped.
              </p>
            ) : (
              <>
                <p className="mt-1 text-xs text-plum-600">
                  Book a shipment with NimbusPost to get an AWB and printable label.
                </p>
                <button
                  type="button"
                  className="btn-primary mt-3 w-full"
                  disabled={shipping || onlinePaymentPending}
                  onClick={() => void handleCreateShipment()}
                >
                  {shipping ? (
                    <Spinner className="h-4 w-4" />
                  ) : (
                    <PackageCheck className="h-4 w-4" aria-hidden="true" />
                  )}
                  {shipping ? 'Booking shipment…' : 'Create shipment'}
                </button>
                {onlinePaymentPending ? (
                  <p className="mt-2 text-[11px] text-amber-800">
                    Payment must be confirmed before booking a shipment.
                  </p>
                ) : null}
              </>
            )}
            {shipmentError ? (
              <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {shipmentError}
              </p>
            ) : null}
          </section>

          <section className="card p-5">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-plum-950">
              <User className="h-5 w-5 text-plum-600" aria-hidden="true" />
              Customer
            </h2>
            <div className="mt-3 space-y-1.5 text-sm">
              <p className="font-bold text-plum-950">{customerName}</p>
              {customer?.email ? (
                <p className="flex items-center gap-1.5 text-xs text-plum-600">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <a href={`mailto:${customer.email}`} className="link-quiet text-xs">
                    {customer.email}
                  </a>
                </p>
              ) : null}
              {customerPhone ? (
                <p className="flex items-center gap-1.5 text-xs text-plum-600">
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <a href={`tel:${customerPhone}`} className="link-quiet text-xs">
                    {customerPhone}
                  </a>
                </p>
              ) : null}
              {!customer ? (
                <p className="text-[11px] text-plum-500">Guest / account details unavailable.</p>
              ) : null}
              {customerPhone ? (
                <a
                  href={customerWhatsAppUrl(
                    customerPhone,
                    `Hello ${customerName}, this is Brundavan Fashions regarding your order #${order.orderNumber}.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Chat on WhatsApp
                </a>
              ) : null}
            </div>
          </section>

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
                {order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Razorpay (online)'}
              </span>
              <StatusBadge status={order.paymentStatus} kind="payment" />
            </div>
            {order.paidAt ? (
              <p className="mt-2 text-xs text-plum-500">Paid on {formatDateTime(order.paidAt)}</p>
            ) : null}
            {order.razorpay?.orderId || order.razorpay?.paymentId ? (
              <div className="mt-2 space-y-0.5 text-[11px] break-all text-plum-500">
                {order.razorpay.orderId ? <p>Razorpay order: {order.razorpay.orderId}</p> : null}
                {order.razorpay.paymentId ? (
                  <p>Razorpay payment: {order.razorpay.paymentId}</p>
                ) : null}
              </div>
            ) : null}
            <p className="mt-2 text-[11px] text-plum-500">
              Stock {order.stockDeducted ? 'reserved for this order' : 'not reserved'}
              {order.stockRestoredAt ? ` · restored ${formatDateTime(order.stockRestoredAt)}` : ''}
            </p>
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

          {hasTracking && order.tracking ? (
            <section className="card p-5">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold text-plum-950">
                <Truck className="h-5 w-5 text-plum-600" aria-hidden="true" />
                Shipment tracking
              </h2>
              <div className="mt-3 space-y-1.5 text-sm">
                {order.tracking.courier ? (
                  <p className="text-plum-700">
                    Courier:{' '}
                    <span className="font-semibold text-plum-950">{order.tracking.courier}</span>
                  </p>
                ) : null}
                {order.tracking.trackingNumber ? (
                  <p className="text-plum-700">
                    Tracking no:{' '}
                    <span className="font-mono font-semibold text-plum-950">
                      {order.tracking.trackingNumber}
                    </span>
                  </p>
                ) : null}
                {order.tracking.trackingUrl ? (
                  <a
                    href={order.tracking.trackingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-quiet mt-2 inline-flex items-center gap-1.5 text-sm font-bold"
                  >
                    Track shipment
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            </section>
          ) : null}
        </aside>
      </div>

      {statusModalOpen ? (
        <OrderStatusModal
          order={order}
          onClose={() => setStatusModalOpen(false)}
          onUpdated={handleUpdated}
        />
      ) : null}
    </div>
  );
}
