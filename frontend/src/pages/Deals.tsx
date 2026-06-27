import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useQueryClient } from '@tanstack/react-query'
import { PageContainer } from '@/components/layout'
import { useSearch } from '@/hooks/useSearch'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import { useKanbanDnd } from '@/hooks/useKanbanDnd'
import { toast } from 'sonner'
import { DndContext, DragOverlay, closestCenter } from '@dnd-kit/core'
import { Eye, EyeOff, Plus, Filter, ChevronDown, Loader2, Handshake, Settings2 } from 'lucide-react'
import { getApiErrorMessage } from '@/lib/api-errors'
import { DroppableStage } from '@/components/kanban'
import { CreateSecurityJobDialog } from '@/components/security-jobs'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { SearchInput } from '@/components/ui/search-input'
import { ViewToggle, type ViewMode } from '@/components/ui/view-toggle'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  usePipelines,
  useKanban,
  useDeals,
  useCreateDeal,
  useDeleteDeal,
  useMoveDealStage,
  useMarkDealOutcome,
  useContacts,
  useTeamMembers,
  useBranches,
  dashboardKeys,
} from '@/hooks/api'
import {
  SortableAutomotiveDealCard,
  AutomotiveDealCardContent,
  DealsTable,
  CreateDealDialog,
  type CreateDealFormData,
  type Deal,
  type KanbanColumn,
  formatCurrency,
} from '@/components/deals'
import { useAuthStore } from '@/store/auth'

function useDealsTitle(isSec: boolean) {
  useDocumentTitle(isSec ? 'Jobs' : 'Deals')
}

