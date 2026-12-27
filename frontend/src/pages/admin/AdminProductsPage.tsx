import {
  Boxes,
  History,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { ProductFormModal } from '../../components/admin/ProductFormModal';
import { StockAdjustModal } from '../../components/admin/StockAdjustModal';
import {
  EmptyState,
  ErrorState,
  Pagination,
  Spinner,
} from '../../components/common/ui';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { errorMessage } from '../../lib/api';
import { formatCurrency } from '../../lib/format';
import { adminService } from '../../services/admin.service';
import type {
  AdminProductQuery,
  AdminProductSort,
  Category,
  Pagination as PaginationType,
  Product,
} from '../../types';

const PAGE_LIMIT = 20;

const SORT_OPTIONS: { value: AdminProductSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name_asc', label: 'Name (A–Z)' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'stock_asc', label: 'Stock: low to high' },
  { value: 'stock_desc', label: 'Stock: high to low' },
  { value: 'sold_desc', label: 'Best selling' },
];

type StatusFilter = '' | 'active' | 'inactive';
type StockFilter = '' | 'lowStock' | 'outOfStock';

export function AdminProductsPage() {
  useDocumentTitle('Products · Admin');

  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') ?? '');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [categoryFilter, setCategoryFilter] = useState(() => searchParams.get('category') ?? '');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('');
  const [sortFilter, setSortFilter] = useState<AdminProductSort>('newest');
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<PaginationType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [productForm, setProductForm] = useState<{ product: Product | null } | null>(null);
  const [stockProduct, setStockProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const urlSearch = searchParams.get('search') ?? '';
  const urlCategory = searchParams.get('category') ?? '';

  useEffect(() => {
    setSearchInput((current) => (current === urlSearch ? current : urlSearch));
    setCategoryFilter((current) => (current === urlCategory ? current : urlCategory));
    setPage(1);
  }, [urlSearch, urlCategory]);

  useEffect(() => {
    let cancelled = false;
    adminService
      .listCategories()
      .then((list) => {
        if (!cancelled) setCategories(list);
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

    const query: AdminProductQuery = {
      page,
      limit: PAGE_LIMIT,
      search: debouncedSearch.trim() || undefined,
      category: categoryFilter || undefined,
      sort: sortFilter,
    };
    if (statusFilter === 'active') query.isActive = true;
    else if (statusFilter === 'inactive') query.isActive = false;
    if (stockFilter === 'lowStock') query.lowStock = true;
    else if (stockFilter === 'outOfStock') query.outOfStock = true;

    adminService
      .listProducts(query)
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
  }, [page, debouncedSearch, categoryFilter, statusFilter, stockFilter, sortFilter, reloadKey]);

  const hasFilters = Boolean(
    searchInput.trim() || categoryFilter || statusFilter || stockFilter || sortFilter !== 'newest',
  );

  const clearFilters = () => {
    setSearchInput('');
    setCategoryFilter('');
    setStatusFilter('');
    setStockFilter('');
    setSortFilter('newest');
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  const handleSaved = (saved: Product, created: boolean) => {
    setProductForm(null);
    showToast(
      created ? `Product “${saved.name}” created.` : `Product “${saved.name}” updated.`,
      'success',
    );
    setReloadKey((key) => key + 1);
  };

  const handleAdjusted = (updated: Product, message: string) => {
    setStockProduct(null);
    showToast(message, 'success');
    setProducts((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
    setReloadKey((key) => key + 1);
  };

  const closeDelete = () => {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError('');
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminService.deleteProduct(deleteTarget.id);
      showToast(`Product “${deleteTarget.name}” deleted.`, 'success');
      setDeleteTarget(null);
      if (products.length === 1 && page > 1) setPage(page - 1);
      else setReloadKey((key) => key + 1);
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const total = pagination?.total ?? products.length;
  const startIndex = total === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const endIndex = Math.min(page * PAGE_LIMIT, total);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Catalogue</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
            Products
          </h1>
          <p className="mt-1 text-sm text-plum-600">
            Add sarees, update pricing and imagery, and manage stock levels.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => setProductForm({ product: null })}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add product
        </button>
      </header>

      <section className="card p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
          <div className="relative w-full lg:min-w-[220px] lg:flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-plum-400"
              aria-hidden="true"
            />
            <input
              type="search"
              className="input pl-10"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setPage(1);
              }}
              placeholder="Search by name, SKU, slug, fabric or tag…"
              aria-label="Search products"
            />
          </div>
          <select
            className="input w-full lg:w-auto"
            value={categoryFilter}
            onChange={(event) => {
              setCategoryFilter(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          <select
            className="input w-full lg:w-auto"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as StatusFilter);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select
            className="input w-full lg:w-auto"
            value={stockFilter}
            onChange={(event) => {
              setStockFilter(event.target.value as StockFilter);
              setPage(1);
            }}
            aria-label="Filter by stock"
          >
            <option value="">All stock levels</option>
            <option value="lowStock">Low stock</option>
            <option value="outOfStock">Out of stock</option>
          </select>
          <select
            className="input w-full lg:w-auto"
            value={sortFilter}
            onChange={(event) => {
              setSortFilter(event.target.value as AdminProductSort);
              setPage(1);
            }}
            aria-label="Sort products"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {hasFilters ? (
            <button type="button" className="btn-ghost h-10 shrink-0 text-xs" onClick={clearFilters}>
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

      {loading ? (
        <div className="card space-y-3 p-5">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4">
              <div className="skeleton h-16 w-12 rounded-lg" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-56 rounded-full" />
                <div className="skeleton h-3 w-32 rounded-full" />
              </div>
              <div className="skeleton hidden h-8 w-24 rounded-full sm:block" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState
            title="Couldn't load products"
            message={error}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        </div>
      ) : products.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Boxes className="h-7 w-7" aria-hidden="true" />}
            title={hasFilters ? 'No matching products' : 'No products yet'}
            description={
              hasFilters
                ? 'Try adjusting or clearing your filters to see more sarees.'
                : 'Add your first saree to start selling on the storefront.'
            }
            action={
              hasFilters ? (
                <button type="button" className="btn-outline" onClick={clearFilters}>
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setProductForm({ product: null })}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add product
                </button>
              )
            }
          />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-plum-500">
            <p>
              Showing <span className="font-bold text-plum-800">{startIndex}</span>–
              <span className="font-bold text-plum-800">{endIndex}</span> of{' '}
              <span className="font-bold text-plum-800">{total}</span>{' '}
              {total === 1 ? 'product' : 'products'}
            </p>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] text-left text-sm">
                <thead className="bg-cream-100/60 text-[11px] font-bold tracking-wide text-plum-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3 text-center">Sold</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-plum-900/10">
                  {products.map((product) => (
                    <tr key={product.id} className="align-top hover:bg-cream-50">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg border border-plum-900/10 bg-plum-100">
                            {product.coverImageUrl ? (
                              <img
                                src={product.coverImageUrl}
                                alt={product.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-plum-100 to-gold-100 text-[8px] font-bold text-plum-700">
                                Saree
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="line-clamp-2 max-w-[260px] font-semibold text-plum-950">
                              {product.name}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-plum-500">
                              {product.sku}
                            </p>
                            <p className="mt-0.5 text-[11px] text-plum-500">
                              {product.fabric} · {product.color?.name}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-plum-700">
                        {product.category?.name || '—'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-bold text-plum-950">
                          {formatCurrency(product.sellingPrice)}
                        </p>
                        {product.mrp > product.sellingPrice ? (
                          <p className="mt-0.5 text-[11px] text-plum-500">
                            MRP <span className="line-through">{formatCurrency(product.mrp)}</span>
                            {product.discountPercent ? ` · ${product.discountPercent}% off` : ''}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-[11px] text-plum-500">No discount</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-plum-950">{product.stock}</p>
                        {product.stock <= 0 ? (
                          <span className="mt-1 inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-rose-700 uppercase">
                            Out of stock
                          </span>
                        ) : product.isLowStock ? (
                          <span className="mt-1 inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-amber-800 uppercase">
                            Low stock
                          </span>
                        ) : (
                          <p className="mt-0.5 text-[11px] text-plum-500">
                            Threshold {product.lowStockThreshold}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center font-semibold text-plum-800">
                        {product.soldCount}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide uppercase ${
                              product.isActive
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-plum-200 bg-plum-50 text-plum-600'
                            }`}
                          >
                            {product.isActive ? 'Active' : 'Inactive'}
                          </span>
                          {product.isFeatured ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-700">
                              <Star className="h-3 w-3 fill-gold-400 text-gold-500" aria-hidden="true" />
                              Featured
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            className="btn-outline h-8 px-3 text-xs"
                            onClick={() => setProductForm({ product })}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-outline h-8 px-3 text-xs"
                            onClick={() => setStockProduct(product)}
                          >
                            <Boxes className="h-3.5 w-3.5" aria-hidden="true" />
                            Stock
                          </button>
                          <Link
                            to={`/admin/inventory?product=${encodeURIComponent(product.id)}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-plum-800/25 bg-white text-plum-800 transition hover:bg-plum-50"
                            aria-label={`Stock history for ${product.name}`}
                            title="Stock history"
                          >
                            <History className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-plum-500 transition hover:bg-rose-50 hover:text-rose-600"
                            onClick={() => {
                              setDeleteError('');
                              setDeleteTarget(product);
                            }}
                            aria-label={`Delete ${product.name}`}
                            title="Delete product"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination
            page={pagination?.page ?? page}
            totalPages={pagination?.totalPages ?? 1}
            onChange={(nextPage) => setPage(nextPage)}
          />
        </>
      )}

      {productForm ? (
        <ProductFormModal
          product={productForm.product}
          categories={categories}
          onClose={() => setProductForm(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {stockProduct ? (
        <StockAdjustModal
          product={stockProduct}
          onClose={() => setStockProduct(null)}
          onAdjusted={handleAdjusted}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          open
          title="Delete product"
          confirmLabel="Delete product"
          loadingLabel="Deleting…"
          danger
          loading={deleting}
          error={deleteError}
          onClose={closeDelete}
          onConfirm={() => void handleDelete()}
        >
          <p>
            Delete <span className="font-bold text-plum-950">{deleteTarget.name}</span>? This
            cannot be undone. Uploaded images for this product will also be removed.
          </p>
          {deleteTarget.soldCount > 0 ? (
            <p className="mt-2 text-xs text-plum-500">
              This product has {deleteTarget.soldCount} recorded sale(s); past orders keep their
              snapshots.
            </p>
          ) : null}
          {deleting ? (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-plum-500">
              <Spinner className="h-3.5 w-3.5" /> Deleting product…
            </p>
          ) : null}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
