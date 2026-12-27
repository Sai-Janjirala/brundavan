import { AlertTriangle, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { errorMessage, fieldErrorMap } from '../../lib/api';
import { adminService } from '../../services/admin.service';
import type { Order, OrderStatus, UpdateOrderStatusPayload } from '../../types';
import { FormField, Modal, Spinner, StatusBadge } from '../common/ui';

const ADMIN_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  Placed: ['Packed', 'Cancelled'],
  Packed: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered', 'Cancelled'],
  Delivered: ['Cancelled'],
  Cancelled: [],
};

const TRACKING_URL_REGEX = /^https?:\/\/\S+$/i;

export function OrderStatusModal({
  order,
  onClose,
  onUpdated,
}: {
  order: Order;
  onClose: () => void;
  onUpdated: (order: Order) => void;
}) {
  const nextStatuses = ADMIN_TRANSITIONS[order.orderStatus] || [];
  const [status, setStatus] = useState<OrderStatus>(nextStatuses[0] ?? order.orderStatus);
  const [note, setNote] = useState('');
  const [courier, setCourier] = useState(order.tracking?.courier ?? '');
  const [trackingNumber, setTrackingNumber] = useState(order.tracking?.trackingNumber ?? '');
  const [trackingUrl, setTrackingUrl] = useState(order.tracking?.trackingUrl ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const showTracking = status === 'Shipped' || status === 'Delivered';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    const nextErrors: Record<string, string> = {};

    if (!nextStatuses.includes(status)) {
      nextErrors.status = 'Choose a valid next status.';
    }
    if (note.trim().length > 300) nextErrors.note = 'Note cannot exceed 300 characters.';

    if (showTracking) {
      if (courier.trim().length > 80) nextErrors['tracking.courier'] = 'Courier name cannot exceed 80 characters.';
      if (trackingNumber.trim().length > 80) {
        nextErrors['tracking.trackingNumber'] = 'Tracking number cannot exceed 80 characters.';
      }
      if (trackingUrl.trim()) {
        if (!TRACKING_URL_REGEX.test(trackingUrl.trim())) {
          nextErrors['tracking.trackingUrl'] = 'Tracking URL must start with http:// or https://.';
        } else if (trackingUrl.trim().length > 500) {
          nextErrors['tracking.trackingUrl'] = 'Tracking URL cannot exceed 500 characters.';
        }
      }
    }

    if (
      ['Packed', 'Shipped', 'Delivered'].includes(status) &&
      order.paymentMethod === 'Razorpay' &&
      order.paymentStatus !== 'Paid'
    ) {
      nextErrors.status =
        'Online payment for this order is still pending. It must be paid before this status can be set.';
    }
    if (
      ['Packed', 'Shipped', 'Delivered'].includes(status) &&
      order.paymentMethod === 'Razorpay' &&
      order.paymentStatus === 'Paid' &&
      !order.stockDeducted
    ) {
      nextErrors.status =
        'Stock for this order was not reserved. Resolve the stock issue or cancel the order before fulfilling it.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload: UpdateOrderStatusPayload = { status };
    if (note.trim()) payload.note = note.trim();
    if (showTracking) {
      const tracking: { courier?: string; trackingNumber?: string; trackingUrl?: string } = {};
      if (courier.trim()) tracking.courier = courier.trim();
      if (trackingNumber.trim()) tracking.trackingNumber = trackingNumber.trim();
      if (trackingUrl.trim()) tracking.trackingUrl = trackingUrl.trim();
      if (Object.keys(tracking).length > 0) payload.tracking = tracking;
    }

    setSaving(true);
    try {
      const updated = await adminService.updateOrderStatus(order.id, payload);
      onUpdated(updated);
    } catch (error) {
      setErrors(fieldErrorMap(error));
      setFormError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const clearError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title="Update order status"
      subtitle={`Order #${order.orderNumber}`}
      size="md"
    >
      {nextStatuses.length === 0 ? (
        <div className="space-y-5">
          <p className="rounded-xl border border-plum-900/10 bg-cream-100 px-4 py-3 text-sm text-plum-700">
            This order is cancelled and cannot be moved to another status.
          </p>
          <div className="flex justify-end">
            <button type="button" className="btn-outline" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {formError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
            >
              {formError}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-cream-100 px-4 py-3 text-sm text-plum-700">
            <span className="text-xs font-semibold tracking-wide text-plum-500 uppercase">
              Current
            </span>
            <StatusBadge status={order.orderStatus} />
            <ArrowRight className="h-4 w-4 text-plum-400" aria-hidden="true" />
            <span className="text-xs font-semibold tracking-wide text-plum-500 uppercase">
              New
            </span>
            <StatusBadge status={status} />
          </div>

          <fieldset>
            <legend className="label">Next status</legend>
            <div className="flex flex-wrap gap-2">
              {nextStatuses.map((next) => {
                const active = status === next;
                const isCancel = next === 'Cancelled';
                return (
                  <button
                    key={next}
                    type="button"
                    onClick={() => {
                      setStatus(next);
                      clearError('status');
                    }}
                    aria-pressed={active}
                    className={`chip ${
                      active
                        ? isCancel
                          ? 'border-rose-500 bg-rose-600 text-white'
                          : 'border-plum-700 bg-plum-800 text-white'
                        : isCancel
                          ? 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50'
                          : 'border-plum-900/15 bg-white text-plum-700 hover:bg-plum-50'
                    }`}
                  >
                    {next}
                  </button>
                );
              })}
            </div>
            {errors.status ? (
              <p className="field-error" role="alert">
                {errors.status}
              </p>
            ) : null}
          </fieldset>

          {status === 'Cancelled' ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <p>
                Cancelling this order restores any reserved stock.
                {order.paymentStatus === 'Paid'
                  ? order.paymentMethod === 'Razorpay'
                    ? ' The order will be marked Refunded — process the refund from your Razorpay dashboard.'
                    : ' The order will be marked Refunded — arrange the cash refund with the customer.'
                  : ' No payment has been captured for this order.'}
              </p>
            </div>
          ) : null}

          {status === 'Delivered' && order.paymentMethod === 'COD' && order.paymentStatus === 'Pending' ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs leading-relaxed text-emerald-900">
              Marking this COD order as Delivered will also record the payment as Paid.
            </div>
          ) : null}

          {showTracking ? (
            <div className="space-y-4 rounded-xl border border-plum-900/10 bg-cream-50 p-4">
              <div>
                <p className="text-sm font-bold text-plum-950">Shipment tracking</p>
                <p className="mt-0.5 text-xs text-plum-500">
                  Optional details shown to the customer on their order page.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  label="Courier"
                  htmlFor="os-courier"
                  error={errors['tracking.courier'] || errors.tracking}
                >
                  <input
                    id="os-courier"
                    className="input"
                    value={courier}
                    onChange={(event) => {
                      setCourier(event.target.value);
                      clearError('tracking.courier');
                    }}
                    maxLength={80}
                    placeholder="e.g. Delhivery, India Post"
                  />
                </FormField>
                <FormField
                  label="Tracking number"
                  htmlFor="os-tracking-number"
                  error={errors['tracking.trackingNumber']}
                >
                  <input
                    id="os-tracking-number"
                    className="input"
                    value={trackingNumber}
                    onChange={(event) => {
                      setTrackingNumber(event.target.value);
                      clearError('tracking.trackingNumber');
                    }}
                    maxLength={80}
                    placeholder="e.g. AWB123456789"
                  />
                </FormField>
                <FormField
                  label="Tracking URL"
                  htmlFor="os-tracking-url"
                  error={errors['tracking.trackingUrl']}
                  className="sm:col-span-2"
                >
                  <input
                    id="os-tracking-url"
                    type="url"
                    className="input"
                    value={trackingUrl}
                    onChange={(event) => {
                      setTrackingUrl(event.target.value);
                      clearError('tracking.trackingUrl');
                    }}
                    maxLength={500}
                    placeholder="https://…"
                  />
                </FormField>
              </div>
            </div>
          ) : null}

          <FormField
            label="Note"
            htmlFor="os-note"
            error={errors.note}
            hint="Optional. Added to the order status history."
          >
            <textarea
              id="os-note"
              rows={2}
              className="input resize-y"
              value={note}
              onChange={(event) => {
                setNote(event.target.value);
                clearError('note');
              }}
              maxLength={300}
              placeholder={
                status === 'Shipped'
                  ? 'e.g. Handed over to courier'
                  : status === 'Delivered'
                    ? 'e.g. Delivered to customer'
                    : status === 'Packed'
                      ? 'e.g. Quality checked and packed'
                      : 'Reason for cancellation (optional)'
              }
            />
          </FormField>

          <div className="flex flex-wrap justify-end gap-2 border-t border-plum-900/10 pt-4">
            <button type="button" className="btn-outline" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button
              type="submit"
              className={status === 'Cancelled' ? 'btn-danger' : 'btn-primary'}
              disabled={saving}
            >
              {saving ? (
                <>
                  <Spinner className="h-4 w-4" />
                  Updating…
                </>
              ) : status === 'Cancelled' ? (
                'Cancel order'
              ) : (
                `Mark as ${status}`
              )}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
