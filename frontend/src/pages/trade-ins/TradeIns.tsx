import { useState, useMemo, useCallback } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Plus, ArrowUpDown } from 'lucide-react'
import { DndContext, DragOverlay, closestCenter } from '@dnd-kit/core'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/search-input'
import { ViewModeToggle, type ViewMode } from '@/components/ui/view-mode-toggle'
import { UnderlineTabs } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Pagination } from '@/components/ui/pagination'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { Skeleton } from '@/components/ui/skeleton'
import { DroppableStage, KanbanColumnHeader, KanbanEmptyState, KanbanSkeleton } from '@/components/kanban'
import { useTradeIns, prefetchTradeIns, useUpdateTradeInStatus } from '@/hooks/api/useTradeIns'
import { useQueryClient } from '@tanstack/react-query'
import { useBranches } from '@/hooks/api/useBranches'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import { useKanbanDnd } from '@/hooks/useKanbanDnd'
import { TradeInStatusBadge } from '@/components/trade-ins/TradeInStatusBadge'
import { TradeInCard } from '@/components/trade-ins/TradeInCard'
import { SortableTradeInKanbanCard, TradeInKanbanCardContent } from '@/components/trade-ins/TradeInKanbanCard'
import { TradeInOverview } from '@/components/trade-ins/TradeInOverview'
import { formatCurrency } from '@/lib/currency'
import { useSearch } from '@/hooks/useSearch'
import { toast } from 'sonner'
import type { TradeIn, TradeInStatus } from '@/types/trade-in'

// Status configuration for Kanban columns
const TRADE_IN_STATUSES: { id: TradeInStatus; name: string; color: string }[] = [
  { id: 'PENDING', name: 'Pending', color: '#94a3b8' },
  { id: 'APPRAISED', name: 'Appraised', color: '#3b82f6' },
  { id: 'PENDING_APPROVAL', name: 'Pending Approval', color: '#f59e0b' },
  { id: 'APPROVED', name: 'Approved', color: '#22c55e' },
  { id: 'REJECTED', name: 'Rejected', color: '#ef4444' },
  { id: 'COMPLETED', name: 'Completed', color: '#10b981' },
  { id: 'CANCELLED', name: 'Cancelled', color: '#6b7280' },
]

// Valid MANUAL status transitions for Kanban drag-and-drop
// Note: PENDING and APPRAISED auto-progress via backend when requirements are met
// Manual drag is only allowed for statuses that require human decision
const VALID_TRANSITIONS: Record<TradeInStatus, TradeInStatus[]> = {
  PENDING: ['CANCELLED'], // Auto-progresses to PENDING_APPROVAL or APPROVED when ready
  APPRAISED: ['CANCELLED'], // Legacy status, kept for backwards compatibility
  PENDING_APPROVAL: ['APPROVED', 'REJECTED'], // Manager decision required
  APPROVED: ['COMPLETED', 'CANCELLED'], // Manual completion
  REJECTED: ['PENDING'], // Can resubmit for re-appraisal
  COMPLETED: [], // Terminal
  CANCELLED: [], // Terminal
}

// Check if a status transition is valid
function isValidTransition(from: TradeInStatus, to: TradeInStatus): boolean {
  if (from === to) return false
  return VALID_TRANSITIONS[from]?.includes(to) ?? false
}

// Kanban column type for local state
interface TradeInKanbanColumn {
  id: TradeInStatus
  name: string
  color: string
  tradeIns: TradeIn[]
  totalValue: number
}

