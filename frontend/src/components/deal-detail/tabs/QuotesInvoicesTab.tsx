import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FileText,
  Plus,
  Loader2,
  ChevronRight,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  Receipt,
  Send,
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/utils/format'
import { useQuotes, useInvoices } from '@/hooks/api'
import { cn } from '@/utils/cn'

interface QuotesInvoicesTabProps {
  dealId: string
}

// Local status configs with Badge variants (different from global QUOTE_STATUS_CONFIG)
const QUOTE_STATUS_VARIANT: Record<
  string,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: React.ElementType }
> = {
  draft: { label: 'Draft', variant: 'outline', icon: FileText },
  sent: { label: 'Sent', variant: 'secondary', icon: Send },
  viewed: { label: 'Viewed', variant: 'secondary', icon: Clock },
  accepted: { label: 'Accepted', variant: 'default', icon: CheckCircle2 },
  rejected: { label: 'Rejected', variant: 'destructive', icon: XCircle },
  expired: { label: 'Expired', variant: 'destructive', icon: Clock },
}

const INVOICE_STATUS_VARIANT: Record<
  string,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: React.ElementType }
> = {
  draft: { label: 'Draft', variant: 'outline', icon: FileText },
  sent: { label: 'Sent', variant: 'secondary', icon: Send },
  viewed: { label: 'Viewed', variant: 'secondary', icon: Clock },
  paid: { label: 'Paid', variant: 'default', icon: CheckCircle2 },
  partial: { label: 'Partial', variant: 'secondary', icon: Clock },
  overdue: { label: 'Overdue', variant: 'destructive', icon: XCircle },
  cancelled: { label: 'Cancelled', variant: 'destructive', icon: XCircle },
}

