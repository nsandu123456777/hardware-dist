import { Info } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { formatDate, formatDateTime } from '@/utils/format'
import type { Invoice } from '@/types/api'
import { INVOICE_STATUS_CONFIG } from '@/types/api'
import { INVOICE_STATUS_ICONS } from '@/components/documents/statusIcons'

export interface InvoiceDetailsCardProps {
  invoice: Invoice
}

/**
 * Component displaying invoice metadata and status information.
 *
 * Shows status badge, created date, and optional sent/viewed/paid timestamps.
 */
export function InvoiceDetailsCard({ invoice }: InvoiceDetailsCardProps) {
  const statusInfo = INVOICE_STATUS_CONFIG[invoice.status]
  const StatusIcon = INVOICE_STATUS_ICONS[invoice.status]

  return (
    <div className="space-y-3">
      {/* Section Header */}
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Info className="h-3.5 w-3.5" />
        Details
      </div>

      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Status</span>
          <Badge className={cn('gap-1', statusInfo.bgColor, statusInfo.color)}>
            <StatusIcon className="h-3 w-3" />
            {statusInfo.label}
          </Badge>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Created</span>
          <span>{formatDate(invoice.createdAt)}</span>
        </div>
        {invoice.sentAt && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Sent</span>
            <span>{formatDateTime(invoice.sentAt)}</span>
          </div>
        )}
        {invoice.viewedAt && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Viewed</span>
            <span>{formatDateTime(invoice.viewedAt)}</span>
          </div>
        )}
        {invoice.paidAt && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Paid</span>
            <span>{formatDateTime(invoice.paidAt)}</span>
          </div>
        )}
      </div>
    </div>
  )
}
