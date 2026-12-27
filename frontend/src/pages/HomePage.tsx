import {
  ArrowRight,
  Banknote,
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
  { icon: Banknote, title: 'Cash on Delivery', text: 'Pay when your saree arrives' },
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
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [featuredResult, newestResult, categoryList] = await Promise.all([
        catalogService.listProducts({ featured: true, limit: 8, sort: 'newest' }),
        catalogService.listProducts({ limit: 8, sort: 'newest' }),
        catalogService.listCategories(),
      ]);
      setFeatured(featuredResult.items || []);
      setNewest(newestResult.items || []);
      setCategories(categoryList || []);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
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
            <p className="mt-5 max-w-xl text-base leading-relaxed text-plum-600 sm:text-lg">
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
              <span className="inline-flex items-center gap-1.5">
                <Banknote className="h-4 w-4 text-plum-700" aria-hidden="true" />
                COD available
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[2.5rem] border-[6px] border-white bg-gradient-to-br from-plum-800 via-plum-700 to-rani-500 shadow-2xl shadow-plum-900/30">
              <div
                className="absolute inset-0 opacity-25"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(135deg, rgba(243,198,79,0.9) 0px, rgba(243,198,79,0.9) 2px, transparent 2px, transparent 22px)',
                }}
                aria-hidden="true"
              />
              <div
                className="absolute -top-16 -right-10 h-56 w-56 rounded-full bg-gold-300/25 blur-2xl"
                aria-hidden="true"
              />
              <div
                className="absolute inset-3 rounded-[2rem] border border-gold-300/50"
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 p-7 sm:p-8">
                <p className="text-[11px] font-bold tracking-[0.22em] text-gold-300 uppercase">
                  Signature collection
                </p>
                <p className="mt-2 font-display text-3xl leading-tight font-bold text-cream-50">
                  Woven with tradition,
                  <br />
                  draped with grace.
                </p>
                <p className="mt-3 max-w-xs text-sm text-cream-100/80">
                  Handpicked sarees from the looms of Telangana and across India.
                </p>
              </div>
            </div>

            <div className="absolute -top-4 -left-3 hidden items-center gap-2.5 rounded-2xl bg-white/95 px-4 py-3 shadow-lg ring-1 ring-plum-900/10 backdrop-blur sm:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-plum-100 text-plum-700">
                <Truck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold text-plum-950">Free shipping</p>
                <p className="text-[11px] text-plum-500">On orders above ₹1,999</p>
              </div>
            </div>

            <div className="absolute -right-3 -bottom-5 hidden items-center gap-2.5 rounded-2xl bg-white/95 px-4 py-3 shadow-lg ring-1 ring-plum-900/10 backdrop-blur sm:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gold-100 text-gold-700">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold text-plum-950">Handpicked with care</p>
                <p className="text-[11px] text-plum-500">Authentic weaves, fair prices</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-plum-900/10 bg-white">
        <div className="container-page grid grid-cols-2 gap-5 py-7 lg:grid-cols-4">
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

        {loading || categories.length > 0 ? (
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

            {loading ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="skeleton aspect-[4/3] rounded-2xl" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {categories.slice(0, 8).map((category) => {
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

        {!error ? (
          <>
            <ProductSection
              eyebrow="Handpicked favourites"
              title="Featured sarees"
              products={featured}
              loading={loading}
            />
            <ProductSection
              eyebrow="Fresh off the loom"
              title="New arrivals"
              products={newest}
              loading={loading}
              viewAllTo="/shop?sort=newest"
            />
          </>
        ) : null}
      </div>

      <section className="mt-16 bg-plum-950 py-14 text-cream-100">
        <div className="container-page grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="text-[11px] font-bold tracking-[0.2em] text-gold-300 uppercase">
              Our story
            </p>
            <h2 className="mt-2 font-display text-3xl leading-tight font-bold text-cream-50 sm:text-4xl">
              A little loom, a lot of love — straight from Hanamkonda
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-cream-200/80 sm:text-base">
              Tucked away in the bustling lanes of Chowrastha, Brundavan Fashions began as a small
              family boutique with a simple belief: every woman deserves a saree that feels as
              special as the moments she wears it for. Today we bring that same warmth online.
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-cream-200/80 sm:text-base">
              Every piece in our collection is chosen by hand for its weave, fall and finish — from
              festive silks to everyday cottons — so you can shop with confidence, whether
              you&apos;re in Warangal or anywhere in India.
            </p>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
            <ul className="space-y-4 text-sm">
              <li className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-400/15 text-gold-300">
                  <HandHeart className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-bold text-cream-50">Chosen by hand</p>
                  <p className="mt-0.5 text-cream-200/75">
                    Each saree is personally selected for quality and craftsmanship.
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
                    Transparent pricing with clear discounts and no surprises.
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-400/15 text-gold-300">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-bold text-cream-50">Personal help, anytime</p>
                  <p className="mt-0.5 text-cream-200/75">
                    Have a question about a weave or your order? Message us on WhatsApp.
                  </p>
                </div>
              </li>
            </ul>
            <a
              href={whatsappUrl('Hello Brundavan Fashions! I would like to know more about your collection.')}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-gold mt-6 w-full"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Chat with us on WhatsApp
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
