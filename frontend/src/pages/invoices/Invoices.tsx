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
  Download,
  Building2,
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  User,
  CreditCard,
  DollarSign,
  Ban,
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
import {
  useInvoices,
  useDeleteInvoice,
  useSendInvoice,
  useFinalizeInvoice,
  useCancelInvoice,
  useDownloadInvoicePDF,
} from '@/hooks/api'
import type { InvoiceStatus, InvoiceType } from '@/types/api'
import { INVOICE_STATUS_CONFIG, INVOICE_TYPE_CONFIG } from '@/types/api'
import { formatCurrency, formatDate } from '@/utils/format'

const statusIcons: Record<InvoiceStatus, React.ElementType> = {
  draft: FileText,
  pending: Clock,
  sent: Send,
  viewed: Eye,
  paid: CheckCircle,
  partially_paid: DollarSign,
  overdue: AlertCircle,
  cancelled: XCircle,
  written_off: Ban,
}

function getDueDateStatus(dueDate: string, status: InvoiceStatus): 'overdue' | 'due-soon' | 'ok' {
  if (['paid', 'cancelled', 'written_off'].includes(status)) return 'ok'
  const due = new Date(dueDate)
  const today = new Date()
  const daysUntilDue = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (daysUntilDue < 0) return 'overdue'
  if (daysUntilDue <= 7) return 'due-soon'
  return 'ok'
}

