import { useState, useEffect, useMemo } from 'react'
import { Link, useParams, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Car,
  CheckSquare,
  Edit,
  FileText,
  Loader2,
  Mail,
  MessageSquare,
  MoreHorizontal,
  PhoneCall,
  Trash2,
  Video,
} from 'lucide-react'
import { toast } from 'sonner'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/utils/cn'
import { formatCurrency } from '@/utils/format'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { AnimatedTabs } from '@/components/ui/tabs'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FloatingActionButton, type FABAction } from '@/components/ui/floating-action-button'
import {
  useDeal,
  useDeleteDeal,
  useMarkDealOutcome,
  usePipeline,
  useActivities,
  useUpdateDeal,
  useContacts,
  useTeamMembers,
} from '@/hooks/api'
import { useDealFinanceApplications } from '@/hooks/api/useFinanceApplications'
import { EditDealDialog, type EditDealFormData } from '@/components/deals'
import {
  DealProfilePanel,
  OverviewTab,
  SecurityJobOverview,
  FinanceApplicationsTab,
  TradeInsTab,
  TimelineActivityTab,
  QuotesInvoicesTab,
} from '@/components/deal-detail'
import { AssignmentsSection } from '@/components/security-assignments/AssignmentsSection'
import { useRecentlyVisited } from '@/hooks/useRecentlyVisited'
import type { Activity } from '@/types/api'

// Tab configuration for deal detail page. The Assignments tab is appended
// conditionally below when the deal's pipeline is "Security Operations".
const BASE_TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'finance', label: 'Finance' },
  { value: 'trade-ins', label: 'Trade-Ins' },
  { value: 'timeline', label: 'Timeline & Activity' },
  { value: 'quotes', label: 'Quotes & Invoices' },
]

const SECURITY_PIPELINE_NAME = 'Security Operations'

