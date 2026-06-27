import { FileText, Send, Eye, CheckCircle, XCircle, AlertCircle, Clock, DollarSign } from 'lucide-react'
import type { QuoteStatus, InvoiceStatus } from '@/types/api'

export const QUOTE_STATUS_ICONS: Record<QuoteStatus, React.ElementType> = {
  draft: FileText,
  sent: Send,
  viewed: Eye,
  accepted: CheckCircle,
  rejected: XCircle,
  expired: AlertCircle,
  converted: DollarSign,
}

export const INVOICE_STATUS_ICONS: Record<InvoiceStatus, React.ElementType> = {
  draft: FileText,
  pending: Clock,
  sent: Send,
  viewed: Eye,
  paid: CheckCircle,
  partially_paid: DollarSign,
  overdue: AlertCircle,
  cancelled: XCircle,
  written_off: XCircle,
}
