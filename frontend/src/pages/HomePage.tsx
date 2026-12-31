import {
  ArrowRight,
  HandHeart,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ProductCard } from '../components/catalog/ProductCard';
import { ErrorState, ProductCardSkeleton } from '../components/common/ui';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { errorMessage } from '../lib/api';
import { whatsappUrl } from '../lib/config';
import { catalogService } from '../services/catalog.service';
import type { Category, Product } from '../types';

const TRUST_POINTS = [
  { icon: Truck, title: 'Free shipping', text: 'On all orders above ₹1,999' },
  { icon: ShieldCheck, title: 'Secure payments', text: 'UPI, cards & netbanking via Razorpay' },
  { icon: Sparkles, title: 'Handpicked weaves', text: 'Curated with care in Warangal' },
];

function ProductSection({
  eyebrow,
  title,
  products,
  loading,
  viewAllTo = '/shop',
}: {
  eyebrow: string;
  title: string;
  products: Product[];
  loading: boolean;
  viewAllTo?: string;
}) {
  if (!loading && products.length === 0) return null;

  return (
    <section className="mt-14">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h2 className="mt-1 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
            {title}
          </h2>
        </div>
        <Link to={viewAllTo} className="link-quiet inline-flex items-center gap-1 text-sm font-bold">
          View all
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}

export function HomePage() {
  useDocumentTitle('Handpicked Sarees & Handloom Weaves');

  const [featured, setFeatured] = useState<Product[]>([]);
  const [newest, setNewest] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    setCategoriesLoading(true);
    void catalogService.listCategories()
      .then(setCategories)
      .catch(() => setCategories([]))
      .finally(() => setCategoriesLoading(false));

    const [featuredResult, newestResult] = await Promise.allSettled([
      catalogService.listProducts({ featured: true, limit: 8, sort: 'newest' })
        .then(({ items }) => { setFeatured(items); return items.length; }),
      catalogService.listProducts({ limit: 8, sort: 'newest' })
        .then(({ items }) => setNewest(items)),
    ]);
    if (newestResult.status === 'rejected' &&
        (featuredResult.status === 'rejected' || !featuredResult.value)) {
      setError(errorMessage(newestResult.reason));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <section className="relative overflow-hidden border-b border-plum-900/10 bg-gradient-to-br from-cream-50 via-cream-100 to-gold-100/70">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-gold-300/35 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-plum-300/25 blur-3xl"
          aria-hidden="true"
        />

        <div className="container-page relative grid items-center gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
          <div>
            <p className="eyebrow inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Warangal&apos;s beloved saree boutique
            </p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-plum-800 via-plum-700 to-rani-600 px-4 py-2 text-sm font-bold text-gold-200 shadow-md ring-1 ring-gold-400/60 sm:text-base">
              <span lang="te" style={{ fontFamily: 'var(--font-telugu)' }}>
                మీ అభిరుచికి మా ఎంపిక
              </span>
            </div>
            <h1 className="mt-4 font-display text-4xl leading-[1.08] font-bold text-plum-950 sm:text-5xl lg:text-6xl">
              Drape yourself in{' '}
              <span className="relative inline-block text-plum-700">
                timeless elegance
                <span
                  className="absolute -bottom-1 left-0 h-1 w-full rounded-full bg-gold-400/80"
                  aria-hidden="true"
                />
              </span>
            </h1>
            <p
              className="mt-4 text-base font-bold text-rani-600 sm:text-lg"
              lang="te" style={{ fontFamily: 'var(--font-telugu)' }}
            >
              పండుగ వేళ పట్టుచీర సొగసు
            </p>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-plum-600 sm:text-lg">
              From lustrous Kanjeevaram silks to breezy handloom cottons — each saree at Brundavan
              Fashions is handpicked for its weave, colour and craft, then delivered straight to
              your doorstep.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/shop" className="btn-primary h-12 px-7 text-base">
                Shop the collection
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/shop?sort=newest" className="btn-outline h-12 px-7 text-base">
                Explore new arrivals
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium text-plum-600">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-plum-700" aria-hidden="true" />
                Secure Razorpay payments
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-plum-700" aria-hidden="true" />
                Free shipping over ₹1,999
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl">
            <div className="overflow-hidden rounded-3xl border-[5px] border-white bg-white shadow-2xl shadow-plum-900/25 ring-1 ring-gold-400/50">
              <img
                src="/images/banner.jpg"
                alt="Brundavan Fashions — Chowrastha Warangal & Hanamkonda"
                className="h-auto w-full object-cover"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
              <div className="flex items-center gap-2 rounded-2xl bg-white/95 px-3.5 py-2 shadow-sm ring-1 ring-plum-900/10">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-plum-100 text-plum-700">
                  <Truck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-plum-950">Free shipping</p>
                  <p className="text-[11px] text-plum-500">On orders above ₹1,999</p>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-2xl bg-white/95 px-3.5 py-2 shadow-sm ring-1 ring-plum-900/10">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold-100 text-gold-700">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-plum-950">Warangal &amp; Hanamkonda</p>
                  <p className="text-[11px] text-plum-500">Authentic weaves, fair prices</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-plum-900/10 bg-white">
        <div className="container-page grid grid-cols-1 gap-5 py-7 sm:grid-cols-3">
          {TRUST_POINTS.map((point) => (
            <div key={point.title} className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-plum-50 text-plum-700">
                <point.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-plum-950">{point.title}</p>
                <p className="mt-0.5 text-xs leading-snug text-plum-500">{point.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="container-page pb-4">
        {error ? (
          <div className="card mt-10">
            <ErrorState
              title="We couldn't load the collection"
              message={error}
              onRetry={() => void load()}
            />
          </div>
        ) : null}

        {categoriesLoading || categories.length > 0 ? (
          <section className="mt-12">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow">Curated for you</p>
                <h2 className="mt-1 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
                  Shop by collection
                </h2>
              </div>
              <Link
                to="/shop"
                className="link-quiet inline-flex items-center gap-1 text-sm font-bold"
              >
                Browse all
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            {categoriesLoading ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="skeleton aspect-[4/3] rounded-2xl" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {categories.map((category) => {
                  const imageUrl = category.image?.url || '';
                  const count = category.activeProductCount ?? category.productCount ?? 0;
                  return (
                    <Link
                      key={category.id}
                      to={`/shop?category=${encodeURIComponent(category.slug)}`}
                      className="group relative block aspect-[4/3] overflow-hidden rounded-2xl bg-plum-900 shadow-sm"
                    >
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={category.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="h-full w-full bg-gradient-to-br from-plum-700 via-plum-800 to-plum-950" />
                      )}
                      <div
                        className="absolute inset-0 bg-gradient-to-t from-plum-950/90 via-plum-950/25 to-transparent"
                        aria-hidden="true"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-4">
                        <h3 className="font-display text-lg leading-tight font-bold text-white">
                          {category.name}
                        </h3>
                        <p className="mt-0.5 text-xs font-medium text-cream-100/80">
                          {count} {count === 1 ? 'style' : 'styles'}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}

        {!error && !loading && featured.length === 0 && newest.length === 0 ? (
          <section className="mt-12 rounded-3xl border border-plum-900/10 bg-white px-6 py-12 text-center shadow-sm">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-plum-50 text-plum-700">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-bold text-plum-950 sm:text-3xl">
              Fresh Collection Arriving Soon
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-plum-600">
              Our store team is uploading the latest handpicked sarees, maggam works, and
              designer blouses. Visit our Warangal or Hanamkonda showrooms or message us on
              WhatsApp for live stock.
            </p>
            <a
              href={whatsappUrl('Hello Brundavan Fashions! Please share your latest saree collection.')}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-gold mt-6 inline-flex"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Enquire on WhatsApp
            </a>
          </section>
        ) : !error ? (
          <>
            <ProductSection
              eyebrow="Handpicked favourites"
              title="Featured sarees"
              products={featured}
              loading={loading && !featured.length}
            />
            <ProductSection
              eyebrow="Fresh off the loom"
              title="New arrivals"
              products={newest}
              loading={loading && !newest.length}
              viewAllTo="/shop?sort=newest"
            />
          </>
        ) : null}
      </div>

      <section className="mt-16 bg-plum-950 py-14 text-cream-100">
        <div className="container-page grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="overflow-hidden rounded-3xl border-[4px] border-gold-400/60 bg-white/5 shadow-2xl">
            <img
              src="/images/founders.jpg"
              alt="Founders of Brundavan Fashions — Warangal & Hanamkonda"
              loading="lazy"
              className="aspect-[4/3] w-full object-cover object-top"
            />
          </div>

          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] text-gold-300 uppercase">
              Our story
            </p>
            <p
              className="mt-2 inline-block rounded-xl bg-white/10 px-4 py-2 text-base font-bold text-gold-300 ring-1 ring-gold-400/40 sm:text-lg"
              lang="te" style={{ fontFamily: 'var(--font-telugu)' }}
            >
              చీరకట్టులోనే ఉంది మన తెలుగింటి అందం.
            </p>
            <h2 className="mt-3 font-display text-3xl leading-tight font-bold text-cream-50 sm:text-4xl">
              A little loom, a lot of love — straight from Warangal &amp; Hanamkonda
            </h2>
            <p
              className="mt-2 text-sm font-semibold text-gold-200/90"
              lang="te" style={{ fontFamily: 'var(--font-telugu)' }}
            >
              వరంగల్ నుంచి మీ కోసం ప్రేమగా ఎంచిన చీరలు
            </p>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-cream-200/80 sm:text-base">
              At Chowrastha in both Warangal and Hanamkonda, Brundavan Fashions began as a family
              boutique with a simple belief: every woman deserves a saree that feels as special as
              the moments she wears it for. Today we bring that same warmth online.
            </p>

            <ul className="mt-6 space-y-3 text-sm">
              <li className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-400/15 text-gold-300">
                  <HandHeart className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-bold text-cream-50">Chosen by hand</p>
                  <p className="mt-0.5 text-cream-200/75">
                    Each saree is personally selected for quality, colour and craftsmanship.
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-400/15 text-gold-300">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-bold text-cream-50">Honest prices</p>
                  <p className="mt-0.5 text-cream-200/75">
                    Transparent wholesale-friendly pricing with clear offers and no surprises.
                  </p>
                </div>
              </li>
            </ul>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={whatsappUrl('Hello Brundavan Fashions! I would like to know more about your collection.')}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-gold"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Chat with us on WhatsApp
              </a>
              <Link
                to="/shop"
                className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-cream-50 bg-cream-50 px-5 py-2.5 text-sm font-bold text-plum-950 shadow-sm transition hover:border-cream-100 hover:bg-cream-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream-50 active:scale-[0.99]"
              >
                Browse Collection
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
