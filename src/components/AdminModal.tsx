import { useState } from 'react';
import {
  Edit3,
  ImagePlus,
  PackagePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../data/catalog';
import type { Product, ProductCategory } from '../types';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  onSaveProduct: (product: Product) => void;
  onDeleteProduct: (id: string) => void;
  initialEditProduct?: Product | null;
}

interface FormState {
  id: string;
  skc: string;
  category: ProductCategory;
  description: string;
  colorName: string;
  colorHex: string;
  mrp: string;
  offerPrice: string;
  imageUrl: string;
}

const EMPTY_FORM: FormState = {
  id: '',
  skc: '',
  category: 'Sarees',
  description: '',
  colorName: '',
  colorHex: '#5B106E',
  mrp: '',
  offerPrice: '',
  imageUrl: '',
};

function toFormState(product?: Product | null): FormState {
  if (!product) return EMPTY_FORM;
  return {
    id: product.id,
    skc: product.skc,
    category: product.category,
    description: product.description,
    colorName: product.colorName,
    colorHex: product.colorHex,
    mrp: String(product.mrp),
    offerPrice: String(product.offerPrice),
    imageUrl: product.imageUrl ?? '',
  };
}

export function AdminModal({
  isOpen,
  onClose,
  products,
  onSaveProduct,
  onDeleteProduct,
  initialEditProduct,
}: AdminModalProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(initialEditProduct));
  const [showForm, setShowForm] = useState<boolean>(
    Boolean(initialEditProduct) || products.length === 0
  );
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const isEditing = Boolean(form.id);

  const startNew = () => {
    setForm(EMPTY_FORM);
    setError('');
    setShowForm(true);
  };

  const startEdit = (product: Product) => {
    setForm(toFormState(product));
    setError('');
    setShowForm(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, imageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mrpNum = Number(form.mrp);
    const offerNum = form.offerPrice.trim() ? Number(form.offerPrice) : mrpNum;

    if (!form.skc.trim()) {
      setError('Please enter an SKC (Stock Keeping Code).');
      return;
    }
    if (!form.description.trim()) {
      setError('Please enter the product description (Saree + Color).');
      return;
    }
    if (!Number.isFinite(mrpNum) || mrpNum <= 0) {
      setError('Please enter a valid MRP.');
      return;
    }
    if (!Number.isFinite(offerNum) || offerNum <= 0 || offerNum > mrpNum) {
      setError('Offer Price must be greater than 0 and not exceed MRP.');
      return;
    }

    const saved: Product = {
      id: form.id || `bf-${Date.now()}`,
      skc: form.skc.trim().toUpperCase(),
      category: form.category,
      description: form.description.trim(),
      colorName: form.colorName.trim() || 'Custom',
      colorHex: form.colorHex,
      mrp: mrpNum,
      offerPrice: offerNum,
      imageUrl: form.imageUrl.trim() || undefined,
    };

    onSaveProduct(saved);
    setForm(EMPTY_FORM);
    setError('');
    setShowForm(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="relative flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-[#4A0E5C] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <PackagePlus className="h-5 w-5 text-[#F3C64F]" />
            <div>
              <h2 className="font-display text-lg font-bold">
                Admin Product Manager
              </h2>
              <p className="text-xs text-white/80">
                Add &amp; edit products with Category, SKC, MRP &amp; Offer Price
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-white/10"
            aria-label="Close admin panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {showForm ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#4A0E5C]">
                  {isEditing ? 'Edit Product' : 'Add New Product'}
                </h3>
                {products.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="text-xs font-bold text-[#7D5A88] hover:text-[#4A0E5C]"
                  >
                    ← Back to Product List ({products.length})
                  </button>
                )}
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 ring-1 ring-red-200">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-bold text-[#4A0E5C]">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        category: e.target.value as ProductCategory,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#DFC9E6] bg-white px-3.5 py-2.5 text-sm font-medium focus:border-[#6B1D82] focus:outline-none"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#4A0E5C]">
                    SKC (Stock Keeping Code) *
                  </label>
                  <input
                    type="text"
                    value={form.skc}
                    onChange={(e) => setForm({ ...form, skc: e.target.value })}
                    placeholder="e.g. BF-SAR-101"
                    className="mt-1 w-full rounded-xl border border-[#DFC9E6] px-3.5 py-2.5 text-sm uppercase focus:border-[#6B1D82] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#4A0E5C]">
                  Product Description (Saree + Color) *
                </label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="e.g. Kanchipuram Pattu Saree + Royal Purple"
                  className="mt-1 w-full rounded-xl border border-[#DFC9E6] px-3.5 py-2.5 text-sm focus:border-[#6B1D82] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-bold text-[#4A0E5C]">
                    Color Name
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={form.colorHex}
                      onChange={(e) =>
                        setForm({ ...form, colorHex: e.target.value })
                      }
                      className="h-10 w-10 shrink-0 cursor-pointer rounded-lg border border-[#DFC9E6] p-0.5"
                      title="Pick color swatch"
                    />
                    <input
                      type="text"
                      value={form.colorName}
                      onChange={(e) =>
                        setForm({ ...form, colorName: e.target.value })
                      }
                      placeholder="e.g. Royal Purple"
                      className="w-full rounded-xl border border-[#DFC9E6] px-3 py-2 text-sm focus:border-[#6B1D82] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#4A0E5C]">
                    MRP (₹) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.mrp}
                    onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                    placeholder="e.g. 5999"
                    className="mt-1 w-full rounded-xl border border-[#DFC9E6] px-3.5 py-2.5 text-sm focus:border-[#6B1D82] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#4A0E5C]">
                    Offer Price (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.offerPrice}
                    onChange={(e) =>
                      setForm({ ...form, offerPrice: e.target.value })
                    }
                    placeholder="Defaults to MRP"
                    className="mt-1 w-full rounded-xl border border-[#DFC9E6] px-3.5 py-2.5 text-sm focus:border-[#6B1D82] focus:outline-none"
                  />
                </div>
              </div>

              {/* Optional Image Upload */}
              <div className="rounded-2xl border border-dashed border-[#D8B4E2] bg-[#FDF8F0] p-4">
                <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-3">
                    {form.imageUrl ? (
                      <img
                        src={form.imageUrl}
                        alt="Preview"
                        className="h-14 w-12 rounded-lg object-cover ring-1 ring-[#DFC9E6]"
                      />
                    ) : (
                      <div className="flex h-14 w-12 items-center justify-center rounded-lg bg-white text-[#6B1D82] ring-1 ring-[#DFC9E6]">
                        <ImagePlus className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-bold text-[#4A0E5C]">
                        Product Photo (Optional)
                      </p>
                      <p className="text-[11px] text-[#7D5A88]">
                        Leave empty to keep the Image Placeholder frame
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[#4A0E5C] ring-1 ring-[#DFC9E6] hover:bg-[#F7EEF9]">
                      Choose Image
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                    {form.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, imageUrl: '' })}
                        className="text-xs font-semibold text-red-600"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                {products.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="rounded-full border border-[#DFC9E6] px-5 py-2.5 text-xs font-bold text-[#4A0E5C]"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#C2185B] to-[#6B1D82] px-6 py-2.5 text-xs font-bold text-white shadow-md hover:brightness-110"
                >
                  {isEditing ? 'Save Changes' : 'Add Product'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold tracking-wide text-[#7D5A88] uppercase">
                  Catalog Products ({products.length})
                </p>
                <button
                  type="button"
                  onClick={startNew}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#C2185B] px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-110"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Product
                </button>
              </div>

              <div className="space-y-2.5">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[#EFE3D0] bg-[#FFFCF7] p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-3">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={p.description}
                          className="h-14 w-12 rounded-lg object-cover ring-1 ring-[#DFC9E6]"
                        />
                      ) : (
                        <div className="flex h-14 w-12 shrink-0 items-center justify-center rounded-lg border border-dashed border-[#D8B4E2] bg-white text-[10px] font-semibold text-[#7D5A88]">
                          No Img
                        </div>
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#4A0E5C] px-2 py-0.5 text-[10px] font-bold text-[#F3C64F]">
                            {p.skc}
                          </span>
                          <span className="rounded-full bg-[#F7EEF9] px-2 py-0.5 text-[10px] font-bold text-[#5B106E]">
                            {p.category}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-bold text-[#2A0D35]">
                          {p.description}
                        </p>
                        <p className="text-xs text-[#5E4266]">
                          Offer:{' '}
                          <strong className="text-[#4A0E5C]">
                            ₹{p.offerPrice.toLocaleString('en-IN')}
                          </strong>{' '}
                          {p.offerPrice < p.mrp && (
                            <span className="ml-1 text-[#9E84A8] line-through">
                              MRP ₹{p.mrp.toLocaleString('en-IN')}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#DFC9E6] bg-white px-3 py-1.5 text-xs font-bold text-[#4A0E5C] hover:bg-[#F7EEF9]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProduct(p.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
