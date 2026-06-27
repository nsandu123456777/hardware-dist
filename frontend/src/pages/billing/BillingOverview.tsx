import { FileText, Receipt, TrendingUp, Clock } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { useQuotes, useInvoices } from '@/hooks/api'
import { formatCurrency } from '@/utils/format'

export function BillingOverview() {
  const { data: quotesData, isLoading: quotesLoading } = useQuotes({ limit: 100 })
  const { data: invoicesData, isLoading: invoicesLoading } = useInvoices({ limit: 100 })

  const isLoading = quotesLoading || invoicesLoading

  const quotes = quotesData?.data || []
  const invoices = invoicesData?.data || []

  // Combined stats
  const stats = {
    totalQuotes: quotes.length,
    quotesValue: quotes.reduce((sum, q) => sum + q.total, 0),
    pendingQuotes: quotes.filter((q) => ['draft', 'sent', 'viewed'].includes(q.status)).length,
    acceptedQuotes: quotes.filter((q) => q.status === 'accepted').length,
    totalInvoices: invoices.length,
    invoicesValue: invoices.reduce((sum, i) => sum + i.total, 0),
    paidValue: invoices.filter((i) => i.status === 'paid').reduce((sum, i) => sum + i.total, 0),
    overdueValue: invoices.filter((i) => i.status === 'overdue').reduce((sum, i) => sum + i.amountDue, 0),
  }

  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-4">
        {isLoading ? (
          <>
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-lg border bg-card p-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-9 w-9 rounded-full" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-6 w-16" />
                  </div>
                </div>
              </div>
            ))}
          </>
        ) : (
          <>
            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-primary/10 p-2">
                  <FileText className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Quotes</p>
                  <p className="text-xl font-bold">{stats.totalQuotes}</p>
                  <p className="text-xs text-muted-foreground">{formatCurrency(stats.quotesValue)}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-blue-100 p-2 dark:bg-blue-900/30">
                  <Receipt className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Invoices</p>
                  <p className="text-xl font-bold">{stats.totalInvoices}</p>
                  <p className="text-xs text-muted-foreground">{formatCurrency(stats.invoicesValue)}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-green-100 p-2 dark:bg-green-900/30">
                  <TrendingUp className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Paid</p>
                  <p className="text-xl font-bold">{formatCurrency(stats.paidValue)}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-amber-100 p-2 dark:bg-amber-900/30">
                  <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Pending Quotes</p>
                  <p className="text-xl font-bold">{stats.pendingQuotes}</p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Placeholder for future overview content */}
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16 text-center">
        <div className="rounded-full bg-muted p-4 mb-4">
          <TrendingUp className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-medium mb-2">Billing Overview</h3>
        <p className="text-muted-foreground max-w-md">
          This dashboard will show billing trends, recent activity, and key metrics. Use the tabs above to manage
          quotes, invoices, and templates.
        </p>
      </div>
    </div>
  )
}
