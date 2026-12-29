import { Leaf, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { FoodFilter } from '@/lib/discovery/types'

const foodFilters: Array<{ value: FoodFilter; label: string }> = [
  { value: 'all', label: 'All food' },
  { value: 'veg', label: 'Veg' },
  { value: 'non_veg', label: 'Non-veg' },
]

export function DiscoveryFilters({
  foodFilter,
  onFoodFilterChange,
  availableMaxPriceInr,
  maxPrice,
  onMaxPriceChange,
}: {
  foodFilter: FoodFilter
  onFoodFilterChange: (filter: FoodFilter) => void
  availableMaxPriceInr: number | null
  maxPrice: number | null
  onMaxPriceChange: (price: number) => void
}) {
  const hasPrices = availableMaxPriceInr !== null && maxPrice !== null

  return (
    <section
      aria-label="Mess filters"
      className={
        'mb-7 grid gap-6 rounded-3xl border border-warmborder bg-white p-4 shadow-card sm:p-5' +
        (hasPrices ? ' lg:grid-cols-[1fr_300px]' : '')
      }
    >
      <div>
        <div className="mb-3 flex min-h-6 items-center gap-2 text-sm font-semibold text-stone-800">
          <Leaf className="h-4 w-4 text-primary" aria-hidden="true" />
          Food preference
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by food preference">
          {foodFilters.map((filter) => (
            <Button
              key={filter.value}
              size="sm"
              variant={foodFilter === filter.value ? 'default' : 'outline'}
              aria-pressed={foodFilter === filter.value}
              onClick={() => onFoodFilterChange(filter.value)}
            >
              {filter.label}
            </Button>
          ))}
        </div>
        {hasPrices ? null : (
          <p className="mt-3 text-xs text-stone-500">A price filter will appear once messes publish their plans.</p>
        )}
      </div>

      {!hasPrices || availableMaxPriceInr === null || maxPrice === null ? null : (
        <div>
          <div className="mb-3 flex min-h-6 items-center justify-between gap-3">
            <label htmlFor="max-price" className="flex items-center gap-2 text-sm font-semibold text-stone-800">
              <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
              Price range
            </label>
            <span className="text-xs font-semibold tabular-nums text-stone-500">
              {'Up to ₹' + maxPrice.toLocaleString('en-IN')}
            </span>
          </div>
          <input
            id="max-price"
            type="range"
            min={0}
            max={availableMaxPriceInr}
            step={Math.max(1, Math.ceil(availableMaxPriceInr / 50))}
            value={maxPrice}
            onChange={(event) => onMaxPriceChange(Number(event.target.value))}
            className="h-2 w-full cursor-pointer accent-primary"
          />
          <div className="mt-2 flex justify-between text-xs text-stone-500">
            <span>₹0</span>
            <span>Highest available plan price</span>
          </div>
        </div>
      )}
    </section>
  )
}
