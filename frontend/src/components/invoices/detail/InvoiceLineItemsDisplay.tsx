import { Receipt } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/utils/format'
import { cn } from '@/utils/cn'
import { LineItemTypeIcon } from '../LineItemTypeIcon'
import type { Invoice } from '@/types/api'
import { FULFILLMENT_STATUS_CONFIG } from '@/types/api'

export interface InvoiceLineItemsDisplayProps {
  invoice: Invoice
}

/**
 * Component displaying invoice line items in read-only mode.
 *
 * Shows line items table with totals breakdown including
 * subtotal, discount, tax, amount paid, and amount due.
 */
export function InvoiceLineItemsDisplay({ invoice }: InvoiceLineItemsDisplayProps) {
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
            <TableHead className="text-right">Qty</TableHead>
            <TableHead className="text-right">Unit Price</TableHead>
            <TableHead className="text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoice.lineItems.map((item) => {
            const fulfillmentConfig = item.fulfillmentStatus ? FULFILLMENT_STATUS_CONFIG[item.fulfillmentStatus] : null

            return (
              <TableRow key={item.id}>
                <TableCell className="pr-0">{item.itemType && <LineItemTypeIcon type={item.itemType} />}</TableCell>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-medium">{item.description}</span>
                    {item.product && <span className="text-xs text-muted-foreground">{item.product.name}</span>}
                    {item.sourceBranch && (
                      <span className="text-xs text-muted-foreground">From: {item.sourceBranch.name}</span>
                    )}
                    {item.laborHours && item.laborRate && (
                      <span className="text-xs text-muted-foreground">
                        {item.laborHours}h × {formatCurrency(item.laborRate)}/h
                      </span>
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
                <TableCell className="text-right">
                  {item.originalQuantity || item.quantity}
                  {item.primaryUnit && <span className="ml-1 text-muted-foreground">{item.primaryUnit}</span>}
                </TableCell>
                <TableCell className="text-right">{formatCurrency(item.unitPrice)}</TableCell>
                <TableCell className="text-right font-medium">{formatCurrency(item.total)}</TableCell>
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
              <span>{formatCurrency(invoice.subtotal)}</span>
            </div>
            {invoice.discount > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Discount</span>
                <span className="text-green-600">-{formatCurrency(invoice.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Tax</span>
              <span>{formatCurrency(invoice.taxAmount)}</span>
            </div>
            <div className="flex justify-between border-t pt-2 text-lg font-semibold">
              <span>Total</span>
              <span>{formatCurrency(invoice.total)}</span>
            </div>
            {invoice.amountPaid > 0 && (
              <>
                <div className="flex justify-between text-sm text-green-600">
                  <span>Paid</span>
                  <span>-{formatCurrency(invoice.amountPaid)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Amount Due</span>
                  <span>{formatCurrency(invoice.amountDue)}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
