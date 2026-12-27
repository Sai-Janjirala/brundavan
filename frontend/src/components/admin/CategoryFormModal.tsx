import { Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { errorMessage, fieldErrorMap } from '../../lib/api';
import { adminService } from '../../services/admin.service';
import type { AdminCategoryPayload, Category } from '../../types';
import { FormField, Modal, Spinner } from '../common/ui';

const IMAGE_URL_REGEX = /^(https?:\/\/|\/)\S+$/i;

export function CategoryFormModal({
  category,
  onClose,
  onSaved,
}: {
  category: Category | null;
  onClose: () => void;
  onSaved: (category: Category, created: boolean) => void;
}) {
  const [name, setName] = useState(category?.name ?? '');
  const [description, setDescription] = useState(category?.description ?? '');
  const [order, setOrder] = useState(category ? String(category.order) : '0');
  const [isActive, setIsActive] = useState(category?.isActive ?? true);
  const [imageUrl, setImageUrl] = useState(category?.image?.url ?? '');
  const [imagePublicId, setImagePublicId] = useState(category?.image?.publicId ?? '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isEdit = Boolean(category);
  const busy = saving || uploading;

  const clearError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    setFormError('');
    try {
      const uploaded = await adminService.uploadImage(file, 'categories');
      setImageUrl(uploaded.url);
      setImagePublicId(uploaded.publicId);
      clearError('image');
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setUploading(false);
    }
  };

  const removeImage = () => {
    setImageUrl('');
    setImagePublicId('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    const nextErrors: Record<string, string> = {};
    const trimmedName = name.trim().replace(/\s+/g, ' ');
    const trimmedDescription = description.trim();
    const trimmedUrl = imageUrl.trim();
    const orderNumber = Number(order);

    if (trimmedName.length < 2 || trimmedName.length > 60) {
      nextErrors.name = 'Category name must be between 2 and 60 characters.';
    }
    if (trimmedDescription.length > 300) {
      nextErrors.description = 'Description cannot exceed 300 characters.';
    }
    if (order.trim() === '' || !Number.isInteger(orderNumber) || orderNumber < 0) {
      nextErrors.order = 'Display order must be a non-negative whole number.';
    }
    if (trimmedUrl && !IMAGE_URL_REGEX.test(trimmedUrl)) {
      nextErrors.image = 'Image URL must start with http(s):// or /.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload: AdminCategoryPayload = {
      name: trimmedName,
      description: trimmedDescription,
      order: orderNumber,
      isActive,
      image: trimmedUrl ? { url: trimmedUrl, publicId: imagePublicId.trim() } : null,
    };

    setSaving(true);
    try {
      const saved = category
        ? await adminService.updateCategory(category.id, payload)
        : await adminService.createCategory(payload);
      onSaved(saved, !category);
    } catch (error) {
      setErrors(fieldErrorMap(error));
      setFormError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title={isEdit ? 'Edit category' : 'Add category'}
      subtitle={
        isEdit
          ? `Update the details for ${category?.name}.`
          : 'Create a collection to organise your sarees.'
      }
      size="md"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
          >
            {formError}
          </div>
        ) : null}

        <FormField label="Category name" htmlFor="cf-name" error={errors.name} required>
          <input
            id="cf-name"
            className="input"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearError('name');
            }}
            maxLength={60}
            placeholder="e.g. Silk Sarees"
          />
        </FormField>

        <FormField label="Description" htmlFor="cf-description" error={errors.description}>
          <textarea
            id="cf-description"
            rows={3}
            className="input resize-y"
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              clearError('description');
            }}
            maxLength={300}
            placeholder="Short description shown on the storefront."
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Display order"
            htmlFor="cf-order"
            error={errors.order}
            hint="Lower numbers appear first."
            required
          >
            <input
              id="cf-order"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              className="input"
              value={order}
              onChange={(event) => {
                setOrder(event.target.value);
                clearError('order');
              }}
            />
          </FormField>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2.5 text-sm font-medium text-plum-800">
              <input
                type="checkbox"
                className="h-4 w-4 accent-plum-800"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
              />
              Active (visible in store)
            </label>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="label mb-0">Category image</span>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="hidden"
                onChange={(event) => void handleFileChange(event)}
              />
              <button
                type="button"
                className="btn-outline h-8 px-3.5 text-xs"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? (
                  <Spinner className="h-3.5 w-3.5" />
                ) : (
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {uploading ? 'Uploading…' : 'Upload'}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-xl border border-plum-900/10 bg-cream-100">
              {imageUrl.trim() ? (
                <>
                  <img
                    src={imageUrl.trim()}
                    alt={name || 'Category image'}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={removeImage}
                    className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-plum-950/70 text-white transition hover:bg-plum-950"
                    aria-label="Remove category image"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <div className="flex h-full w-full items-center justify-center px-2 text-center text-[10px] font-semibold text-plum-500">
                  No image
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <input
                className="input"
                value={imageUrl}
                onChange={(event) => {
                  setImageUrl(event.target.value);
                  setImagePublicId('');
                  clearError('image');
                }}
                placeholder="Or paste an image URL (https://…)"
                aria-label="Category image URL"
              />
              {errors.image || errors['image.url'] ? (
                <p className="field-error" role="alert">
                  {errors.image || errors['image.url']}
                </p>
              ) : (
                <p className="mt-1.5 text-xs text-plum-500">
                  Recommended landscape image. Leave blank if not needed.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-plum-900/10 pt-4">
          <button type="button" className="btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {saving ? (
              <>
                <Spinner className="h-4 w-4" />
                Saving…
              </>
            ) : isEdit ? (
              'Save changes'
            ) : (
              'Create category'
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
