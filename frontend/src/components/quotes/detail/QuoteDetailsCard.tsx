import { Info } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { formatDate, formatDateTime } from '@/utils/format'
import type { Quote } from '@/types/api'
import { QUOTE_STATUS_CONFIG } from '@/types/api'
import { QUOTE_STATUS_ICONS } from '@/components/documents/statusIcons'

export interface QuoteDetailsCardProps {
  quote: Quote
}

export function QuoteDetailsCard({ quote }: QuoteDetailsCardProps) {
  const statusInfo = QUOTE_STATUS_CONFIG[quote.status]
  const StatusIcon = QUOTE_STATUS_ICONS[quote.status]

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
          <span>{formatDate(quote.createdAt)}</span>
        </div>
        {quote.sentAt && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Sent</span>
            <span>{formatDateTime(quote.sentAt)}</span>
          </div>
        )}
        {quote.viewedAt && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Viewed</span>
            <span>{formatDateTime(quote.viewedAt)}</span>
          </div>
        )}
        {quote.respondedAt && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Responded</span>
            <span>{formatDateTime(quote.respondedAt)}</span>
          </div>
        )}
        {quote.priceLocked && (
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Price Locked</span>
            <Badge variant="secondary" className="text-xs">
              Locked
            </Badge>
          </div>
        )}
      </div>
    </div>
  )
}
