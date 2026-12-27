import { AlertCircle, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { errorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/format';
import { orderService } from '../../services/order.service';
import type { Order } from '../../types';
import { Modal, Spinner } from '../common/ui';

interface CancelOrderModalProps {
  order: Order;
  onClose: () => void;
  onCancelled: (order: Order) => void;
}

export function CancelOrderModal({ order, onClose, onCancelled }: CancelOrderModalProps) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isPaidOnline = order.paymentMethod === 'Razorpay' && order.paymentStatus === 'Paid';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const updated = await orderService.cancel(order.id, reason.trim() || undefined);
      onCancelled(updated);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!submitting) onClose();
      }}
      title="Cancel this order?"
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Order #{order.orderNumber} will be cancelled.
            </p>
            <p className="mt-1 text-amber-800">
              {isPaidOnline
                ? `Your payment of ${formatCurrency(order.totalAmount)} will be marked for refund to your original payment method. Please contact our support team for refund updates.`
                : order.paymentMethod === 'COD'
                  ? 'No payment has been collected for this Cash on Delivery order, so no refund is needed. Reserved stock will be released.'
                  : 'Any amount already paid will be marked for refund to your original payment method.'}
            </p>
          </div>
        </div>

        <div>
          <label htmlFor="cancel-reason" className="label">
            Reason for cancelling <span className="font-normal text-plum-500">(optional)</span>
          </label>
          <textarea
            id="cancel-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={300}
            rows={3}
            className="input resize-none"
            placeholder="Tell us why you're cancelling so we can improve…"
          />
        </div>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={submitting} className="btn-outline">
            Keep order
          </button>
          <button type="submit" disabled={submitting} className="btn-danger">
            {submitting ? <Spinner className="h-4 w-4" /> : null}
            Cancel order
          </button>
        </div>
      </form>
    </Modal>
  );
}