export default function TradeIns() {
  const [searchParams, setSearchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const {
    query: searchQuery,
    debouncedQuery: debouncedSearch,
    setQuery: setSearchQuery,
  } = useSearch({ syncToUrl: true })

  // Default to kanban view, check URL param
  const urlView = searchParams.get('view')
  const [viewMode, setViewMode] = useState<ViewMode>(
    urlView === 'list' ? 'list' : urlView === 'grid' ? 'grid' : 'kanban'
  )

  // Main tab: overview (default), appraisal, or post-sale
  const urlTab = searchParams.get('tab')
  const [activeTab, setActiveTab] = useState<'overview' | 'appraisal' | 'post-sale'>(
    urlTab === 'appraisal' ? 'appraisal' : urlTab === 'post-sale' ? 'post-sale' : 'overview'
  )

  const handleTabChange = (value: string) => {
    const newTab = value as 'overview' | 'appraisal' | 'post-sale'
    setActiveTab(newTab)
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('tab', newTab)
      return newParams
    })
  }

  // Mutation for updating status on drag
  const updateStatus = useUpdateTradeInStatus()

  // Branch filter with smart defaults (synced to URL):
  // - Corporate users default to "all branches"
  // - Branch users default to their primary branch
  const {
    branchId,
    selectValue: branchSelectValue,
    handleSelectChange: handleBranchChange,
  } = useBranchFilter({ syncToUrl: true })

  // URL-based filter state (branchId managed by useBranchFilter)
  const page = Number(searchParams.get('page')) || 1
  const status = searchParams.get('status') as TradeInStatus | undefined

  // For Kanban view, we need to fetch all trade-ins without status filter and with higher limit
  // Note: Backend caps at 100, may need to increase in future for large datasets
  const isKanbanView = viewMode === 'kanban'
  const { data: tradeInsData, isLoading } = useTradeIns({
    page: isKanbanView ? 1 : page,
    limit: isKanbanView ? 100 : undefined,
    search: debouncedSearch || undefined,
    branchId,
    status: isKanbanView ? undefined : status,
  })
  const { data: branchesData } = useBranches({ limit: 100 })

  // Memoize to prevent dependency changes on every render
  const tradeIns = useMemo(() => tradeInsData?.data || [], [tradeInsData?.data])
  const pagination = tradeInsData?.pagination
  const branches = branchesData?.data || []

  // Build kanban columns from server data
  const serverColumns = useMemo((): TradeInKanbanColumn[] => {
    return TRADE_IN_STATUSES.map((statusConfig) => {
      const statusTradeIns = tradeIns.filter((t) => t.status === statusConfig.id)
      const totalValue = statusTradeIns.reduce((sum, t) => sum + (t.offeredValue ?? 0), 0)
      return {
        id: statusConfig.id,
        name: statusConfig.name,
        color: statusConfig.color,
        tradeIns: statusTradeIns,
        totalValue,
      }
    })
  }, [tradeIns])

  // Shared Kanban DnD hook
  const {
    sensors,
    activeItem: activeTradeIn,
    columns: kanbanColumns,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
  } = useKanbanDnd<TradeInKanbanColumn, TradeIn>({
    serverColumns,
    getColumnId: (col) => col.id,
    getColumnItems: (col) => col.tradeIns,
    setColumnItems: (col, items, totalValue) => ({
      ...col,
      tradeIns: items,
      totalValue,
    }),
    getItemId: (tradeIn) => tradeIn.id,
    getItemValue: (tradeIn) => tradeIn.offeredValue ?? 0,
    validateMove: useCallback((fromId: string, toId: string) => {
      return isValidTransition(fromId as TradeInStatus, toId as TradeInStatus)
    }, []),
    onInvalidMove: useCallback((fromId: string, toId: string) => {
      const fromName = TRADE_IN_STATUSES.find((s) => s.id === fromId)?.name
      const toName = TRADE_IN_STATUSES.find((s) => s.id === toId)?.name
      toast.error(`Cannot move from "${fromName}" to "${toName}"`)
    }, []),
    onMoveItem: useCallback(
      async (tradeInId: string, newStatus: string, _index: number) => {
        try {
          await updateStatus.mutateAsync({ id: tradeInId, status: newStatus as TradeInStatus })
          toast.success(`Trade-in moved to ${TRADE_IN_STATUSES.find((s) => s.id === newStatus)?.name}`)
        } catch {
          toast.error('Failed to update status')
        }
      },
      [updateStatus]
    ),
  })

  const updateFilter = (key: string, value: string | undefined) => {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      if (value) {
        newParams.set(key, value)
      } else {
        newParams.delete(key)
      }
      newParams.set('page', '1') // Reset to first page on filter change
      return newParams
    })
  }

  const handlePageChange = (newPage: number) => {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('page', newPage.toString())
      return newParams
    })
  }

  const handleViewChange = (newView: ViewMode) => {
    setViewMode(newView)
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('view', newView)
      // Clear status filter when switching to kanban (shows all statuses)
      if (newView === 'kanban') {
        newParams.delete('status')
      }
      return newParams
    })
  }

  // Prefetch adjacent pages for smoother pagination
  const handlePrefetchPage = (targetPage: number) => {
    if (targetPage < 1 || (pagination && targetPage > pagination.totalPages)) return
    prefetchTradeIns(queryClient, {
      page: targetPage,
      search: debouncedSearch || undefined,
      branchId,
      status,
    })
  }

  return (
    <PageContainer>
      <PageTitle
        title="Trade-Ins"
        description="Manage trade-in appraisals and conversions"
        actions={
          <>
            <SearchInput
              placeholder="Search by make, model, VIN..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              containerClassName="w-48"
            />
            <Button asChild>
              <Link to="/trade-ins/new">
                <Plus className="h-3.5 w-3.5" />
                New Trade-In
              </Link>
            </Button>
          </>
        }
      />

      {/* Main Tabs */}
      <div className="mt-4">
        <UnderlineTabs
          tabs={[
            { value: 'overview', label: 'Overview' },
            { value: 'appraisal', label: 'Appraisal' },
            { value: 'post-sale', label: 'Post-Sale' },
          ]}
          value={activeTab}
          onValueChange={handleTabChange}
        />
      </div>

      {/* Toolbar: Filters (left) | ViewToggle (right) - Only show for appraisal tab */}
      {activeTab === 'appraisal' && (
        <div className="flex items-center justify-between mt-4 mb-4">
          <div className="flex gap-2">
            {/* Branch filter with smart defaults */}
            {branches.length > 1 && (
              <Select value={branchSelectValue} onValueChange={handleBranchChange}>
                <SelectTrigger className="w-40">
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
            )}

            {/* Status filter - only show in grid/list view */}
            {!isKanbanView && (
              <Select
                value={status || 'all'}
                onValueChange={(v) => updateFilter('status', v === 'all' ? undefined : v)}
              >
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="PENDING">Pending</SelectItem>
                  <SelectItem value="APPRAISED">Appraised</SelectItem>
                  <SelectItem value="PENDING_APPROVAL">Pending Approval</SelectItem>
                  <SelectItem value="APPROVED">Approved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="flex gap-2">
            <ViewModeToggle value={viewMode} onChange={handleViewChange} />
          </div>
        </div>
      )}

      {/* Overview Tab: Branch filter only */}
      {activeTab === 'overview' && branches.length > 1 && (
        <div className="flex items-center mt-4 mb-4">
          <Select value={branchSelectValue} onValueChange={handleBranchChange}>
            <SelectTrigger className="w-40">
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
      )}

      {/* Content */}
      {activeTab === 'overview' ? (
        /* Overview Tab */
        <TradeInOverview branchId={branchId} />
      ) : activeTab === 'post-sale' ? (
        /* Post-Sale Placeholder */
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="rounded-full bg-muted p-4 mb-4">
            <ArrowUpDown className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-medium mb-2">Post-Sale Processing</h3>
          <p className="text-muted-foreground max-w-md">
            Track trade-ins through title processing, reconditioning, and inventory conversion. Coming soon.
          </p>
        </div>
      ) : viewMode === 'kanban' ? (
        /* Kanban View */
        isLoading ? (
          <KanbanSkeleton columnCount={7} cardsPerColumn={3} />
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
          >
            <div className="flex gap-4 h-[calc(100vh-14rem)] pb-4 overflow-x-auto">
              {kanbanColumns.map((column) => (
                <div key={column.id} className="flex flex-col w-72 shrink-0">
                  <KanbanColumnHeader
                    name={column.name}
                    color={column.color}
                    count={column.tradeIns.length}
                    totalValue={column.totalValue > 0 ? formatCurrency(column.totalValue) : undefined}
                  />
                  <DroppableStage stageId={column.id} itemIds={column.tradeIns.map((t) => t.id)}>
                    {column.tradeIns.length === 0 ? (
                      <KanbanEmptyState message="No trade-ins in this stage" />
                    ) : (
                      column.tradeIns.map((tradeIn) => <SortableTradeInKanbanCard key={tradeIn.id} tradeIn={tradeIn} />)
                    )}
                  </DroppableStage>
                </div>
              ))}
            </div>

            {/* Drag overlay with animation */}
            <DragOverlay dropAnimation={{ duration: 200, easing: 'ease' }}>
              {activeTradeIn && <TradeInKanbanCardContent tradeIn={activeTradeIn} isDragging={false} />}
            </DragOverlay>
          </DndContext>
        )
      ) : viewMode === 'grid' ? (
        /* Grid View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {isLoading ? (
            // Grid skeleton loading
            Array.from({ length: 8 }).map((_, i) => (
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
          ) : tradeIns.length === 0 ? (
            <div className="col-span-full text-center py-12 text-muted-foreground">No trade-ins found</div>
          ) : (
            tradeIns.map((tradeIn) => <TradeInCard key={tradeIn.id} tradeIn={tradeIn} />)
          )}
        </div>
      ) : isLoading ? (
        /* Table Loading State */
        <TableSkeleton rows={10} columns={6} showHeader={true} />
      ) : (
        /* Table View */
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vehicle</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Offered Value</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tradeIns.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No trade-ins found
                  </TableCell>
                </TableRow>
              ) : (
                tradeIns.map((tradeIn) => {
                  const primaryContact = tradeIn.contacts?.find((c) => c.isPrimary)
                  return (
                    <TableRow key={tradeIn.id}>
                      <TableCell>
                        <Link to={`/trade-ins/${tradeIn.id}`} className="flex items-center gap-2 hover:underline">
                          <ArrowUpDown className="h-4 w-4 text-muted-foreground rotate-90" />
                          <div>
                            <div className="font-medium">
                              {tradeIn.year} {tradeIn.make} {tradeIn.model}
                            </div>
                            {tradeIn.vin && <div className="text-xs text-muted-foreground">{tradeIn.vin}</div>}
                          </div>
                        </Link>
                      </TableCell>
                      <TableCell>
                        {primaryContact ? (
                          <div>
                            {primaryContact.contact.firstName} {primaryContact.contact.lastName}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>{tradeIn.branch.name}</TableCell>
                      <TableCell>
                        {tradeIn.offeredValue ? formatCurrency(tradeIn.offeredValue, tradeIn.currency) : '—'}
                      </TableCell>
                      <TableCell>
                        <TradeInStatusBadge tradeInId={tradeIn.id} status={tradeIn.status} editable />
                      </TableCell>
                      <TableCell>{new Date(tradeIn.createdAt).toLocaleDateString()}</TableCell>
                    </TableRow>
                  )
                })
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
    </PageContainer>
  )
}