export function QuotesInvoicesTab({ dealId }: QuotesInvoicesTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<'quotes' | 'invoices'>('quotes')

  const { data: quotesData, isLoading: quotesLoading } = useQuotes({ dealId })
  const { data: invoicesData, isLoading: invoicesLoading } = useInvoices({ dealId })

  const quotes = quotesData?.data || []
  const invoices = invoicesData?.data || []

  // Calculate stats
  const acceptedQuotes = quotes.filter((q) => q.status === 'accepted')
  const paidInvoices = invoices.filter((i) => i.status === 'paid')

  const totalQuoteValue = quotes.reduce((sum, q) => sum + q.total, 0)
  const totalInvoiceValue = invoices.reduce((sum, i) => sum + i.total, 0)
  const totalPaidValue = paidInvoices.reduce((sum, i) => sum + i.total, 0)

  return (
    <div className="flex flex-col h-full">
      {/* Sub-tabs Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b">
        <div className="flex gap-0.5 rounded-md bg-muted p-0.5">
          <button
            onClick={() => setActiveSubTab('quotes')}
            className={cn(
              'rounded px-3 py-1 text-xs font-medium transition-colors',
              activeSubTab === 'quotes'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Quotes ({quotes.length})
          </button>
          <button
            onClick={() => setActiveSubTab('invoices')}
            className={cn(
              'rounded px-3 py-1 text-xs font-medium transition-colors',
              activeSubTab === 'invoices'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Invoices ({invoices.length})
          </button>
        </div>
        <Button size="sm" className="h-7 text-xs" asChild>
          <Link
            to={
              activeSubTab === 'quotes'
                ? `/billing/quotes/new?dealId=${dealId}`
                : `/billing/invoices/new?dealId=${dealId}`
            }
          >
            <Plus className="h-3 w-3 mr-1" />
            New {activeSubTab === 'quotes' ? 'Quote' : 'Invoice'}
          </Link>
        </Button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto">
        {activeSubTab === 'quotes' && (
          <div className="p-4 space-y-4">
            {/* Summary Stats */}
            {quotes.length > 0 && (
              <div className="grid grid-cols-3 gap-4">
                <div className="rounded-lg border p-3 text-center">
                  <p className="text-lg font-bold">{quotes.length}</p>
                  <p className="text-xs text-muted-foreground">Total Quotes</p>
                </div>
                <div className="rounded-lg border p-3 text-center">
                  <p className="text-lg font-bold text-green-600">{acceptedQuotes.length}</p>
                  <p className="text-xs text-muted-foreground">Accepted</p>
                </div>
                <div className="rounded-lg border p-3 text-center">
                  <p className="text-lg font-bold">{formatCurrency(totalQuoteValue)}</p>
                  <p className="text-xs text-muted-foreground">Total Value</p>
                </div>
              </div>
            )}

            {/* Quotes List */}
            {quotesLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : quotes.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center border rounded-lg">
                <FileText className="h-10 w-10 text-muted-foreground mb-3" />
                <h3 className="text-sm font-medium">No Quotes</h3>
                <p className="text-xs text-muted-foreground mt-1 mb-4">Create a quote to send to the customer.</p>
                <Button size="sm" asChild>
                  <Link to={`/billing/quotes/new?dealId=${dealId}`}>
                    <Plus className="h-3.5 w-3.5 mr-1.5" />
                    Create Quote
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {quotes.map((quote) => {
                  const statusConfig = QUOTE_STATUS_VARIANT[quote.status] || QUOTE_STATUS_VARIANT.draft
                  const StatusIcon = statusConfig.icon

                  return (
                    <Link
                      key={quote.id}
                      to={`/billing/quotes/${quote.id}`}
                      className="block rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-3">
                          <div
                            className={cn(
                              'h-8 w-8 rounded-full flex items-center justify-center',
                              quote.status === 'accepted' && 'bg-green-100 dark:bg-green-900/30',
                              quote.status === 'rejected' && 'bg-red-100 dark:bg-red-900/30',
                              ['draft', 'sent', 'viewed'].includes(quote.status) && 'bg-muted'
                            )}
                          >
                            <StatusIcon
                              className={cn(
                                'h-4 w-4',
                                quote.status === 'accepted' && 'text-green-600',
                                quote.status === 'rejected' && 'text-red-600',
                                ['draft', 'sent', 'viewed'].includes(quote.status) && 'text-muted-foreground'
                              )}
                            />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-medium">{quote.quoteNumber}</h4>
                              <Badge variant={statusConfig.variant} className="text-[10px] px-1.5 py-0">
                                {statusConfig.label}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                              <Calendar className="h-3 w-3" />
                              <span>Created {format(parseISO(quote.createdAt), 'MMM d, yyyy')}</span>
                              {quote.validUntil && (
                                <>
                                  <span>·</span>
                                  <span>Valid until {format(parseISO(quote.validUntil), 'MMM d, yyyy')}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold">{formatCurrency(quote.total)}</p>
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {activeSubTab === 'invoices' && (
          <div className="p-4 space-y-4">
            {/* Summary Stats */}
            {invoices.length > 0 && (
              <div className="grid grid-cols-3 gap-4">
                <div className="rounded-lg border p-3 text-center">
                  <p className="text-lg font-bold">{invoices.length}</p>
                  <p className="text-xs text-muted-foreground">Total Invoices</p>
                </div>
                <div className="rounded-lg border p-3 text-center">
                  <p className="text-lg font-bold text-green-600">{formatCurrency(totalPaidValue)}</p>
                  <p className="text-xs text-muted-foreground">Paid</p>
                </div>
                <div className="rounded-lg border p-3 text-center">
                  <p className="text-lg font-bold text-orange-600">
                    {formatCurrency(totalInvoiceValue - totalPaidValue)}
                  </p>
                  <p className="text-xs text-muted-foreground">Outstanding</p>
                </div>
              </div>
            )}

            {/* Invoices List */}
            {invoicesLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : invoices.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center border rounded-lg">
                <Receipt className="h-10 w-10 text-muted-foreground mb-3" />
                <h3 className="text-sm font-medium">No Invoices</h3>
                <p className="text-xs text-muted-foreground mt-1 mb-4">Create an invoice once the deal is finalized.</p>
                <Button size="sm" asChild>
                  <Link to={`/billing/invoices/new?dealId=${dealId}`}>
                    <Plus className="h-3.5 w-3.5 mr-1.5" />
                    Create Invoice
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {invoices.map((invoice) => {
                  const statusConfig = INVOICE_STATUS_VARIANT[invoice.status] || INVOICE_STATUS_VARIANT.draft
                  const StatusIcon = statusConfig.icon

                  return (
                    <Link
                      key={invoice.id}
                      to={`/billing/invoices/${invoice.id}`}
                      className="block rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-3">
                          <div
                            className={cn(
                              'h-8 w-8 rounded-full flex items-center justify-center',
                              invoice.status === 'paid' && 'bg-green-100 dark:bg-green-900/30',
                              invoice.status === 'overdue' && 'bg-red-100 dark:bg-red-900/30',
                              ['draft', 'sent', 'viewed', 'partial'].includes(invoice.status) && 'bg-muted'
                            )}
                          >
                            <StatusIcon
                              className={cn(
                                'h-4 w-4',
                                invoice.status === 'paid' && 'text-green-600',
                                invoice.status === 'overdue' && 'text-red-600',
                                ['draft', 'sent', 'viewed', 'partial'].includes(invoice.status) &&
                                  'text-muted-foreground'
                              )}
                            />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-medium">{invoice.invoiceNumber}</h4>
                              <Badge variant={statusConfig.variant} className="text-[10px] px-1.5 py-0">
                                {statusConfig.label}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                              <Calendar className="h-3 w-3" />
                              <span>Issued {format(parseISO(invoice.createdAt), 'MMM d, yyyy')}</span>
                              {invoice.dueDate && (
                                <>
                                  <span>·</span>
                                  <span className={cn(invoice.status === 'overdue' && 'text-red-600')}>
                                    Due {format(parseISO(invoice.dueDate), 'MMM d, yyyy')}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold">{formatCurrency(invoice.total)}</p>
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
