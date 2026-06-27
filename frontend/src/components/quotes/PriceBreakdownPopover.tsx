/* eslint-disable react-refresh/only-export-components -- Exports parseCalculationBreakdown/hasValidBreakdown helpers alongside component */
import { Calculator } from 'lucide-react'
import { z } from 'zod'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { formatCurrency } from '@/utils/format'

// Zod schema for runtime validation of calculation breakdown
const calculationBreakdownItemSchema = z.object({
  label: z.string(),
  type: z.enum(['base', 'modifier', 'per_unit_cost', 'addon', 'percentage', 'discount']),
  variableName: z.string().optional(),
  value: z.number(),
  calculation: z.string(),
})

const calculationBreakdownSchema = z
  .object({
    productName: z.string(),
    quantity: z.number(),
    primaryUnit: z.string(),
    total: z.number(),
    breakdown: z.array(calculationBreakdownItemSchema),
  })
  .passthrough()

export type ValidatedBreakdown = z.infer<typeof calculationBreakdownSchema>

export interface PriceBreakdownPopoverProps {
  breakdown: unknown
  children?: React.ReactNode
}

/**
 * Validates and parses calculation breakdown data.
 * Returns null if invalid or missing.
 */
export function parseCalculationBreakdown(data: unknown): ValidatedBreakdown | null {
  if (!data) return null

  const result = calculationBreakdownSchema.safeParse(data)
  if (!result.success) {
    // Invalid data - return null silently (schema mismatch is expected for legacy data)
    return null
  }

  return result.data
}

/**
 * Check if a line item has a valid calculation breakdown
 */
export function hasValidBreakdown(calculationBreakdown: unknown): boolean {
  return parseCalculationBreakdown(calculationBreakdown) !== null
}

/**
 * Popover component that displays the price calculation breakdown for dynamic products.
 * Click-triggered for accessibility (better than hover for complex content).
 */
export function PriceBreakdownPopover({ breakdown, children }: PriceBreakdownPopoverProps) {
  const validatedBreakdown = parseCalculationBreakdown(breakdown)

  if (!validatedBreakdown) {
    // Return children without popover if no valid breakdown
    return <>{children}</>
  }

  const { quantity, primaryUnit, total, breakdown: items } = validatedBreakdown

  return (
    <Popover>
      <PopoverTrigger asChild>
        {children || (
          <Button variant="ghost" size="sm" className="h-6 w-6 p-0 ml-1" aria-label="View price breakdown">
            <Calculator className="h-4 w-4 text-muted-foreground hover:text-foreground" />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-96" align="end">
        <div className="space-y-3 overflow-hidden">
          <div>
            <h4 className="font-semibold text-sm">Price Breakdown</h4>
            <p className="text-xs text-muted-foreground mt-1">
              {quantity} {primaryUnit}
              {quantity !== 1 ? 's' : ''}
            </p>
          </div>

          <Separator />

          <div className="space-y-2">
            {items.map((item, idx) => (
              <div key={idx} className="flex justify-between text-sm gap-2">
                <span className="text-muted-foreground truncate flex-1">{item.label}</span>
                <span className="font-mono text-xs whitespace-nowrap">{item.calculation}</span>
              </div>
            ))}
          </div>

          <Separator />

          <div className="flex justify-between font-medium">
            <span>Total</span>
            <span>{formatCurrency(total)}</span>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