export default function DealDetail(): React.ReactElement {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)

  // Get active tab from URL or default to overview
  const activeTab = searchParams.get('tab') || 'overview'
  const setActiveTab = (tab: string) => {
    setSearchParams({ tab })
  }

  const { data: deal, isLoading: dealLoading, error: dealError } = useDeal(id || '')
  useDocumentTitle(deal?.name ?? 'Job')
  const { data: pipeline, isLoading: pipelineLoading } = usePipeline(deal?.pipelineId || '')
  const { data: activitiesData } = useActivities({ dealId: id, limit: 20 })
  const { data: contactsData } = useContacts({ limit: 100 })
  const { data: teamMembersData } = useTeamMembers()
  const { data: financeApplications } = useDealFinanceApplications(id || '')

  const deleteDealMutation = useDeleteDeal()
  const updateDealMutation = useUpdateDeal()
  const markOutcomeMutation = useMarkDealOutcome()

  const { addItem: addRecentlyVisited } = useRecentlyVisited()

  // Memoize to prevent dependency changes on every render
  const activities = useMemo(() => activitiesData?.data || [], [activitiesData?.data])
  const stages = useMemo(() => pipeline?.stages || [], [pipeline?.stages])

  // Show the Assignments tab only on Security Operations pipeline deals.
  // NSA security workflow lives there exclusively; other pipelines don't need it.
  const isSecurityPipeline = pipeline?.pipeline?.name === SECURITY_PIPELINE_NAME
  const TABS = useMemo(() => {
    if (!isSecurityPipeline) return BASE_TABS
    // Security deals have no Finance + Trade-In context — drop those tabs
    // entirely. Insert Assignments after Overview as the operator's primary
    // tab on a security job.
    const filtered = BASE_TABS.filter((t) => t.value !== 'finance' && t.value !== 'trade-ins')
    return [filtered[0], { value: 'assignments', label: 'Assignments' }, ...filtered.slice(1)]
  }, [isSecurityPipeline])

  useEffect(() => {
    if (!deal) return

    let subtitle: string | undefined
    if (deal.company?.name) {
      subtitle = deal.company.name
    } else if (deal.contact) {
      subtitle = `${deal.contact.firstName} ${deal.contact.lastName}`
    }

    addRecentlyVisited({
      id: deal.id,
      type: 'deal',
      title: deal.name,
      subtitle,
      href: `/deals/${deal.id}`,
    })
  }, [deal, addRecentlyVisited])

  // Get next pending task
  const nextTask = useMemo(() => {
    return activities.find((a: Activity) => a.type === 'task' && !a.completedAt)
  }, [activities])

  // Phase 8.6 — labels pick a noun based on the deal's pipeline. The data
  // model is still Deal; UI just calls it "Job" for security operators.
  const entityLabel = isSecurityPipeline ? 'job' : 'deal'
  const entityLabelCap = isSecurityPipeline ? 'Job' : 'Deal'

  async function handleDeleteDeal(): Promise<void> {
    if (!id || !deal?.pipelineId) return
    try {
      await deleteDealMutation.mutateAsync({ id, pipelineId: deal.pipelineId, productId: deal.productId })
      toast.success(`${entityLabelCap} deleted successfully`)
      navigate('/deals')
    } catch {
      toast.error(`Failed to delete ${entityLabel}`)
    }
  }

  async function handleMarkWon(): Promise<void> {
    if (!id) return
    try {
      await markOutcomeMutation.mutateAsync({ id, isWon: true })
      toast.success('Marked as completed')
    } catch {
      toast.error(`Failed to update ${entityLabel}`)
    }
  }

  async function handleMarkLost(): Promise<void> {
    if (!id) return
    try {
      await markOutcomeMutation.mutateAsync({ id, isLost: true })
      toast.success('Marked as cancelled')
    } catch {
      toast.error(`Failed to update ${entityLabel}`)
    }
  }

  async function handleUpdateDeal(data: EditDealFormData): Promise<void> {
    if (!id) return
    try {
      await updateDealMutation.mutateAsync({
        id,
        data: {
          name: data.name,
          value: data.value,
          stageId: data.stageId,
          companyId: data.companyId || undefined,
          expectedCloseDate: data.expectedCloseDate ? new Date(data.expectedCloseDate).toISOString() : undefined,
          probability: data.probability || undefined,
          notes: data.notes || undefined,
          customFields: data.customFields,
          pipelineFields: data.pipelineFields,
          contacts: data.contacts,
          assignees: data.assignees,
        },
      })
      toast.success(`${entityLabelCap} updated successfully`)
      setEditDialogOpen(false)
    } catch {
      toast.error(`Failed to update ${entityLabel}`)
    }
  }

  const currentStageIndex = useMemo(() => {
    if (!deal || !stages.length) return -1
    return stages.findIndex((s) => s.id === deal.stageId)
  }, [deal, stages])

  // Helper to determine stage progress indicator styling
  function getStageProgressClass(
    isActive: boolean,
    isCompleted: boolean,
    isWonStage: boolean,
    isLostStage: boolean,
    dealIsWon: boolean | null | undefined,
    dealIsLost: boolean | null | undefined
  ): string {
    if (isActive) return 'bg-primary text-primary-foreground'
    if (isCompleted) return 'bg-green-500 text-white'
    if (isWonStage && dealIsWon) return 'bg-green-500 text-white'
    if (isLostStage && dealIsLost) return 'bg-red-500 text-white'
    return 'bg-muted text-muted-foreground'
  }

  // FAB Actions
  const fabActions: FABAction[] = [
    {
      icon: MessageSquare,
      label: 'Add Note',
      onClick: () => {
        setActiveTab('timeline')
        // Could trigger note creation in timeline tab
      },
    },
    {
      icon: CheckSquare,
      label: 'Create Task',
      onClick: () => {
        setActiveTab('timeline')
      },
    },
    {
      icon: PhoneCall,
      label: 'Log Call',
      onClick: () => {
        setActiveTab('timeline')
      },
    },
    {
      icon: Mail,
      label: 'Log Email',
      onClick: () => {
        setActiveTab('timeline')
      },
    },
    {
      icon: Video,
      label: 'Schedule Meeting',
      onClick: () => {
        setActiveTab('timeline')
      },
    },
    {
      icon: FileText,
      label: 'Create Quote',
      onClick: () => {
        navigate(`/billing/quotes/new?dealId=${id}`)
      },
    },
  ]

  if (dealLoading || pipelineLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (dealError || !deal) {
    return (
      <div className="flex flex-col items-center justify-center h-96 text-center">
        <AlertCircle className="h-8 w-8 text-destructive mb-3" />
        <h3 className="text-sm font-medium">Deal not found</h3>
        <p className="text-xs text-muted-foreground mt-1">The deal you're looking for doesn't exist.</p>
        <Button variant="outline" size="sm" className="mt-3" asChild>
          <Link to="/deals">Back to Deals</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" asChild className="h-7 w-7 shrink-0">
            <Link to="/deals">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold truncate">{deal.name}</h1>
              {deal.stage && (
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 shrink-0"
                  style={{
                    borderColor: deal.stage.color || undefined,
                    color: deal.stage.color || undefined,
                  }}
                >
                  {deal.stage.name}
                </Badge>
              )}
              {deal.isWon && <Badge className="bg-green-600 text-[10px] px-1.5 py-0">Completed</Badge>}
              {deal.isLost && (
                <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                  Cancelled
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
              <span className="font-medium text-primary">{formatCurrency(deal.value)}</span>
              {deal.contact && (
                <>
                  <span>·</span>
                  <Link to={`/contacts/${deal.contactId}`} className="hover:text-primary">
                    {deal.contact.firstName} {deal.contact.lastName}
                  </Link>
                </>
              )}
              {deal.vehicle && (
                <>
                  <span>·</span>
                  <Link to={`/vehicles/${deal.vehicleId}`} className="hover:text-primary flex items-center gap-1">
                    <Car className="h-3 w-3" />
                    {deal.vehicle.year} {deal.vehicle.make} {deal.vehicle.model}
                  </Link>
                </>
              )}
              {/* R.12 commercial chain — link back to the source invoice */}
              {deal.sourceInvoice && (
                <>
                  <span>·</span>
                  <Link
                    to={`/billing/invoices/${deal.sourceInvoice.id}`}
                    className="flex items-center gap-1 hover:text-primary"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    From invoice {deal.sourceInvoice.invoiceNumber}
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/billing/quotes/new?dealId=${deal.id}`}>
              <FileText className="h-3.5 w-3.5 mr-1.5" />
              Quote
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={() => setEditDialogOpen(true)}>
            <Edit className="h-3.5 w-3.5 mr-1.5" />
            Edit
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-7 w-7">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleMarkWon} disabled={deal.isWon === true}>
                Mark as Completed
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleMarkLost} disabled={deal.isLost === true}>
                Mark as Cancelled
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => setDeleteConfirmOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5 mr-2" />
                Delete Deal
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Won/Lost Status Banner */}
      {(deal.isWon || deal.isLost) && (
        <div
          className={cn(
            'px-4 py-2 shrink-0',
            deal.isWon
              ? 'bg-green-50 border-b border-green-200 dark:bg-green-900/20 dark:border-green-800'
              : 'bg-red-50 border-b border-red-200 dark:bg-red-900/20 dark:border-red-800'
          )}
        >
          <p
            className={cn(
              'text-xs font-medium',
              deal.isWon ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'
            )}
          >
            {deal.isWon ? 'Completed' : 'Cancelled'}
            {deal.isLost && deal.lostReason && <span className="font-normal ml-2">Reason: {deal.lostReason}</span>}
          </p>
        </div>
      )}

      {/* Stage Progress */}
      {stages.length > 0 && (
        <div className="px-4 py-2 border-b shrink-0">
          <div className="flex items-center justify-between overflow-x-auto">
            {stages.map((stage, index) => {
              const isActive = index === currentStageIndex
              const isCompleted = index < currentStageIndex
              const isWonStage = stage.isWon
              const isLostStage = stage.isLost

              return (
                <div key={stage.id} className="flex items-center">
                  <div className="flex flex-col items-center">
                    <div
                      className={cn(
                        'flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-medium',
                        getStageProgressClass(isActive, isCompleted, isWonStage, isLostStage, deal.isWon, deal.isLost)
                      )}
                    >
                      {isCompleted ? '✓' : index + 1}
                    </div>
                    <span
                      className={cn(
                        'mt-1 text-[9px] whitespace-nowrap',
                        isActive ? 'font-medium text-primary' : 'text-muted-foreground'
                      )}
                    >
                      {stage.name}
                    </span>
                  </div>
                  {index < stages.length - 1 && (
                    <div className={cn('mx-1 h-0.5 w-6 sm:w-12', isCompleted ? 'bg-green-500' : 'bg-muted')} />
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Main Content: Two Column Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: Profile Panel */}
        <div className="hidden lg:block w-80 border-r overflow-y-auto shrink-0">
          <DealProfilePanel
            deal={deal}
            financeApplications={financeApplications}
            nextTask={nextTask}
            onEdit={() => setEditDialogOpen(true)}
            // Explicit isAutomotive=false for Security Operations deals so the
            // sidebar's Vehicle / Finance Status / Trade-In sections never
            // render. They'd be no-ops at runtime anyway (no data), but the
            // explicit pass guarantees no automotive section header ever
            // shows on an NSA job.
            isAutomotive={!isSecurityPipeline}
            className="p-4"
          />
        </div>

        {/* Right Main Area: Tabs */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Tab Navigation */}
          <div className="px-4 pt-2 border-b shrink-0">
            <AnimatedTabs tabs={TABS} value={activeTab} onValueChange={setActiveTab} />
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto">
            {activeTab === 'overview' &&
              (isSecurityPipeline ? <SecurityJobOverview deal={deal} /> : <OverviewTab deal={deal} />)}

            {activeTab === 'assignments' && isSecurityPipeline && (
              <div className="p-4">
                <AssignmentsSection
                  dealId={deal.id}
                  defaultStartAt={deal.expectedCloseDate ? new Date(deal.expectedCloseDate) : undefined}
                />
              </div>
            )}

            {activeTab === 'finance' && (
              <FinanceApplicationsTab
                dealId={deal.id}
                dealValue={deal.value}
                isWon={deal.isWon || undefined}
                isLost={deal.isLost || undefined}
              />
            )}

            {activeTab === 'trade-ins' && (
              <TradeInsTab
                dealId={deal.id}
                tradeIns={deal.tradeIns || []}
                tradeInTotal={deal.tradeInTotal || 0}
                netDealValue={deal.netDealValue || deal.value}
                dealValue={deal.value}
                contactId={deal.contactId || undefined}
                isWon={deal.isWon || undefined}
                isLost={deal.isLost || undefined}
              />
            )}

            {activeTab === 'timeline' && <TimelineActivityTab dealId={deal.id} />}

            {activeTab === 'quotes' && <QuotesInvoicesTab dealId={deal.id} />}
          </div>
        </div>
      </div>

      {/* Mobile: View Profile Button */}
      <div className="lg:hidden px-4 py-2 border-t shrink-0">
        <Button variant="outline" size="sm" className="w-full" onClick={() => setEditDialogOpen(true)}>
          View Full Details
        </Button>
      </div>

      {/* Floating Action Button */}
      <FloatingActionButton actions={fabActions} />

      {/* Delete Confirmation Modal */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">Delete Deal</DialogTitle>
            <DialogDescription className="text-xs">
              Are you sure you want to delete this deal? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="text-xs text-muted-foreground">
            <p className="font-medium text-foreground">{deal.name}</p>
            <p>{formatCurrency(deal.value)}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" size="sm" onClick={handleDeleteDeal} disabled={deleteDealMutation.isPending}>
              {deleteDealMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Deal Dialog */}
      <EditDealDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        onSubmit={handleUpdateDeal}
        isSubmitting={updateDealMutation.isPending}
        deal={deal}
        stages={stages}
        contacts={contactsData?.data || []}
        teamMembers={teamMembersData?.members || []}
      />
    </div>
  )
}
