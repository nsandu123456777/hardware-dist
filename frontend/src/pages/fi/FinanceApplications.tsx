/**
 * Finance Applications Page
 *
 * Displays all finance applications across deals with filtering by status,
 * finance type, and provider. Allows navigation to deal detail for full context.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Clock } from 'lucide-react'
import {
  Search,
  FileWarning,
  MoreHorizontal,
  Loader2,
  CheckCircle2,
  XCircle,
  Eye,
  Banknote,
  Building2,
  Car,
  CreditCard,
  FileCheck,
  Send,
} from 'lucide-react'
import { useSearch } from '@/hooks/useSearch'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { Input } from '@/components/ui/input'
import { PageContainer } from '@/components/layout'
import { Badge } from '@/components/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useFinanceApplications, useFinanceProviders } from '@/hooks/api'
import { formatCurrency, formatDate } from '@/utils/format'
import type { FinanceApplication, FinanceApplicationStatus, FinanceType } from '@/types/finance-application'
import { FINANCE_TYPE_LABELS, FINANCE_STATUS_LABELS } from '@/types/finance-application'

type StatusFilter = 'all' | FinanceApplicationStatus
type TypeFilter = 'all' | FinanceType

// Status configuration for styling
const STATUS_CONFIG: Record<FinanceApplicationStatus, { color: string; bgColor: string; icon: typeof Clock }> = {
  DRAFT: {
    color: 'text-gray-600 dark:text-gray-400',
    bgColor: 'bg-gray-100 dark:bg-gray-900/30',
    icon: FileCheck,
  },
  SUBMITTED: {
    color: 'text-blue-600 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
    icon: Send,
  },
  APPROVED: {
    color: 'text-green-600 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
    icon: CheckCircle2,
  },
  DECLINED: {
    color: 'text-red-600 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    icon: XCircle,
  },
  SELECTED: {
    color: 'text-emerald-600 dark:text-emerald-400',
    bgColor: 'bg-emerald-100 dark:bg-emerald-900/30',
    icon: CheckCircle2,
  },
  CANCELLED: {
    color: 'text-gray-500 dark:text-gray-500',
    bgColor: 'bg-gray-100 dark:bg-gray-800/50',
    icon: XCircle,
  },
}

// Finance type configuration for styling
const FINANCE_TYPE_CONFIG: Record<FinanceType, { color: string; bgColor: string; icon: typeof Banknote }> = {
  CASH: {
    color: 'text-green-600 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
    icon: Banknote,
  },
  INSTALMENT: {
    color: 'text-blue-600 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
    icon: CreditCard,
  },
  BALLOON: {
    color: 'text-purple-600 dark:text-purple-400',
    bgColor: 'bg-purple-100 dark:bg-purple-900/30',
    icon: CreditCard,
  },
  GFV: {
    color: 'text-indigo-600 dark:text-indigo-400',
    bgColor: 'bg-indigo-100 dark:bg-indigo-900/30',
    icon: CreditCard,
  },
  RENT_TO_OWN: {
    color: 'text-amber-600 dark:text-amber-400',
    bgColor: 'bg-amber-100 dark:bg-amber-900/30',
    icon: CreditCard,
  },
}

const statusFilterOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All Statuses' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'DECLINED', label: 'Declined' },
  { value: 'SELECTED', label: 'Selected' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

const typeFilterOptions: Array<{ value: TypeFilter; label: string }> = [
  { value: 'all', label: 'All Types' },
  { value: 'CASH', label: 'Cash' },
  { value: 'INSTALMENT', label: 'Instalment' },
  { value: 'BALLOON', label: 'Balloon' },
  { value: 'GFV', label: 'Guaranteed Future Value' },
  { value: 'RENT_TO_OWN', label: 'Rent-to-Own' },
]

export default function FinanceApplications() {
  const navigate = useNavigate()
  const { query: searchQuery, debouncedQuery: debouncedSearch, setQuery: setSearchQuery } = useSearch()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [providerFilter, setProviderFilter] = useState<string>('all')
  const [sortBy] = useState<'createdAt' | 'monthlyPayment' | 'status'>('createdAt')
  const [sortOrder] = useState<'asc' | 'desc'>('desc')

  // Fetch providers for filter dropdown
  const { data: providers } = useFinanceProviders()

  // Fetch finance applications
  const {
    data: applicationsData,
    isLoading,
    error,
  } = useFinanceApplications({
    status: statusFilter !== 'all' ? statusFilter : undefined,
    financeType: typeFilter !== 'all' ? typeFilter : undefined,
    provider: providerFilter !== 'all' ? providerFilter : undefined,
    sortBy,
    sortOrder,
    limit: 100,
  })

  const applications = applicationsData?.data || []

  // Filter by search (client-side for deal name)
  const filteredApplications = debouncedSearch
    ? applications.filter(
        (app) =>
          app.deal?.name?.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
          app.provider.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
          app.applicationRef?.toLowerCase().includes(debouncedSearch.toLowerCase())
      )
    : applications

  // Calculate summary stats
  const stats = {
    total: applications.length,
    draft: applications.filter((a) => a.status === 'DRAFT').length,
    submitted: applications.filter((a) => a.status === 'SUBMITTED').length,
    approved: applications.filter((a) => a.status === 'APPROVED').length,
    declined: applications.filter((a) => a.status === 'DECLINED').length,
    selected: applications.filter((a) => a.status === 'SELECTED').length,
  }

  const handleApplicationClick = (application: FinanceApplication) => {
    // Navigate to deal detail - finance applications are managed within deals
    navigate(`/deals/${application.dealId}`)
  }

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-96 flex-col items-center justify-center">
        <FileWarning className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-4 text-sm font-medium">Failed to load finance applications</p>
        <p className="text-xs text-muted-foreground">{error instanceof Error ? error.message : 'An error occurred'}</p>
      </div>
    )
  }

  return (
    <PageContainer className="space-y-6">
      <PageTitle title="Finance Applications" description="Track and manage finance applications across all deals" />

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Total</div>
            <div className="mt-1 text-lg font-semibold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Draft</div>
            <div className="mt-1 text-lg font-semibold text-gray-600">{stats.draft}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Submitted</div>
            <div className="mt-1 text-lg font-semibold text-blue-600">{stats.submitted}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Approved</div>
            <div className="mt-1 text-lg font-semibold text-green-600">{stats.approved}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Declined</div>
            <div className="mt-1 text-lg font-semibold text-red-600">{stats.declined}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Selected</div>
            <div className="mt-1 text-lg font-semibold text-emerald-600">{stats.selected}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by deal, provider, or reference..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {statusFilterOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as TypeFilter)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {typeFilterOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={providerFilter} onValueChange={setProviderFilter}>
          <SelectTrigger className="w-[180px]">
            <Building2 className="mr-2 h-4 w-4" />
            <SelectValue placeholder="All Providers" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Providers</SelectItem>
            {providers?.map((provider) => (
              <SelectItem key={provider} value={provider}>
                {provider}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Applications Table */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Deal</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Vehicle Price</TableHead>
              <TableHead className="text-right">Monthly</TableHead>
              <TableHead>Term</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="w-[60px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredApplications.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-32 text-center">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <FileWarning className="h-8 w-8 mb-2" />
                    <p>No finance applications found</p>
                    <p className="text-xs mt-1">Finance applications are created within deals</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredApplications.map((application) => {
                const statusConfig = STATUS_CONFIG[application.status]
                const typeConfig = FINANCE_TYPE_CONFIG[application.financeType]
                const StatusIcon = statusConfig.icon
                const TypeIcon = typeConfig.icon

                return (
                  <TableRow
                    key={application.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => handleApplicationClick(application)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className={cn('rounded-full p-1.5', 'bg-primary/10')}>
                          <Car className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <div className="font-medium text-sm">{application.deal?.name || 'Unknown Deal'}</div>
                          {application.applicationRef && (
                            <div className="text-xs text-muted-foreground">Ref: {application.applicationRef}</div>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn(typeConfig.bgColor, typeConfig.color)}>
                        <TypeIcon className="mr-1 h-3 w-3" />
                        {FINANCE_TYPE_LABELS[application.financeType]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-sm">{application.provider}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn(statusConfig.bgColor, statusConfig.color)}>
                        <StatusIcon className="mr-1 h-3 w-3" />
                        {FINANCE_STATUS_LABELS[application.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="text-sm font-medium">{formatCurrency(application.vehiclePrice)}</div>
                      {application.depositAmount && (
                        <div className="text-xs text-muted-foreground">
                          Deposit: {formatCurrency(application.depositAmount)}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="text-sm font-medium">
                        {application.monthlyPayment ? formatCurrency(application.monthlyPayment) : '-'}
                      </div>
                      {application.interestRate && (
                        <div className="text-xs text-muted-foreground">{application.interestRate}% p.a.</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">
                        {application.loanTermMonths ? `${application.loanTermMonths} months` : '-'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="text-xs">
                        {application.submittedAt
                          ? formatDate(application.submittedAt)
                          : formatDate(application.createdAt)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {application.submittedAt ? 'Submitted' : 'Created'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleApplicationClick(application)}>
                            <Eye className="mr-2 h-4 w-4" />
                            View Deal
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </Card>
    </PageContainer>
  )
}
