import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Play,
  Pause,
  Pencil,
  Copy,
  Trash2,
  Loader2,
  Clock,
  Users,
  CheckCircle2,
  XCircle,
  AlertCircle,
  MoreHorizontal,
  Workflow,
  Zap,
  History,
  Settings,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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
import { WorkflowCanvas } from '@/components/marketing-workflows'
import {
  useMarketingWorkflow,
  useDeleteMarketingWorkflow,
  useActivateMarketingWorkflow,
  usePauseMarketingWorkflow,
  useDuplicateMarketingWorkflow,
  useExecuteMarketingWorkflow,
  useWorkflowExecutions,
} from '@/hooks/api/useMarketingHub'
import { formatDate, formatRelativeTime } from '@/utils/format'
import type { MarketingWorkflowStatus, TriggerType, MarketingWorkflowExecution } from '@/types/marketing-hub'

const STATUS_CONFIG: Record<
  MarketingWorkflowStatus,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: React.ElementType }
> = {
  draft: { label: 'Draft', variant: 'secondary', icon: Workflow },
  scheduled: { label: 'Scheduled', variant: 'outline', icon: Clock },
  active: { label: 'Active', variant: 'default', icon: Play },
  paused: { label: 'Paused', variant: 'outline', icon: Pause },
  completed: { label: 'Completed', variant: 'default', icon: CheckCircle2 },
  failed: { label: 'Failed', variant: 'destructive', icon: XCircle },
  archived: { label: 'Archived', variant: 'secondary', icon: AlertCircle },
}

const TRIGGER_LABELS: Record<TriggerType, string> = {
  manual: 'Manual',
  schedule: 'Scheduled',
  insight: 'Insight',
  event: 'Event',
  audience: 'Audience',
  webhook: 'Webhook',
}

const EXECUTION_STATUS_CONFIG: Record<
  string,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
  pending: { label: 'Pending', variant: 'secondary' },
  running: { label: 'Running', variant: 'default' },
  completed: { label: 'Completed', variant: 'default' },
  failed: { label: 'Failed', variant: 'destructive' },
  cancelled: { label: 'Cancelled', variant: 'outline' },
}

