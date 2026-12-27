import { Home, LayoutGrid, MessageCircle, ShoppingBag } from 'lucide-react';

interface MobileBottomBarProps {
  cartCount: number;
  onOpenCart: () => void;
  onScrollHome: () => void;
  onScrollCatalog: () => void;
}

export function MobileBottomBar({
  cartCount,
  onOpenCart,
  onScrollHome,
  onScrollCatalog,
}: MobileBottomBarProps) {
  return (
    <div className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#EFE3D0] bg-white/95 backdrop-blur-md md:hidden">
      <div className="grid grid-cols-4 py-1.5 text-[11px] font-semibold text-[#4A0E5C]">
        <button
          type="button"
          onClick={onScrollHome}
          className="flex flex-col items-center gap-0.5 py-1"
        >
          <Home className="h-5 w-5" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={onScrollCatalog}
          className="flex flex-col items-center gap-0.5 py-1"
        >
          <LayoutGrid className="h-5 w-5" />
          <span>Shop</span>
        </button>

        <button
          type="button"
          onClick={onOpenCart}
          className="relative flex flex-col items-center gap-0.5 py-1 text-[#C2185B]"
        >
          <div className="relative">
            <ShoppingBag className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C2185B] px-1 text-[10px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </div>
          <span>Bag ({cartCount})</span>
        </button>

        <a
          href="https://wa.me/919985109111"
          target="_blank"
          rel="noreferrer"
          className="flex flex-col items-center gap-0.5 py-1 text-emerald-700"
        >
          <MessageCircle className="h-5 w-5" />
          <span>WhatsApp</span>
        </a>
      </div>
    </div>
  );
}

