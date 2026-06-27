/* eslint-disable react-refresh/only-export-components -- Exports helper function getFIProductTypeIcon alongside component */
/**
 * FIProductCombobox
 *
 * A searchable combobox for selecting F&I (Finance & Insurance) products.
 * Features:
 * - Search through available F&I products at the current branch
 * - Groups products by category
 * - Shows product info (name, type, provider, price)
 * - Handles different pricing types (fixed, manual, range, rate table)
 * - Branch-specific pricing overrides
 *
 * Uses shadcn/ui Command + Popover pattern (same as VehicleCombobox/PartCombobox).
 */

import { useState, useEffect, useMemo } from 'react'
import { Check, ChevronsUpDown, ShieldCheck, X, Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Badge } from '@/components/ui/badge'
import { useFIProductsForSale } from '@/hooks/api/useFI'
import { useBranchContext } from '@/contexts/BranchContext'
import type { FIProductWithBranchPricing, FIProductType } from '@/types/fi'
import { FI_PRODUCT_TYPE_CONFIG } from '@/types/fi'
import { formatCurrency } from '@/utils/format'

export interface FIProductSelection {
  product: FIProductWithBranchPricing
  sellPrice: number
  costPrice: number
}

interface FIProductComboboxProps {
  /** Currently selected product ID */
  value?: string | null
  /** Callback when selection changes */
  onChange: (selection: FIProductSelection | null) => void
  /** Placeholder text */
  placeholder?: string
  /** Disable the combobox */
  disabled?: boolean
  /** Additional class names */
  className?: string
  /** Override branch ID (defaults to active branch) */
  branchId?: string
}

