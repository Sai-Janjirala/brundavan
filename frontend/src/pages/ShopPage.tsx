import { Search, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CatalogFilters } from '../components/catalog/CatalogFilters';
import type { ShopFilterState } from '../components/catalog/CatalogFilters';
import { ProductCard } from '../components/catalog/ProductCard';
import {
  EmptyState,
  ErrorState,
  Modal,
  Pagination,
  ProductCardSkeleton,
} from '../components/common/ui';
import { useDebounce } from '../hooks/useDebounce';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { errorMessage } from '../lib/api';
import { catalogService } from '../services/catalog.service';
import type { Category, Pagination as PaginationType, Product, ProductSort } from '../types';

const PAGE_LIMIT = 12;

const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'popular', label: 'Most popular' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'discount', label: 'Biggest discount' },
];

function parsePrice(value: string | null): string {
  if (!value) return '';
  const digits = value.replace(/\D/g, '');
  return digits || '';
}

function toPriceNumber(value: string): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function ShopPage() {

  const [searchParams, setSearchParams] = useSearchParams();

  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const search = (searchParams.get('search') || '').trim();
  const category = searchParams.get('category') || '';
  const sortParam = searchParams.get('sort');
  const sort: ProductSort = SORT_OPTIONS.some((option) => option.value === sortParam)
    ? (sortParam as ProductSort)
    : 'newest';
  const minPrice = parsePrice(searchParams.get('minPrice'));
  const maxPrice = parsePrice(searchParams.get('maxPrice'));
  const inStock = searchParams.get('inStock') === 'true';

  const [searchInput, setSearchInput] = useState(search);
  const pushedSearchRef = useRef(search);
  const debouncedSearch = useDebounce(searchInput, 400);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<PaginationType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [filterOpen, setFilterOpen] = useState(false);

  const updateParams = useCallback(
    (patch: Record<string, string | undefined>, options?: { replace?: boolean }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            if (value === undefined || value === '') next.delete(key);
            else next.set(key, value);
          }
          if (!Object.prototype.hasOwnProperty.call(patch, 'page')) next.delete('page');
          return next;
        },
        { replace: options?.replace ?? false },
      );
    },
    [setSearchParams],
  );

  useEffect(() => {
    if (search === pushedSearchRef.current) return;
    pushedSearchRef.current = search;
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    const term = debouncedSearch.trim();
    if (term !== searchInput.trim()) return;
    if (term === search) return;
    pushedSearchRef.current = term;
    updateParams({ search: term || undefined }, { replace: true });
  }, [debouncedSearch, searchInput, search, updateParams]);

  useEffect(() => {
    let cancelled = false;
    catalogService
      .listCategories()
      .then((list) => {
        if (!cancelled) setCategories(list || []);
      })
      .catch(() => {
        if (!cancelled) setCategories([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    catalogService
      .listProducts({
        page,
        limit: PAGE_LIMIT,
        search: search || undefined,
        category: category || undefined,
        sort,
        minPrice: toPriceNumber(minPrice),
        maxPrice: toPriceNumber(maxPrice),
        inStock: inStock || undefined,
      })
      .then((result) => {
        if (cancelled) return;
        setProducts(result.items || []);
        setPagination(result.pagination || null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(errorMessage(err));
        setProducts([]);
        setPagination(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, search, category, sort, minPrice, maxPrice, inStock, reloadKey]);

  const filters: ShopFilterState = useMemo(
    () => ({ search, category, sort, minPrice, maxPrice, inStock }),
    [search, category, sort, minPrice, maxPrice, inStock],
  );

  const applyFilterPatch = (patch: Partial<ShopFilterState>) => {
    const next: Record<string, string | undefined> = {};
    if ('category' in patch) next.category = patch.category || undefined;
    if ('minPrice' in patch) next.minPrice = patch.minPrice || undefined;
    if ('maxPrice' in patch) next.maxPrice = patch.maxPrice || undefined;
    if ('inStock' in patch) next.inStock = patch.inStock ? 'true' : undefined;
    if ('sort' in patch) {
      next.sort = patch.sort && patch.sort !== 'newest' ? patch.sort : undefined;
    }
    if ('search' in patch) next.search = patch.search?.trim() || undefined;
    updateParams(next);
  };

  const clearFilters = () => {
    applyFilterPatch({ category: '', minPrice: '', maxPrice: '', inStock: false });
  };

  const clearEverything = () => {
    pushedSearchRef.current = '';
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  };

  const changePage = (nextPage: number) => {
    updateParams({ page: nextPage > 1 ? String(nextPage) : '' });
    window.scrollTo(0, 0);
  };

  const selectedCategory = categories.find((item) => item.slug === category);
  useDocumentTitle(selectedCategory?.name || 'Shop Sarees');
  const activeFilterCount = [category, minPrice, maxPrice, inStock ? 'true' : ''].filter(
    Boolean,
  ).length;
  const heading = search
    ? `Search results for “${search}”`
    : selectedCategory
      ? selectedCategory.name
      : 'All Sarees';
  const subtitle =
    !search && selectedCategory?.description
      ? selectedCategory.description
      : 'Discover handpicked sarees for every occasion — from everyday cottons to festive silks.';
  const total = pagination?.total ?? 0;
  const hasAnyFilter = Boolean(search || activeFilterCount > 0);

  return (
    <div>
      <div className="border-b border-plum-900/10 bg-white">
        <div className="container-page py-6 sm:py-8">
          <nav aria-label="Breadcrumb" className="text-xs font-medium text-plum-500">
            <Link to="/" className="hover:text-plum-800">
              Home
            </Link>
            <span className="mx-1.5">/</span>
            <span className="text-plum-800">Shop</span>
            {selectedCategory ? (
              <>
                <span className="mx-1.5">/</span>
                <span className="text-plum-800">{selectedCategory.name}</span>
              </>
            ) : null}
          </nav>
          <h1 className="mt-2 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
            {heading}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-plum-600">{subtitle}</p>
        </div>
      </div>

      <div className="container-page flex gap-8 py-8">
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="card sticky top-28 p-5">
            <CatalogFilters
              categories={categories}
              filters={filters}
              onChange={applyFilterPatch}
              onClear={clearFilters}
            />
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-5 flex flex-col gap-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <label htmlFor="shop-search" className="sr-only">
                  Search sarees
                </label>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-plum-500"
                  aria-hidden="true"
                />
                <input
                  id="shop-search"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search by name, fabric, occasion…"
                  className="input h-11 pr-10 pl-10"
                />
                {searchInput ? (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-plum-500 hover:bg-plum-100 hover:text-plum-900"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => setFilterOpen(true)}
                className="btn-outline relative h-11 shrink-0 px-4 lg:hidden"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                Filters
                {activeFilterCount > 0 ? (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-plum-800 px-1.5 text-[11px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-plum-600" aria-live="polite">
                {loading ? 'Loading sarees…' : `${total} ${total === 1 ? 'saree' : 'sarees'} found`}
              </p>
              <div className="flex items-center gap-2">
                <label htmlFor="shop-sort" className="text-sm font-medium text-plum-600">
                  Sort by
                </label>
                <select
                  id="shop-sort"
                  value={sort}
                  onChange={(event) =>
                    applyFilterPatch({ sort: event.target.value as ProductSort })
                  }
                  className="input h-10 w-44 py-0 text-sm"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {error ? (
            <div className="card">
              <ErrorState
                title="Couldn't load sarees"
                message={error}
                onRetry={() => setReloadKey((key) => key + 1)}
              />
            </div>
          ) : loading ? (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <ProductCardSkeleton key={index} />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<SearchX className="h-7 w-7" aria-hidden="true" />}
                title="No sarees match your filters"
                description="Try removing a filter or searching for a different fabric, colour or occasion."
                action={
                  hasAnyFilter ? (
                    <button type="button" onClick={clearEverything} className="btn-primary">
                      Clear search & filters
                    </button>
                  ) : (
                    <Link to="/" className="btn-outline">
                      Back to home
                    </Link>
                  )
                }
              />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              <Pagination
                page={pagination?.page ?? page}
                totalPages={pagination?.totalPages ?? 1}
                onChange={changePage}
              />
            </>
          )}
        </div>
      </div>

      <Modal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filters"
        subtitle="Refine your selection"
        size="sm"
      >
        <CatalogFilters
          categories={categories}
          filters={filters}
          onChange={applyFilterPatch}
          onClear={clearFilters}
          showHeading={false}
        />
        <button
          type="button"
          onClick={() => setFilterOpen(false)}
          className="btn-primary mt-6 w-full"
        >
          Show results
        </button>
      </Modal>
    </div>
  );
}
