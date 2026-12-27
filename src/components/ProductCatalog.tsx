import { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Eye,
  Heart,
  MessageCircle,
  Minus,
  PackagePlus,
  Plus,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import type { CartItem, CategoryName, Product } from '../types';
import { ImagePlaceholder } from './ImagePlaceholder';

interface ProductCatalogProps {
  products: Product[];
  activeCategory: CategoryName;
  onSelectCategory: (cat: CategoryName) => void;
  searchQuery: string;
  cart: CartItem[];
  onAddToCart: (product: Product, option?: string, qty?: number) => void;
  onUpdateQty: (productId: string, option: string, delta: number) => void;
  onQuickView: (product: Product) => void;
  onBookNow: (product: Product) => void;
  isAdmin: boolean;
  onOpenAdmin: (editProduct?: Product) => void;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc';

export function ProductCatalog({
  products,
  activeCategory,
  onSelectCategory,
  searchQuery,
  cart,
  onAddToCart,
  onUpdateQty,
  onQuickView,
  onBookNow,
  isAdmin,
  onOpenAdmin,
}: ProductCatalogProps) {
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [selectedColor, setSelectedColor] = useState<string>('All');
  const [wishlist, setWishlist] = useState<string[]>([]);

  const colors = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.colorName)));
    return ['All', ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = products.filter((p) => {
      if (activeCategory === 'Offers') return p.offerPrice < p.mrp;
      if (activeCategory !== 'All' && p.category !== activeCategory) return false;
      if (selectedColor !== 'All' && p.colorName !== selectedColor) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.description.toLowerCase().includes(q) ||
          p.skc.toLowerCase().includes(q) ||
          p.colorName.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.offerPrice - b.offerPrice);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.offerPrice - a.offerPrice);
    }

    return list;
  }, [products, activeCategory, searchQuery, selectedColor, sortBy]);

  const toggleWishlist = (id: string) => {
    setWishlist((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const getCartQuantity = (productId: string) => {
    return cart
      .filter((c) => c.product.id === productId)
      .reduce((sum, c) => sum + c.quantity, 0);
  };

  const getFirstCartOption = (productId: string) => {
    return (
      cart.find((c) => c.product.id === productId)?.option ??
      'With Unstitched Blouse Piece'
    );
  };

  return (
    <section id="catalog" className="mx-auto max-w-7xl px-3 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest text-[#C2185B] uppercase">
            <Sparkles className="h-3.5 w-3.5" />
            Curated Boutique Collection
          </span>
          <h2 className="font-display mt-1 text-2xl font-bold text-[#4A0E5C] sm:text-3xl">
            {activeCategory === 'All' ? 'Latest Collection' : activeCategory}
          </h2>
          {products.length > 0 && (
            <p className="mt-1 text-xs text-[#7D5A88] sm:text-sm">
              Showing {filteredProducts.length} item
              {filteredProducts.length === 1 ? '' : 's'}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Admin-only button */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onOpenAdmin()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#4A0E5C] px-4 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#6B1D82]"
            >
              <PackagePlus className="h-3.5 w-3.5 text-[#F3C64F]" />
              Admin: Add / Edit Products
            </button>
          )}

          {products.length > 0 && (
            <>
              <div className="flex items-center gap-1.5 rounded-full border border-[#DFC9E6] bg-white px-3 py-1.5 text-xs">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#6B1D82]" />
                <select
                  value={selectedColor}
                  onChange={(e) => setSelectedColor(e.target.value)}
                  className="bg-transparent font-semibold text-[#4A0E5C] focus:outline-none"
                  aria-label="Filter by color"
                >
                  {colors.map((c) => (
                    <option key={c} value={c}>
                      {c === 'All' ? 'All Colors' : c}
                    </option>
                  ))}
                </select>
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-full border border-[#DFC9E6] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#4A0E5C] focus:border-[#6B1D82] focus:outline-none"
                aria-label="Sort products"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </>
          )}
        </div>
      </div>

      {/* Horizontal Category Filter Pills */}
      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          onClick={() => onSelectCategory('All')}
          className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:text-sm ${
            activeCategory === 'All'
              ? 'bg-[#4A0E5C] text-white shadow-sm'
              : 'bg-white text-[#4A0E5C] ring-1 ring-[#E6D6EB] hover:bg-[#F7EEF9]'
          }`}
        >
          All Collection
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.name}
            type="button"
            onClick={() => onSelectCategory(cat.name)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition sm:text-sm ${
              activeCategory === cat.name
                ? 'bg-[#C2185B] text-white shadow-sm'
                : 'bg-white text-[#4A0E5C] ring-1 ring-[#E6D6EB] hover:bg-[#F7EEF9]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Empty State: Customer sees clean coming-soon message; Admin sees Add button */}
      {products.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-[#EFE3D0] bg-white/90 px-6 py-12 text-center shadow-2xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F7EEF9] text-[#5B106E]">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <h3 className="font-display mt-4 text-xl font-bold text-[#4A0E5C]">
            New Collection Arriving Soon
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#7D5A88] sm:text-sm">
            {isAdmin
              ? 'You are in Admin Mode. Add products with Category, SKC, MRP, and Offer Price to publish them to your store.'
              : 'Our latest Sarees, Maggam Works, and Designer Blouses are being updated. Visit our Warangal or Hanamkonda showrooms or reach us on WhatsApp!'}
          </p>

          {isAdmin ? (
            <button
              type="button"
              onClick={() => onOpenAdmin()}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#C2185B] to-[#6B1D82] px-6 py-3 text-xs font-bold text-white shadow-md transition hover:brightness-110 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Add First Product (Admin)
            </button>
          ) : (
            <a
              href="https://wa.me/919985109111"
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-6 py-3 text-xs font-bold text-white shadow-md transition hover:brightness-95 sm:text-sm"
            >
              <MessageCircle className="h-4 w-4" />
              Enquire on WhatsApp (+91 9985109111)
            </a>
          )}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[#DFC9E6] bg-white p-10 text-center">
          <p className="font-display text-lg font-bold text-[#4A0E5C]">
            No matching items in {activeCategory}
          </p>
          <p className="mt-1 text-sm text-[#7D5A88]">
            Try clearing your search or switching back to All Collection.
          </p>
          <button
            type="button"
            onClick={() => {
              onSelectCategory('All');
              setSelectedColor('All');
            }}
            className="mt-4 rounded-full bg-[#4A0E5C] px-5 py-2 text-xs font-semibold text-white"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {filteredProducts.map((product) => {
            const qtyInCart = getCartQuantity(product.id);
            const isWished = wishlist.includes(product.id);
            const discount =
              product.offerPrice < product.mrp
                ? Math.round(
                    ((product.mrp - product.offerPrice) / product.mrp) * 100
                  )
                : 0;

            return (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-[#EFE3D0] transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative p-2 pb-0 sm:p-2.5 sm:pb-0">
                  <div
                    onClick={() => onQuickView(product)}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onQuickView(product);
                    }}
                  >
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
                        className="aspect-[3/4] w-full transition group-hover:border-[#C2185B]/60"
                      />
                    )}
                  </div>

                  <div className="pointer-events-none absolute top-4 left-4 flex flex-col gap-1">
                    <span className="rounded-full bg-[#4A0E5C] px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-[#F3C64F] uppercase shadow-xs">
                      {product.skc}
                    </span>
                    {discount > 0 && (
                      <span className="rounded-full bg-[#D32F2F] px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                        {discount}% OFF
                      </span>
                    )}
                  </div>

                  <div className="absolute top-4 right-4 flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      className={`flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm ring-1 ring-[#EFE3D0] transition ${
                        isWished
                          ? 'text-[#C2185B]'
                          : 'text-[#7D5A88] hover:text-[#C2185B]'
                      }`}
                      aria-label="Toggle wishlist"
                    >
                      <Heart
                        className={`h-4 w-4 ${isWished ? 'fill-current' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickView(product)}
                      className="hidden h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#4A0E5C] shadow-sm ring-1 ring-[#EFE3D0] transition hover:bg-[#4A0E5C] hover:text-white sm:flex"
                      aria-label="Quick view product"
                    >
                      <Eye className="h-4 w-4" />
                    </button>

                    {/* Edit button ONLY visible to Admin */}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => onOpenAdmin(product)}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#4A0E5C] shadow-sm ring-1 ring-[#EFE3D0] transition hover:bg-[#C2185B] hover:text-white"
                        aria-label="Edit product"
                        title="Edit product (Admin)"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 truncate text-[11px] font-semibold text-[#7D5A88]">
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: product.colorHex }}
                        />
                        {product.colorName}
                      </span>
                      <span className="text-[10px] font-bold text-[#C2185B]">
                        {product.category}
                      </span>
                    </div>

                    <h3
                      onClick={() => onQuickView(product)}
                      className="mt-1.5 cursor-pointer text-sm leading-snug font-bold text-[#2A0D35] hover:text-[#C2185B] sm:text-base"
                    >
                      {product.description}
                    </h3>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-baseline gap-2">
                      <span className="text-base font-extrabold text-[#4A0E5C] sm:text-lg">
                        ₹{product.offerPrice.toLocaleString('en-IN')}
                      </span>
                      {product.offerPrice < product.mrp && (
                        <span className="text-xs text-[#9E84A8] line-through">
                          MRP ₹{product.mrp.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-col gap-1.5 sm:flex-row">
                      {qtyInCart > 0 ? (
                        <div className="flex flex-1 items-center justify-between rounded-full bg-[#4A0E5C] px-2 py-1.5 text-white">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(
                                product.id,
                                getFirstCartOption(product.id),
                                -1
                              )
                            }
                            className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="inline-flex items-center gap-1 text-xs font-bold">
                            <Check className="h-3.5 w-3.5 text-[#F3C64F]" />
                            {qtyInCart}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(
                                product.id,
                                getFirstCartOption(product.id),
                                1
                              )
                            }
                            className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAddToCart(product)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#4A0E5C] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#6B1D82] active:scale-[0.98]"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          Add to Cart
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onBookNow(product)}
                        className="inline-flex items-center justify-center rounded-full border border-[#C2185B] px-3 py-2 text-xs font-bold text-[#C2185B] transition hover:bg-[#C2185B] hover:text-white active:scale-[0.98]"
                      >
                        Book Now
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
