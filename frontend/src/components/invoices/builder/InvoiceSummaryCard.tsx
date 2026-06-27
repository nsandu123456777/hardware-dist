import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency } from '@/utils/format'

export interface InvoiceSummaryCardProps {
  subtotal: number
  taxAmount: number
  total: number
}

/**
 * Component displaying invoice summary totals.
 *
 * Read-only display of calculated subtotal, tax, and total.
 */
export function InvoiceSummaryCard({ subtotal, taxAmount, total }: InvoiceSummaryCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>Summary</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Subtotal</span>
          <span>{formatCurrency(subtotal)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Tax</span>
          <span>{formatCurrency(taxAmount)}</span>
        </div>
        <div className="flex justify-between border-t pt-3 text-lg font-semibold">
          <span>Total</span>
          <span>{formatCurrency(total)}</span>
        </div>
      </CardContent>
    </Card>
  )
}
