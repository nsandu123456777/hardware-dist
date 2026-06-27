/**
 * BrandSelector Component
 *
 * Dropdown for selecting a brand identity for email templates.
 * Shows brand logo and name in the dropdown items.
 *
 * @module components/email-templates/BrandSelector
 */

import { useBrandIdentities } from '@/hooks/api/useBrands'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/utils/cn'
import { Star } from 'lucide-react'

export interface BrandSelectorProps {
  /** Currently selected brand ID */
  value: string | null
  /** Callback when brand selection changes */
  onChange: (brandId: string | null) => void
  /** Disable the selector */
  disabled?: boolean
  /** Additional CSS classes */
  className?: string
  /** Placeholder text */
  placeholder?: string
}

/**
 * BrandSelector provides a dropdown for selecting brand identities.
 *
 * @example
 * ```tsx
 * <BrandSelector
 *   value={selectedBrandId}
 *   onChange={(id) => setSelectedBrandId(id)}
 * />
 * ```
 */
export function BrandSelector({
  value,
  onChange,
  disabled = false,
  className,
  placeholder = 'Select brand...',
}: BrandSelectorProps) {
  const { data: brandsData, isLoading } = useBrandIdentities()
  const brands = brandsData?.brands || []

  if (isLoading) {
    return <Skeleton className={cn('h-9 w-full', className)} />
  }

  return (
    <Select
      value={value || 'none'}
      onValueChange={(v) => onChange(v === 'none' ? null : v)}
      disabled={disabled || brands.length === 0}
    >
      <SelectTrigger className={cn('w-full', className)}>
        <SelectValue placeholder={placeholder}>
          {value ? (
            <BrandSelectValue brandId={value} brands={brands} />
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">
          <span className="text-muted-foreground">No brand (plain email)</span>
        </SelectItem>
        {brands.map((brand) => (
          <SelectItem key={brand.id} value={brand.id}>
            <div className="flex items-center gap-2">
              {brand.logos?.primary ? (
                <div className="h-5 w-5 rounded border overflow-hidden bg-muted flex items-center justify-center shrink-0">
                  <img src={brand.logos.primary} alt="" className="max-h-full max-w-full object-contain" />
                </div>
              ) : (
                <div className="h-5 w-5 rounded border shrink-0" style={{ backgroundColor: brand.colors.primary }} />
              )}
              <span className="truncate">{brand.name}</span>
              {brand.isDefault && <Star className="h-3 w-3 text-amber-500 fill-amber-500 shrink-0" />}
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

interface BrandSelectValueProps {
  brandId: string
  brands: Array<{
    id: string
    name: string
    logos?: { primary?: string }
    colors: { primary: string }
    isDefault: boolean
  }>
}

function BrandSelectValue({ brandId, brands }: BrandSelectValueProps) {
  const brand = brands.find((b) => b.id === brandId)
  if (!brand) return <span className="text-muted-foreground">Select brand...</span>

  return (
    <div className="flex items-center gap-2">
      {brand.logos?.primary ? (
        <div className="h-4 w-4 rounded border overflow-hidden bg-muted flex items-center justify-center shrink-0">
          <img src={brand.logos.primary} alt="" className="max-h-full max-w-full object-contain" />
        </div>
      ) : (
        <div className="h-4 w-4 rounded border shrink-0" style={{ backgroundColor: brand.colors.primary }} />
      )}
      <span className="truncate">{brand.name}</span>
    </div>
  )
}

export default BrandSelector
