/**
 * F&I Claims V2 Page
 *
 * Flexible claims management - standalone or product-linked.
 * Supports accident, theft, property damage, fire, warranty, and mechanical claims.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, FileWarning, MoreHorizontal, Loader2, Eye, Plus, Link2, Building2, User } from 'lucide-react'
import { useSearch } from '@/hooks/useSearch'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { Input } from '@/components/ui/input'
import { PageContainer } from '@/components/layout'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useFIClaimsV2, useFIClaimV2Summary, useGenerateFIClaimV2Link, useCreateFIClaimV2WithLink } from '@/hooks/api'
import { useBranches } from '@/hooks/api'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import { formatCurrency, formatDate } from '@/utils/format'
import type { FIClaimV2Status, FIClaimType, FIClaimV2 } from '@/types/fi'
import { FI_CLAIM_V2_STATUS_CONFIG, FI_CLAIM_TYPE_CONFIG } from '@/types/fi'
import { toast } from 'sonner'
import {
  NewFIClaimDialog,
  getClaimTypeIcon,
  getClaimStatusIcon,
  getStatusFilterOptions,
  getTypeFilterOptions,
} from '@/components/fi'

type StatusFilter = 'all' | FIClaimV2Status
type TypeFilter = 'all' | FIClaimType

const statusFilterOptions = getStatusFilterOptions()
const typeFilterOptions = getTypeFilterOptions()

export default function FIClaimsV2() {
  const navigate = useNavigate()
  const { query: searchQuery, debouncedQuery: debouncedSearch, setQuery: setSearchQuery } = useSearch()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [sortBy] = useState<'createdAt' | 'claimDate' | 'estimatedAmount'>('createdAt')
  const [sortOrder] = useState<'asc' | 'desc'>('desc')
  const [newClaimOpen, setNewClaimOpen] = useState(false)

  // Branch filter with smart defaults:
  // - Corporate users default to "all branches"
  // - Branch users default to their primary branch
  const {
    branchId: branchFilterId,
    selectValue: branchSelectValue,
    handleSelectChange: handleBranchChange,
  } = useBranchFilter()

  // API queries
  const { data: branchesData } = useBranches()
  const branches = branchesData?.data || []

  const {
    data: claimsData,
    isLoading,
    error,
  } = useFIClaimsV2({
    status: statusFilter !== 'all' ? statusFilter : undefined,
    claimType: typeFilter !== 'all' ? typeFilter : undefined,
    branchId: branchFilterId,
    search: debouncedSearch || undefined,
    sortBy,
    sortOrder,
    limit: 100,
  })

  const { data: summary } = useFIClaimV2Summary({
    branchId: branchFilterId,
  })

  const generateLink = useGenerateFIClaimV2Link()
  const generateFormLink = useCreateFIClaimV2WithLink()

  const claims = claimsData?.data || []

  const handleClaimClick = (claim: FIClaimV2) => {
    navigate(`/fi/claims-v2/${claim.id}`)
  }

  const handleGenerateLink = async (claim: FIClaimV2) => {
    try {
      const result = await generateLink.mutateAsync(claim.id)
      await navigator.clipboard.writeText(result.publicUrl)
      toast.success('Link copied to clipboard')
    } catch {
      toast.error('Failed to generate link')
    }
  }

  const handleGenerateFormLink = async () => {
    try {
      const result = await generateFormLink.mutateAsync({})
      await navigator.clipboard.writeText(result.publicUrl)
      toast.success('Form link copied to clipboard')
    } catch {
      toast.error('Failed to generate form link')
    }
  }

  if (error) {
    return (
      <div className="flex h-96 flex-col items-center justify-center">
        <FileWarning className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-4 text-sm font-medium">Failed to load claims</p>
        <p className="text-xs text-muted-foreground">{error instanceof Error ? error.message : 'An error occurred'}</p>
      </div>
    )
  }

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Insurance Claims"
        description="Manage all insurance claims - accidents, theft, warranty, and more"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleGenerateFormLink} disabled={generateFormLink.isPending}>
              {generateFormLink.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Link2 className="mr-2 h-4 w-4" />
              )}
              Form Link
            </Button>
            <Button onClick={() => setNewClaimOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New Claim
            </Button>
          </div>
        }
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
        {isLoading ? (
          <>
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="mt-2 h-6 w-12" />
                  <Skeleton className="mt-1 h-3 w-16" />
                </CardContent>
              </Card>
            ))}
          </>
        ) : (
          <>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Total Claims</div>
                <div className="mt-1 text-lg font-semibold">{summary?.totalClaims || 0}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Submitted</div>
                <div className="mt-1 text-lg font-semibold text-blue-600">{summary?.submittedClaims || 0}</div>
                <div className="text-xs text-muted-foreground">{formatCurrency(summary?.submittedAmount || 0)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Under Review</div>
                <div className="mt-1 text-lg font-semibold text-yellow-600">{summary?.underReviewClaims || 0}</div>
                <div className="text-xs text-muted-foreground">{formatCurrency(summary?.underReviewAmount || 0)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Approved</div>
                <div className="mt-1 text-lg font-semibold text-green-600">{summary?.approvedClaims || 0}</div>
                <div className="text-xs text-muted-foreground">{formatCurrency(summary?.approvedAmount || 0)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Denied</div>
                <div className="mt-1 text-lg font-semibold text-red-600">{summary?.deniedClaims || 0}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-xs text-muted-foreground">Paid Out</div>
                <div className="mt-1 text-lg font-semibold text-emerald-600">{summary?.paidClaims || 0}</div>
                <div className="text-xs text-muted-foreground">{formatCurrency(summary?.paidAmount || 0)}</div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search claims..."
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
          <SelectTrigger className="w-[160px]">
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

        {/* Branch filter - defaults to user's primary branch for non-corporate users */}
        <Select value={branchSelectValue} onValueChange={handleBranchChange}>
          <SelectTrigger className="w-[180px]">
            <Building2 className="mr-2 h-4 w-4" />
            <SelectValue placeholder="All Branches" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Branches</SelectItem>
            {branches.map((branch) => (
              <SelectItem key={branch.id} value={branch.id}>
                {branch.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Claims Table */}
      {isLoading ? (
        <TableSkeleton rows={10} columns={7} showHeader={true} showActions={true} />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Claim</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="w-[60px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {claims.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-32 text-center">
                    <div className="flex flex-col items-center justify-center text-muted-foreground">
                      <FileWarning className="h-8 w-8 mb-2" />
                      <p>No claims found</p>
                      <Button variant="link" className="mt-2" onClick={() => setNewClaimOpen(true)}>
                        Create your first claim
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                claims.map((claim) => {
                  const TypeIcon = getClaimTypeIcon(claim.claimType)
                  const StatusIcon = getClaimStatusIcon(claim.status)
                  const typeConfig = FI_CLAIM_TYPE_CONFIG[claim.claimType]
                  const statusConfig = FI_CLAIM_V2_STATUS_CONFIG[claim.status]

                  return (
                    <TableRow
                      key={claim.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleClaimClick(claim)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className={cn('rounded-full p-1.5', typeConfig.bgColor)}>
                            <TypeIcon className={cn('h-4 w-4', typeConfig.color)} />
                          </div>
                          <div>
                            <div className="font-medium">
                              {claim.claimNumber || `CLM-${claim.id.slice(0, 8).toUpperCase()}`}
                            </div>
                            {claim.dealFIProduct && (
                              <div className="text-xs text-muted-foreground">
                                Linked to: {claim.dealFIProduct.productName}
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn(typeConfig.bgColor, typeConfig.color)}>
                          {typeConfig.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <User className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-sm">{claim.customerName || 'Unknown'}</span>
                        </div>
                        {claim.customerEmail && (
                          <div className="text-xs text-muted-foreground">{claim.customerEmail}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-sm">{claim.branch?.name || '-'}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn(statusConfig.bgColor, statusConfig.color)}>
                          <StatusIcon className="mr-1 h-3 w-3" />
                          {statusConfig.label}
                        </Badge>
                        {claim.submittedViaPublic && (
                          <div className="mt-1 text-xs text-muted-foreground">Via public link</div>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="text-sm font-medium">
                          {claim.estimatedAmount ? formatCurrency(claim.estimatedAmount, claim.currency) : '-'}
                        </div>
                        {claim.paidAmount && (
                          <div className="text-xs text-emerald-600">
                            Paid: {formatCurrency(claim.paidAmount, claim.currency)}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="text-xs">{formatDate(claim.claimDate)}</div>
                        <div className="text-xs text-muted-foreground">Created {formatDate(claim.createdAt)}</div>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleClaimClick(claim)}>
                              <Eye className="mr-2 h-4 w-4" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                handleGenerateLink(claim)
                              }}
                            >
                              <Link2 className="mr-2 h-4 w-4" />
                              Copy Public Link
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
      )}

      {/* New Claim Dialog */}
      <NewFIClaimDialog
        open={newClaimOpen}
        onOpenChange={setNewClaimOpen}
        onSuccess={(claim) => {
          setNewClaimOpen(false)
          navigate(`/fi/claims-v2/${claim.id}`)
        }}
      />
    </PageContainer>
  )
}
