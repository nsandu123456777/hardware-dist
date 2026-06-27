import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Send, MoreHorizontal, Edit, Download, Printer, Share2, Copy, Trash2 } from 'lucide-react'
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
import type { Quote } from '@/types/api'
import { QUOTE_STATUS_CONFIG } from '@/types/api'
import { QUOTE_STATUS_ICONS } from '@/components/documents/statusIcons'

export interface QuoteHeaderProps {
  quote: Quote
  canEdit: boolean
  canSend: boolean
  canDelete: boolean
  handleSend: () => void
  handleDownloadPDF: () => Promise<void>
  handlePrintPDF: () => Promise<void>
  handleShareLink: () => void | Promise<void>
  handleDelete: () => void | Promise<void>
  handleDuplicate: () => void
}

export function QuoteHeader({
  quote,
  canEdit,
  canSend,
  canDelete,
  handleSend,
  handleDownloadPDF,
  handlePrintPDF,
  handleShareLink,
  handleDelete,
  handleDuplicate,
}: QuoteHeaderProps) {
  const navigate = useNavigate()
  const statusInfo = QUOTE_STATUS_CONFIG[quote.status]
  const StatusIcon = QUOTE_STATUS_ICONS[quote.status]

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate('/billing?tab=quotes')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold">{quote.quoteNumber}</h1>
            <Badge className={cn('gap-1', statusInfo.bgColor, statusInfo.color)}>
              <StatusIcon className="h-3 w-3" />
              {statusInfo.label}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">{formatCurrency(quote.total)}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {canSend && (
          <Button onClick={handleSend}>
            <Send className="mr-2 h-4 w-4" />
            Send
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
              <DropdownMenuItem onClick={() => navigate(`/billing/quotes/${quote.id}/edit`)}>
                <Edit className="mr-2 h-4 w-4" />
                Edit Quote
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={handleDuplicate}>
              <Copy className="mr-2 h-4 w-4" />
              Duplicate Quote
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
            <DropdownMenuItem onClick={() => handleShareLink()}>
              <Share2 className="mr-2 h-4 w-4" />
              Share Link
            </DropdownMenuItem>
            {canDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleDelete} className="text-destructive focus:text-destructive">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Quote
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
