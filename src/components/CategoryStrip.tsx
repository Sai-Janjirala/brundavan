import { CATEGORIES } from '../data/catalog';
import type { CategoryName } from '../types';
import { ImagePlaceholder } from './ImagePlaceholder';

interface CategoryStripProps {
  activeCategory: CategoryName;
  onSelectCategory: (cat: CategoryName) => void;
}

export function CategoryStrip({ activeCategory, onSelectCategory }: CategoryStripProps) {
  return (
    <section className="border-b border-[#EFE3D0] bg-white py-5 sm:py-7">
      <div className="mx-auto max-w-7xl px-3 sm:px-6">
        <div className="mb-3 flex items-center justify-between sm:hidden">
          <h2 className="font-display text-base font-bold text-[#4A0E5C]">
            Shop by Category
          </h2>
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className="text-xs font-semibold text-[#C2185B]"
          >
            View All
          </button>
        </div>

        <div className="no-scrollbar flex gap-4 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:gap-4 lg:grid-cols-8">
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
                className="group flex min-w-[84px] shrink-0 flex-col items-center text-center sm:min-w-0"
              >
                <div
                  className={`relative h-20 w-20 rounded-full p-1 transition sm:h-22 sm:w-22 ${
                    isSelected
                      ? 'bg-gradient-to-tr from-[#C2185B] to-[#D4AF37] shadow-md'
                      : 'bg-[#F3E5F5] group-hover:bg-gradient-to-tr group-hover:from-[#6B1D82] group-hover:to-[#D4AF37]'
                  }`}
                >
                  {cat.name === 'Offers' ? (
                    <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-gradient-to-br from-[#D32F2F] to-[#B71C1C] text-white shadow-inner">
                      <span className="text-[10px] font-bold tracking-wider uppercase text-[#FFE082]">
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
                  className={`mt-2 text-xs font-bold transition sm:text-sm ${
                    isSelected ? 'text-[#C2185B]' : 'text-[#4A0E5C] group-hover:text-[#C2185B]'
                  }`}
                >
                  {cat.label}
                </span>
                <span className="text-[10px] text-[#8E6F99]">{cat.subtitle}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