export default function WorkflowDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'overview' | 'executions' | 'settings'>('overview')

  // API hooks
  const { data: workflow, isLoading } = useMarketingWorkflow(id || '')
  const { data: executionsData } = useWorkflowExecutions({ workflowId: id || '' })
  const executions = executionsData?.executions || []

  const deleteWorkflow = useDeleteMarketingWorkflow()
  const activateWorkflow = useActivateMarketingWorkflow()
  const pauseWorkflow = usePauseMarketingWorkflow()
  const duplicateWorkflow = useDuplicateMarketingWorkflow()
  const executeWorkflow = useExecuteMarketingWorkflow()

  const handleActivate = async () => {
    if (!workflow) return
    try {
      await activateWorkflow.mutateAsync(workflow.id)
      toast.success('Workflow activated')
    } catch (error) {
      toast.error('Failed to activate workflow')
      console.error('Activate error:', error)
    }
  }

  const handlePause = async () => {
    if (!workflow) return
    try {
      await pauseWorkflow.mutateAsync(workflow.id)
      toast.success('Workflow paused')
    } catch (error) {
      toast.error('Failed to pause workflow')
      console.error('Pause error:', error)
    }
  }

  const handleDuplicate = async () => {
    if (!workflow) return
    try {
      const duplicated = await duplicateWorkflow.mutateAsync({ id: workflow.id })
      toast.success('Workflow duplicated')
      navigate(`/marketing/workflows/${duplicated.id}/edit`)
    } catch (error) {
      toast.error('Failed to duplicate workflow')
      console.error('Duplicate error:', error)
    }
  }

  const handleExecute = async () => {
    if (!workflow) return
    try {
      await executeWorkflow.mutateAsync({ id: workflow.id })
      toast.success('Workflow execution started')
    } catch (error) {
      toast.error('Failed to execute workflow')
      console.error('Execute error:', error)
    }
  }

  const handleDelete = async () => {
    if (!workflow) return
    try {
      await deleteWorkflow.mutateAsync(workflow.id)
      toast.success('Workflow deleted')
      navigate('/marketing/workflows')
    } catch (error) {
      toast.error('Failed to delete workflow')
      console.error('Delete error:', error)
    }
  }

  if (isLoading) {
    return (
      <PageContainer className="space-y-6">
        <PageTitle title="Workflow Details" description="Loading..." />
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </PageContainer>
    )
  }

  if (!workflow) {
    return (
      <PageContainer className="space-y-6">
        <PageTitle title="Workflow Not Found" description="The workflow you're looking for doesn't exist" />
        <Button variant="outline" onClick={() => navigate('/marketing/workflows')}>
          <ArrowLeft className="h-4 w-4" />
          Back to Workflows
        </Button>
      </PageContainer>
    )
  }

  const statusConfig = STATUS_CONFIG[workflow.status]
  const StatusIcon = statusConfig.icon
  const nodeCount = (workflow.nodes as unknown[])?.length || 0

  return (
    <>
      <PageContainer className="space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/marketing/workflows')}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-semibold">{workflow.name}</h1>
                <Badge variant={statusConfig.variant} className="gap-1">
                  <StatusIcon className="h-3 w-3" />
                  {statusConfig.label}
                </Badge>
              </div>
              {workflow.description && <p className="mt-1 text-sm text-muted-foreground">{workflow.description}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {workflow.status === 'draft' && (
              <Button onClick={handleActivate} disabled={activateWorkflow.isPending}>
                {activateWorkflow.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                Activate
              </Button>
            )}
            {workflow.status === 'active' && (
              <>
                <Button variant="outline" onClick={handleExecute} disabled={executeWorkflow.isPending}>
                  {executeWorkflow.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Zap className="h-4 w-4" />
                  )}
                  Run Now
                </Button>
                <Button variant="outline" onClick={handlePause} disabled={pauseWorkflow.isPending}>
                  {pauseWorkflow.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                  Pause
                </Button>
              </>
            )}
            {workflow.status === 'paused' && (
              <Button onClick={handleActivate} disabled={activateWorkflow.isPending}>
                {activateWorkflow.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                Resume
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {(workflow.status === 'draft' || workflow.status === 'paused') && (
                  <DropdownMenuItem onClick={() => navigate(`/marketing/workflows/${workflow.id}/edit`)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={handleDuplicate}>
                  <Copy className="h-3.5 w-3.5" />
                  Duplicate
                </DropdownMenuItem>
                {(workflow.status === 'draft' || workflow.status === 'failed' || workflow.status === 'archived') && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setDeleteDialogOpen(true)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="executions">Executions</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-6 space-y-6">
            {/* Stats Cards */}
            <div className="grid gap-4 sm:grid-cols-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                      <Workflow className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Steps</p>
                      <p className="text-2xl font-semibold">{Math.max(0, nodeCount - 2)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30">
                      <History className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Total Runs</p>
                      <p className="text-2xl font-semibold">{workflow.runCount || 0}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900/30">
                      <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Last Run</p>
                      <p className="text-lg font-semibold">
                        {workflow.lastRunAt ? formatRelativeTime(workflow.lastRunAt) : 'Never'}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30">
                      <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Next Run</p>
                      <p className="text-lg font-semibold">
                        {workflow.nextRunAt ? formatRelativeTime(workflow.nextRunAt) : '-'}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Canvas Preview */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Workflow Canvas</CardTitle>
                <CardDescription>Visual representation of the workflow steps</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[400px] rounded-lg border">
                  <WorkflowCanvas workflow={workflow} />
                </div>
              </CardContent>
            </Card>

            {/* Details */}
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Workflow Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Type</span>
                    <Badge variant="outline">{workflow.workflowType}</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Trigger</span>
                    <span className="text-sm font-medium">
                      {TRIGGER_LABELS[workflow.triggerType as TriggerType] || workflow.triggerType}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Version</span>
                    <span className="text-sm font-medium">v{workflow.version}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Created</span>
                    <span className="text-sm font-medium">{formatDate(workflow.createdAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Last Updated</span>
                    <span className="text-sm font-medium">{formatDate(workflow.updatedAt)}</span>
                  </div>
                </CardContent>
              </Card>

              {workflow.sourceInsightId && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Source</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100 dark:bg-purple-900/30">
                        <Zap className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">Created from Insight</p>
                        <p className="text-xs text-muted-foreground">
                          This workflow was generated from a marketing insight
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          <TabsContent value="executions" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Execution History</CardTitle>
                <CardDescription>Recent workflow runs and their status</CardDescription>
              </CardHeader>
              <CardContent>
                {executions.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground">
                    <History className="mx-auto h-8 w-8 mb-2" />
                    <p>No executions yet</p>
                    <p className="text-sm">Run the workflow to see execution history</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Started</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead>Contacts</TableHead>
                        <TableHead>Trigger</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {executions.map((execution: MarketingWorkflowExecution) => {
                        const execStatus = EXECUTION_STATUS_CONFIG[execution.status] || EXECUTION_STATUS_CONFIG.pending
                        return (
                          <TableRow key={execution.id}>
                            <TableCell>{formatDate(execution.startedAt)}</TableCell>
                            <TableCell>
                              <Badge variant={execStatus.variant}>{execStatus.label}</Badge>
                            </TableCell>
                            <TableCell>
                              {execution.completedAt && execution.startedAt
                                ? `${Math.round((new Date(execution.completedAt).getTime() - new Date(execution.startedAt).getTime()) / 1000)}s`
                                : '-'}
                            </TableCell>
                            <TableCell>{execution.contactsProcessed || 0}</TableCell>
                            <TableCell className="capitalize">{execution.triggerType}</TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="settings" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Workflow Settings</CardTitle>
                <CardDescription>Configure advanced workflow settings</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Trigger Configuration</p>
                      <p className="text-sm text-muted-foreground">
                        {TRIGGER_LABELS[workflow.triggerType as TriggerType]} trigger
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/marketing/workflows/${workflow.id}/edit`)}
                      disabled={workflow.status === 'active'}
                    >
                      <Settings className="h-4 w-4" />
                      Configure
                    </Button>
                  </div>
                </div>

                {workflow.triggerType === 'schedule' && workflow.cronExpression && (
                  <div className="rounded-lg border p-4">
                    <p className="text-sm font-medium">Schedule</p>
                    <p className="font-mono text-sm text-muted-foreground">{workflow.cronExpression}</p>
                  </div>
                )}

                {workflow.audienceType && (
                  <div className="rounded-lg border p-4">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      <p className="font-medium">Target Audience</p>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{workflow.audienceType}</p>
                    {workflow.estimatedReach && (
                      <p className="mt-1 text-sm">
                        Estimated reach: {workflow.estimatedReach.toLocaleString()} contacts
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </PageContainer>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Workflow</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{workflow.name}"? This action cannot be undone and will also delete all
              execution history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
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
