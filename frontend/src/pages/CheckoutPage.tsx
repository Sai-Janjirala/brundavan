import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  Check,
  CreditCard,
  MapPin,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AddressModal } from '../components/checkout/AddressModal';
import { AuthGate } from '../components/common/AuthGate';
import { EmptyState, Spinner } from '../components/common/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { errorMessage } from '../lib/api';
import {
  addressToForm,
  formToAddressInput,
  formToShippingAddress,
  formatAddressLine,
} from '../lib/address';
import { env, FALLBACK_PAYMENT_SETTINGS } from '../lib/config';
import { createIdempotencyKey, formatCurrency } from '../lib/format';
import { openRazorpayCheckout } from '../lib/razorpay';
import type { RazorpaySuccessResponse } from '../lib/razorpay';
import { EMPTY_ADDRESS_FORM, normalizePhoneInput } from '../lib/validation';
import type { AddressFormValues } from '../lib/validation';
import { addressService } from '../services/address.service';
import { orderService } from '../services/order.service';
import { paymentService } from '../services/payment.service';
import type {
  CreateOrderPayload,
  PaymentConfig,
  PaymentMethod,
} from '../types';

const FALLBACK_CONFIG: PaymentConfig = {
  configured: false,
  razorpayEnabled: false,
  codEnabled: false,
  keyId: env.razorpayKeyId,
  currency: 'INR',
  name: env.brandName,
  description: 'Brundavan Fashions order',
  shippingFee: FALLBACK_PAYMENT_SETTINGS.shippingFee,
  freeShippingThreshold: FALLBACK_PAYMENT_SETTINGS.freeShippingThreshold,
  codFee: FALLBACK_PAYMENT_SETTINGS.codFee,
};

