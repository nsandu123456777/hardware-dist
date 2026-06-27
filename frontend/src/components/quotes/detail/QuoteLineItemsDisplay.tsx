import { Receipt } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/utils/format'
import { cn } from '@/utils/cn'
import { LineItemTypeIcon } from '@/components/invoices/LineItemTypeIcon'
import { PriceBreakdownPopover } from '../PriceBreakdownPopover'
import type { Quote } from '@/types/api'
import { FULFILLMENT_STATUS_CONFIG } from '@/types/api'

export interface QuoteLineItemsDisplayProps {
  quote: Quote
}

function hasValidBreakdown(breakdown: unknown): boolean {
  if (!breakdown || typeof breakdown !== 'object') return false
  const b = breakdown as Record<string, unknown>
  return b.basePrice !== undefined || b.components !== undefined
}

export function QuoteLineItemsDisplay({ quote }: QuoteLineItemsDisplayProps) {
  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Receipt className="h-3.5 w-3.5" />
        Line Items
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8" />
            <TableHead>Description</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-center">Qty</TableHead>
            <TableHead className="text-right">Unit Price</TableHead>
            <TableHead className="text-right">Discount</TableHead>
            <TableHead className="text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {quote.lineItems.map((item) => {
            const hasDynamicBreakdown = hasValidBreakdown(item.calculationBreakdown)
            const fulfillmentConfig = item.fulfillmentStatus ? FULFILLMENT_STATUS_CONFIG[item.fulfillmentStatus] : null

            return (
              <TableRow key={item.id}>
                <TableCell className="pr-0">{item.itemType && <LineItemTypeIcon type={item.itemType} />}</TableCell>
                <TableCell>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className={cn('font-medium', item.unitPrice < 0 && 'text-green-600')}>
                        {item.product?.name || item.description}
                      </p>
                      {hasDynamicBreakdown && (
                        <Badge variant="secondary" className="text-xs">
                          Dynamic
                        </Badge>
                      )}
                    </div>
                    {item.product?.name && item.description !== item.product.name && (
                      <p className="text-sm text-muted-foreground">{item.description}</p>
                    )}
                    {item.sourceBranch && (
                      <p className="text-xs text-muted-foreground">From: {item.sourceBranch.name}</p>
                    )}
                    {item.laborHours && item.laborRate && (
                      <p className="text-xs text-muted-foreground">
                        {item.laborHours}h x {formatCurrency(item.laborRate)}/h
                      </p>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  {fulfillmentConfig && (
                    <Badge variant="outline" className={cn('text-xs', fulfillmentConfig.color)}>
                      {fulfillmentConfig.label}
                    </Badge>
                  )}
                </TableCell>
                <TableCell className="text-center">{item.quantity}</TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <span className={cn(item.unitPrice < 0 && 'text-green-600')}>{formatCurrency(item.unitPrice)}</span>
                    {hasDynamicBreakdown && <PriceBreakdownPopover breakdown={item.calculationBreakdown} />}
                  </div>
                </TableCell>
                <TableCell className="text-right">{item.discount > 0 ? `${item.discount}%` : '-'}</TableCell>
                <TableCell className={cn('text-right font-medium', item.unitPrice < 0 && 'text-green-600')}>
                  {formatCurrency(item.total)}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>

      {/* Totals */}
      <div className="border-t pt-4">
        <div className="flex justify-end">
          <div className="w-64 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatCurrency(quote.subtotal)}</span>
            </div>
            {quote.discount > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Discount</span>
                <span className="text-green-600">-{formatCurrency(quote.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">VAT</span>
              <span>{formatCurrency(quote.taxAmount)}</span>
            </div>
            <div className="flex justify-between border-t pt-2 text-lg font-semibold">
              <span>Total</span>
              <span>{formatCurrency(quote.total)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
