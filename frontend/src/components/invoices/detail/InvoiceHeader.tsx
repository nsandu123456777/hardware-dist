import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle,
  Send,
  CreditCard,
  MoreHorizontal,
  Edit,
  Download,
  Printer,
  Share2,
  Copy,
  XCircle,
  Trash2,
  Clock,
  FileText,
  DollarSign,
  AlertCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { formatCurrency } from '@/utils/format'
import type { Invoice, InvoiceStatus } from '@/types/api'
import { INVOICE_STATUS_CONFIG } from '@/types/api'

const statusIcons: Record<InvoiceStatus, React.ElementType> = {
  draft: FileText,
  pending: Clock,
  sent: Send,
  viewed: FileText,
  paid: CheckCircle,
  partially_paid: DollarSign,
  overdue: AlertCircle,
  cancelled: XCircle,
  written_off: XCircle,
}

export interface InvoiceHeaderProps {
  invoice: Invoice
  canEdit: boolean
  canFinalize: boolean
  canSend: boolean
  canCancel: boolean
  canDelete: boolean
  canRecordPayment: boolean
  handleFinalize: () => Promise<void>
  setSendDialogOpen: (open: boolean) => void
  setPaymentAmount: (amount: string) => void
  setPaymentDialogOpen: (open: boolean) => void
  handleDownloadPDF: () => Promise<void>
  handlePrintPDF: () => Promise<void>
  setShareLinkDialogOpen: (open: boolean) => void
  handleCancel: () => Promise<void>
  handleDelete: () => Promise<void>
  handleDuplicate: () => void
  finalizePending: boolean
}

/**
 * Component displaying invoice header with title, status, and actions.
 *
 * Includes:
 * - Back button
 * - Invoice number and status badge
 * - Total amount
 * - Primary action buttons (Finalize, Send, Record Payment)
 * - Dropdown menu with additional actions
 */
export function InvoiceHeader({
  invoice,
  canEdit,
  canFinalize,
  canSend,
  canCancel,
  canDelete,
  canRecordPayment,
  handleFinalize,
  setSendDialogOpen,
  setPaymentAmount,
  setPaymentDialogOpen,
  handleDownloadPDF,
  handlePrintPDF,
  setShareLinkDialogOpen,
  handleCancel,
  handleDelete,
  handleDuplicate,
  finalizePending,
}: InvoiceHeaderProps) {
  const navigate = useNavigate()
  const statusInfo = INVOICE_STATUS_CONFIG[invoice.status]
  const StatusIcon = statusIcons[invoice.status]

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate('/billing?tab=invoices')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold">{invoice.invoiceNumber}</h1>
            <Badge className={cn('gap-1', statusInfo.bgColor, statusInfo.color)}>
              <StatusIcon className="h-3 w-3" />
              {statusInfo.label}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">{formatCurrency(invoice.total)}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {canFinalize && (
          <Button onClick={handleFinalize} disabled={finalizePending}>
            <CheckCircle className="mr-2 h-4 w-4" />
            Finalize
          </Button>
        )}
        {canSend && (
          <Button onClick={() => setSendDialogOpen(true)}>
            <Send className="mr-2 h-4 w-4" />
            Send
          </Button>
        )}
        {canRecordPayment && (
          <Button
            variant="outline"
            onClick={() => {
              setPaymentAmount(invoice.amountDue.toString())
              setPaymentDialogOpen(true)
            }}
          >
            <CreditCard className="mr-2 h-4 w-4" />
            Record Payment
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {canEdit && (
              <DropdownMenuItem onClick={() => navigate(`/billing/invoices/${invoice.id}/edit`)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit Invoice
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={handleDuplicate}>
              <Copy className="mr-2 h-4 w-4" />
              Duplicate Invoice
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleDownloadPDF}>
              <Download className="mr-2 h-4 w-4" />
              Download PDF
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handlePrintPDF}>
              <Printer className="mr-2 h-4 w-4" />
              Print
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setShareLinkDialogOpen(true)}>
              <Share2 className="mr-2 h-4 w-4" />
              {invoice.publicToken ? 'Manage Share Link' : 'Generate Share Link'}
            </DropdownMenuItem>
            {invoice.publicToken && (
              <DropdownMenuItem
                onClick={() => {
                  const url = `${window.location.origin}/i/${invoice.publicToken}`
                  navigator.clipboard.writeText(url)
                  toast.success('Link copied to clipboard')
                }}
              >
                <Copy className="mr-2 h-4 w-4" />
                Copy Share Link
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            {canCancel && (
              <DropdownMenuItem onClick={handleCancel} className="text-destructive focus:text-destructive">
                <XCircle className="mr-2 h-4 w-4" />
                Cancel Invoice
              </DropdownMenuItem>
            )}
            {canDelete && (
              <DropdownMenuItem onClick={handleDelete} className="text-destructive focus:text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Invoice
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
