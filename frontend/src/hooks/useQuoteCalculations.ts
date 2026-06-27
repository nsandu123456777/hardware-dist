import { useMemo, useCallback } from 'react'

/**
 * Line item structure for quote calculations
 */
export interface QuoteLineItem {
  quantity: number
  unitPrice: number
  discount: number
  taxRate: number
}

/**
 * Return type for useQuoteCalculations hook
 */
export interface UseQuoteCalculationsReturn {
  /** Sum of all line totals (after line-level discounts, before tax) */
  subtotal: number
  /** Total tax amount across all line items */
  taxAmount: number
  /** Grand total (subtotal + tax) */
  total: number
  /** Calculate the total for a single line item (after discount, before tax) */
  calculateLineTotal: (item: QuoteLineItem) => number
}

/**
 * Hook for calculating quote totals from line items.
 *
 * Pure calculation logic with no side effects - suitable for memoization.
 *
 * @param lineItems - Array of line items with quantity, unitPrice, discount, and taxRate
 * @returns Calculated subtotal, taxAmount, total, and utility function
 *
 * @example
 * ```tsx
 * const { subtotal, taxAmount, total, calculateLineTotal } = useQuoteCalculations(lineItems)
 * ```
 */
export function useQuoteCalculations(lineItems: QuoteLineItem[]): UseQuoteCalculationsReturn {
  /**
   * Calculate the total for a single line item.
   * Formula: (quantity × unitPrice) - discount%
   */
  const calculateLineTotal = useCallback((item: QuoteLineItem): number => {
    const lineSubtotal = item.quantity * item.unitPrice
    const discountAmount = lineSubtotal * (item.discount / 100)
    return lineSubtotal - discountAmount
  }, [])

  /**
   * Sum of all line totals (after line-level discounts, before tax)
   */
  const subtotal = useMemo(
    () => lineItems.reduce((sum, item) => sum + calculateLineTotal(item), 0),
    [lineItems, calculateLineTotal]
  )

  /**
   * Total tax amount - calculated per line item based on its tax rate
   */
  const taxAmount = useMemo(
    () =>
      lineItems.reduce((sum, item) => {
        const lineTotal = calculateLineTotal(item)
        return sum + (lineTotal * item.taxRate) / 100
      }, 0),
    [lineItems, calculateLineTotal]
  )

  /**
   * Grand total = subtotal + tax
   */
  const total = useMemo(() => subtotal + taxAmount, [subtotal, taxAmount])

  return {
    subtotal,
    taxAmount,
    total,
    calculateLineTotal,
  }
}