export function FIProductCombobox({
  value,
  onChange,
  placeholder = 'Search F&I products...',
  disabled = false,
  className,
  branchId: overrideBranchId,
}: FIProductComboboxProps): JSX.Element {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const { activeBranch } = useBranchContext()

  const branchId = overrideBranchId || activeBranch?.branchId || ''

  // Fetch F&I products available at the branch
  const { data: productsData, isLoading } = useFIProductsForSale(branchId)

  // Ensure products is always an array - memoized to prevent dependency changes
  const products = useMemo(() => (Array.isArray(productsData) ? productsData : []), [productsData])

  // Filter products by search
  const filteredProducts = useMemo(() => {
    if (!products.length) return []
    if (!search) return products

    const searchLower = search.toLowerCase()
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(searchLower) ||
        p.code?.toLowerCase().includes(searchLower) ||
        p.category?.name.toLowerCase().includes(searchLower) ||
        p.provider?.name.toLowerCase().includes(searchLower) ||
        FI_PRODUCT_TYPE_CONFIG[p.type]?.label.toLowerCase().includes(searchLower)
    )
  }, [products, search])

  // Group products by category
  const groupedProducts = useMemo(() => {
    const groups: Record<string, { name: string; products: FIProductWithBranchPricing[] }> = {}

    for (const product of filteredProducts) {
      const categoryId = product.categoryId || 'uncategorized'
      const categoryName = product.category?.name || 'Other Products'

      if (!groups[categoryId]) {
        groups[categoryId] = { name: categoryName, products: [] }
      }
      groups[categoryId].products.push(product)
    }

    return Object.entries(groups).sort(([, a], [, b]) => a.name.localeCompare(b.name))
  }, [filteredProducts])

  // Find selected product for display
  const selectedProduct = products.find((p) => p.id === value)

  // Reset search when popover closes
  useEffect(() => {
    if (!open) {
      setSearch('')
    }
  }, [open])

  function handleSelect(product: FIProductWithBranchPricing): void {
    const sellPrice = product.effectiveRetailPrice || product.retailPrice || 0
    const costPrice = product.effectiveCostPrice || product.costPrice || 0

    onChange({
      product,
      sellPrice,
      costPrice,
    })
    setOpen(false)
  }

  function handleClear(): void {
    onChange(null)
    setOpen(false)
  }

  function getProductPrice(product: FIProductWithBranchPricing): string {
    const price = product.effectiveRetailPrice || product.retailPrice

    switch (product.pricingType) {
      case 'FIXED':
        return price ? formatCurrency(price) : 'No price set'
      case 'MANUAL':
        return 'Manual pricing'
      case 'RANGE': {
        const min = product.effectiveMinPrice || product.minPrice
        const max = product.effectiveMaxPrice || product.maxPrice
        if (min && max) {
          return `${formatCurrency(min)} - ${formatCurrency(max)}`
        }
        return price ? formatCurrency(price) : 'Price range'
      }
      case 'RATE_TABLE':
        return price ? `From ${formatCurrency(price)}` : 'Rate table'
      default:
        return price ? formatCurrency(price) : 'No price'
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label="Select F&I product"
          disabled={disabled || !branchId}
          className={cn(
            'h-10 w-full justify-between px-3 font-normal hover:bg-background',
            !selectedProduct && 'text-muted-foreground',
            className
          )}
        >
          <span className="flex items-center gap-2 truncate">
            {selectedProduct ? (
              <>
                <ShieldCheck className="h-4 w-4 shrink-0 text-teal-600" />
                <span className="truncate">{selectedProduct.name}</span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4 shrink-0 opacity-50" />
                {placeholder}
              </>
            )}
          </span>
          {selectedProduct ? (
            <X
              className="ml-2 h-4 w-4 shrink-0 opacity-50 hover:opacity-100"
              onClick={(e) => {
                e.stopPropagation()
                handleClear()
              }}
            />
          ) : (
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[450px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search by name, type, or provider..." value={search} onValueChange={setSearch} />
          <CommandList>
            {isLoading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <CommandEmpty>
                  <div className="text-center py-2">
                    <p className="text-sm text-muted-foreground">No F&I products found.</p>
                    <p className="text-xs text-muted-foreground mt-1">Try a different search term</p>
                  </div>
                </CommandEmpty>

                {groupedProducts.map(([categoryId, group], index) => (
                  <div key={categoryId}>
                    {index > 0 && <CommandSeparator />}
                    <CommandGroup heading={group.name}>
                      {group.products.map((product) => (
                        <FIProductCommandItem
                          key={product.id}
                          product={product}
                          isSelected={value === product.id}
                          priceDisplay={getProductPrice(product)}
                          onSelect={() => handleSelect(product)}
                        />
                      ))}
                    </CommandGroup>
                  </div>
                ))}

                {value && (
                  <>
                    <CommandSeparator />
                    <CommandGroup>
                      <CommandItem onSelect={handleClear} className="text-muted-foreground">
                        <X className="mr-2 h-4 w-4" />
                        Clear selection
                      </CommandItem>
                    </CommandGroup>
                  </>
                )}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

interface FIProductCommandItemProps {
  product: FIProductWithBranchPricing
  isSelected: boolean
  priceDisplay: string
  onSelect: () => void
}

function FIProductCommandItem({ product, isSelected, priceDisplay, onSelect }: FIProductCommandItemProps): JSX.Element {
  const typeConfig = FI_PRODUCT_TYPE_CONFIG[product.type]
  const hasBranchOverride = !!product.branchOverride

  return (
    <CommandItem value={product.id} onSelect={onSelect}>
      <Check className={cn('mr-2 h-4 w-4 shrink-0', isSelected ? 'opacity-100' : 'opacity-0')} />
      <div className={cn('mr-2 h-8 w-8 rounded flex items-center justify-center shrink-0', typeConfig?.bgColor)}>
        <ShieldCheck className={cn('h-4 w-4', typeConfig?.color)} />
      </div>
      <div className="flex flex-col min-w-0 flex-1">
        <span className="truncate font-medium">{product.name}</span>
        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Badge variant="outline" className={cn('text-[10px] h-4 px-1', typeConfig?.color)}>
            {typeConfig?.label || product.type}
          </Badge>
          {product.provider && (
            <>
              <span className="text-muted-foreground/50">•</span>
              <span>{product.provider.name}</span>
            </>
          )}
          {hasBranchOverride && (
            <>
              <span className="text-muted-foreground/50">•</span>
              <span className="text-blue-600">Branch pricing</span>
            </>
          )}
        </span>
      </div>
      <span className="text-sm font-medium ml-2 shrink-0">{priceDisplay}</span>
    </CommandItem>
  )
}

/**
 * Helper to get icon for F&I product type
 */
export function getFIProductTypeIcon(_type: FIProductType): typeof ShieldCheck {
  // Could be expanded to return different icons per type
  return ShieldCheck
}
