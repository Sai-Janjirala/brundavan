import { Link2, Star, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { errorMessage, fieldErrorMap } from '../../lib/api';
import { formatCurrency } from '../../lib/format';
import { adminService } from '../../services/admin.service';
import type {
  AdminProductPayload,
  Category,
  Product,
  ProductImage,
} from '../../types';
import { FormField, Modal, Spinner } from '../common/ui';

const IMAGE_URL_REGEX = /^(https?:\/\/|\/)\S+$/i;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function toDateTimeLocal(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function roundAmount(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatAmount(value: number): string {
  return String(roundAmount(value));
}

function parseTags(input: string): string[] {
  return Array.from(
    new Set(
      input
        .split(',')
        .map((tag) => tag.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}

export function ProductFormModal({
  product,
  categories,
  onClose,
  onSaved,
}: {
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (product: Product, created: boolean) => void;
}) {
  const [name, setName] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [categoryId, setCategoryId] = useState(product?.category?.id ?? '');
  const [sku, setSku] = useState(product?.sku ?? '');
  const [mrp, setMrp] = useState(product ? String(product.mrp) : '');
  const [sellingPrice, setSellingPrice] = useState(product ? String(product.sellingPrice) : '');
  const [discountPercent, setDiscountPercent] = useState(
    product?.discountPercent !== null && product?.discountPercent !== undefined
      ? String(product.discountPercent)
      : '',
  );
  const [fabric, setFabric] = useState(product?.fabric ?? '');
  const [colorName, setColorName] = useState(product?.color?.name ?? '');
  const [colorHex, setColorHex] = useState(product?.color?.hex ?? '');
  const [blouseIncluded, setBlouseIncluded] = useState(product?.blousePiece?.included ?? true);
  const [blouseDetails, setBlouseDetails] = useState(
    product?.blousePiece?.details ?? 'Unstitched blouse piece (0.8 m) included',
  );
  const [length, setLength] = useState(product?.length ?? '5.5 m');
  const [washCare, setWashCare] = useState(product?.washCare ?? 'Dry clean only');
  const [occasion, setOccasion] = useState(product?.occasion ?? '');
  const [images, setImages] = useState<ProductImage[]>(() =>
    (product?.images ?? []).map((image) => ({
      url: image.url,
      publicId: image.publicId ?? '',
      alt: image.alt ?? '',
      isCover: image.isCover === true,
    })),
  );
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [stock, setStock] = useState(product ? String(product.stock) : '0');
  const [lowStockThreshold, setLowStockThreshold] = useState(
    product ? String(product.lowStockThreshold ?? 5) : '5',
  );
  const [isFeatured, setIsFeatured] = useState(product?.isFeatured ?? false);
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [tagsInput, setTagsInput] = useState((product?.tags ?? []).join(', '));
  const [saleStart, setSaleStart] = useState(toDateTimeLocal(product?.saleStart));
  const [saleEnd, setSaleEnd] = useState(toDateTimeLocal(product?.saleEnd));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isEdit = Boolean(product);

  const clearError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const recalcDiscount = (nextMrp: string, nextSelling: string) => {
    const m = Number(nextMrp);
    const s = Number(nextSelling);
    if (
      nextMrp !== '' &&
      nextSelling !== '' &&
      Number.isFinite(m) &&
      Number.isFinite(s) &&
      m > 0 &&
      s <= m
    ) {
      setDiscountPercent(String(Math.round(((m - s) / m) * 100)));
    }
  };

  const handleMrpChange = (value: string) => {
    setMrp(value);
    clearError('mrp');
    clearError('sellingPrice');
    if (sellingPrice !== '') {
      recalcDiscount(value, sellingPrice);
    } else if (discountPercent !== '') {
      const m = Number(value);
      const d = Number(discountPercent);
      if (value !== '' && Number.isFinite(m) && Number.isFinite(d)) {
        setSellingPrice(formatAmount(m * (1 - d / 100)));
      }
    }
  };

  const handleSellingChange = (value: string) => {
    setSellingPrice(value);
    clearError('sellingPrice');
    clearError('discountPercent');
    if (value === '') {
      setDiscountPercent('');
      return;
    }
    recalcDiscount(mrp, value);
  };

  const handleDiscountChange = (value: string) => {
    setDiscountPercent(value);
    clearError('discountPercent');
    clearError('sellingPrice');
    const m = Number(mrp);
    const d = Number(value);
    if (mrp !== '' && value !== '' && Number.isFinite(m) && Number.isFinite(d)) {
      setSellingPrice(formatAmount(m * (1 - d / 100)));
    }
  };

  const addImage = (image: ProductImage) => {
    setImages((prev) => {
      const hasCover = prev.some((item) => item.isCover);
      return [
        ...prev,
        { ...image, isCover: image.isCover === true || (!hasCover && prev.length === 0) },
      ];
    });
  };

  const addImageUrl = () => {
    const url = imageUrl.trim();
    if (!url) return;
    if (images.length >= 8) {
      setErrors((prev) => ({ ...prev, images: 'A product can have at most 8 images.' }));
      return;
    }
    if (!IMAGE_URL_REGEX.test(url)) {
      setErrors((prev) => ({
        ...prev,
        images: 'Enter a valid image URL starting with http(s):// or /.',
      }));
      return;
    }
    addImage({ url, publicId: '', alt: '', isCover: false });
    setImageUrl('');
    clearError('images');
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (images.length >= 8) {
      setErrors((prev) => ({ ...prev, images: 'A product can have at most 8 images.' }));
      return;
    }
    setUploading(true);
    setFormError('');
    try {
      const uploaded = await adminService.uploadImage(file, 'products');
      addImage({ url: uploaded.url, publicId: uploaded.publicId, alt: '', isCover: false });
      clearError('images');
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setUploading(false);
    }
  };

  const setCover = (index: number) => {
    setImages((prev) => prev.map((image, itemIndex) => ({ ...image, isCover: itemIndex === index })));
  };

  const removeImage = (index: number) => {
    setImages((prev) => {
      const next = prev.filter((_, itemIndex) => itemIndex !== index);
      if (next.length > 0 && !next.some((image) => image.isCover)) {
        next[0] = { ...next[0], isCover: true };
      }
      return next;
    });
  };

  const updateAlt = (index: number, alt: string) => {
    setImages((prev) =>
      prev.map((image, itemIndex) => (itemIndex === index ? { ...image, alt } : image)),
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');

    const nextErrors: Record<string, string> = {};
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    const trimmedFabric = fabric.trim();
    const trimmedColorName = colorName.trim();
    const trimmedColorHex = colorHex.trim();
    const trimmedSku = sku.trim().toUpperCase();
    const trimmedTags = parseTags(tagsInput);

    if (trimmedName.length < 3 || trimmedName.length > 120) {
      nextErrors.name = 'Product name must be between 3 and 120 characters.';
    }
    if (!trimmedDescription || trimmedDescription.length > 5000) {
      nextErrors.description = 'Product description is required (up to 5000 characters).';
    }
    if (!categoryId) nextErrors.category = 'Please select a category.';
    if (trimmedSku && (trimmedSku.length < 2 || trimmedSku.length > 40)) {
      nextErrors.sku = 'SKU must be between 2 and 40 characters.';
    }
    if (!trimmedFabric || trimmedFabric.length > 60) {
      nextErrors.fabric = 'Fabric is required (up to 60 characters).';
    }
    if (!trimmedColorName || trimmedColorName.length > 40) {
      nextErrors.color = 'Color name is required (up to 40 characters).';
    } else if (trimmedColorHex && !HEX_COLOR_REGEX.test(trimmedColorHex)) {
      nextErrors.color = 'Color hex must be a valid 6-digit hex code like #AABBCC.';
    }
    if (blouseDetails.trim().length > 160) {
      nextErrors.blousePiece = 'Blouse piece details cannot exceed 160 characters.';
    }
    if (length.trim().length > 60) nextErrors.length = 'Length cannot exceed 60 characters.';
    if (washCare.trim().length > 160) nextErrors.washCare = 'Wash care cannot exceed 160 characters.';
    if (occasion.trim().length > 80) nextErrors.occasion = 'Occasion cannot exceed 80 characters.';

    const mrpNumber = Number(mrp);
    if (mrp.trim() === '' || !Number.isFinite(mrpNumber) || mrpNumber < 0) {
      nextErrors.mrp = 'Enter a valid MRP.';
    }

    let resolvedSelling: number | null = sellingPrice.trim() === '' ? null : Number(sellingPrice);
    if (resolvedSelling === null) {
      const discountNumber = Number(discountPercent);
      if (
        mrp.trim() !== '' &&
        discountPercent.trim() !== '' &&
        Number.isFinite(mrpNumber) &&
        Number.isFinite(discountNumber)
      ) {
        resolvedSelling = roundAmount(mrpNumber * (1 - discountNumber / 100));
      } else if (mrp.trim() !== '' && Number.isFinite(mrpNumber)) {
        resolvedSelling = roundAmount(mrpNumber);
      }
    }
    if (resolvedSelling === null || !Number.isFinite(resolvedSelling) || resolvedSelling < 0) {
      nextErrors.sellingPrice = 'Enter a valid selling price.';
    } else if (mrp.trim() !== '' && Number.isFinite(mrpNumber) && resolvedSelling > mrpNumber) {
      nextErrors.sellingPrice = 'Selling price cannot be greater than MRP.';
    }

    if (
      discountPercent.trim() !== '' &&
      (!Number.isInteger(Number(discountPercent)) ||
        Number(discountPercent) < 0 ||
        Number(discountPercent) > 100)
    ) {
      nextErrors.discountPercent = 'Discount must be a whole number between 0 and 100.';
    }

    const validImages = images.filter((image) => image && IMAGE_URL_REGEX.test(image.url.trim()));
    if (images.length === 0 || images.length > 8) {
      nextErrors.images = 'Provide between 1 and 8 product images.';
    } else if (validImages.length !== images.length) {
      nextErrors.images = 'Each image must include a valid URL starting with http(s):// or /.';
    } else if (images.some((image) => (image.alt || '').trim().length > 140)) {
      nextErrors.images = 'Image alt text cannot exceed 140 characters.';
    }

    if (trimmedTags.length > 30) {
      nextErrors.tags = 'A product can have at most 30 tags.';
    } else if (trimmedTags.some((tag) => tag.length > 30)) {
      nextErrors.tags = 'Each tag must be at most 30 characters.';
    }

    if (saleStart && saleEnd && new Date(saleEnd).getTime() <= new Date(saleStart).getTime()) {
      nextErrors.saleEnd = 'Sale end must be after the sale start.';
    }

    if (!isEdit) {
      const stockNumber = Number(stock);
      if (
        stock.trim() === '' ||
        !Number.isInteger(stockNumber) ||
        stockNumber < 0 ||
        stockNumber > 1000000
      ) {
        nextErrors.stock = 'Stock must be a whole number between 0 and 10,00,000.';
      }
    }
    const thresholdNumber = Number(lowStockThreshold);
    if (
      lowStockThreshold.trim() === '' ||
      !Number.isInteger(thresholdNumber) ||
      thresholdNumber < 0 ||
      thresholdNumber > 100000
    ) {
      nextErrors.lowStockThreshold =
        'Low stock threshold must be a whole number between 0 and 1,00,000.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError('Please fix the highlighted fields and try again.');
      return;
    }

    const hasCover = images.some((image) => image.isCover === true);
    const payload: AdminProductPayload = {
      name: trimmedName,
      description: trimmedDescription,
      category: categoryId,
      mrp: mrpNumber,
      sellingPrice: resolvedSelling as number,
      fabric: trimmedFabric,
      color: { name: trimmedColorName, hex: trimmedColorHex },
      blousePiece: { included: blouseIncluded, details: blouseDetails.trim() },
      length: length.trim(),
      washCare: washCare.trim(),
      occasion: occasion.trim(),
      images: images.map((image, index) => ({
        url: image.url.trim(),
        publicId: (image.publicId || '').trim(),
        alt: (image.alt || '').trim(),
        isCover: hasCover ? image.isCover === true : index === 0,
      })),
      lowStockThreshold: thresholdNumber,
      isFeatured,
      isActive,
      tags: trimmedTags,
      saleStart: saleStart ? new Date(saleStart).toISOString() : null,
      saleEnd: saleEnd ? new Date(saleEnd).toISOString() : null,
    };
    if (trimmedSku) payload.sku = trimmedSku;
    if (!isEdit) payload.stock = Number(stock);

    setSaving(true);
    try {
      const saved = product
        ? await adminService.updateProduct(product.id, payload)
        : await adminService.createProduct(payload);
      onSaved(saved, !product);
    } catch (error) {
      const map = fieldErrorMap(error);
      setErrors(map);
      setFormError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const busy = saving || uploading;
  const colorPreview = HEX_COLOR_REGEX.test(colorHex.trim()) ? colorHex.trim() : 'transparent';
  const effectiveSelling =
    sellingPrice.trim() !== ''
      ? Number(sellingPrice)
      : mrp.trim() !== '' && Number.isFinite(Number(mrp))
        ? Number(mrp)
        : null;

  return (
    <Modal
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      title={isEdit ? 'Edit product' : 'Add product'}
      subtitle={isEdit ? product?.name : 'Fill in the details to add a new saree to your catalogue.'}
      size="lg"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-7">
        {formError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
          >
            {formError}
          </div>
        ) : null}

        <section className="space-y-4">
          <h3 className="font-display text-lg font-bold text-plum-950">Basic details</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Product name"
              htmlFor="pf-name"
              error={errors.name}
              required
              className="sm:col-span-2"
            >
              <input
                id="pf-name"
                className="input"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  clearError('name');
                }}
                maxLength={120}
                placeholder="e.g. Kanchipuram Pure Silk Saree - Maroon"
              />
            </FormField>
            <FormField label="Category" htmlFor="pf-category" error={errors.category} required>
              <select
                id="pf-category"
                className="input"
                value={categoryId}
                onChange={(event) => {
                  setCategoryId(event.target.value);
                  clearError('category');
                }}
              >
                <option value="">Select a category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                    {category.isActive ? '' : ' (inactive)'}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField
              label="SKU"
              htmlFor="pf-sku"
              error={errors.sku}
              hint="Optional. Leave blank to auto-generate."
            >
              <input
                id="pf-sku"
                className="input uppercase"
                value={sku}
                onChange={(event) => {
                  setSku(event.target.value);
                  clearError('sku');
                }}
                maxLength={40}
                placeholder="e.g. BF-KAN-001"
              />
            </FormField>
            <FormField
              label="Description"
              htmlFor="pf-description"
              error={errors.description}
              required
              className="sm:col-span-2"
            >
              <textarea
                id="pf-description"
                rows={4}
                className="input resize-y"
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value);
                  clearError('description');
                }}
                maxLength={5000}
                placeholder="Describe the weave, drape, border and occasion."
              />
            </FormField>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="font-display text-lg font-bold text-plum-950">Pricing</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="MRP (₹)" htmlFor="pf-mrp" error={errors.mrp} required>
              <input
                id="pf-mrp"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                className="input"
                value={mrp}
                onChange={(event) => handleMrpChange(event.target.value)}
                placeholder="6499"
              />
            </FormField>
            <FormField
              label="Selling price (₹)"
              htmlFor="pf-selling"
              error={errors.sellingPrice}
              hint="Leave blank to use MRP or the discount %."
            >
              <input
                id="pf-selling"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                className="input"
                value={sellingPrice}
                onChange={(event) => handleSellingChange(event.target.value)}
                placeholder="5499"
              />
            </FormField>
            <FormField
              label="Discount %"
              htmlFor="pf-discount"
              error={errors.discountPercent}
              hint="Auto-calculated from MRP and selling price."
            >
              <input
                id="pf-discount"
                type="number"
                min="0"
                max="100"
                step="1"
                inputMode="numeric"
                className="input"
                value={discountPercent}
                onChange={(event) => handleDiscountChange(event.target.value)}
                placeholder="0"
              />
            </FormField>
          </div>
          {effectiveSelling !== null && Number.isFinite(effectiveSelling) && effectiveSelling >= 0 ? (
            <p className="rounded-xl bg-cream-100 px-3.5 py-2.5 text-xs text-plum-600">
              Customer-facing price during an active sale:{' '}
              <span className="font-bold text-plum-950">{formatCurrency(effectiveSelling)}</span>
              {discountPercent.trim() !== '' ? ` (${discountPercent}% off MRP)` : ''}. Outside any
              scheduled sale window, the MRP is charged.
            </p>
          ) : null}
        </section>

        <section className="space-y-4">
          <h3 className="font-display text-lg font-bold text-plum-950">Specifications</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Fabric" htmlFor="pf-fabric" error={errors.fabric} required>
              <input
                id="pf-fabric"
                className="input"
                value={fabric}
                onChange={(event) => {
                  setFabric(event.target.value);
                  clearError('fabric');
                }}
                maxLength={60}
                placeholder="e.g. Kanchipuram Silk"
              />
            </FormField>
            <FormField label="Occasion" htmlFor="pf-occasion" error={errors.occasion}>
              <input
                id="pf-occasion"
                className="input"
                value={occasion}
                onChange={(event) => {
                  setOccasion(event.target.value);
                  clearError('occasion');
                }}
                maxLength={80}
                placeholder="e.g. Wedding, Festive"
              />
            </FormField>
            <div className="sm:col-span-2">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Color name" htmlFor="pf-color-name" required>
                  <input
                    id="pf-color-name"
                    className="input"
                    value={colorName}
                    onChange={(event) => {
                      setColorName(event.target.value);
                      clearError('color');
                    }}
                    maxLength={40}
                    placeholder="e.g. Maroon"
                  />
                </FormField>
                <FormField
                  label="Color hex"
                  htmlFor="pf-color-hex"
                  hint="Optional. Format: #AABBCC"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-10 w-10 shrink-0 rounded-full border border-plum-900/15"
                      style={{ backgroundColor: colorPreview }}
                      aria-hidden="true"
                    />
                    <input
                      id="pf-color-hex"
                      className="input"
                      value={colorHex}
                      onChange={(event) => {
                        setColorHex(event.target.value);
                        clearError('color');
                      }}
                      maxLength={7}
                      placeholder="#7B1E2B"
                    />
                  </div>
                </FormField>
              </div>
              {errors.color || errors['color.name'] || errors['color.hex'] ? (
                <p className="field-error" role="alert">
                  {errors.color || errors['color.name'] || errors['color.hex']}
                </p>
              ) : null}
            </div>
            <FormField label="Length" htmlFor="pf-length" error={errors.length}>
              <input
                id="pf-length"
                className="input"
                value={length}
                onChange={(event) => {
                  setLength(event.target.value);
                  clearError('length');
                }}
                maxLength={60}
                placeholder="5.5 m"
              />
            </FormField>
            <FormField label="Wash care" htmlFor="pf-wash" error={errors.washCare}>
              <input
                id="pf-wash"
                className="input"
                value={washCare}
                onChange={(event) => {
                  setWashCare(event.target.value);
                  clearError('washCare');
                }}
                maxLength={160}
                placeholder="Dry clean only"
              />
            </FormField>
            <div className="sm:col-span-2">
              <label className="flex items-center gap-2.5 text-sm font-medium text-plum-800">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-plum-800"
                  checked={blouseIncluded}
                  onChange={(event) => setBlouseIncluded(event.target.checked)}
                />
                Blouse piece included
              </label>
              <FormField
                label="Blouse piece details"
                htmlFor="pf-blouse"
                error={errors.blousePiece || errors['blousePiece.details'] || errors['blousePiece.included']}
                className="mt-3"
              >
                <input
                  id="pf-blouse"
                  className="input"
                  value={blouseDetails}
                  onChange={(event) => {
                    setBlouseDetails(event.target.value);
                    clearError('blousePiece');
                  }}
                  maxLength={160}
                  placeholder="Unstitched blouse piece (0.8 m) included"
                />
              </FormField>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-plum-950">Images</h3>
              <p className="mt-0.5 text-xs text-plum-500">
                Add up to 8 images. The cover image is shown on listings and previews.
              </p>
            </div>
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
                className="btn-outline h-9 px-4 text-xs"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || images.length >= 8}
              >
                {uploading ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
                {uploading ? 'Uploading…' : 'Upload image'}
              </button>
            </div>
          </div>

          {errors.images ? (
            <p className="field-error" role="alert">
              {errors.images}
            </p>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              className="input"
              value={imageUrl}
              onChange={(event) => setImageUrl(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addImageUrl();
                }
              }}
              placeholder="Or paste an image URL (https://…)"
              aria-label="Image URL"
            />
            <button
              type="button"
              className="btn-outline shrink-0"
              onClick={addImageUrl}
              disabled={images.length >= 8 || !imageUrl.trim()}
            >
              <Link2 className="h-4 w-4" aria-hidden="true" />
              Add URL
            </button>
          </div>

          {images.length === 0 ? (
            <div className="rounded-xl border border-dashed border-plum-900/15 bg-cream-100/50 px-4 py-6 text-center text-sm text-plum-600">
              No images yet. Upload a file or add an image URL to get started.
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {images.map((image, index) => {
                const isCover = image.isCover === true || (index === 0 && !images.some((item) => item.isCover));
                return (
                  <li
                    key={`${image.url}-${index}`}
                    className="rounded-xl border border-plum-900/10 bg-cream-50 p-2.5"
                  >
                    <div className="flex gap-3">
                      <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-plum-100">
                        <img
                          src={image.url}
                          alt={image.alt || name || 'Product image'}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="truncate text-[11px] text-plum-500" title={image.url}>
                          {image.url}
                        </p>
                        <input
                          aria-label={`Alt text for image ${index + 1}`}
                          className="input px-2.5 py-1.5 text-xs"
                          placeholder="Alt text (optional)"
                          value={image.alt || ''}
                          onChange={(event) => updateAlt(index, event.target.value)}
                          maxLength={140}
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setCover(index)}
                            className={`chip ${
                              isCover
                                ? 'border-gold-500 bg-gold-400 text-plum-950'
                                : 'border-plum-900/10 bg-white text-plum-700 hover:bg-plum-50'
                            }`}
                          >
                            <Star className="h-3 w-3" aria-hidden="true" />
                            {isCover ? 'Cover' : 'Set cover'}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeImage(index)}
                            className="rounded-full p-1.5 text-plum-500 transition hover:bg-rose-50 hover:text-rose-600"
                            aria-label={`Remove image ${index + 1}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="space-y-4">
          <h3 className="font-display text-lg font-bold text-plum-950">Sale window & tags</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Sale starts"
              htmlFor="pf-sale-start"
              error={errors.saleStart}
              hint="Leave blank to start immediately."
            >
              <input
                id="pf-sale-start"
                type="datetime-local"
                className="input"
                value={saleStart}
                onChange={(event) => {
                  setSaleStart(event.target.value);
                  clearError('saleStart');
                  clearError('saleEnd');
                }}
              />
            </FormField>
            <FormField
              label="Sale ends"
              htmlFor="pf-sale-end"
              error={errors.saleEnd}
              hint="Leave blank for no end date."
            >
              <input
                id="pf-sale-end"
                type="datetime-local"
                className="input"
                value={saleEnd}
                onChange={(event) => {
                  setSaleEnd(event.target.value);
                  clearError('saleEnd');
                }}
              />
            </FormField>
            <FormField
              label="Tags"
              htmlFor="pf-tags"
              error={errors.tags}
              hint="Comma separated, e.g. silk, wedding, handloom"
              className="sm:col-span-2"
            >
              <input
                id="pf-tags"
                className="input"
                value={tagsInput}
                onChange={(event) => {
                  setTagsInput(event.target.value);
                  clearError('tags');
                }}
                placeholder="silk, wedding, handloom"
              />
            </FormField>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="font-display text-lg font-bold text-plum-950">Inventory & visibility</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {isEdit ? (
              <div className="rounded-xl bg-cream-100 px-3.5 py-3 text-sm text-plum-700">
                <p className="text-xs font-semibold tracking-wide text-plum-500 uppercase">
                  Current stock
                </p>
                <p className="mt-1 text-lg font-bold text-plum-950">
                  {product?.stock ?? 0} unit(s)
                </p>
                <p className="mt-1 text-xs text-plum-500">
                  Use “Adjust stock” from the product list to change available inventory.
                </p>
              </div>
            ) : (
              <FormField label="Opening stock" htmlFor="pf-stock" error={errors.stock} required>
                <input
                  id="pf-stock"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  className="input"
                  value={stock}
                  onChange={(event) => {
                    setStock(event.target.value);
                    clearError('stock');
                  }}
                />
              </FormField>
            )}
            <FormField
              label="Low stock threshold"
              htmlFor="pf-threshold"
              error={errors.lowStockThreshold}
              required
              hint="Alerts trigger when stock is at or below this number."
            >
              <input
                id="pf-threshold"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                className="input"
                value={lowStockThreshold}
                onChange={(event) => {
                  setLowStockThreshold(event.target.value);
                  clearError('lowStockThreshold');
                }}
              />
            </FormField>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <label className="flex items-center gap-2.5 text-sm font-medium text-plum-800">
              <input
                type="checkbox"
                className="h-4 w-4 accent-plum-800"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
              />
              Active (visible in store)
            </label>
            <label className="flex items-center gap-2.5 text-sm font-medium text-plum-800">
              <input
                type="checkbox"
                className="h-4 w-4 accent-plum-800"
                checked={isFeatured}
                onChange={(event) => setIsFeatured(event.target.checked)}
              />
              Featured on home page
            </label>
          </div>
        </section>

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
              'Create product'
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