export default function Deals() {
  // ViewToggle uses 'grid' | 'list', map 'grid' to kanban view
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const { query: searchQuery, debouncedQuery: debouncedSearch, setQuery: setSearchQuery } = useSearch()
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>('')
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  // Branch filter with smart defaults:
  // - Corporate users default to "all branches"
  // - Branch users default to their primary branch
  const {
    branchId: selectedBranchId,
    selectValue: branchSelectValue,
    handleSelectChange: handleBranchSelectChange,
  } = useBranchFilter()
  const [deleteDealId, setDeleteDealId] = useState<string | null>(null)
  const [defaultStageId, setDefaultStageId] = useState<string>('')

  // Auth store for user's tenant settings
  const { getCurrentTenantSettings, updateTenantSettings } = useAuthStore()

  // Query client for cache invalidation
  const queryClient = useQueryClient()

  // API hooks
  const { data: pipelines, isLoading: pipelinesLoading, error: pipelinesError } = usePipelines()
  const { data: branchesData } = useBranches({ page: 1, limit: 100 })
  const {
    data: kanbanData,
    isLoading: kanbanLoading,
    error: kanbanError,
  } = useKanban(selectedPipelineId, {
    search: debouncedSearch || undefined,
    branchId: selectedBranchId,
  })
  const {
    data: dealsData,
    isLoading: dealsLoading,
    error: dealsError,
  } = useDeals({
    pipelineId: selectedPipelineId || undefined,
    search: debouncedSearch || undefined,
    branchId: selectedBranchId,
  })
  const { data: contactsData } = useContacts({ limit: 100 })
  const { data: teamMembersData } = useTeamMembers()
  const createDeal = useCreateDeal()
  const deleteDeal = useDeleteDeal()
  const moveDealStage = useMoveDealStage()
  const markDealOutcome = useMarkDealOutcome()

  // Set default pipeline from user settings or first available
  useEffect(() => {
    if (pipelines && pipelines.length > 0 && !selectedPipelineId) {
      const settings = getCurrentTenantSettings()
      // Use user's default pipeline if set and valid, otherwise use first pipeline
      const userDefaultId = settings.defaultPipelineId
      const validPipeline = userDefaultId && pipelines.find((p) => p.id === userDefaultId)
      setSelectedPipelineId(validPipeline ? userDefaultId : pipelines[0].id)
    }
  }, [pipelines, selectedPipelineId, getCurrentTenantSettings])

  // Hoist Security-pipeline detection so toast strings + page labels can
  // share it. The full memo lives lower; this is a stable read of the same
  // computed value.
  const isSecurityPipeline = useMemo(
    () => pipelines?.find((p) => p.id === selectedPipelineId)?.name === 'Security Operations',
    [pipelines, selectedPipelineId]
  )
  const entityLabel = isSecurityPipeline ? 'job' : 'deal'
  const entityLabelCap = isSecurityPipeline ? 'Job' : 'Deal'
  useDealsTitle(isSecurityPipeline)

  // Save user's default pipeline when they switch
  const handlePipelineChange = async (pipelineId: string) => {
    setSelectedPipelineId(pipelineId)
    try {
      await updateTenantSettings({ defaultPipelineId: pipelineId })
      // Invalidate dashboard cache so Pipeline Pulse reflects the new default
      queryClient.invalidateQueries({ queryKey: dashboardKeys.v2() })
    } catch {
      // Silently fail - the pipeline switch still works, just not persisted
    }
  }

  const handleCreateDeal = async (formData: CreateDealFormData) => {
    try {
      await createDeal.mutateAsync({
        name: formData.name,
        value: formData.value,
        stageId: formData.stageId,
        pipelineId: formData.pipelineId,
        companyId: formData.companyId || undefined,
        productId: formData.productId || undefined,
        // Convert date-only string to ISO datetime for API
        expectedCloseDate: formData.expectedCloseDate ? new Date(formData.expectedCloseDate).toISOString() : undefined,
        probability: formData.probability || undefined,
        notes: formData.notes || undefined,
        customFields: formData.customFields,
        // Multi-contact and multi-assignee support
        contacts: formData.contacts,
        assignees: formData.assignees,
      })
      toast.success(`${entityLabelCap} created successfully`)
      setIsCreateOpen(false)
      setDefaultStageId('')
    } catch (error) {
      toast.error(getApiErrorMessage(error, `Failed to create ${entityLabel}`))
    }
  }

  const handleDelete = async () => {
    if (!deleteDealId || !selectedPipelineId) return
    try {
      await deleteDeal.mutateAsync({ id: deleteDealId, pipelineId: selectedPipelineId })
      toast.success(`${entityLabelCap} deleted`)
      setDeleteDealId(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error, `Failed to delete ${entityLabel}`))
    }
  }

  const handleMoveStage = useCallback(
    async (dealId: string, stageId: string, order?: number) => {
      try {
        await moveDealStage.mutateAsync({
          id: dealId,
          stageId,
          pipelineId: selectedPipelineId,
          order,
        })
        toast.success(isSecurityPipeline ? 'Job advanced' : 'Deal moved to new stage')
      } catch (error) {
        // Surface the server's BadRequestError message (e.g. "Transition not
        // allowed: Security Operations pipeline does not permit Inquiry →
        // Confirmed") so the operator sees why a drag was rejected instead of
        // a generic failure. The useKanbanDnd hook invalidates kanban data on
        // a failed mutation, so the card returns to its source column on rerender.
        toast.error(getApiErrorMessage(error, `Failed to move ${entityLabel}`))
      }
    },
    [moveDealStage, selectedPipelineId, isSecurityPipeline, entityLabel]
  )

  const handleMarkOutcome = async (dealId: string, outcome: 'won' | 'lost') => {
    try {
      await markDealOutcome.mutateAsync({
        id: dealId,
        isWon: outcome === 'won',
        isLost: outcome === 'lost',
      })
      toast.success(outcome === 'won' ? 'Marked as completed' : 'Marked as cancelled')
    } catch (error) {
      toast.error(getApiErrorMessage(error, `Failed to update ${entityLabel}`))
    }
  }

  const handleMarkWon = (dealId: string) => handleMarkOutcome(dealId, 'won')
  const handleMarkLost = (dealId: string) => handleMarkOutcome(dealId, 'lost')

  // Server columns for Kanban
  const serverColumns = useMemo(() => kanbanData?.stages || [], [kanbanData?.stages])

  // isSecurityPipeline + entityLabel are hoisted earlier in the component so
  // toast strings can share them.

  // Auto-open the create dialog when navigated here with ?action=create. Used
  // by the Security Dashboard "Create Job" CTA to deep-link into the form
  // without duplicating dialog state across pages.
  const [searchParams, setSearchParams] = useSearchParams()
  useEffect(() => {
    if (searchParams.get('action') === 'create' && selectedPipelineId) {
      setIsCreateOpen(true)
      const next = new URLSearchParams(searchParams)
      next.delete('action')
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams, selectedPipelineId])

  // Hide terminal-loss stages (e.g. "Cancelled") by default — they're an
  // off-ramp, not a workflow step, and clutter the kanban for the common
  // "where is this job in the pipeline" question. State persists across
  // sessions so an operator auditing cancelled jobs doesn't have to re-toggle.
  const [showCancelled, setShowCancelled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try {
      return window.localStorage.getItem('kanban.showCancelled') === 'true'
    } catch {
      return false
    }
  })
  useEffect(() => {
    try {
      window.localStorage.setItem('kanban.showCancelled', String(showCancelled))
    } catch {
      // localStorage can throw in private-mode Safari — non-fatal.
    }
  }, [showCancelled])

  // Only render the toggle when the pipeline actually has a lost-terminal stage.
  const hasCancelledColumn = useMemo(() => serverColumns.some((s) => s.isLost), [serverColumns])
  const visibleServerColumns = useMemo(
    () => (showCancelled ? serverColumns : serverColumns.filter((s) => !s.isLost)),
    [serverColumns, showCancelled]
  )

  // Shared Kanban DnD hook
  const {
    sensors,
    activeItem: activeDragDeal,
    columns: kanbanStages,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
  } = useKanbanDnd<KanbanColumn, Deal>({
    serverColumns: visibleServerColumns,
    getColumnId: (col) => col.id,
    getColumnItems: (col) => col.deals,
    setColumnItems: (col, items, totalValue) => ({
      ...col,
      deals: items,
      dealsCount: items.length,
      totalValue,
    }),
    getItemId: (deal) => deal.id,
    getItemValue: (deal) => deal.value,
    onMoveItem: useCallback(
      async (dealId: string, stageId: string, index: number) => {
        await handleMoveStage(dealId, stageId, index)
      },
      [handleMoveStage]
    ),
  })

  const isLoading = pipelinesLoading || (selectedPipelineId && (kanbanLoading || dealsLoading))
  const deals = dealsData?.data || []
  const branches = branchesData?.data || []

  // Handle errors
  if (pipelinesError || kanbanError || dealsError) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Handshake className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-medium">Error loading deals</h3>
        <p className="text-muted-foreground mb-4">
          {(pipelinesError as Error)?.message ||
            (kanbanError as Error)?.message ||
            (dealsError as Error)?.message ||
            'Please try again later'}
        </p>
      </div>
    )
  }

  if (!pipelinesLoading && (!pipelines || pipelines.length === 0)) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Handshake className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-medium">No pipelines found</h3>
        <p className="text-muted-foreground mb-4">Create a pipeline first to start managing deals</p>
        <Button asChild>
          <Link to="/settings/pipelines">Create Pipeline</Link>
        </Button>
      </div>
    )
  }

  return (
    <PageContainer variant="full" className="flex flex-col px-4 py-4 sm:px-6">
      <PageTitle
        title={isSecurityPipeline ? 'Jobs' : 'Deals'}
        description={isSecurityPipeline ? 'Operations workflow' : 'Manage your sales pipeline'}
        actions={
          <>
            <SearchInput
              placeholder={isSecurityPipeline ? 'Search jobs…' : 'Search deals…'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              containerClassName="w-48"
            />
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              {isSecurityPipeline ? 'Create job' : 'Add Deal'}
            </Button>
          </>
        }
      />

      {/* Toolbar: Pipeline + Branch + Filter (left) | Manage + ViewToggle (right) */}
      <div className="flex items-center justify-between mt-4">
        <div className="flex gap-2">
          <Select value={selectedPipelineId} onValueChange={handlePipelineChange}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Select pipeline" />
            </SelectTrigger>
            <SelectContent>
              {pipelines?.map((pipeline) => (
                <SelectItem key={pipeline.id} value={pipeline.id}>
                  {pipeline.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Branch Filter - only show if there are multiple branches */}
          {/* Defaults to user's primary branch for non-corporate users */}
          {branches.length > 1 && (
            <Select value={branchSelectValue} onValueChange={handleBranchSelectChange}>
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

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Filter className="h-3.5 w-3.5" />
                Filter
                <ChevronDown className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuItem>All Deals</DropdownMenuItem>
              <DropdownMenuItem>My Deals</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem>Open Deals</DropdownMenuItem>
              <DropdownMenuItem>Won Deals</DropdownMenuItem>
              <DropdownMenuItem>Lost Deals</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex gap-2">
          {viewMode === 'grid' && hasCancelledColumn && (
            <Button
              variant="outline"
              onClick={() => setShowCancelled((v) => !v)}
              aria-pressed={showCancelled}
              title={showCancelled ? 'Hide the Cancelled column' : 'Show the Cancelled column'}
            >
              {showCancelled ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showCancelled ? 'Hide cancelled' : 'Show cancelled'}
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link to="/pipelines">
              <Settings2 className="h-3.5 w-3.5" />
              Manage
            </Link>
          </Button>
          <ViewToggle value={viewMode} onChange={setViewMode} ariaLabel="Toggle between Kanban and list view" />
        </div>
      </div>

      {/* Loading State - Kanban Skeleton */}
      {isLoading && viewMode === 'grid' && (
        <div className="flex flex-1 gap-4 overflow-x-auto mt-4 -mx-4 px-4 sm:-mx-6 sm:px-6">
          {[1, 2, 3, 4, 5].map((col) => (
            <div key={col} className="min-w-[280px] flex-1 max-w-[350px] shrink-0 space-y-2">
              <div className="flex items-center gap-2 px-1 pb-2">
                <Skeleton className="h-1.5 w-1.5 rounded-full" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-4 w-6" />
              </div>
              <div className="space-y-2 p-2">
                {[1, 2, 3].map((card) => (
                  <div key={card} className="rounded-lg border bg-card p-3 space-y-2">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                    <div className="flex justify-between pt-2">
                      <Skeleton className="h-6 w-20" />
                      <Skeleton className="h-6 w-16" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Loading State - List Skeleton */}
      {isLoading && viewMode === 'list' && (
        <div className="rounded-lg border mt-4 flex-1">
          <div className="border-b px-4 py-3 flex gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-4 w-24" />
            ))}
          </div>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((row) => (
            <div key={row} className="border-b px-4 py-3 flex gap-4 items-center">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-8 w-8 ml-auto" />
            </div>
          ))}
        </div>
      )}

      {/* Kanban Board */}
      {!isLoading && viewMode === 'grid' && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="flex flex-1 gap-4 overflow-x-auto mt-4 -mx-4 px-4 sm:-mx-6 sm:px-6">
            {kanbanStages.map((stage) => (
              <div key={stage.id} className="flex min-w-[280px] flex-1 max-w-[350px] shrink-0 flex-col pb-4">
                {/* Stage header: dot + name + count | value */}
                <div className="flex items-center gap-1.5 px-1 pb-2">
                  <div className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: stage.color }} />
                  <span className="text-xs font-medium text-foreground">{stage.name}</span>
                  <span className="text-xs text-muted-foreground">{stage.deals.length}</span>
                  <span className="text-xs text-muted-foreground/50">|</span>
                  <span className="text-xs text-muted-foreground">{formatCurrency(stage.totalValue)}</span>
                </div>

                <DroppableStage stageId={stage.id} itemIds={stage.deals.map((d) => d.id)}>
                  {stage.deals.map((deal) => (
                    <SortableAutomotiveDealCard
                      key={deal.id}
                      deal={deal}
                      stages={kanbanStages}
                      onDelete={setDeleteDealId}
                      onMove={handleMoveStage}
                      onMarkWon={handleMarkWon}
                      onMarkLost={handleMarkLost}
                    />
                  ))}
                  {stage.deals.length === 0 && (
                    <div className="rounded-lg border-2 border-dashed border-muted-foreground/20 p-4 text-center text-xs text-muted-foreground">
                      No deals in this stage
                    </div>
                  )}
                </DroppableStage>
              </div>
            ))}
          </div>
          <DragOverlay dropAnimation={{ duration: 200, easing: 'ease' }}>
            {activeDragDeal && (
              <AutomotiveDealCardContent
                deal={activeDragDeal}
                stages={kanbanStages}
                onDelete={() => {}}
                onMove={() => {}}
                onMarkWon={() => {}}
                onMarkLost={() => {}}
              />
            )}
          </DragOverlay>
        </DndContext>
      )}

      {/* List View */}
      {!isLoading && viewMode === 'list' && (
        <div className="mt-4 flex-1">
          <DealsTable deals={deals} onDelete={setDeleteDealId} onMarkWon={handleMarkWon} onMarkLost={handleMarkLost} />
        </div>
      )}

      {/* Create dialog — Security Operations gets the multi-step job form;
          every other pipeline gets the legacy generic dialog. */}
      {isSecurityPipeline ? (
        <CreateSecurityJobDialog
          open={isCreateOpen}
          onOpenChange={(open) => {
            setIsCreateOpen(open)
            if (!open) setDefaultStageId('')
          }}
        />
      ) : (
        <CreateDealDialog
          open={isCreateOpen}
          onOpenChange={(open) => {
            setIsCreateOpen(open)
            if (!open) setDefaultStageId('')
          }}
          onSubmit={handleCreateDeal}
          isSubmitting={createDeal.isPending}
          pipelines={pipelines || []}
          contacts={contactsData?.data || []}
          teamMembers={teamMembersData?.members || []}
          defaultPipelineId={selectedPipelineId}
          defaultStageId={defaultStageId}
        />
      )}

      {/* Delete Confirmation */}
      <Dialog open={!!deleteDealId} onOpenChange={(open) => !open && setDeleteDealId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Deal</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete this deal? This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDealId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              {deleteDeal.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
