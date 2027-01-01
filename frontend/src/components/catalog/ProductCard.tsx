import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { formatCurrency, getDiscount } from '../../lib/format';
import type { Product } from '../../types';

export function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();
  const imageUrl = product.coverImageUrl || product.images?.[0]?.url || '';
  const price = Number(product.effectivePrice);
  const mrp = Number(product.mrp);
  const discount = getDiscount(mrp, price);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-plum-900/10 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-plum-900/10">
      <Link
        to={`/product/${product.slug}`}
        className="relative block aspect-[4/5] overflow-hidden bg-plum-100"
        aria-label={product.name}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-plum-100 via-cream-100 to-gold-100 p-6">
            <img
              src="/images/logo-lockup.png"
              alt=""
              width={360}
              height={367}
              className="h-auto w-28 opacity-90"
            />
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5">
          {discount ? (
            <span className="rounded-full bg-rani-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
              {discount.label}
            </span>
          ) : null}
          {product.isFeatured ? (
            <span className="rounded-full bg-gold-400 px-2.5 py-1 text-[11px] font-bold text-plum-950 shadow-sm">
              Featured
            </span>
          ) : null}
        </div>

        {!product.inStock ? (
          <div className="absolute inset-0 flex items-center justify-center bg-plum-950/45">
            <span className="rounded-full bg-plum-950/85 px-4 py-1.5 text-xs font-bold tracking-wide text-white uppercase">
              Sold out
            </span>
          </div>
        ) : product.isLowStock ? (
          <span className="absolute right-3 bottom-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-rani-500 shadow-sm">
            Only {product.stock} left
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-2.5 sm:p-4">
        <p className="text-[11px] font-bold tracking-[0.14em] text-plum-500 uppercase">
          {product.category?.slug ? (
            <Link to={`/shop?category=${encodeURIComponent(product.category.slug)}`} className="hover:underline">
              {product.category.name}
            </Link>
          ) : product.category?.name || 'Saree'}
        </p>
        <h3 className="mt-1 font-display text-base leading-snug font-bold text-plum-950">
          <Link to={`/product/${product.slug}`} className="line-clamp-2 hover:text-plum-700">
            {product.name}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-1 text-xs text-plum-500">
          {product.fabric}
          {product.color?.name ? ` · ${product.color.name}` : ''}
        </p>

        <div className="mt-3 flex flex-wrap items-baseline gap-2">
          <span className="text-lg font-bold text-plum-950">{formatCurrency(price)}</span>
          {discount ? (
            <span className="text-xs text-plum-500 line-through">MRP {formatCurrency(mrp)}</span>
          ) : null}
        </div>

        {discount ? (
          <p className="mt-1 text-xs font-bold text-emerald-700 sm:text-sm">
            You save {formatCurrency(discount.savings)}
          </p>
        ) : null}

        <div className="mt-auto pt-4">
          {product.inStock ? (
            <button
              type="button"
              onClick={() => addItem(product, 1)}
              className="btn-primary min-h-11 w-full gap-1 px-1 text-xs sm:gap-2 sm:px-4 sm:text-sm"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              Add to bag
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex min-h-11 w-full cursor-not-allowed items-center justify-center rounded-full bg-plum-100 text-sm font-bold text-plum-500"
            >
              Out of stock
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
