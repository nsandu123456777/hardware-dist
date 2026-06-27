import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  // Plus,
  Search,
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  Pause,
  Play,
  Copy,
  Loader2,
  Workflow,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Calendar,
  Users,
  Zap,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  useMarketingWorkflows,
  useDeleteMarketingWorkflow,
  useActivateMarketingWorkflow,
  usePauseMarketingWorkflow,
  useDuplicateMarketingWorkflow,
} from '@/hooks/api/useMarketingHub'
import { formatDate } from '@/utils/format'
import type { MarketingWorkflow, MarketingWorkflowStatus, TriggerType } from '@/types/marketing-hub'

const STATUS_CONFIG: Record<
  MarketingWorkflowStatus,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: React.ElementType }
> = {
  draft: {
    label: 'Draft',
    variant: 'secondary',
    icon: Workflow,
  },
  scheduled: {
    label: 'Scheduled',
    variant: 'outline',
    icon: Calendar,
  },
  active: {
    label: 'Active',
    variant: 'default',
    icon: Play,
  },
  paused: {
    label: 'Paused',
    variant: 'outline',
    icon: Pause,
  },
  completed: {
    label: 'Completed',
    variant: 'default',
    icon: CheckCircle2,
  },
  failed: {
    label: 'Failed',
    variant: 'destructive',
    icon: XCircle,
  },
  archived: {
    label: 'Archived',
    variant: 'secondary',
    icon: AlertCircle,
  },
}

const TRIGGER_CONFIG: Record<TriggerType, { label: string; icon: React.ElementType }> = {
  manual: { label: 'Manual', icon: Play },
  schedule: { label: 'Scheduled', icon: Calendar },
  insight: { label: 'Insight', icon: Zap },
  event: { label: 'Event', icon: AlertCircle },
  audience: { label: 'Audience', icon: Users },
  webhook: { label: 'Webhook', icon: Workflow },
}

const STATUS_FILTERS = [
  { value: 'all', label: 'All Status' },
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
]

const TYPE_FILTERS = [
  { value: 'all', label: 'All Types' },
  { value: 'campaign', label: 'Campaign' },
  { value: 'automation', label: 'Automation' },
  { value: 'sequence', label: 'Sequence' },
  { value: 'nurture', label: 'Nurture' },
]

interface WorkflowListProps {
  onCreateNew?: () => void
}

