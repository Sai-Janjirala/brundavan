import { apiRequest, buildQuery } from '../lib/api';
import type {
  Category,
  Paginated,
  Product,
  ProductDetailData,
  ShopQuery,
} from '../types';


// --- Storefront read cache ---------------------------------------------------
// Public catalogue reads are cached briefly (memory + sessionStorage) so
// navigating between /, /shop, /cart, /checkout feels instant even while the
// Render backend is cold. Fresh for 60s; stale data is served immediately
// while a background refresh runs (stale-while-revalidate) for up to 5 min.
const CACHE_PREFIX = 'bf_catalog_cache:';
const FRESH_TTL_MS = 60_000;
const STALE_TTL_MS = 5 * 60_000;

interface CacheEntry<T> {
  at: number;
  data: T;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

function readCache<T>(key: string): CacheEntry<T> | null {
  const mem = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (mem) return mem;
  try {
    const raw = window.sessionStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry<T>;
    memoryCache.set(key, entry);
    return entry;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, data: T) {
  const entry: CacheEntry<T> = { at: Date.now(), data };
  memoryCache.set(key, entry);
  try {
    window.sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // sessionStorage full/unavailable: memory cache still applies.
  }
}

/** Drop all cached catalogue reads. Call after any admin mutation. */
export function clearCatalogCache() {
  memoryCache.clear();
  inflight.clear();
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i);
      if (key?.startsWith(CACHE_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // Ignore storage failures.
  }
}

// Always refresh listings so newly published products appear on the next visit.
async function cachedRead<T>(key: string, fetcher: () => Promise<T>, cache = true): Promise<T> {
  const entry = cache ? readCache<T>(key) : null;
  const age = entry ? Date.now() - entry.at : Infinity;
  if (entry && age < FRESH_TTL_MS) return entry.data;

  let pending = inflight.get(key) as Promise<T> | undefined;
  if (!pending) {
    pending = fetcher()
      .then((data) => {
        if (cache && inflight.get(key) === pending) writeCache(key, data);
        return data;
      })
      .finally(() => {
        if (inflight.get(key) === pending) inflight.delete(key);
      });
    inflight.set(key, pending);
  }

  // Serve stale instantly and refresh in the background.
  if (entry && age < STALE_TTL_MS) {
    pending.catch(() => undefined);
    return entry.data;
  }
  return pending;
}

export const catalogService = {
  listCategories(): Promise<Category[]> {
    return cachedRead('categories', async () => {
      const result = await apiRequest<{ categories: Category[] }>('/categories');
      return [...(result.categories || [])].sort((a, b) =>
        Number(Boolean(b.activeProductCount ?? b.productCount)) -
        Number(Boolean(a.activeProductCount ?? a.productCount)),
      );
    }, false);
  },

  async getCategory(slug: string): Promise<Category> {
    const result = await apiRequest<{ category: Category }>(
      `/categories/${encodeURIComponent(slug)}`,
    );
    return result.category;
  },

  listProducts(query: ShopQuery = {}): Promise<Paginated<Product>> {
    const params: Record<string, string | number | boolean | undefined> = {
      page: query.page,
      limit: query.limit,
      search: query.search?.trim() || undefined,
      category: query.category || undefined,
      sort: query.sort,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      inStock: query.inStock,
      featured: query.featured,
    };
    const path = `/products${buildQuery(params)}`;
    return cachedRead(path, () => apiRequest<Paginated<Product>>(path), false);
  },

  getProduct(slug: string): Promise<ProductDetailData> {
    const path = `/products/${encodeURIComponent(slug)}`;
    return cachedRead(path, () => apiRequest<ProductDetailData>(path));
  },
};
