import { FileText } from 'lucide-react'
import type { Invoice } from '@/types/api'

export interface InvoiceNotesDisplayProps {
  invoice: Invoice
}

/**
 * Component displaying invoice notes, payment instructions, and terms.
 *
 * Shows all text fields in read-only format with proper whitespace handling.
 */
export function InvoiceNotesDisplay({ invoice }: InvoiceNotesDisplayProps) {
  if (!invoice.notes && !invoice.terms && !invoice.paymentInstructions) {
    return null
  }

  return (
    <div className="space-y-4">
      {/* Section Header */}
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <FileText className="h-3.5 w-3.5" />
        Notes & Terms
      </div>

      {invoice.notes && (
        <div>
          <h4 className="mb-1 text-xs font-medium text-muted-foreground">Notes</h4>
          <p className="whitespace-pre-wrap text-sm">{invoice.notes}</p>
        </div>
      )}
      {invoice.paymentInstructions && (
        <div>
          <h4 className="mb-1 text-xs font-medium text-muted-foreground">Payment Instructions</h4>
          <p className="whitespace-pre-wrap text-sm">{invoice.paymentInstructions}</p>
        </div>
      )}
      {invoice.terms && (
        <div>
          <h4 className="mb-1 text-xs font-medium text-muted-foreground">Terms & Conditions</h4>
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{invoice.terms}</p>
        </div>
      )}
    </div>
  )
}