export function WorkflowList({ onCreateNew }: WorkflowListProps) {
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [workflowToDelete, setWorkflowToDelete] = useState<MarketingWorkflow | null>(null)

  // API queries
  const { data, isLoading } = useMarketingWorkflows({
    search: searchQuery || undefined,
    status: statusFilter !== 'all' ? (statusFilter as MarketingWorkflowStatus) : undefined,
    workflowType: typeFilter !== 'all' ? typeFilter : undefined,
  })
  const workflows = data?.workflows || []
  const deleteWorkflow = useDeleteMarketingWorkflow()
  const activateWorkflow = useActivateMarketingWorkflow()
  const pauseWorkflow = usePauseMarketingWorkflow()
  const duplicateWorkflow = useDuplicateMarketingWorkflow()

  const handleCreateNew = () => {
    if (onCreateNew) {
      onCreateNew()
    } else {
      navigate('/marketing/workflows/new')
    }
  }

  const handleViewDetails = (workflow: MarketingWorkflow) => {
    navigate(`/marketing/workflows/${workflow.id}`)
  }

  const handleEdit = (workflow: MarketingWorkflow) => {
    navigate(`/marketing/workflows/${workflow.id}/edit`)
  }

  const handleActivate = async (workflow: MarketingWorkflow) => {
    try {
      await activateWorkflow.mutateAsync(workflow.id)
      toast.success('Workflow activated')
    } catch (error) {
      toast.error('Failed to activate workflow')
      console.error('Activate error:', error)
    }
  }

  const handlePause = async (workflow: MarketingWorkflow) => {
    try {
      await pauseWorkflow.mutateAsync(workflow.id)
      toast.success('Workflow paused')
    } catch (error) {
      toast.error('Failed to pause workflow')
      console.error('Pause error:', error)
    }
  }

  const handleDuplicate = async (workflow: MarketingWorkflow) => {
    try {
      const duplicated = await duplicateWorkflow.mutateAsync({ id: workflow.id })
      toast.success('Workflow duplicated')
      navigate(`/marketing/workflows/${duplicated.id}/edit`)
    } catch (error) {
      toast.error('Failed to duplicate workflow')
      console.error('Duplicate error:', error)
    }
  }

  const handleDeleteClick = (workflow: MarketingWorkflow) => {
    setWorkflowToDelete(workflow)
    setDeleteDialogOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!workflowToDelete) return

    try {
      await deleteWorkflow.mutateAsync(workflowToDelete.id)
      toast.success('Workflow deleted successfully')
      setDeleteDialogOpen(false)
      setWorkflowToDelete(null)
    } catch (error) {
      toast.error('Failed to delete workflow')
      console.error('Delete error:', error)
    }
  }

  const getSuccessRate = (workflow: MarketingWorkflow) => {
    if (!workflow.runCount || workflow.runCount === 0) return null
    // For now, calculate based on lastRunStatus
    // In the future, this can be calculated from execution history
    if (workflow.lastRunStatus === 'completed') return 100
    if (workflow.lastRunStatus === 'failed') return 0
    return null
  }

  return (
    <>
      <div className="space-y-4">
        {/* Search and Filters */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search workflows..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTERS.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                {TYPE_FILTERS.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Workflows List */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : workflows.length === 0 ? (
          <EmptyState
            icon={Workflow}
            title={
              searchQuery || statusFilter !== 'all' || typeFilter !== 'all' ? 'No workflows found' : 'No workflows yet'
            }
            description={
              searchQuery || statusFilter !== 'all' || typeFilter !== 'all'
                ? 'Try adjusting your search or filters'
                : 'Create your first marketing workflow to automate campaigns'
            }
            action={
              !searchQuery && statusFilter === 'all' && typeFilter === 'all'
                ? {
                    label: 'Create Workflow',
                    onClick: handleCreateNew,
                  }
                : undefined
            }
          />
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Workflow</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Trigger</TableHead>
                  <TableHead>Runs</TableHead>
                  <TableHead>Last Run</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {workflows.map((workflow) => {
                  const statusConfig = STATUS_CONFIG[workflow.status]
                  const StatusIcon = statusConfig.icon
                  const triggerConfig = TRIGGER_CONFIG[workflow.triggerType as TriggerType] || TRIGGER_CONFIG.manual
                  const TriggerIcon = triggerConfig.icon
                  const successRate = getSuccessRate(workflow)

                  return (
                    <TableRow
                      key={workflow.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleViewDetails(workflow)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                            <Workflow className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <div className="font-medium">{workflow.name}</div>
                            {workflow.description && (
                              <div className="max-w-[300px] truncate text-xs text-muted-foreground">
                                {workflow.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusConfig.variant} className="gap-1">
                          <StatusIcon className="h-3 w-3" />
                          {statusConfig.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                          <TriggerIcon className="h-3.5 w-3.5" />
                          {triggerConfig.label}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <span className="font-medium">{workflow.runCount || 0}</span>
                          {successRate !== null && (
                            <span className="ml-1 text-xs text-muted-foreground">({successRate}% success)</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {workflow.lastRunAt ? (
                          <div className="flex items-center gap-1.5">
                            {workflow.lastRunStatus === 'completed' && (
                              <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                            )}
                            {workflow.lastRunStatus === 'failed' && <XCircle className="h-3.5 w-3.5 text-red-500" />}
                            {workflow.lastRunStatus === 'running' && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-500" />
                            )}
                            <span className="text-sm text-muted-foreground">{formatDate(workflow.lastRunAt)}</span>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">Never</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(workflow.createdAt)}</TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Open menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleViewDetails(workflow)}>
                              <Eye className="h-3.5 w-3.5" />
                              View Details
                            </DropdownMenuItem>
                            {(workflow.status === 'draft' || workflow.status === 'paused') && (
                              <DropdownMenuItem onClick={() => handleEdit(workflow)}>
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => handleDuplicate(workflow)}>
                              <Copy className="h-3.5 w-3.5" />
                              Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {workflow.status === 'draft' && (
                              <DropdownMenuItem onClick={() => handleActivate(workflow)}>
                                <Play className="h-3.5 w-3.5" />
                                Activate
                              </DropdownMenuItem>
                            )}
                            {workflow.status === 'active' && (
                              <DropdownMenuItem onClick={() => handlePause(workflow)}>
                                <Pause className="h-3.5 w-3.5" />
                                Pause
                              </DropdownMenuItem>
                            )}
                            {workflow.status === 'paused' && (
                              <DropdownMenuItem onClick={() => handleActivate(workflow)}>
                                <Play className="h-3.5 w-3.5" />
                                Resume
                              </DropdownMenuItem>
                            )}
                            {(workflow.status === 'draft' ||
                              workflow.status === 'failed' ||
                              workflow.status === 'archived') && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => handleDeleteClick(workflow)}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Delete
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Workflow</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{workflowToDelete?.name}"? This action cannot be undone and will also
              delete all execution history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export default WorkflowList
