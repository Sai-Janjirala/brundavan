import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, QuantityStepper } from '../components/common/ui';
import { useCart } from '../context/CartContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { FALLBACK_PAYMENT_SETTINGS, MAX_QTY_PER_ITEM } from '../lib/config';
import { formatCurrency } from '../lib/format';
import { paymentService } from '../services/payment.service';
import type { PaymentConfig } from '../types';

export function CartPage() {
  useDocumentTitle('Shopping Bag');

  const { items, itemCount, subtotal, mrpTotal, updateQuantity, removeItem } = useCart();
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);

  useEffect(() => {
    let cancelled = false;
    paymentService
      .getConfig()
      .then((config) => {
        if (!cancelled) setPaymentConfig(config);
      })
      .catch(() => {
        // Keep fallback payment settings when live config is unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (items.length === 0) {
    return (
      <div className="container-page py-12">
        <div className="card mx-auto max-w-xl">
          <EmptyState
            icon={<ShoppingBag className="h-7 w-7" aria-hidden="true" />}
            title="Your bag is feeling light"
            description="Add a saree or two that catch your eye — your favourites will wait for you right here."
            action={
              <Link to="/shop" className="btn-primary">
                Explore sarees
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const savings = Math.max(0, mrpTotal - subtotal);
  const shippingConfig = paymentConfig ?? FALLBACK_PAYMENT_SETTINGS;
  const freeShippingThreshold = shippingConfig.freeShippingThreshold;
  const shippingFee =
    subtotal >= freeShippingThreshold ? 0 : shippingConfig.shippingFee;
  const estimatedTotal = subtotal + shippingFee;

  return (
    <div className="container-page py-8">
      <h1 className="font-display text-3xl font-bold text-plum-950 sm:text-4xl">Shopping Bag</h1>
      <p className="mt-1 text-sm text-plum-600">
        {itemCount} {itemCount === 1 ? 'item' : 'items'} in your bag
      </p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {items.map((item) => {
            const maxQty = Math.max(1, Math.min(item.stock, MAX_QTY_PER_ITEM));
            const overStock = item.stock <= 0 || item.quantity > item.stock;
            return (
              <article
                key={item.productId}
                className="card flex gap-4 p-4 transition hover:shadow-md"
              >
                <Link
                  to={`/product/${item.slug}`}
                  className="h-28 w-24 shrink-0 overflow-hidden rounded-xl bg-plum-100 sm:h-32 sm:w-28"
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
                        className="h-auto w-14 opacity-85"
                      />
                    </div>
                  )}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold tracking-[0.12em] text-plum-500 uppercase">
                        {item.categoryName || 'Saree'}
                      </p>
                      <Link
                        to={`/product/${item.slug}`}
                        className="mt-0.5 line-clamp-2 font-display text-base leading-snug font-bold text-plum-950 hover:text-plum-700"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-1.5 text-sm text-plum-700">
                        {formatCurrency(item.price)}
                        {item.mrp > item.price ? (
                          <span className="ml-1.5 text-xs text-plum-400 line-through">
                            {formatCurrency(item.mrp)}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.productId)}
                      aria-label={`Remove ${item.name} from bag`}
                      className="rounded-full p-2 text-plum-500 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {overStock ? (
                    <p className="mt-1.5 text-xs font-medium text-rose-600">
                      {item.stock <= 0
                        ? 'This saree just went out of stock. Please remove it from your bag.'
                        : `Only ${item.stock} available. Please reduce the quantity.`}
                    </p>
                  ) : null}

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
                    <QuantityStepper
                      value={item.quantity}
                      onChange={(next) => updateQuantity(item.productId, next)}
                      min={1}
                      max={maxQty}
                      size="sm"
                    />
                    <p className="text-sm font-bold text-plum-950">
                      {formatCurrency(item.price * item.quantity)}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}

          <div className="pt-1">
            <Link
              to="/shop"
              className="link-quiet inline-flex items-center gap-1.5 text-sm font-bold"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Continue shopping
            </Link>
          </div>
        </div>

        <aside>
          <div className="card sticky top-28 p-5">
            <h2 className="font-display text-xl font-bold text-plum-950">Order summary</h2>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-plum-600">
                  Subtotal ({itemCount} {itemCount === 1 ? 'item' : 'items'})
                </dt>
                <dd className="font-semibold text-plum-950">{formatCurrency(subtotal)}</dd>
              </div>
              {savings > 0 ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-plum-600">You save</dt>
                  <dd className="font-semibold text-emerald-700">-{formatCurrency(savings)}</dd>
                </div>
              ) : null}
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
            </dl>

            {shippingFee > 0 ? (
              <p className="mt-3 rounded-xl bg-gold-100/70 px-3 py-2 text-xs leading-relaxed text-plum-700">
                Add {formatCurrency(freeShippingThreshold - subtotal)} more to unlock free
                shipping.
              </p>
            ) : null}

            <div className="mt-4 flex items-baseline justify-between border-t border-plum-900/10 pt-4">
              <span className="font-bold text-plum-950">Estimated total</span>
              <span className="text-xl font-bold text-plum-950">
                {formatCurrency(estimatedTotal)}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-plum-500">
              Final shipping charges and payment options are confirmed at checkout.
            </p>

            <Link to="/checkout" className="btn-primary mt-5 h-12 w-full text-base">
              Proceed to checkout
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <ul className="mt-4 space-y-2 text-xs text-plum-600">
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-plum-700" aria-hidden="true" />
                Secure Razorpay payments
              </li>
              <li className="flex items-center gap-2">
                <Banknote className="h-4 w-4 text-plum-700" aria-hidden="true" />
                Cash on Delivery available
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