function CheckoutContent() {
  const { user, refreshUser } = useAuth();
  const { items, itemCount, subtotal, clearCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configWarning, setConfigWarning] = useState('');
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [note, setNote] = useState('');
  const [orderError, setOrderError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());

  const addresses = useMemo(() => user?.addresses ?? [], [user]);

  useEffect(() => {
    refreshUser().catch(() => {
      // Keep showing cached profile/addresses if the refresh fails.
    });
  }, [refreshUser]);

  useEffect(() => {
    let cancelled = false;
    setConfigLoading(true);
    paymentService
      .getConfig()
      .then((config) => {
        if (cancelled) return;
        setPaymentConfig(config);
        setConfigWarning('');
      })
      .catch(() => {
        if (cancelled) return;
        setPaymentConfig(FALLBACK_CONFIG);
        setConfigWarning(
          'We could not load live payment settings. Please refresh to try again.',
        );
      })
      .finally(() => {
        if (!cancelled) setConfigLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (addresses.length === 0) {
      if (selectedAddressId) setSelectedAddressId('');
      return;
    }
    if (addresses.some((address) => address.id === selectedAddressId)) return;
    const preferred = addresses.find((address) => address.isDefault) || addresses[0];
    setSelectedAddressId(preferred.id);
  }, [addresses, selectedAddressId]);

  const config = paymentConfig ?? FALLBACK_CONFIG;
  const codAvailable = config.codEnabled;
  const razorpayAvailable =
    config.razorpayEnabled && config.configured && Boolean(config.keyId || env.razorpayKeyId);

  useEffect(() => {
    if (!paymentConfig) return;
    if (paymentMethod === 'COD' && !codAvailable && razorpayAvailable) {
      setPaymentMethod('Razorpay');
    } else if (paymentMethod === 'Razorpay' && !razorpayAvailable && codAvailable) {
      setPaymentMethod('COD');
    }
  }, [paymentConfig, paymentMethod, codAvailable, razorpayAvailable]);

  useEffect(() => {
    idempotencyKeyRef.current = createIdempotencyKey();
  }, [paymentMethod, selectedAddressId]);

  const selectedAddress = addresses.find((address) => address.id === selectedAddressId) || null;

  const shippingFee = subtotal >= config.freeShippingThreshold ? 0 : config.shippingFee;
  const codFee = paymentMethod === 'COD' ? config.codFee : 0;
  const total = subtotal + shippingFee + codFee;
  const noPaymentMethodAvailable = configLoading
    ? false
    : paymentMethod === 'COD'
      ? !codAvailable
      : !razorpayAvailable;

  const canPlaceOrder =
    Boolean(selectedAddress) &&
    items.length > 0 &&
    !submitting &&
    !configLoading &&
    (paymentMethod === 'COD' ? codAvailable : razorpayAvailable);

  const handleAddAddress = async (values: AddressFormValues) => {
    const result = await addressService.add(formToAddressInput(values));
    await refreshUser();
    setSelectedAddressId(result.address.id);
    setAddressModalOpen(false);
    showToast('Delivery address added.', 'success');
  };

  const handlePlaceOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setOrderError('');
    if (!selectedAddress) {
      setOrderError('Please add or select a delivery address to continue.');
      return;
    }
    if (!canPlaceOrder && !submitting) {
      if (noPaymentMethodAvailable) {
        setOrderError(
          'Payments are temporarily unavailable. Please try again in a little while or contact us on WhatsApp.',
        );
      }
      return;
    }
    if (submitting) return;

    setSubmitting(true);
    try {
      const payload: CreateOrderPayload = {
        items: items.map((item) => ({ product: item.productId, quantity: item.quantity })),
        shippingAddress: formToShippingAddress(addressToForm(selectedAddress)),
        paymentMethod,
        customerNote: note.trim() || undefined,
      };

      const result = await orderService.createOrder(payload, idempotencyKeyRef.current);

      if (result.payment.method === 'COD') {
        clearCart();
        showToast('Order placed successfully!', 'success');
        navigate(`/orders/${result.order.id}?placed=1`);
        return;
      }

      const payment = result.payment;
      if (!payment.configured || !payment.razorpayOrderId) {
        setOrderError(
          'Online payments are not available right now. Your order is saved — please contact us on WhatsApp.',
        );
        return;
      }

      let razorpayResponse: RazorpaySuccessResponse | undefined;
      try {
        razorpayResponse = await openRazorpayCheckout({
          keyId: payment.keyId || config.keyId || env.razorpayKeyId,
          amountPaise: payment.amountPaise,
          currency: payment.currency || 'INR',
          name: env.brandName,
          description: payment.description || `Order ${payment.orderNumber}`,
          orderId: payment.razorpayOrderId,
          prefill: {
            name: payment.prefill?.name || selectedAddress.fullName,
            contact: payment.prefill?.contact || selectedAddress.phone,
            email: user?.email || undefined,
          },
          notes: {
            orderNumber: payment.orderNumber,
            orderId: payment.orderId,
          },
        });
      } catch (payError) {
        if (
          payError instanceof Error &&
          (payError.name === 'RazorpayDismissedError' ||
            payError.name === 'RazorpayPaymentError' ||
            payError.name === 'RazorpayLoadError')
        ) {
          setOrderError(
            payError.name === 'RazorpayDismissedError'
              ? 'The payment window was closed before completing payment. Your order is saved — click "Pay securely" to try again.'
              : payError.message,
          );
          return;
        }
        throw payError;
      }
      if (!razorpayResponse) {
        setOrderError('Payment was not completed. Please try again.');
        return;
      }

      try {
        await paymentService.verify({
          orderId: result.order.id,
          razorpayOrderId: razorpayResponse.razorpay_order_id,
          razorpayPaymentId: razorpayResponse.razorpay_payment_id,
          razorpaySignature: razorpayResponse.razorpay_signature,
        });
      } catch (verifyError) {
        clearCart();
        showToast(
          `We couldn't confirm your payment automatically: ${errorMessage(verifyError)} Please check your order and contact us if any amount was deducted.`,
          'error',
        );
        navigate(`/orders/${result.order.id}`);
        return;
      }

      clearCart();
      showToast('Payment successful! Your order is confirmed.', 'success');
      navigate(`/orders/${result.order.id}?paid=1`);
    } catch (error) {
      setOrderError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="container-page py-12">
        <div className="card mx-auto max-w-xl">
          <EmptyState
            title="Your bag is empty"
            description="Add a saree to your bag before heading to checkout."
            action={
              <Link to="/shop" className="btn-primary">
                Explore sarees
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const buttonLabel = submitting
    ? paymentMethod === 'COD'
      ? 'Placing your order…'
      : 'Opening secure payment…'
    : paymentMethod === 'COD'
      ? `Place order · ${formatCurrency(total)}`
      : `Pay securely · ${formatCurrency(total)}`;

  return (
    <div className="container-page py-8">
      <div className="mb-6">
        <Link
          to="/cart"
          className="link-quiet inline-flex items-center gap-1.5 text-sm font-semibold"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to bag
        </Link>
        <h1 className="mt-3 font-display text-3xl font-bold text-plum-950 sm:text-4xl">Checkout</h1>
        <p className="mt-1 text-sm text-plum-600">
          Review your delivery address and choose how you&apos;d like to pay.
        </p>
      </div>

      <form onSubmit={handlePlaceOrder} noValidate className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold text-plum-950">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-plum-800 text-xs font-bold text-white">
                  1
                </span>
                Delivery address
              </h2>
              {addresses.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setAddressModalOpen(true)}
                  className="btn-outline h-9 px-3 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add new address
                </button>
              ) : null}
            </div>

            {addresses.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-plum-300 bg-plum-50/50 p-6 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-plum-100 text-plum-700">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="font-semibold text-plum-900">No delivery address saved yet</p>
                <p className="mt-1 text-sm text-plum-600">
                  Add your delivery address and mobile number for order updates.
                </p>
                <button
                  type="button"
                  onClick={() => setAddressModalOpen(true)}
                  className="btn-primary mt-4"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add delivery address
                </button>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {addresses.map((address) => {
                  const selected = address.id === selectedAddressId;
                  return (
                    <button
                      key={address.id}
                      type="button"
                      onClick={() => setSelectedAddressId(address.id)}
                      aria-pressed={selected}
                      className={`relative rounded-2xl border p-4 text-left transition ${
                        selected
                          ? 'border-plum-700 bg-plum-50/70 ring-2 ring-plum-700/15'
                          : 'border-plum-900/10 bg-white hover:border-plum-300 hover:bg-plum-50/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="chip border-plum-200 bg-white text-plum-800">
                          {address.label || 'Home'}
                        </span>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            selected
                              ? 'border-plum-700 bg-plum-700 text-white'
                              : 'border-plum-300 bg-white text-transparent'
                          }`}
                          aria-hidden="true"
                        >
                          <Check className="h-3 w-3" />
                        </span>
                      </div>
                      {address.isDefault ? (
                        <span className="mt-2 inline-block text-[10px] font-bold tracking-wide text-gold-700 uppercase">
                          Default address
                        </span>
                      ) : null}
                      <p className="mt-2 text-sm font-bold text-plum-950">{address.fullName}</p>
                      <p className="mt-0.5 text-xs font-medium text-plum-600">{address.phone}</p>
                      <p className="mt-1.5 text-xs leading-relaxed text-plum-600">
                        {formatAddressLine(address)}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-plum-950">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-plum-800 text-xs font-bold text-white">
                2
              </span>
              Payment method
            </h2>

            {configWarning ? (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                {configWarning}
              </p>
            ) : null}

            {configLoading ? (
              <div className="mt-4 flex items-center gap-2 text-sm text-plum-600">
                <Spinner className="h-4 w-4" />
                Loading payment options…
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {codAvailable ? (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('COD')}
                    disabled={!codAvailable}
                    aria-pressed={paymentMethod === 'COD'}
                    className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      paymentMethod === 'COD'
                        ? 'border-plum-700 bg-plum-50/70 ring-2 ring-plum-700/15'
                        : 'border-plum-900/10 bg-white hover:border-plum-300'
                    }`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold-100 text-gold-700">
                      <Banknote className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-bold text-plum-950">Cash on Delivery</span>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            paymentMethod === 'COD'
                              ? 'border-plum-700 bg-plum-700 text-white'
                              : 'border-plum-300 text-transparent'
                          }`}
                          aria-hidden="true"
                        >
                          <Check className="h-3 w-3" />
                        </span>
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-plum-600">
                        Pay in cash or UPI when your saree is delivered.
                        {config.codFee > 0
                          ? ` A handling fee of ${formatCurrency(config.codFee)} applies.`
                          : ' No extra fee.'}
                      </span>
                    </span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => setPaymentMethod('Razorpay')}
                  disabled={!razorpayAvailable}
                  aria-pressed={paymentMethod === 'Razorpay'}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    paymentMethod === 'Razorpay'
                      ? 'border-plum-700 bg-plum-50/70 ring-2 ring-plum-700/15'
                      : 'border-plum-900/10 bg-white hover:border-plum-300'
                  }`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-plum-100 text-plum-700">
                    <CreditCard className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-bold text-plum-950">Pay securely online</span>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                          paymentMethod === 'Razorpay'
                            ? 'border-plum-700 bg-plum-700 text-white'
                            : 'border-plum-300 text-transparent'
                        }`}
                        aria-hidden="true"
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-plum-600">
                      UPI, credit/debit cards, netbanking &amp; wallets via Razorpay.
                      {!razorpayAvailable
                        ? ' Online payments are currently unavailable.'
                        : ''}
                    </span>
                  </span>
                </button>

                {noPaymentMethodAvailable ? (
                  <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    No payment method is available right now. Please contact us on WhatsApp for
                    assistance.
                  </p>
                ) : null}
              </div>
            )}
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-plum-950">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-plum-800 text-xs font-bold text-white">
                3
              </span>
              Order note
            </h2>
            <label htmlFor="order-note" className="sr-only">
              Order note
            </label>
            <textarea
              id="order-note"
              value={note}
              onChange={(event) => setNote(event.target.value.slice(0, 300))}
              rows={3}
              maxLength={300}
              className="input mt-4 resize-none"
              placeholder="Any special instructions for delivery or blouse stitching? (optional)"
            />
            <p className="mt-1.5 text-right text-[11px] text-plum-500">{note.length}/300</p>
          </section>
        </div>

        <aside>
          <div className="card sticky top-28 p-5">
            <h2 className="font-display text-xl font-bold text-plum-950">Order summary</h2>
            <p className="mt-0.5 text-xs text-plum-500">
              {itemCount} {itemCount === 1 ? 'item' : 'items'} in your bag
            </p>

            <ul className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
              {items.map((item) => (
                <li key={item.productId} className="flex gap-3">
                  <div className="h-16 w-13 shrink-0 overflow-hidden rounded-xl bg-plum-100">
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
                          className="h-auto w-9 opacity-85"
                        />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-xs leading-snug font-semibold text-plum-950">
                      {item.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-plum-500">
                      Qty {item.quantity} × {formatCurrency(item.price)}
                    </p>
                  </div>
                  <p className="text-xs font-bold text-plum-950">
                    {formatCurrency(item.price * item.quantity)}
                  </p>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 border-t border-plum-900/10 pt-4 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-plum-600">
                  Subtotal ({itemCount} {itemCount === 1 ? 'item' : 'items'})
                </dt>
                <dd className="font-semibold text-plum-950">{formatCurrency(subtotal)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-plum-600">Shipping</dt>
                <dd className="font-semibold text-plum-950">
                  {shippingFee === 0 ? (
                    <span className="text-emerald-700">Free</span>
                  ) : (
                    formatCurrency(shippingFee)
                  )}
                </dd>
              </div>
              {codFee > 0 ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-plum-600">COD handling fee</dt>
                  <dd className="font-semibold text-plum-950">{formatCurrency(codFee)}</dd>
                </div>
              ) : null}
            </dl>

            {subtotal < config.freeShippingThreshold && shippingFee > 0 ? (
              <p className="mt-3 rounded-xl bg-gold-100/70 px-3 py-2 text-xs leading-relaxed text-plum-700">
                Add {formatCurrency(config.freeShippingThreshold - subtotal)} more to unlock free
                shipping.
              </p>
            ) : null}

            <div className="mt-4 flex items-baseline justify-between border-t border-plum-900/10 pt-4">
              <span className="font-bold text-plum-950">Total payable</span>
              <span className="text-2xl font-bold text-plum-950">{formatCurrency(total)}</span>
            </div>

            {orderError ? (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{orderError}</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={!canPlaceOrder}
              className="btn-primary mt-4 h-12 w-full text-base"
            >
              {submitting ? <Spinner className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
              {buttonLabel}
            </button>

            <p className="mt-2.5 text-center text-[11px] leading-relaxed text-plum-500">
              By placing this order you agree to receive order updates on WhatsApp or SMS. Your
              payment details are handled securely by Razorpay.
            </p>
          </div>
        </aside>
      </form>

      {addressModalOpen ? (
        <AddressModal
          title="Add delivery address"
          initialValues={{
            ...EMPTY_ADDRESS_FORM,
            fullName: user?.name?.trim() || '',
            phone: user?.phone ? normalizePhoneInput(user.phone) : '',
          }}
          submitLabel="Save & deliver here"
          onClose={() => setAddressModalOpen(false)}
          onSubmit={handleAddAddress}
        />
      ) : null}
    </div>
  );
}

export function CheckoutPage() {
  useDocumentTitle('Checkout');
  return (
    <AuthGate
      title="Sign in to checkout"
      description="Sign in securely to add a delivery address and place your order."
    >
      <CheckoutContent />
    </AuthGate>
  );
}
