import {
  Banknote,
  MessageCircle,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ProductCard } from '../components/catalog/ProductCard';
import {
  ErrorState,
  PageLoader,
  QuantityStepper,
} from '../components/common/ui';
import { useCart } from '../context/CartContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { errorMessage } from '../lib/api';
import { MAX_QTY_PER_ITEM, whatsappUrl } from '../lib/config';
import { formatCurrency } from '../lib/format';
import { catalogService } from '../services/catalog.service';
import type { ProductDetailData } from '../types';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { addItem } = useCart();

  const [data, setData] = useState<ProductDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const product = data?.product ?? null;
  const related = data?.related ?? [];

  useDocumentTitle(product?.name);

  useEffect(() => {
    if (!slug) {
      setError('This saree could not be found.');
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError('');
    catalogService
      .getProduct(slug)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setActiveImage(0);
        setQuantity(1);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setData(null);
        setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, reloadKey]);

  if (loading) {
    return (
      <div className="container-page">
        <PageLoader label="Loading saree details…" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container-page py-10">
        <div className="card">
          <ErrorState
            title="We couldn't find this saree"
            message={error || 'The product you are looking for is unavailable.'}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
          <div className="pb-8 text-center">
            <Link to="/shop" className="btn-outline">
              Back to shop
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const images =
    product.images?.length > 0
      ? product.images.map((image) => ({ url: image.url, alt: image.alt || product.name }))
      : product.coverImageUrl
        ? [{ url: product.coverImageUrl, alt: product.name }]
        : [];
  const safeIndex = Math.min(activeImage, Math.max(images.length - 1, 0));
  const mainImage = images[safeIndex]?.url || '';
  const price = Number(product.effectivePrice);
  const mrp = Number(product.mrp);
  const hasDiscount = product.effectiveDiscountPercent > 0 && mrp > price;
  const maxQty = Math.max(1, Math.min(product.stock, MAX_QTY_PER_ITEM));
  const enquireMessage = whatsappUrl(
    `Hello Brundavan Fashions! I'm interested in "${product.name}" (SKU: ${product.sku}, price ${formatCurrency(price)}). Could you share more details?`,
  );

  const handleAddToBag = () => addItem(product, quantity);

  const handleBuyNow = () => {
    addItem(product, quantity);
    navigate('/checkout');
  };

  return (
    <div>
      <div className="container-page pt-6">
        <nav aria-label="Breadcrumb" className="text-xs font-medium text-plum-500">
          <Link to="/" className="hover:text-plum-800">
            Home
          </Link>
          <span className="mx-1.5">/</span>
          <Link to="/shop" className="hover:text-plum-800">
            Shop
          </Link>
          <span className="mx-1.5">/</span>
          <Link
            to={`/shop?category=${encodeURIComponent(product.category.slug)}`}
            className="hover:text-plum-800"
          >
            {product.category.name}
          </Link>
          <span className="mx-1.5">/</span>
          <span className="text-plum-800">{product.name}</span>
        </nav>
      </div>

      <section className="container-page grid gap-10 py-8 lg:grid-cols-2 lg:gap-14">
        <div>
          <div className="relative aspect-[4/5] overflow-hidden rounded-3xl border border-plum-900/10 bg-plum-100 shadow-sm">
            {mainImage ? (
              <img
                src={mainImage}
                alt={images[safeIndex]?.alt || product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-plum-100 via-cream-100 to-gold-100 p-8 text-center">
                <span className="font-display text-3xl font-bold text-plum-800">Brundavan</span>
                <span className="mt-1 text-[10px] font-bold tracking-[0.3em] text-plum-500 uppercase">
                  Fashions
                </span>
              </div>
            )}

            <div className="absolute top-4 left-4 flex flex-col items-start gap-2">
              {hasDiscount ? (
                <span className="rounded-full bg-rani-500 px-3 py-1 text-xs font-bold text-white shadow-sm">
                  {Math.round(product.effectiveDiscountPercent)}% OFF
                </span>
              ) : null}
              {product.isFeatured ? (
                <span className="rounded-full bg-gold-400 px-3 py-1 text-xs font-bold text-plum-950 shadow-sm">
                  Featured
                </span>
              ) : null}
            </div>

            {!product.inStock ? (
              <div className="absolute inset-0 flex items-center justify-center bg-plum-950/45">
                <span className="rounded-full bg-plum-950/85 px-5 py-2 text-sm font-bold tracking-wide text-white uppercase">
                  Sold out
                </span>
              </div>
            ) : null}
          </div>

          {images.length > 1 ? (
            <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1">
              {images.map((image, index) => (
                <button
                  key={`${image.url}-${index}`}
                  type="button"
                  onClick={() => setActiveImage(index)}
                  aria-label={`View image ${index + 1} of ${images.length}`}
                  aria-current={index === safeIndex}
                  className={`h-20 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-plum-100 transition ${
                    index === safeIndex
                      ? 'border-plum-800 ring-2 ring-plum-800/20'
                      : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={image.url}
                    alt={image.alt}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/shop?category=${encodeURIComponent(product.category.slug)}`}
              className="chip border-plum-200 bg-plum-50 text-plum-800 transition hover:bg-plum-100"
            >
              {product.category.name}
            </Link>
            {product.soldCount > 0 ? (
              <span className="text-xs font-medium text-plum-500">
                {product.soldCount} {product.soldCount === 1 ? 'saree' : 'sarees'} sold
              </span>
            ) : null}
          </div>

          <h1 className="mt-3 font-display text-3xl leading-tight font-bold text-plum-950 sm:text-4xl">
            {product.name}
          </h1>
          <p className="mt-1.5 text-xs font-medium tracking-wide text-plum-500">
            SKU: {product.sku}
          </p>

          <div className="mt-5 flex flex-wrap items-end gap-3">
            <span className="text-3xl font-bold text-plum-950">{formatCurrency(price)}</span>
            {hasDiscount ? (
              <>
                <span className="text-lg text-plum-400 line-through">{formatCurrency(mrp)}</span>
                <span className="rounded-full bg-rani-500 px-2.5 py-1 text-xs font-bold text-white">
                  {Math.round(product.effectiveDiscountPercent)}% OFF
                </span>
              </>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-plum-500">Inclusive of all taxes</p>

          <div className="mt-4">
            {!product.inStock ? (
              <span className="chip border-rose-200 bg-rose-50 text-rose-700">
                Currently sold out
              </span>
            ) : product.isLowStock ? (
              <span className="chip border-amber-200 bg-amber-50 text-amber-800">
                Hurry, only {product.stock} left in stock
              </span>
            ) : (
              <span className="chip border-emerald-200 bg-emerald-50 text-emerald-700">
                In stock
              </span>
            )}
          </div>

          <p className="mt-5 text-sm leading-relaxed whitespace-pre-line text-plum-700">
            {product.description}
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-x-5 gap-y-3.5 rounded-2xl border border-plum-900/10 bg-white p-4 text-sm sm:p-5">
            <div>
              <dt className="text-[11px] font-bold tracking-[0.1em] text-plum-500 uppercase">
                Fabric
              </dt>
              <dd className="mt-0.5 font-medium text-plum-900">{product.fabric || '—'}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold tracking-[0.1em] text-plum-500 uppercase">
                Colour
              </dt>
              <dd className="mt-0.5 flex items-center gap-1.5 font-medium text-plum-900">
                {product.color?.hex ? (
                  <span
                    className="inline-block h-3.5 w-3.5 rounded-full border border-plum-900/15"
                    style={{ backgroundColor: product.color.hex }}
                    aria-hidden="true"
                  />
                ) : null}
                {product.color?.name || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold tracking-[0.1em] text-plum-500 uppercase">
                Saree length
              </dt>
              <dd className="mt-0.5 font-medium text-plum-900">{product.length || '—'}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold tracking-[0.1em] text-plum-500 uppercase">
                Occasion
              </dt>
              <dd className="mt-0.5 font-medium text-plum-900">{product.occasion || '—'}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold tracking-[0.1em] text-plum-500 uppercase">
                Blouse piece
              </dt>
              <dd className="mt-0.5 font-medium text-plum-900">
                {product.blousePiece?.included
                  ? `Included${product.blousePiece.details ? ` — ${product.blousePiece.details}` : ''}`
                  : product.blousePiece?.details || 'Not included'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold tracking-[0.1em] text-plum-500 uppercase">
                Wash care
              </dt>
              <dd className="mt-0.5 font-medium text-plum-900">{product.washCare || '—'}</dd>
            </div>
          </dl>

          {product.inStock ? (
            <>
              <div className="mt-6 flex items-center gap-3">
                <span className="text-sm font-semibold text-plum-800">Quantity</span>
                <QuantityStepper
                  value={quantity}
                  onChange={setQuantity}
                  min={1}
                  max={maxQty}
                />
                {product.stock > MAX_QTY_PER_ITEM ? (
                  <span className="text-xs text-plum-500">Max {MAX_QTY_PER_ITEM} per order</span>
                ) : null}
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={handleAddToBag}
                  className="btn-primary h-12 flex-1 text-base"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  Add to bag
                </button>
                <button
                  type="button"
                  onClick={handleBuyNow}
                  className="btn-gold h-12 flex-1 text-base"
                >
                  Buy now
                </button>
              </div>
            </>
          ) : (
            <div className="mt-6">
              <button
                type="button"
                disabled
                className="inline-flex h-12 w-full cursor-not-allowed items-center justify-center rounded-full bg-plum-100 text-sm font-bold text-plum-500"
              >
                Out of stock
              </button>
            </div>
          )}

          <a
            href={enquireMessage}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-outline mt-2.5 h-11 w-full text-sm"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Ask about this saree on WhatsApp
          </a>

          <div className="mt-6 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl border border-plum-900/10 bg-white p-3">
              <Truck className="mx-auto h-5 w-5 text-plum-700" aria-hidden="true" />
              <p className="mt-1.5 text-[11px] leading-snug font-semibold text-plum-800">
                Free shipping above ₹1,999
              </p>
            </div>
            <div className="rounded-2xl border border-plum-900/10 bg-white p-3">
              <ShieldCheck className="mx-auto h-5 w-5 text-plum-700" aria-hidden="true" />
              <p className="mt-1.5 text-[11px] leading-snug font-semibold text-plum-800">
                Secure Razorpay payments
              </p>
            </div>
            <div className="rounded-2xl border border-plum-900/10 bg-white p-3">
              <Banknote className="mx-auto h-5 w-5 text-plum-700" aria-hidden="true" />
              <p className="mt-1.5 text-[11px] leading-snug font-semibold text-plum-800">
                Cash on Delivery
              </p>
            </div>
          </div>
        </div>
      </section>

      {related.length > 0 ? (
        <section className="container-page mt-8 pb-4">
          <div className="mb-6 flex items-end justify-between gap-3">
            <div>
              <p className="eyebrow">You may also love</p>
              <h2 className="mt-1 font-display text-3xl font-bold text-plum-950">
                Similar sarees
              </h2>
            </div>
            <Link
              to={`/shop?category=${encodeURIComponent(product.category.slug)}`}
              className="link-quiet inline-flex items-center gap-1 text-sm font-bold"
            >
              <PackageCheck className="h-4 w-4" aria-hidden="true" />
              More in {product.category.name}
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
