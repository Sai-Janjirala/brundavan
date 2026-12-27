import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type { CartItem } from '../types';
import { ImagePlaceholder } from './ImagePlaceholder';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQty: (productId: string, option: string, delta: number) => void;
  onRemoveItem: (productId: string, option: string) => void;
  onProceedToBooking: () => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  onProceedToBooking,
}: CartDrawerProps) {
  if (!isOpen) return null;

  const subtotal = cart.reduce(
    (sum, item) => sum + item.product.offerPrice * item.quantity,
    0
  );
  const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EFE3D0] bg-[#4A0E5C] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#F3C64F]" />
            <div>
              <h2 className="font-display text-lg font-bold">Your Shopping Bag</h2>
              <p className="text-xs text-white/80">
                {totalCount} item{totalCount === 1 ? '' : 's'} selected
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-white/10"
            aria-label="Close cart"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 bg-[#FDF8F0] px-5 py-2.5 text-xs font-semibold text-[#4A0E5C] ring-1 ring-[#EFE3D0]">
          <Truck className="h-4 w-4 shrink-0 text-[#C2185B]" />
          <span>Free Shipping Across India &amp; New Store Visit Free Gift!</span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F7EEF9] text-[#5B106E]">
                <ShoppingBag className="h-8 w-8" />
              </div>
              <p className="font-display mt-4 text-lg font-bold text-[#4A0E5C]">
                Your bag is empty
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#7D5A88]">
                Add products from the catalog to start your smooth booking flow.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-full bg-[#4A0E5C] px-6 py-2.5 text-xs font-bold text-white"
              >
                Browse Collection
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map((item) => (
                <div
                  key={`${item.product.id}-${item.option}`}
                  className="flex gap-3.5 rounded-2xl border border-[#EFE3D0] bg-[#FFFCF7] p-3"
                >
                  {item.product.imageUrl ? (
                    <img
                      src={item.product.imageUrl}
                      alt={item.product.description}
                      className="h-24 w-20 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <ImagePlaceholder
                      compact
                      accentHex={item.product.colorHex}
                      className="h-24 w-20 shrink-0"
                    />
                  )}

                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold text-[#7D5A88]">
                            SKC: {item.product.skc}
                          </span>
                          <h3 className="text-sm leading-snug font-bold text-[#2A0D35]">
                            {item.product.description}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onRemoveItem(item.product.id, item.option)
                          }
                          className="text-[#9E84A8] transition hover:text-[#D32F2F]"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-[#7D5A88]">
                        {item.option}
                      </p>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2 rounded-full border border-[#DFC9E6] bg-white px-2 py-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(item.product.id, item.option, -1)
                          }
                          className="p-1 text-[#4A0E5C]"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-4 text-center text-xs font-bold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(item.product.id, item.option, 1)
                          }
                          className="p-1 text-[#4A0E5C]"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <span className="text-sm font-extrabold text-[#4A0E5C]">
                        ₹{(item.product.offerPrice * item.quantity).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#EFE3D0] bg-white p-4 sm:p-5">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#7D5A88]">
                <span>Subtotal</span>
                <span className="font-semibold text-[#2A0D35]">
                  ₹{subtotal.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between text-[#7D5A88]">
                <span>Shipping</span>
                <span className="font-bold text-emerald-700">FREE</span>
              </div>
              <div className="flex justify-between border-t border-dashed border-[#EFE3D0] pt-2 text-base font-extrabold text-[#4A0E5C]">
                <span>Total Payable</span>
                <span>₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToBooking}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8E0E4F] via-[#C2185B] to-[#6B1D82] px-6 py-3.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110 active:scale-[0.99]"
            >
              Proceed to Booking
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
