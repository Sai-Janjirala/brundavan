import { Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ConfirmDialog } from '../../components/admin/ConfirmDialog';
import { CategoryFormModal } from '../../components/admin/CategoryFormModal';
import { EmptyState, ErrorState, Spinner } from '../../components/common/ui';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { errorMessage } from '../../lib/api';
import { adminService } from '../../services/admin.service';
import type { Category } from '../../types';

type FormState = { mode: 'create' } | { mode: 'edit'; category: Category } | null;

export function AdminCategoriesPage() {
  useDocumentTitle('Categories · Admin');

  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [formState, setFormState] = useState<FormState>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    adminService
      .listCategories()
      .then((list) => {
        if (!cancelled) setCategories(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(errorMessage(err));
          setCategories([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const handleSaved = (saved: Category, created: boolean) => {
    setFormState(null);
    showToast(
      created ? `Category “${saved.name}” created.` : `Category “${saved.name}” updated.`,
      'success',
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
      await adminService.deleteCategory(deleteTarget.id);
      showToast(`Category “${deleteTarget.name}” deleted.`, 'success');
      setDeleteTarget(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const activeCount = categories.filter((category) => category.isActive).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Catalogue</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-plum-950 sm:text-4xl">
            Categories
          </h1>
          <p className="mt-1 text-sm text-plum-600">
            Organise your sarees into collections for the storefront.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setFormState({ mode: 'create' })}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add category
        </button>
      </header>

      {loading ? (
        <div className="card space-y-3 p-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4">
              <div className="skeleton h-14 w-20 rounded-lg" />
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-40 rounded-full" />
                <div className="skeleton h-3 w-64 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="card">
          <ErrorState
            title="Couldn't load categories"
            message={error}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        </div>
      ) : categories.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Tags className="h-7 w-7" aria-hidden="true" />}
            title="No categories yet"
            description="Create your first collection — for example Silk Sarees or Cotton Sarees — so you can start adding products."
            action={
              <button type="button" className="btn-primary" onClick={() => setFormState({ mode: 'create' })}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add category
              </button>
            }
          />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2 text-xs font-semibold text-plum-600">
            <span className="rounded-full border border-plum-900/10 bg-white px-3 py-1.5">
              {categories.length} total
            </span>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-700">
              {activeCount} active
            </span>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="bg-cream-100/60 text-[11px] font-bold tracking-wide text-plum-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-center">Order</th>
                    <th className="px-4 py-3">Products</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-plum-900/10">
                  {categories.map((category) => (
                    <tr key={category.id} className="align-top hover:bg-cream-50">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-plum-900/10 bg-plum-100">
                            {category.image?.url ? (
                              <img
                                src={category.image.url}
                                alt={category.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-plum-100 to-gold-100 font-display text-lg font-bold text-plum-700">
                                {category.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-plum-950">{category.name}</p>
                            <p className="mt-0.5 font-mono text-[11px] text-plum-500">
                              /{category.slug}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-xs px-4 py-3.5 text-xs leading-relaxed text-plum-600">
                        <p className="line-clamp-3">{category.description || '—'}</p>
                      </td>
                      <td className="px-4 py-3.5 text-center font-semibold text-plum-800">
                        {category.order}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-plum-950">{category.productCount}</p>
                        <p className="mt-0.5 text-xs text-plum-500">
                          {category.activeProductCount ?? 0} active
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-wide uppercase ${
                            category.isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-plum-200 bg-plum-50 text-plum-600'
                          }`}
                        >
                          {category.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            className="btn-outline h-8 px-3 text-xs"
                            onClick={() => setFormState({ mode: 'edit', category })}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-ghost h-8 px-3 text-xs text-rose-600 hover:bg-rose-50"
                            onClick={() => {
                              setDeleteError('');
                              setDeleteTarget(category);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {formState ? (
        <CategoryFormModal
          category={formState.mode === 'edit' ? formState.category : null}
          onClose={() => setFormState(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          open
          title="Delete category"
          confirmLabel="Delete category"
          loadingLabel="Deleting…"
          danger
          loading={deleting}
          error={deleteError}
          onClose={closeDelete}
          onConfirm={() => void handleDelete()}
        >
          <p>
            Delete <span className="font-bold text-plum-950">{deleteTarget.name}</span>? This
            cannot be undone.
          </p>
          {deleteTarget.productCount > 0 ? (
            <p className="mt-2 text-xs text-plum-500">
              This category currently has {deleteTarget.productCount} product(s). Move or delete
              those products first.
            </p>
          ) : null}
          {deleting ? (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-plum-500">
              <Spinner className="h-3.5 w-3.5" /> Deleting category…
            </p>
          ) : null}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
