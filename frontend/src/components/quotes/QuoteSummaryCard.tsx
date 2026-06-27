import { FileText } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { formatCurrency } from '@/utils/format'
import type { Contact, Deal } from '@/types/api'

export interface QuoteSummaryCardProps {
  lineItemCount: number
  subtotal: number
  taxAmount: number
  total: number
  contactData: Contact | null
  dealData: Deal | null
  validUntil: string
}

/**
 * Component displaying quote summary totals, client info, and validity.
 *
 * Mirrors the InvoiceSummaryCard pattern with additional
 * client/deal/validity sections.
 */
export function QuoteSummaryCard({
  lineItemCount,
  subtotal,
  taxAmount,
  total,
  contactData,
  dealData,
  validUntil,
}: QuoteSummaryCardProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <FileText className="h-4 w-4" />
          Quote Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Items</span>
            <span>{lineItemCount}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span>{formatCurrency(subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">VAT</span>
            <span>{formatCurrency(taxAmount)}</span>
          </div>
          <Separator />
          <div className="flex justify-between font-semibold">
            <span>Total</span>
            <span className="text-lg">{formatCurrency(total)}</span>
          </div>
        </div>

        {contactData && (
          <>
            <Separator />
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Client</p>
              <p className="font-medium">
                {contactData.firstName} {contactData.lastName}
              </p>
              {contactData.email && <p className="text-sm text-muted-foreground">{contactData.email}</p>}
            </div>
          </>
        )}

        {dealData && (
          <>
            <Separator />
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Related Deal</p>
              <p className="font-medium">{dealData.name}</p>
            </div>
          </>
        )}

        <Separator />
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Valid Until</p>
          <p className="font-medium">
            {validUntil
              ? new Date(validUntil).toLocaleDateString('en-ZA', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })
              : 'Not set'}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
