import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  FileText,
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2,
  Send,
  Copy,
  Download,
  Building2,
  Calendar,
  Clock,
  CheckCircle,
  User,
  LayoutTemplate,
} from 'lucide-react'
import { useSearch } from '@/hooks/useSearch'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { Input } from '@/components/ui/input'
import { PageContainer } from '@/components/layout'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, ClickableTableRow } from '@/components/ui/table'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { Skeleton } from '@/components/ui/skeleton'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import { useQuotes, useDeleteQuote, useSendQuote } from '@/hooks/api'
import type { QuoteStatus, InvoiceType } from '@/types/api'
import { INVOICE_TYPE_CONFIG, QUOTE_STATUS_CONFIG } from '@/types/api'
import { QUOTE_STATUS_ICONS } from '@/components/documents/statusIcons'
import { formatCurrency, formatDate } from '@/utils/format'

function getExpiryStatus(
  expiresAt: string | null | undefined,
  status: QuoteStatus
): 'expired' | 'expiring-soon' | 'ok' {
  if (!expiresAt || status === 'accepted' || status === 'rejected' || status === 'expired') return 'ok'
  const expiryDate = new Date(expiresAt)
  const today = new Date()
  const daysUntilExpiry = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (daysUntilExpiry < 0) return 'expired'
  if (daysUntilExpiry <= 7) return 'expiring-soon'
  return 'ok'
}

