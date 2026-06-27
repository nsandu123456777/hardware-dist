import { Link } from 'react-router-dom'
import { FileText, Receipt, Loader2, Clock, CheckCircle2, XCircle, AlertCircle } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/lib/currency'
import { useQuotes, useInvoices } from '@/hooks/api'

interface InvoicesQuotesTabProps {
  contactId: string
}

const quoteStatusConfig: Record<string, { icon: React.ElementType; color: string }> = {
  draft: { icon: Clock, color: 'text-muted-foreground' },
  sent: { icon: Clock, color: 'text-blue-500' },
  viewed: { icon: AlertCircle, color: 'text-yellow-500' },
  accepted: { icon: CheckCircle2, color: 'text-green-500' },
  rejected: { icon: XCircle, color: 'text-red-500' },
  expired: { icon: XCircle, color: 'text-muted-foreground' },
}

const invoiceStatusConfig: Record<string, { icon: React.ElementType; color: string }> = {
  draft: { icon: Clock, color: 'text-muted-foreground' },
  sent: { icon: Clock, color: 'text-blue-500' },
  viewed: { icon: AlertCircle, color: 'text-yellow-500' },
  paid: { icon: CheckCircle2, color: 'text-green-500' },
  partial: { icon: AlertCircle, color: 'text-orange-500' },
  overdue: { icon: XCircle, color: 'text-red-500' },
  cancelled: { icon: XCircle, color: 'text-muted-foreground' },
}

/**
 * InvoicesQuotesTab
 *
 * Displays quotes and invoices associated with a contact (automotive).
 */
export function InvoicesQuotesTab({ contactId }: InvoicesQuotesTabProps) {
  const { data: quotesData, isLoading: quotesLoading } = useQuotes({ contactId, limit: 50 })
  const { data: invoicesData, isLoading: invoicesLoading } = useInvoices({ contactId, limit: 50 })

  const quotes = quotesData?.data || []
  const invoices = invoicesData?.data || []

  const isLoading = quotesLoading || invoicesLoading

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (quotes.length === 0 && invoices.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Receipt className="h-10 w-10 text-muted-foreground/50 mb-3" />
        <h3 className="text-sm font-medium">No quotes or invoices</h3>
        <p className="text-xs text-muted-foreground mt-1">Quotes and invoices for this customer will appear here</p>
      </div>
    )
  }

  return (
    <div className="p-4 space-y-6">
      {/* Quotes Section */}
      {quotes.length > 0 && (
        <section>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
            <FileText className="h-3.5 w-3.5" />
            Quotes ({quotes.length})
          </h3>
          <div className="space-y-2">
            {quotes.map((quote) => {
              const statusConfig = quoteStatusConfig[quote.status] || quoteStatusConfig.draft
              const StatusIcon = statusConfig.icon

              return (
                <Link
                  key={quote.id}
                  to={`/billing/quotes/${quote.id}`}
                  className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <StatusIcon className={cn('h-4 w-4', statusConfig.color)} />
                    <div>
                      <p className="text-sm font-medium">{quote.quoteNumber}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(parseISO(quote.createdAt), 'MMM d, yyyy')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">{formatCurrency(quote.total)}</p>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {quote.status}
                    </Badge>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {/* Invoices Section */}
      {invoices.length > 0 && (
        <section>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3 flex items-center gap-2">
            <Receipt className="h-3.5 w-3.5" />
            Invoices ({invoices.length})
          </h3>
          <div className="space-y-2">
            {invoices.map((invoice) => {
              const statusConfig = invoiceStatusConfig[invoice.status] || invoiceStatusConfig.draft
              const StatusIcon = statusConfig.icon

              return (
                <Link
                  key={invoice.id}
                  to={`/billing/invoices/${invoice.id}`}
                  className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <StatusIcon className={cn('h-4 w-4', statusConfig.color)} />
                    <div>
                      <p className="text-sm font-medium">{invoice.invoiceNumber}</p>
                      <p className="text-xs text-muted-foreground">
                        {format(parseISO(invoice.createdAt), 'MMM d, yyyy')}
                        {invoice.dueDate && (
                          <span className="ml-2">Due: {format(parseISO(invoice.dueDate), 'MMM d')}</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">{formatCurrency(invoice.total)}</p>
                    <Badge
                      variant={invoice.status === 'paid' ? 'default' : 'outline'}
                      className={cn('text-[10px] capitalize', invoice.status === 'paid' && 'bg-green-500')}
                    >
                      {invoice.status}
                    </Badge>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