export default function Invoices() {
  const navigate = useNavigate()
  const { query: searchQuery, debouncedQuery: debouncedSearch, setQuery: setSearchQuery } = useSearch()
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [typeFilter, setTypeFilter] = useState<string>('all')

  const {
    data: invoicesData,
    isLoading,
    error,
  } = useInvoices({
    search: debouncedSearch || undefined,
    status: statusFilter !== 'all' ? (statusFilter as InvoiceStatus) : undefined,
    type: typeFilter !== 'all' ? (typeFilter as InvoiceType) : undefined,
    limit: 100,
  })
  const deleteInvoice = useDeleteInvoice()
  const sendInvoice = useSendInvoice()
  const finalizeInvoice = useFinalizeInvoice()
  const cancelInvoice = useCancelInvoice()
  const downloadPDF = useDownloadInvoicePDF()

  const invoices = invoicesData?.data || []

  const stats = {
    total: invoices.length,
    totalValue: invoices.reduce((sum, i) => sum + i.total, 0),
    pending: invoices.filter((i) => ['draft', 'pending', 'sent', 'viewed'].includes(i.status)).length,
    paid: invoices.filter((i) => i.status === 'paid').length,
    paidValue: invoices.filter((i) => i.status === 'paid').reduce((sum, i) => sum + i.total, 0),
    overdue: invoices.filter((i) => i.status === 'overdue').length,
    overdueValue: invoices.filter((i) => i.status === 'overdue').reduce((sum, i) => sum + i.amountDue, 0),
  }

  const handleDeleteInvoice = async (id: string, dealId: string | undefined, e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm('Are you sure you want to delete this invoice?')) {
      try {
        await deleteInvoice.mutateAsync({ id, dealId })
      } catch {
        // Error handled by mutation's onError
      }
    }
  }

  const handleSendInvoice = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await sendInvoice.mutateAsync({ id })
    } catch {
      // Error handled by mutation's onError
    }
  }

  const handleFinalizeInvoice = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await finalizeInvoice.mutateAsync(id)
    } catch {
      // Error handled by mutation's onError
    }
  }

  const handleCancelInvoice = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm('Are you sure you want to cancel this invoice?')) {
      try {
        await cancelInvoice.mutateAsync(id)
      } catch {
        // Error handled by mutation's onError
      }
    }
  }

  const handleDownloadPDF = async (id: string, invoiceNumber: string, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await downloadPDF.mutateAsync({ id, invoiceNumber })
    } catch {
      // Error handled by mutation's onError
    }
  }

  if (error) {
    return (
      <div className="flex h-96 flex-col items-center justify-center">
        <FileText className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-4 text-lg font-medium">Failed to load invoices</p>
        <p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : 'An error occurred'}</p>
      </div>
    )
  }

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Invoices"
        description="Create and manage invoices for your clients"
        actions={
          <Button onClick={() => navigate('/invoices/new')}>
            <Plus className="mr-2 h-4 w-4" />
            Create Invoice
          </Button>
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
                  <p className="text-sm text-muted-foreground">Total Invoices</p>
                  <p className="text-xl font-bold">{stats.total}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-blue-100 p-2 dark:bg-blue-900/30">
                  <DollarSign className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Value</p>
                  <p className="text-xl font-bold">{formatCurrency(stats.totalValue)}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-green-100 p-2 dark:bg-green-900/30">
                  <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Paid</p>
                  <p className="text-xl font-bold">{formatCurrency(stats.paidValue)}</p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border bg-card p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-red-100 p-2 dark:bg-red-900/30">
                  <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Overdue</p>
                  <p className="text-xl font-bold text-red-600 dark:text-red-400">
                    {formatCurrency(stats.overdueValue)}
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-4">
          <div className="relative max-w-sm flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search invoices..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <Filter className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="sent">Sent</SelectItem>
              <SelectItem value="viewed">Viewed</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="partially_paid">Partially Paid</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[160px]">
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

      {/* Invoices Table */}
      {isLoading ? (
        <TableSkeleton rows={10} columns={8} showHeader={true} showActions={true} />
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="h-24 text-center">
                    <div className="flex flex-col items-center justify-center text-muted-foreground">
                      <FileText className="mb-2 h-8 w-8" />
                      <p>No invoices found</p>
                      {!searchQuery && statusFilter === 'all' && (
                        <Button variant="outline" className="mt-4" onClick={() => navigate('/invoices/new')}>
                          <Plus className="mr-2 h-4 w-4" />
                          Create your first invoice
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                invoices.map((invoice) => {
                  const statusInfo = INVOICE_STATUS_CONFIG[invoice.status]
                  const StatusIcon = statusIcons[invoice.status]
                  const dueDateStatus = getDueDateStatus(invoice.dueDate, invoice.status)

                  return (
                    <ClickableTableRow key={invoice.id} to={`/invoices/${invoice.id}`}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{invoice.invoiceNumber}</span>
                          {invoice.quote && (
                            <span className="text-xs text-muted-foreground">From {invoice.quote.quoteNumber}</span>
                          )}
                          {invoice.vehicle && (
                            <span className="text-xs text-muted-foreground">{invoice.vehicle.stockNumber}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {invoice.type && (
                          <Badge variant="outline" className={INVOICE_TYPE_CONFIG[invoice.type].color}>
                            {INVOICE_TYPE_CONFIG[invoice.type].label}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
                            {invoice.company ? (
                              <Building2 className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <User className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {invoice.contact
                                ? `${invoice.contact.firstName} ${invoice.contact.lastName}`
                                : invoice.billingName || 'No contact'}
                            </span>
                            {invoice.contact?.email && (
                              <span className="text-xs text-muted-foreground">{invoice.contact.email}</span>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {invoice.branch && <span className="text-sm text-muted-foreground">{invoice.branch.name}</span>}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-semibold">{formatCurrency(invoice.total)}</span>
                          {invoice.amountPaid > 0 && invoice.amountDue > 0 && (
                            <span className="text-xs text-muted-foreground">
                              Due: {formatCurrency(invoice.amountDue)}
                            </span>
                          )}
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
                          {formatDate(invoice.issueDate)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div
                          className={cn(
                            'flex items-center gap-1 text-sm',
                            dueDateStatus === 'overdue' && 'text-red-600 dark:text-red-400',
                            dueDateStatus === 'due-soon' && 'text-orange-600 dark:text-orange-400',
                            dueDateStatus === 'ok' && 'text-muted-foreground'
                          )}
                        >
                          <Clock className="h-3 w-3" />
                          {formatDate(invoice.dueDate)}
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
                                navigate(`/invoices/${invoice.id}`)
                              }}
                            >
                              <Eye className="mr-2 h-4 w-4" />
                              View Invoice
                            </DropdownMenuItem>
                            {invoice.status === 'draft' && (
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation()
                                  navigate(`/invoices/${invoice.id}/edit`)
                                }}
                              >
                                <Edit className="mr-2 h-4 w-4" />
                                Edit Invoice
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            {invoice.status === 'draft' && (
                              <DropdownMenuItem onClick={(e) => handleFinalizeInvoice(invoice.id, e)}>
                                <CheckCircle className="mr-2 h-4 w-4" />
                                Finalize Invoice
                              </DropdownMenuItem>
                            )}
                            {['pending', 'viewed', 'overdue'].includes(invoice.status) && (
                              <DropdownMenuItem onClick={(e) => handleSendInvoice(invoice.id, e)}>
                                <Send className="mr-2 h-4 w-4" />
                                Send to Client
                              </DropdownMenuItem>
                            )}
                            {!['paid', 'cancelled', 'written_off'].includes(invoice.status) && (
                              <DropdownMenuItem onClick={() => navigate(`/invoices/${invoice.id}?action=payment`)}>
                                <CreditCard className="mr-2 h-4 w-4" />
                                Record Payment
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={(e) => handleDownloadPDF(invoice.id, invoice.invoiceNumber, e)}>
                              <Download className="mr-2 h-4 w-4" />
                              Download PDF
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {!['paid', 'cancelled', 'written_off'].includes(invoice.status) && (
                              <DropdownMenuItem
                                onClick={(e) => handleCancelInvoice(invoice.id, e)}
                                className="text-destructive focus:text-destructive"
                              >
                                <XCircle className="mr-2 h-4 w-4" />
                                Cancel Invoice
                              </DropdownMenuItem>
                            )}
                            {invoice.status === 'draft' && (
                              <DropdownMenuItem
                                onClick={(e) => handleDeleteInvoice(invoice.id, invoice.deal?.id, e)}
                                className="text-destructive focus:text-destructive"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            )}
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
