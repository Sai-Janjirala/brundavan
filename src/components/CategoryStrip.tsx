import { CATEGORIES } from '../data/catalog';
import type { CategoryName } from '../types';
import { ImagePlaceholder } from './ImagePlaceholder';

interface CategoryStripProps {
  activeCategory: CategoryName;
  onSelectCategory: (cat: CategoryName) => void;
}

export function CategoryStrip({ activeCategory, onSelectCategory }: CategoryStripProps) {
  return (
    <section className="border-b border-[#EFE3D0] bg-white py-5 sm:py-6">
      <div className="mx-auto max-w-7xl px-3 sm:px-6">
        <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:gap-3 lg:grid-cols-8">
          {CATEGORIES.map((cat) => {
            const isSelected = activeCategory === cat.name;
            return (
              <button
                key={cat.name}
                type="button"
                onClick={() => {
                  onSelectCategory(cat.name);
                  document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`group flex min-w-[100px] shrink-0 flex-col items-center rounded-2xl border p-2.5 text-center transition sm:min-w-0 ${
                  isSelected
                    ? 'border-[#C2185B] bg-[#FFF5F8] shadow-sm'
                    : 'border-[#EFE3D0] bg-[#FFFDF9] hover:border-[#D4AF37] hover:shadow-xs'
                }`}
              >
                <div
                  className={`relative h-18 w-18 rounded-full p-0.5 transition sm:h-20 sm:w-20 ${
                    isSelected
                      ? 'bg-gradient-to-tr from-[#C2185B] to-[#D4AF37]'
                      : 'bg-gradient-to-tr from-[#D4AF37] to-[#F3C64F]'
                  }`}
                >
                  {cat.name === 'Offers' ? (
                    <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-gradient-to-br from-[#D32F2F] to-[#B71C1C] text-white shadow-inner">
                      <span className="text-[9px] font-bold tracking-wider text-[#FFE082] uppercase">
                        Special
                      </span>
                      <span className="font-display text-sm font-extrabold">OFFER</span>
                    </div>
                  ) : (
                    <ImagePlaceholder
                      compact
                      rounded="full"
                      className="h-full w-full bg-white"
                    />
                  )}
                </div>

                <span
                  className={`mt-2 text-xs font-bold transition ${
                    isSelected ? 'text-[#C2185B]' : 'text-[#4A0E5C] group-hover:text-[#C2185B]'
                  }`}
                >
                  {cat.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
