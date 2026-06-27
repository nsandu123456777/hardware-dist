import { useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Plus, Package, MoreHorizontal, Edit, Trash2, Eye } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/search-input'
import { ViewToggle, type ViewMode } from '@/components/ui/view-toggle'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Pagination } from '@/components/ui/pagination'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { Skeleton } from '@/components/ui/skeleton'
import { useParts, useDeletePart, prefetchParts } from '@/hooks/api/useParts'
import { useQueryClient } from '@tanstack/react-query'
import { PartFilters, type PartFiltersState } from '@/components/parts/PartFilters'
import { PartCard } from '@/components/parts/PartCard'
import { PartStatusBadge } from '@/components/parts/PartStatusBadge'
import { CreatePartDialog } from '@/components/parts/CreatePartDialog'
import { formatCurrency } from '@/lib/currency'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'
import { useSearch } from '@/hooks/useSearch'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import type { Part, PartStatus, PartClassification } from '@/types/part'

export default function Parts(): React.ReactElement {
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const {
    query: searchQuery,
    debouncedQuery: debouncedSearch,
    setQuery: setSearchQuery,
  } = useSearch({ syncToUrl: true })
  const urlView = searchParams.get('view')
  const [viewMode, setViewMode] = useState<ViewMode>(urlView === 'list' ? 'list' : 'grid')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  // Branch filter with smart defaults (synced to URL):
  // - Corporate users default to "all branches"
  // - Branch users default to their primary branch
  const { branchId: branchFilterId } = useBranchFilter({ syncToUrl: true })

  const page = parseInt(searchParams.get('page') || '1')
  const limit = parseInt(searchParams.get('limit') || '20')

  // Parse filters from URL (branchId is managed separately by useBranchFilter)
  const statusParams = searchParams.getAll('status')
  const filters: PartFiltersState = {
    status: statusParams.length > 0 ? (statusParams as PartStatus[]) : undefined,
    brand: searchParams.get('brand') || undefined,
    partType: searchParams.get('partType') || undefined,
    partClassification: (searchParams.get('partClassification') as PartClassification) || undefined,
    stockStatus: (searchParams.get('stockStatus') as PartFiltersState['stockStatus']) || undefined,
  }

  const { data, isLoading } = useParts({
    page,
    limit,
    search: debouncedSearch || undefined,
    branchId: branchFilterId,
    ...filters,
  })
  const deleteMutation = useDeletePart()

  const parts = data?.data || []
  const pagination = data?.pagination

  function handlePageChange(newPage: number): void {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('page', newPage.toString())
      return newParams
    })
  }

  function handleFilterChange(newFilters: PartFiltersState): void {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      // Clear existing filter params (branchId is managed by useBranchFilter)
      newParams.delete('status')
      newParams.delete('brand')
      newParams.delete('partType')
      newParams.delete('partClassification')
      newParams.delete('stockStatus')
      newParams.set('page', '1')

      // Set new filters
      if (newFilters.status?.length) {
        newFilters.status.forEach((s) => newParams.append('status', s))
      }
      if (newFilters.brand) newParams.set('brand', newFilters.brand)
      if (newFilters.partType) newParams.set('partType', newFilters.partType)
      if (newFilters.partClassification) newParams.set('partClassification', newFilters.partClassification)
      if (newFilters.stockStatus) newParams.set('stockStatus', newFilters.stockStatus)

      return newParams
    })
  }

  function handleViewChange(newView: ViewMode): void {
    setViewMode(newView)
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('view', newView)
      return newParams
    })
  }

  async function handleDelete(part: Part): Promise<void> {
    if (!confirm(`Are you sure you want to delete "${part.partNumber}"?`)) return

    try {
      await deleteMutation.mutateAsync(part.id)
      toast.success('Part deleted')
    } catch {
      toast.error('Failed to delete part')
    }
  }

  // Prefetch adjacent pages for smoother pagination
  function handlePrefetchPage(targetPage: number): void {
    if (targetPage < 1 || (pagination && targetPage > pagination.totalPages)) return
    prefetchParts(queryClient, {
      page: targetPage,
      limit,
      search: debouncedSearch || undefined,
      branchId: branchFilterId,
      ...filters,
    })
  }

  return (
    <PageContainer>
      <PageTitle
        title="Catalog"
        description="Networking & fibre-optics inventory"
        actions={
          <Button onClick={() => setCreateDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Part
          </Button>
        }
      />

      {/* Search and View Toggle */}
      <div className="flex gap-2 mb-4">
        <SearchInput
          placeholder="Search part#, name, brand..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          containerClassName="flex-1 max-w-sm"
        />
        <ViewToggle value={viewMode} onChange={handleViewChange} />
      </div>

      {/* Filters */}
      <div className="mb-6">
        <PartFilters filters={filters} onChange={handleFilterChange} />
      </div>

      {/* Content */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {isLoading ? (
            // Grid skeleton loading
            Array.from({ length: limit }).map((_, i) => (
              <div key={i} className="rounded-lg border bg-card overflow-hidden">
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-10 w-10 rounded" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-5 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  </div>
                  <div className="flex justify-between pt-2">
                    <Skeleton className="h-6 w-20" />
                    <Skeleton className="h-6 w-16" />
                  </div>
                </div>
              </div>
            ))
          ) : parts.length === 0 ? (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              No parts found. Add your first part to get started.
            </div>
          ) : (
            parts.map((part) => <PartCard key={part.id} part={part} />)
          )}
        </div>
      ) : isLoading ? (
        <TableSkeleton rows={limit} columns={7} showHeader={true} showActions={true} />
      ) : (
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Part</TableHead>
                <TableHead>Part #</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[50px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {parts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No parts found. Add your first part to get started.
                  </TableCell>
                </TableRow>
              ) : (
                parts.map((part) => <PartTableRow key={part.id} part={part} onDelete={handleDelete} />)
              )}
            </TableBody>
          </Table>

          {pagination && pagination.totalPages > 1 && (
            <div className="border-t px-4 py-3">
              <Pagination
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={handlePageChange}
                onPrefetchPage={handlePrefetchPage}
              />
            </div>
          )}
        </div>
      )}

      {/* Grid Pagination */}
      {viewMode === 'grid' && pagination && pagination.totalPages > 1 && (
        <div className="mt-6">
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={handlePageChange}
            onPrefetchPage={handlePrefetchPage}
          />
        </div>
      )}

      <CreatePartDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} />
    </PageContainer>
  )
}

