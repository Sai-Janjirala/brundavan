import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { MAX_QTY_PER_ITEM } from '../lib/config';
import { clampQuantity } from '../lib/format';
import type { CartItem, Product } from '../types';
import { useToast } from './ToastContext';

const CART_STORAGE_KEY = 'bf_cart';

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  mrpTotal: number;
  addItem: (product: Product, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CartItem>;
  return (
    typeof item.productId === 'string' &&
    typeof item.slug === 'string' &&
    typeof item.name === 'string' &&
    typeof item.price === 'number' &&
    typeof item.quantity === 'number' &&
    item.quantity > 0
  );
}

function loadStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isCartItem)
      .map((item) => ({
        ...item,
        image: item.image || '',
        mrp: Number(item.mrp) || Number(item.price) || 0,
        stock: Number.isFinite(item.stock) ? Math.max(0, item.stock) : 0,
        categoryName: item.categoryName || '',
        quantity: Math.min(Math.max(1, Math.floor(item.quantity)), MAX_QTY_PER_ITEM),
      }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast();
  const [items, setItems] = useState<CartItem[]>(() => loadStoredCart());

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage may be full or unavailable; the cart still works for this session.
    }
  }, [items]);

  const addItem = useCallback(
    (product: Product, quantity = 1) => {
      const stock = Number.isFinite(product.stock) ? Math.max(0, Math.floor(product.stock)) : 0;
      const max = Math.min(stock, MAX_QTY_PER_ITEM);
      if (max <= 0 || !product.inStock) {
        showToast(`"${product.name}" is currently out of stock.`, 'error');
        return;
      }
      const addQty = Math.max(1, Math.floor(Number(quantity) || 1));
      const existing = items.find((item) => item.productId === product.id);
      const currentQty = existing?.quantity || 0;
      const nextQty = Math.min(currentQty + addQty, max);
      const snapshot: CartItem = {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        image: product.coverImageUrl || product.images?.[0]?.url || '',
        price: Number(product.effectivePrice) || Number(product.sellingPrice) || 0,
        mrp: Number(product.mrp) || 0,
        quantity: nextQty,
        stock,
        categoryName: product.category?.name || '',
      };

      setItems((prev) => {
        if (prev.some((item) => item.productId === product.id)) {
          return prev.map((item) => (item.productId === product.id ? snapshot : item));
        }
        return [...prev, snapshot];
      });

      if (nextQty === currentQty) {
        showToast(`Only ${max} unit(s) of this saree can be ordered at a time.`, 'info');
      } else {
        showToast(`"${product.name}" added to your bag.`, 'success');
      }
    },
    [items, showToast],
  );

  const updateQuantity = useCallback(
    (productId: string, quantity: number) => {
      const target = items.find((item) => item.productId === productId);
      if (!target) return;
      const maxAllowed = Math.max(1, Math.min(Math.floor(target.stock) || 0, MAX_QTY_PER_ITEM));
      const requested = Math.floor(Number(quantity) || 1);
      const next = clampQuantity(quantity, target.stock, MAX_QTY_PER_ITEM);
      setItems((prev) =>
        prev.map((item) =>
          item.productId === productId ? { ...item, quantity: next } : item,
        ),
      );
      if (requested > maxAllowed) {
        showToast(`Only ${maxAllowed} unit(s) available for this saree.`, 'info');
      }
    },
    [items, showToast],
  );

  const removeItem = useCallback(
    (productId: string) => {
      setItems((prev) => prev.filter((item) => item.productId !== productId));
      showToast('Item removed from your bag.', 'info');
    },
    [showToast],
  );

  const clearCart = useCallback(() => setItems([]), []);

  const value = useMemo<CartContextValue>(() => {
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const mrpTotal = items.reduce((sum, item) => sum + item.mrp * item.quantity, 0);
    return {
      items,
      itemCount,
      subtotal,
      mrpTotal,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    };
  }, [items, addItem, updateQuantity, removeItem, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
}
