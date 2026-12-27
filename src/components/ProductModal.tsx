import { useState } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { BLOUSE_OPTIONS } from '../data/catalog';
import type { Product } from '../types';
import { ImagePlaceholder } from './ImagePlaceholder';

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, option: string, qty: number) => void;
  onBookNow: (product: Product, option: string, qty: number) => void;
}

export function ProductModal({
  product,
  onClose,
  onAddToCart,
  onBookNow,
}: ProductModalProps) {
  const [selectedOption, setSelectedOption] = useState(BLOUSE_OPTIONS[0]);
  const [qty, setQty] = useState(1);

  if (!product) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#4A0E5C] shadow ring-1 ring-[#EFE3D0] hover:bg-[#F7EEF9]"
          aria-label="Close product details"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 gap-6 p-5 sm:grid-cols-2 sm:p-6">
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.description}
              className="aspect-[3/4] w-full rounded-xl object-cover"
            />
          ) : (
            <ImagePlaceholder
              label="Product Image"
              sublabel={product.colorName}
              accentHex={product.colorHex}
              className="aspect-[3/4] w-full"
            />
          )}

          <div className="flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[#4A0E5C] px-2 py-0.5 text-[10px] font-bold text-[#F3C64F]">
                  SKC: {product.skc}
                </span>
                <span className="rounded-full bg-[#F7EEF9] px-2.5 py-0.5 text-[11px] font-bold text-[#5B106E]">
                  {product.category}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#7D5A88]">
                  <span
                    className="h-3 w-3 rounded-full ring-1 ring-black/15"
                    style={{ backgroundColor: product.colorHex }}
                  />
                  {product.colorName}
                </span>
              </div>

              <h3 className="font-display mt-2 text-xl font-bold text-[#2A0D35] sm:text-2xl">
                {product.description}
              </h3>

              <div className="mt-3 flex items-baseline gap-2.5">
                <span className="text-2xl font-extrabold text-[#4A0E5C]">
                  ₹{product.offerPrice.toLocaleString('en-IN')}
                </span>
                {product.offerPrice < product.mrp && (
                  <span className="text-sm text-[#9E84A8] line-through">
                    MRP ₹{product.mrp.toLocaleString('en-IN')}
                  </span>
                )}
              </div>

              <div className="mt-5">
                <p className="text-xs font-bold tracking-wide text-[#4A0E5C] uppercase">
                  Select Stitching / Blouse Option
                </p>
                <div className="mt-2 space-y-2">
                  {BLOUSE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSelectedOption(opt)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                        selectedOption === opt
                          ? 'border-[#C2185B] bg-[#FFF5F8] text-[#C2185B]'
                          : 'border-[#E6D6EB] text-[#4A0E5C] hover:bg-[#FDF8F0]'
                      }`}
                    >
                      <span>{opt}</span>
                      {selectedOption === opt && <CheckCircle2 className="h-4 w-4" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between">
                <span className="text-xs font-bold tracking-wide text-[#4A0E5C] uppercase">
                  Quantity
                </span>
                <div className="flex items-center gap-3 rounded-full border border-[#DFC9E6] px-3 py-1">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="text-[#4A0E5C]"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-5 text-center text-sm font-bold text-[#2A0D35]">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => q + 1)}
                    className="text-[#4A0E5C]"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  onAddToCart(product, selectedOption, qty);
                  onClose();
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#4A0E5C] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#6B1D82]"
              >
                <ShoppingBag className="h-4 w-4" />
                Add to Cart
              </button>
              <button
                type="button"
                onClick={() => {
                  onBookNow(product, selectedOption, qty);
                  onClose();
                }}
                className="inline-flex flex-1 items-center justify-center rounded-full bg-gradient-to-r from-[#C2185B] to-[#8E24AA] px-5 py-3 text-sm font-bold text-white shadow-md transition hover:brightness-110"
              >
                Book Now
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
