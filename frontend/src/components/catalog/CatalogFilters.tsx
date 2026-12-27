import { Check, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Category, ProductSort } from '../../types';

export interface ShopFilterState {
  search: string;
  category: string;
  sort: ProductSort;
  minPrice: string;
  maxPrice: string;
  inStock: boolean;
}

interface CatalogFiltersProps {
  categories: Category[];
  filters: ShopFilterState;
  onChange: (patch: Partial<ShopFilterState>) => void;
  onClear: () => void;
  showHeading?: boolean;
}

const PRICE_PRESETS: { label: string; min: string; max: string }[] = [
  { label: 'Under ₹1,000', min: '', max: '1000' },
  { label: '₹1,000 – ₹2,500', min: '1000', max: '2500' },
  { label: '₹2,500 – ₹5,000', min: '2500', max: '5000' },
  { label: 'Above ₹5,000', min: '5000', max: '' },
];

export function CatalogFilters({
  categories,
  filters,
  onChange,
  onClear,
  showHeading = true,
}: CatalogFiltersProps) {
  const [minPrice, setMinPrice] = useState(filters.minPrice);
  const [maxPrice, setMaxPrice] = useState(filters.maxPrice);

  useEffect(() => {
    setMinPrice(filters.minPrice);
    setMaxPrice(filters.maxPrice);
  }, [filters.minPrice, filters.maxPrice]);

  const invalidRange =
    Boolean(minPrice) && Boolean(maxPrice) && Number(minPrice) > Number(maxPrice);

  const applyPrice = () => {
    if (invalidRange) return;
    if (minPrice !== filters.minPrice || maxPrice !== filters.maxPrice) {
      onChange({ minPrice, maxPrice });
    }
  };

  const activePreset = PRICE_PRESETS.find(
    (preset) => preset.min === filters.minPrice && preset.max === filters.maxPrice,
  );

  const hasActiveFilters = Boolean(
    filters.category || filters.minPrice || filters.maxPrice || filters.inStock,
  );

  return (
    <div className="space-y-6">
      {showHeading ? (
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-plum-950">
            <SlidersHorizontal className="h-4 w-4 text-plum-600" aria-hidden="true" />
            Filters
          </h2>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                onClear();
                setMinPrice('');
                setMaxPrice('');
              }}
              className="link-quiet text-xs font-semibold"
            >
              Clear all
            </button>
          ) : null}
        </div>
      ) : hasActiveFilters ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              onClear();
              setMinPrice('');
              setMaxPrice('');
            }}
            className="link-quiet text-xs font-semibold"
          >
            Clear all
          </button>
        </div>
      ) : null}

      <fieldset>
        <legend className="mb-2.5 text-xs font-bold tracking-[0.12em] text-plum-500 uppercase">
          Category
        </legend>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => onChange({ category: '' })}
            className={`flex items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
              !filters.category
                ? 'bg-plum-800 text-white'
                : 'text-plum-800 hover:bg-plum-50'
            }`}
          >
            <span>All Sarees</span>
            {!filters.category ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
          </button>
          {categories.map((category) => {
            const active = filters.category === category.slug;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onChange({ category: category.slug })}
                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
                  active ? 'bg-plum-800 text-white' : 'text-plum-800 hover:bg-plum-50'
                }`}
              >
                <span className="truncate">{category.name}</span>
                <span
                  className={`shrink-0 text-xs font-medium ${
                    active ? 'text-cream-100/80' : 'text-plum-400'
                  }`}
                >
                  {category.activeProductCount ?? category.productCount ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2.5 text-xs font-bold tracking-[0.12em] text-plum-500 uppercase">
          Price range
        </legend>
        <div className="flex flex-col gap-1">
          {PRICE_PRESETS.map((preset) => {
            const active = activePreset === preset;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setMinPrice(preset.min);
                  setMaxPrice(preset.max);
                  onChange({ minPrice: preset.min, maxPrice: preset.max });
                }}
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
                  active ? 'bg-plum-800 text-white' : 'text-plum-800 hover:bg-plum-50'
                }`}
              >
                {preset.label}
                {active ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <label htmlFor="filter-min-price" className="sr-only">
            Minimum price
          </label>
          <input
            id="filter-min-price"
            type="text"
            inputMode="numeric"
            value={minPrice}
            onChange={(event) => setMinPrice(event.target.value.replace(/[^\d]/g, '').slice(0, 6))}
            onKeyDown={(event) => {
              if (event.key === 'Enter') applyPrice();
            }}
            placeholder="Min ₹"
            className="input h-10 px-3 text-sm"
          />
          <span className="text-sm text-plum-400">–</span>
          <label htmlFor="filter-max-price" className="sr-only">
            Maximum price
          </label>
          <input
            id="filter-max-price"
            type="text"
            inputMode="numeric"
            value={maxPrice}
            onChange={(event) => setMaxPrice(event.target.value.replace(/[^\d]/g, '').slice(0, 6))}
            onKeyDown={(event) => {
              if (event.key === 'Enter') applyPrice();
            }}
            placeholder="Max ₹"
            className="input h-10 px-3 text-sm"
          />
        </div>
        {invalidRange ? (
          <p className="field-error">Minimum price cannot be more than the maximum.</p>
        ) : null}
        <button
          type="button"
          onClick={applyPrice}
          disabled={invalidRange}
          className="btn-outline mt-2.5 h-9 w-full text-xs"
        >
          Apply custom range
        </button>
      </fieldset>

      <fieldset>
        <legend className="mb-2.5 text-xs font-bold tracking-[0.12em] text-plum-500 uppercase">
          Availability
        </legend>
        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl px-1 py-1.5 text-sm font-semibold text-plum-800">
          <input
            type="checkbox"
            checked={filters.inStock}
            onChange={(event) => onChange({ inStock: event.target.checked })}
            className="h-4 w-4 rounded border-plum-300 accent-plum-800"
          />
          In stock only
        </label>
      </fieldset>
    </div>
  );
}
