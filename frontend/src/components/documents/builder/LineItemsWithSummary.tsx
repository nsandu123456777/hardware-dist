/**
 * Line Items With Summary
 *
 * Wrapper component that combines a line items editor with an inline
 * totals summary. Clean, professional layout using thin borders.
 *
 * @module components/documents/builder/LineItemsWithSummary
 */

import { Receipt } from 'lucide-react'
import { formatCurrency } from '@/utils/format'
import type { LineItemsWithSummaryProps } from '../types'

export function LineItemsWithSummary({
  children,
  subtotal,
  taxAmount,
  discountAmount,
  total,
  currency = 'ZAR',
  taxRate = 15,
  additionalContent,
}: LineItemsWithSummaryProps) {
  const hasDiscount = discountAmount > 0

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center gap-2 text-sm font-medium">
        <Receipt className="h-4 w-4 text-muted-foreground" />
        Line Items
      </div>

      {/* Line Items Editor (passed as children) */}
      {children}

      {/* Totals Summary */}
      <div className="border-t pt-4">
        <div className="ml-auto w-full max-w-xs space-y-2">
          {/* Subtotal (before discount) */}
          {hasDiscount && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal + discountAmount, currency)}</span>
            </div>
          )}

          {/* Discount */}
          {hasDiscount && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Discount</span>
              <span className="text-green-600 dark:text-green-400">-{formatCurrency(discountAmount, currency)}</span>
            </div>
          )}

          {/* Subtotal (after discount or only subtotal if no discount) */}
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>{hasDiscount ? 'Net Amount' : 'Subtotal'}</span>
            <span>{formatCurrency(subtotal, currency)}</span>
          </div>

          {/* Tax */}
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>VAT ({taxRate}%)</span>
            <span>{formatCurrency(taxAmount, currency)}</span>
          </div>

          {/* Total */}
          <div className="flex items-center justify-between border-t pt-2">
            <span className="text-sm font-semibold">Total</span>
            <span className="text-lg font-bold text-primary">{formatCurrency(total, currency)}</span>
          </div>
        </div>
      </div>

      {/* Additional Content (Notes, Terms, etc.) */}
      {additionalContent && <div className="border-t pt-4">{additionalContent}</div>}
    </div>
  )
}

export default LineItemsWithSummary