export default function Quotes() {
  const navigate = useNavigate()
  const { query: searchQuery, debouncedQuery: debouncedSearch, setQuery: setSearchQuery } = useSearch()
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [typeFilter, setTypeFilter] = useState<string>('all')

  // API queries
  const {
    data: quotesData,
    isLoading,
    error,
  } = useQuotes({
    search: debouncedSearch || undefined,
    status: statusFilter !== 'all' ? (statusFilter as QuoteStatus) : undefined,
    type: typeFilter !== 'all' ? (typeFilter as InvoiceType) : undefined,
    limit: 100,
  })
  const deleteQuote = useDeleteQuote()
  const sendQuote = useSendQuote()

  const quotes = quotesData?.data || []

  // Calculate stats
  const stats = {
    total: quotes.length,
    totalValue: quotes.reduce((sum, q) => sum + q.total, 0),
    pending: quotes.filter((q) => ['draft', 'sent', 'viewed'].includes(q.status)).length,
    accepted: quotes.filter((q) => q.status === 'accepted').length,
    acceptedValue: quotes.filter((q) => q.status === 'accepted').reduce((sum, q) => sum + q.total, 0),
  }

  const handleDeleteQuote = async (id: string, dealId: string | undefined, e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm('Are you sure you want to delete this quote?')) {
      try {
        await deleteQuote.mutateAsync({ id, dealId })
      } catch {
        // Error handled by mutation's onError
      }
    }
  }

  const handleSendQuote = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await sendQuote.mutateAsync({ id })
    } catch {
      // Error handled by mutation's onError
    }
  }

  if (error) {
    return (
      <div className="flex h-96 flex-col items-center justify-center">
        <FileText className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-4 text-lg font-medium">Failed to load quotes</p>
        <p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : 'An error occurred'}</p>
      </div>
    )
  }

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Quotes"
        description="Create and manage quotes for your deals"
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/quotes/templates')}>
              <LayoutTemplate className="mr-2 h-4 w-4" />
              Templates
            </Button>
            <Button onClick={() => navigate('/quotes/new')}>
              <Plus className="mr-2 h-4 w-4" />
              Create Quote
            </Button>
          </>
        }
      />

      {/* Stats */}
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
                  <p className="text-xl font-bold">{stats.total}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-blue-100 p-2 dark:bg-blue-900/30">
                  <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Value</p>
                  <p className="text-xl font-bold">{formatCurrency(stats.totalValue)}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-amber-100 p-2 dark:bg-amber-900/30">
                  <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Pending</p>
                  <p className="text-xl font-bold">{stats.pending}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-green-100 p-2 dark:bg-green-900/30">
                  <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Won Value</p>
                  <p className="text-xl font-bold">{formatCurrency(stats.acceptedValue)}</p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search quotes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]">
              <Filter className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="sent">Sent</SelectItem>
              <SelectItem value="viewed">Viewed</SelectItem>
              <SelectItem value="accepted">Accepted</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="vehicle_sale">Vehicle Sale</SelectItem>
              <SelectItem value="service">Service</SelectItem>
              <SelectItem value="general">General</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Quotes Table */}
      {isLoading ? (
        <TableSkeleton rows={10} columns={8} showHeader={true} showActions={true} />
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quote #</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {quotes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="h-24 text-center">
                    <div className="flex flex-col items-center justify-center text-muted-foreground">
                      <FileText className="h-8 w-8 mb-2" />
                      <p>No quotes found</p>
                      {!searchQuery && statusFilter === 'all' && (
                        <Button variant="outline" className="mt-4" onClick={() => navigate('/quotes/new')}>
                          <Plus className="mr-2 h-4 w-4" />
                          Create your first quote
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                quotes.map((quote) => {
                  const statusInfo = QUOTE_STATUS_CONFIG[quote.status]
                  const StatusIcon = QUOTE_STATUS_ICONS[quote.status]
                  const expiryStatus = getExpiryStatus(quote.validUntil, quote.status)
                  const typeConfig = quote.type ? INVOICE_TYPE_CONFIG[quote.type] : null

                  return (
                    <ClickableTableRow key={quote.id} to={`/quotes/${quote.id}`}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{quote.quoteNumber}</span>
                          {quote.deal && <span className="text-xs text-muted-foreground">{quote.deal.name}</span>}
                          {quote.vehicle && (
                            <span className="text-xs text-muted-foreground">Stock #{quote.vehicle.stockNumber}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {typeConfig && (
                          <Badge className={cn('gap-1', typeConfig.bgColor, typeConfig.color)}>
                            {typeConfig.label}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
                            {quote.company ? (
                              <Building2 className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <User className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {quote.contact ? `${quote.contact.firstName} ${quote.contact.lastName}` : 'No contact'}
                            </span>
                            {quote.contact?.email && (
                              <span className="text-xs text-muted-foreground">{quote.contact.email}</span>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{quote.branch && <span className="text-sm">{quote.branch.name}</span>}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-semibold">{formatCurrency(quote.total)}</span>
                          <span className="text-xs text-muted-foreground">{quote.lineItems.length} items</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={cn('gap-1', statusInfo.bgColor, statusInfo.color)}>
                          <StatusIcon className="h-3 w-3" />
                          {statusInfo.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Calendar className="h-3 w-3" />
                          {formatDate(quote.createdAt)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div
                          className={cn(
                            'flex items-center gap-1 text-sm',
                            expiryStatus === 'expired' && 'text-red-600 dark:text-red-400',
                            expiryStatus === 'expiring-soon' && 'text-orange-600 dark:text-orange-400',
                            expiryStatus === 'ok' && 'text-muted-foreground'
                          )}
                        >
                          <Clock className="h-3 w-3" />
                          {formatDate(quote.validUntil)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                navigate(`/quotes/${quote.id}`)
                              }}
                            >
                              <Eye className="mr-2 h-4 w-4" />
                              View Quote
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                navigate(`/quotes/${quote.id}/edit`)
                              }}
                            >
                              <Edit className="mr-2 h-4 w-4" />
                              Edit Quote
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => e.stopPropagation()}>
                              <Copy className="mr-2 h-4 w-4" />
                              Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {quote.status === 'draft' && (
                              <DropdownMenuItem onClick={(e) => handleSendQuote(quote.id, e)}>
                                <Send className="mr-2 h-4 w-4" />
                                Send to Client
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={(e) => e.stopPropagation()}>
                              <Download className="mr-2 h-4 w-4" />
                              Download PDF
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={(e) => handleDeleteQuote(quote.id, quote.deal?.id, e)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </ClickableTableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </PageContainer>
  )
}
