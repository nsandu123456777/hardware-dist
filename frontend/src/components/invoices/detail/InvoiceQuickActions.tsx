import type { Dispatch, SetStateAction } from 'react'
import { CreditCard, Mail, Download, Share2, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Invoice } from '@/types/api'

export interface InvoiceQuickActionsProps {
  invoice: Invoice
  canRecordPayment: boolean
  canSend: boolean
  setPaymentAmount: Dispatch<SetStateAction<string>>
  setPaymentDialogOpen: Dispatch<SetStateAction<boolean>>
  setSendDialogOpen: Dispatch<SetStateAction<boolean>>
  setShareLinkDialogOpen: Dispatch<SetStateAction<boolean>>
  handleDownloadPDF: () => Promise<void>
}

/**
 * Component displaying quick action buttons for invoice.
 *
 * Shows contextual actions based on invoice status:
 * - Record Payment (if unpaid)
 * - Send to Client (if sendable)
 * - Download PDF (always)
 * - Share Link (always)
 */
export function InvoiceQuickActions({
  invoice,
  canRecordPayment,
  canSend,
  setPaymentAmount,
  setPaymentDialogOpen,
  setSendDialogOpen,
  setShareLinkDialogOpen,
  handleDownloadPDF,
}: InvoiceQuickActionsProps) {
  return (
    <div className="space-y-3">
      {/* Section Header */}
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Zap className="h-3.5 w-3.5" />
        Quick Actions
      </div>

      <div className="space-y-2">
        {canRecordPayment && (
          <Button
            variant="outline"
            className="w-full justify-start"
            onClick={() => {
              setPaymentAmount(invoice.amountDue.toString())
              setPaymentDialogOpen(true)
            }}
          >
            <CreditCard className="mr-2 h-4 w-4" />
            Record Payment
          </Button>
        )}
        {canSend && (
          <Button variant="outline" className="w-full justify-start" onClick={() => setSendDialogOpen(true)}>
            <Mail className="mr-2 h-4 w-4" />
            Send to Client
          </Button>
        )}
        <Button variant="outline" className="w-full justify-start" onClick={handleDownloadPDF}>
          <Download className="mr-2 h-4 w-4" />
          Download PDF
        </Button>
        <Button variant="outline" className="w-full justify-start" onClick={() => setShareLinkDialogOpen(true)}>
          <Share2 className="mr-2 h-4 w-4" />
          Share Link
        </Button>
      </div>
    </div>
  )
}
