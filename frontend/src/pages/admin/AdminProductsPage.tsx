import {
  Boxes,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { ProductFormModal } from '../../components/admin/ProductFormModal';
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
  Category,
  Pagination as PaginationType,
  Product,
} from '../../types';

const PAGE_LIMIT = 20;

type StatusFilter = '' | 'active' | 'inactive';

function ProductCard({
  product,
  onUpdated,
  onEdit,
  onDelete,
  showToast,
}: {
  product: Product;
  onUpdated: (product: Product) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [mrpInput, setMrpInput] = useState(String(product.mrp));
  const [priceInput, setPriceInput] = useState(String(product.sellingPrice));
  const [stockInput, setStockInput] = useState(String(product.stock));
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    setMrpInput(String(product.mrp));
    setPriceInput(String(product.sellingPrice));
    setStockInput(String(product.stock));
  }, [product.id, product.mrp, product.sellingPrice, product.stock]);

  const priceDirty = mrpInput.trim() !== String(product.mrp) || priceInput.trim() !== String(product.sellingPrice);
  const stockDirty = stockInput.trim() !== String(product.stock);

  const handleInlineSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextMrp = Number(mrpInput);
    if (!Number.isFinite(nextMrp) || nextMrp <= 0) {
      showToast('Enter a positive MRP.', 'error');
      return;
    }
    const nextPrice = Number(priceInput);
    const nextStock = Number(stockInput);

    if (priceInput.trim() === '' || !Number.isFinite(nextPrice) || nextPrice < 0) {
      showToast('Enter a valid selling price.', 'error');
      return;
    }
    if (nextPrice > nextMrp) {
      showToast(`Selling price cannot be more than MRP ${formatCurrency(nextMrp)}.`, 'error');
      return;
    }
    if (stockInput.trim() === '' || !Number.isInteger(nextStock) || nextStock < 0) {
      showToast('Stock must be a whole number of 0 or more.', 'error');
      return;
    }
    if (!priceDirty && !stockDirty) {
      showToast('No changes to save.', 'info');
      return;
    }

    setSaving(true);
    try {
      let updated = product;
      if (priceDirty) {
        updated = await adminService.updateProduct(product.id, { mrp: nextMrp, sellingPrice: nextPrice });
      }
      if (stockDirty) {
        const result = await adminService.adjustStock(product.id, {
          action: 'set',
          quantity: nextStock,
          note: 'Quick stock update from admin products',
        });
        updated = result.product;
      }
      onUpdated(updated);
      showToast(`Updated “${updated.name}”.`, 'success');
    } catch (err: unknown) {
      showToast(errorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    setToggling(true);
    try {
      const updated = await adminService.updateProduct(product.id, {
        isActive: !product.isActive,
      });
      onUpdated(updated);
      showToast(
        updated.isActive ? `“${updated.name}” is now Active.` : `“${updated.name}” is now Hidden.`,
        'success',
      );
    } catch (err: unknown) {
      showToast(errorMessage(err), 'error');
    } finally {
      setToggling(false);
    }
  };

  const lowStock = product.stock <= 2;

  return (
    <article className="card overflow-hidden">
      <div className="flex gap-3 p-3.5 sm:p-4">
        <div className="h-24 w-[72px] shrink-0 overflow-hidden rounded-xl border border-plum-900/10 bg-plum-100 sm:h-28 sm:w-20">
          {product.coverImageUrl ? (
            <img
              src={product.coverImageUrl}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-plum-100 to-gold-100 text-[9px] font-bold text-plum-700">
              Saree
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-base leading-snug font-bold text-plum-950">
                {product.name}
              </h2>
              <p className="mt-0.5 font-mono text-[11px] text-plum-500">{product.sku}</p>
              <p className="mt-0.5 text-[11px] text-plum-500">
                {[product.category?.name, product.fabric, product.color?.name]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={product.isActive}
              aria-label={product.isActive ? 'Hide product' : 'Show product'}
              disabled={toggling}
              onClick={() => void handleToggleActive()}
              className="flex shrink-0 items-center gap-2 rounded-full border border-plum-900/10 bg-white py-1 pr-2.5 pl-1 disabled:opacity-60"
            >
              <span
                className={`relative h-5 w-9 rounded-full transition ${
                  product.isActive ? 'bg-emerald-500' : 'bg-plum-200'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                    product.isActive ? 'translate-x-[18px]' : 'translate-x-0.5'
                  }`}
                />
              </span>
              <span
                className={`text-[11px] font-bold ${
                  product.isActive ? 'text-emerald-700' : 'text-plum-500'
                }`}
              >
                {toggling ? '…' : product.isActive ? 'Active' : 'Hidden'}
              </span>
            </button>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {product.isFeatured ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-gold-200 bg-gold-100 px-2 py-0.5 text-[10px] font-bold text-gold-800">
                <Star className="h-3 w-3 fill-gold-400 text-gold-600" aria-hidden="true" />
                Featured
              </span>
            ) : null}
            {product.stock <= 0 ? (
              <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 uppercase">
                Out of stock
              </span>
            ) : lowStock ? (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 uppercase">
                Low stock
              </span>
            ) : null}
            <span className="text-[11px] text-plum-500">{product.soldCount} sold</span>
          </div>
        </div>
      </div>

      <form onSubmit={(event) => void handleInlineSave(event)} className="border-t border-plum-900/10 bg-cream-50/70 px-3.5 py-3 sm:px-4">
        <div className="grid grid-cols-3 gap-2.5">
          <label className="block">
            <span className="mb-1 block text-[10px] font-bold tracking-wide text-plum-500 uppercase">MRP (₹)</span>
            <input type="number" inputMode="decimal" min="0.01" step="0.01" required
              className="input h-10 px-2 text-sm font-semibold"
              value={mrpInput} onChange={(event) => setMrpInput(event.target.value)}
              aria-label={`MRP for ${product.name}`} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] font-bold tracking-wide text-plum-500 uppercase">
              Current price (₹)
            </span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              className="input h-10 px-3 text-sm font-semibold"
              value={priceInput}
              onChange={(event) => setPriceInput(event.target.value)}
              aria-label={`Selling price for ${product.name}`}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] font-bold tracking-wide text-plum-500 uppercase">
              Stock
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              step="1"
              className="input h-10 px-3 text-sm font-semibold"
              value={stockInput}
              onChange={(event) => setStockInput(event.target.value)}
              aria-label={`Stock for ${product.name}`}
            />
            <span className="mt-1 block text-[10px] text-plum-500">
              {product.stock} available in store
            </span>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="submit"
            className={`${priceDirty || stockDirty ? 'btn-primary' : 'btn-outline'} h-9 px-3.5 text-xs`}
            disabled={saving}
          >
            {saving ? <Spinner className="h-3.5 w-3.5" /> : null}
            {saving ? 'Saving…' : 'Save price & stock'}
          </button>
          <button
            type="button"
            className="btn-outline h-9 px-3.5 text-xs"
            onClick={() => onEdit(product)}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </button>
          <Link
            to={`/admin/inventory?product=${encodeURIComponent(product.id)}`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-plum-800/25 bg-white text-plum-800 transition hover:bg-plum-50"
            aria-label={`Stock history for ${product.name}`}
            title="Stock history"
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-full text-plum-500 transition hover:bg-rose-50 hover:text-rose-600"
            onClick={() => onDelete(product)}
            aria-label={`Delete ${product.name}`}
            title="Delete product"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </form>
    </article>
  );
}

export function AdminProductsPage() {
  useDocumentTitle('Products · Admin');

  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') ?? '');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [categoryFilter, setCategoryFilter] = useState(() => searchParams.get('category') ?? '');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('');
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState<PaginationType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [productForm, setProductForm] = useState<{ product: Product | null } | null>(null);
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
      sort: 'newest',
    };
    if (statusFilter === 'active') query.isActive = true;
    else if (statusFilter === 'inactive') query.isActive = false;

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
  }, [page, debouncedSearch, categoryFilter, statusFilter, reloadKey]);

  const hasFilters = Boolean(searchInput.trim() || categoryFilter || statusFilter);

  const clearFilters = () => {
    setSearchInput('');
    setCategoryFilter('');
    setStatusFilter('');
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

  const handleUpdated = (updated: Product) => {
    setProducts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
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
    <div className="mx-auto max-w-4xl space-y-4 sm:space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Catalogue</p>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-plum-950 sm:text-3xl">
            Products
          </h1>
          <p className="mt-0.5 text-xs text-plum-600 sm:text-sm">
            Add sarees, update price and stock inline, and toggle Active or Hidden.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary h-10 px-4 text-xs"
          onClick={() => setProductForm({ product: null })}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add saree
        </button>
      </header>

      <section className="card space-y-3 p-3.5 sm:p-4">
        <div className="relative">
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
            placeholder="Search by name, SKU, fabric or tag…"
            aria-label="Search products"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select
            className="input"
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
            className="input"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as StatusFilter);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Hidden</option>
          </select>
        </div>
        {hasFilters ? (
          <button type="button" className="btn-ghost h-8 px-2 text-xs" onClick={clearFilters}>
            Clear filters
          </button>
        ) : null}
      </section>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card flex gap-3 p-4">
              <div className="skeleton h-24 w-[72px] rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-40 rounded-full" />
                <div className="skeleton h-3 w-28 rounded-full" />
                <div className="skeleton h-3 w-48 rounded-full" />
              </div>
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
                  Add saree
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
            <button
              type="button"
              className="link-quiet inline-flex items-center gap-1 text-xs"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Refresh
            </button>
          </div>

          <div className="space-y-3">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onUpdated={handleUpdated}
                onEdit={(target) => setProductForm({ product: target })}
                onDelete={(target) => {
                  setDeleteError('');
                  setDeleteTarget(target);
                }}
                showToast={showToast}
              />
            ))}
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