// Extracted table row component for cleaner code
interface PartTableRowProps {
  part: Part
  onDelete: (part: Part) => void
}

function PartTableRow({ part, onDelete }: PartTableRowProps): React.ReactElement {
  const isLowStock = part.quantityAvailable > 0 && part.quantityAvailable <= part.minStockLevel
  const isOutOfStock = part.quantityAvailable <= 0

  return (
    <TableRow>
      <TableCell>
        <Link to={`/parts/${part.id}`} className="flex items-center gap-3 hover:underline">
          <div className="h-10 w-10 bg-muted rounded flex items-center justify-center">
            <Package className="h-5 w-5 text-muted-foreground" />
          </div>
          <div>
            <div className="font-medium">{part.partName}</div>
            <div className="text-sm text-muted-foreground">{part.brand}</div>
          </div>
        </Link>
      </TableCell>
      <TableCell className="font-mono text-sm">{part.partNumber}</TableCell>
      <TableCell>{part.partType}</TableCell>
      <TableCell>{part.branch?.code || '—'}</TableCell>
      <TableCell>
        <span
          className={cn(
            'text-sm',
            isOutOfStock && 'text-destructive font-medium',
            isLowStock && 'text-amber-600 font-medium'
          )}
        >
          {part.quantityAvailable}
        </span>
      </TableCell>
      <TableCell>{formatCurrency(part.retailPrice, 'ZAR')}</TableCell>
      <TableCell>
        <PartStatusBadge partId={part.id} status={part.status} editable />
      </TableCell>
      <TableCell>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link to={`/parts/${part.id}`}>
                <Eye className="h-4 w-4 mr-2" />
                View
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to={`/parts/${part.id}/edit`}>
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onDelete(part)} className="text-destructive">
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}
