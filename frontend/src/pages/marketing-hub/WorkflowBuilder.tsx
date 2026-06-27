import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  Play,
  Loader2,
  Plus,
  Trash2,
  Settings,
  Mail,
  MessageSquare,
  Phone,
  Clock,
  GitBranch,
  SplitSquareVertical,
  Zap,
  Calendar,
  Users,
  Webhook,
  Sparkles,
  Target,
  RefreshCw,
  Merge,
  ChevronRight,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import {
  WorkflowCanvas,
  EmailNodeEditor,
  SMSNodeEditor,
  WhatsAppNodeEditor,
  ConditionNodeEditor,
  ABSplitNodeEditor,
  WaitNodeEditor,
  AIGenerateNodeEditor,
  CRMActionNodeEditor,
  WebhookNodeEditor,
  LoopNodeEditor,
} from '@/components/marketing-workflows'
import {
  useMarketingWorkflow,
  useCreateMarketingWorkflow,
  useUpdateMarketingWorkflow,
  useActivateMarketingWorkflow,
} from '@/hooks/api/useMarketingHub'
import type {
  MarketingWorkflow,
  MarketingWorkflowType,
  WorkflowNode,
  WorkflowEdge,
  CreateWorkflowInput,
  UpdateWorkflowInput,
  TriggerType,
  WorkflowNodeType,
} from '@/types/marketing-hub'
import { cn } from '@/lib/utils'

// Node type definitions with icons and descriptions
const NODE_TYPES: {
  type: WorkflowNodeType
  label: string
  description: string
  icon: React.ElementType
  category: 'action' | 'control' | 'communication'
}[] = [
  {
    type: 'email',
    label: 'Send Email',
    description: 'Send an email using a template',
    icon: Mail,
    category: 'communication',
  },
  {
    type: 'sms',
    label: 'Send SMS',
    description: 'Send an SMS message',
    icon: MessageSquare,
    category: 'communication',
  },
  {
    type: 'whatsapp',
    label: 'Send WhatsApp',
    description: 'Send a WhatsApp message',
    icon: Phone,
    category: 'communication',
  },
  { type: 'wait', label: 'Wait', description: 'Wait for a specified duration', icon: Clock, category: 'control' },
  {
    type: 'condition',
    label: 'Condition',
    description: 'Branch based on conditions',
    icon: GitBranch,
    category: 'control',
  },
  {
    type: 'ab_split',
    label: 'A/B Split',
    description: 'Split traffic for testing',
    icon: SplitSquareVertical,
    category: 'control',
  },
  {
    type: 'ai_generate',
    label: 'AI Generate',
    description: 'Generate content with AI',
    icon: Sparkles,
    category: 'action',
  },
  { type: 'crm_action', label: 'CRM Action', description: 'Update CRM records', icon: Target, category: 'action' },
  { type: 'webhook', label: 'Webhook', description: 'Call an external API', icon: Webhook, category: 'action' },
  { type: 'loop', label: 'Loop', description: 'Iterate over items', icon: RefreshCw, category: 'control' },
  { type: 'merge', label: 'Merge', description: 'Merge parallel branches', icon: Merge, category: 'control' },
]

const TRIGGER_TYPES: { type: TriggerType; label: string; description: string; icon: React.ElementType }[] = [
  { type: 'manual', label: 'Manual', description: 'Trigger manually or via API', icon: Play },
  { type: 'schedule', label: 'Schedule', description: 'Run on a schedule (cron)', icon: Calendar },
  { type: 'insight', label: 'Insight', description: 'Triggered by marketing insight', icon: Zap },
  { type: 'event', label: 'Event', description: 'Triggered by CRM event', icon: Target },
  { type: 'audience', label: 'Audience', description: 'Triggered when contacts enter audience', icon: Users },
  { type: 'webhook', label: 'Webhook', description: 'Triggered by external webhook', icon: Webhook },
]

const WORKFLOW_TYPES = [
  { value: 'campaign', label: 'Campaign', description: 'One-time marketing campaign' },
  { value: 'automation', label: 'Automation', description: 'Event-driven automation' },
  { value: 'sequence', label: 'Sequence', description: 'Multi-step drip sequence' },
  { value: 'nurture', label: 'Nurture', description: 'Lead nurturing workflow' },
]

function generateId() {
  return `node_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

function generateEdgeId() {
  return `edge_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

export default function WorkflowBuilder() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditMode = id && id !== 'new'

  // Form state
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [workflowType, setWorkflowType] = useState<string>('campaign')
  const [triggerType, setTriggerType] = useState<TriggerType>('manual')
  const [triggerConfig, setTriggerConfig] = useState<Record<string, unknown>>({})
  const [nodes, setNodes] = useState<WorkflowNode[]>([])
  const [edges, setEdges] = useState<WorkflowEdge[]>([])

  // UI state
  const [activeTab, setActiveTab] = useState<'canvas' | 'settings'>('canvas')
  const [selectedNode, setSelectedNode] = useState<WorkflowNode | null>(null)
  const [showNodePicker, setShowNodePicker] = useState(false)
  const [showTriggerConfig, setShowTriggerConfig] = useState(false)

  // API hooks
  const { data: existingWorkflow, isLoading: isLoadingWorkflow } = useMarketingWorkflow(isEditMode ? id : '')
  const createWorkflow = useCreateMarketingWorkflow()
  const updateWorkflow = useUpdateMarketingWorkflow()
  const activateWorkflow = useActivateMarketingWorkflow()

  // Initialize with default trigger node
  useEffect(() => {
    if (!isEditMode && nodes.length === 0) {
      const triggerId = generateId()
      const endId = generateId()
      setNodes([
        { id: triggerId, type: 'trigger', label: 'Start', position: { x: 0, y: 0 }, config: {} },
        { id: endId, type: 'end', label: 'End', position: { x: 0, y: 1 }, config: {} },
      ])
      setEdges([{ id: generateEdgeId(), source: triggerId, target: endId }])
    }
  }, [isEditMode, nodes.length])

  // Load existing workflow data
  useEffect(() => {
    if (existingWorkflow && isEditMode) {
      setName(existingWorkflow.name)
      setDescription(existingWorkflow.description || '')
      setWorkflowType(existingWorkflow.workflowType)
      setTriggerType(existingWorkflow.triggerType as TriggerType)
      setTriggerConfig((existingWorkflow.triggerConfig as Record<string, unknown>) || {})
      setNodes((existingWorkflow.nodes as WorkflowNode[]) || [])
      setEdges((existingWorkflow.edges as WorkflowEdge[]) || [])
    }
  }, [existingWorkflow, isEditMode])

  // Build workflow object for preview
  const workflowPreview: MarketingWorkflow | null =
    nodes.length > 0
      ? {
          id: id || 'preview',
          tenantId: '',
          branchId: null,
          name: name || 'Untitled Workflow',
          description,
          status: 'draft',
          workflowType: workflowType as MarketingWorkflowType,
          version: 2,
          nodes,
          edges,
          triggerType,
          triggerConfig,
          cronExpression: null,
          timezone: null,
          nextRunAt: null,
          sourceInsightId: null,
          sourcePromotionId: null,
          audienceType: null,
          audienceConfig: null,
          estimatedReach: null,
          primaryEntity: null,
          entityId: null,
          contextVariables: null,
          primaryGoal: null,
          targetValue: null,
          runCount: 0,
          lastRunAt: null,
          lastRunStatus: null,
          createdBy: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }
      : null

  const handleNodeClick = useCallback((clickType: 'trigger' | 'node' | 'add-node', data: WorkflowNode | null) => {
    if (clickType === 'trigger') {
      setShowTriggerConfig(true)
    } else if (clickType === 'node' && data) {
      setSelectedNode(data)
    } else if (clickType === 'add-node') {
      setShowNodePicker(true)
    }
  }, [])

  const handleAddNode = (nodeType: WorkflowNodeType) => {
    const nodeConfig = NODE_TYPES.find((n) => n.type === nodeType)
    if (!nodeConfig) return

    const newNodeId = generateId()
    const newNode: WorkflowNode = {
      id: newNodeId,
      type: nodeType,
      label: nodeConfig.label,
      position: { x: 0, y: nodes.length },
      config: {},
    }

    // Find the end node
    const endNode = nodes.find((n) => n.type === 'end')
    if (!endNode) return

    // Find the edge pointing to the end node
    const edgeToEnd = edges.find((e) => e.target === endNode.id)
    if (!edgeToEnd) return

    // Insert new node before end
    setNodes((prev) => [...prev.filter((n) => n.type !== 'end'), newNode, endNode])

    // Update edges: remove edge to end, add edge to new node, add edge from new node to end
    setEdges((prev) => {
      const filtered = prev.filter((e) => e.id !== edgeToEnd.id)
      return [
        ...filtered,
        { id: generateEdgeId(), source: edgeToEnd.source, target: newNodeId },
        { id: generateEdgeId(), source: newNodeId, target: endNode.id },
      ]
    })

    setShowNodePicker(false)
    setSelectedNode(newNode)
  }

  const handleUpdateNode = (nodeId: string, updates: Partial<WorkflowNode>) => {
    setNodes((prev) => prev.map((node) => (node.id === nodeId ? { ...node, ...updates } : node)))
    if (selectedNode?.id === nodeId) {
      setSelectedNode((prev) => (prev ? { ...prev, ...updates } : null))
    }
  }

  const handleDeleteNode = (nodeId: string) => {
    const node = nodes.find((n) => n.id === nodeId)
    if (!node || node.type === 'trigger' || node.type === 'end') {
      toast.error('Cannot delete trigger or end nodes')
      return
    }

    // Find edges connected to this node
    const incomingEdges = edges.filter((e) => e.target === nodeId)
    const outgoingEdges = edges.filter((e) => e.source === nodeId)

    // Reconnect edges around the deleted node
    const newEdges = edges.filter((e) => e.source !== nodeId && e.target !== nodeId)
    incomingEdges.forEach((incoming) => {
      outgoingEdges.forEach((outgoing) => {
        newEdges.push({
          id: generateEdgeId(),
          source: incoming.source,
          target: outgoing.target,
        })
      })
    })

    setNodes((prev) => prev.filter((n) => n.id !== nodeId))
    setEdges(newEdges)
    setSelectedNode(null)
  }

  const handleSave = async (activate = false) => {
    if (!name.trim()) {
      toast.error('Please enter a workflow name')
      return
    }

    try {
      const workflowData: CreateWorkflowInput | UpdateWorkflowInput = {
        name: name.trim(),
        description: description.trim() || undefined,
        workflowType: workflowType as 'campaign' | 'automation' | 'sequence' | 'nurture',
        triggerType,
        triggerConfig,
        nodes,
        edges,
      }

      let savedWorkflow: MarketingWorkflow
      if (isEditMode && id) {
        savedWorkflow = await updateWorkflow.mutateAsync({ id, data: workflowData })
        toast.success('Workflow updated')
      } else {
        savedWorkflow = await createWorkflow.mutateAsync(workflowData as CreateWorkflowInput)
        toast.success('Workflow created')
      }

      if (activate) {
        await activateWorkflow.mutateAsync(savedWorkflow.id)
        toast.success('Workflow activated')
      }

      navigate(`/marketing/workflows/${savedWorkflow.id}`)
    } catch (error) {
      toast.error(isEditMode ? 'Failed to update workflow' : 'Failed to create workflow')
      console.error('Workflow save error:', error)
    }
  }

  const isSaving = createWorkflow.isPending || updateWorkflow.isPending || activateWorkflow.isPending

  if (isEditMode && isLoadingWorkflow) {
    return (
      <PageContainer className="space-y-6">
        <PageTitle title="Edit Workflow" description="Loading workflow..." />
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </PageContainer>
    )
  }

  return (
    <>
      <PageContainer className="space-y-4 pb-0">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/marketing/workflows')}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Untitled Workflow"
                className="h-8 border-0 bg-transparent px-0 text-lg font-semibold focus-visible:ring-0"
              />
              <p className="text-xs text-muted-foreground">
                {WORKFLOW_TYPES.find((t) => t.value === workflowType)?.label} workflow
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{nodes.length - 2} steps</Badge>
            <Button variant="outline" onClick={() => handleSave(false)} disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Draft
            </Button>
            <Button onClick={() => handleSave(true)} disabled={isSaving}>
              {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Save & Activate
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'canvas' | 'settings')} className="flex-1">
          <TabsList>
            <TabsTrigger value="canvas">Canvas</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="canvas" className="mt-4 flex-1">
            <div className="grid h-[calc(100vh-240px)] grid-cols-[1fr_320px] gap-4">
              {/* Canvas */}
              <Card className="overflow-hidden">
                <WorkflowCanvas workflow={workflowPreview} editable onNodeClick={handleNodeClick} />
              </Card>

              {/* Node Palette */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle>Add Nodes</CardTitle>
                  <CardDescription className="text-xs">Drag or click to add to workflow</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <ScrollArea className="h-[calc(100vh-340px)]">
                    <div className="space-y-4 p-4 pt-0">
                      {/* Communication */}
                      <div>
                        <h4 className="mb-2 text-xs font-medium text-muted-foreground">Communication</h4>
                        <div className="space-y-1">
                          {NODE_TYPES.filter((n) => n.category === 'communication').map((node) => (
                            <button
                              key={node.type}
                              onClick={() => handleAddNode(node.type)}
                              className="flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors hover:bg-muted"
                            >
                              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-100 dark:bg-blue-900/30">
                                <node.icon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                              </div>
                              <div>
                                <div className="text-sm font-medium">{node.label}</div>
                                <div className="text-xs text-muted-foreground">{node.description}</div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Control */}
                      <div>
                        <h4 className="mb-2 text-xs font-medium text-muted-foreground">Control Flow</h4>
                        <div className="space-y-1">
                          {NODE_TYPES.filter((n) => n.category === 'control').map((node) => (
                            <button
                              key={node.type}
                              onClick={() => handleAddNode(node.type)}
                              className="flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors hover:bg-muted"
                            >
                              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-100 dark:bg-amber-900/30">
                                <node.icon className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                              </div>
                              <div>
                                <div className="text-sm font-medium">{node.label}</div>
                                <div className="text-xs text-muted-foreground">{node.description}</div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Actions */}
                      <div>
                        <h4 className="mb-2 text-xs font-medium text-muted-foreground">Actions</h4>
                        <div className="space-y-1">
                          {NODE_TYPES.filter((n) => n.category === 'action').map((node) => (
                            <button
                              key={node.type}
                              onClick={() => handleAddNode(node.type)}
                              className="flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors hover:bg-muted"
                            >
                              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-green-100 dark:bg-green-900/30">
                                <node.icon className="h-4 w-4 text-green-600 dark:text-green-400" />
                              </div>
                              <div>
                                <div className="text-sm font-medium">{node.label}</div>
                                <div className="text-xs text-muted-foreground">{node.description}</div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="settings" className="mt-4">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Basic Settings */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Basic Settings</CardTitle>
                  <CardDescription>Configure workflow name and type</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="workflow-name">Workflow Name</Label>
                    <Input
                      id="workflow-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., New Lead Welcome Sequence"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="workflow-description">Description</Label>
                    <Textarea
                      id="workflow-description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe what this workflow does..."
                      rows={3}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="workflow-type">Workflow Type</Label>
                    <Select value={workflowType} onValueChange={setWorkflowType}>
                      <SelectTrigger id="workflow-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {WORKFLOW_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            <div>
                              <div className="font-medium">{type.label}</div>
                              <div className="text-xs text-muted-foreground">{type.description}</div>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>

              {/* Trigger Settings */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Trigger Settings</CardTitle>
                  <CardDescription>Configure how this workflow starts</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Trigger Type</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {TRIGGER_TYPES.map((trigger) => (
                        <button
                          key={trigger.type}
                          onClick={() => setTriggerType(trigger.type)}
                          className={cn(
                            'flex items-center gap-2 rounded-lg border p-3 text-left transition-colors',
                            triggerType === trigger.type ? 'border-primary bg-primary/5' : 'hover:bg-muted'
                          )}
                        >
                          <trigger.icon className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <div className="text-sm font-medium">{trigger.label}</div>
                            <div className="text-xs text-muted-foreground">{trigger.description}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Trigger-specific config */}
                  {triggerType === 'schedule' && (
                    <div className="space-y-2">
                      <Label htmlFor="cron">Schedule (Cron Expression)</Label>
                      <Input
                        id="cron"
                        value={(triggerConfig.cronExpression as string) || ''}
                        onChange={(e) => setTriggerConfig((prev) => ({ ...prev, cronExpression: e.target.value }))}
                        placeholder="0 9 * * 1-5 (Weekdays at 9am)"
                      />
                      <p className="text-xs text-muted-foreground">
                        Use cron syntax to schedule when this workflow runs
                      </p>
                    </div>
                  )}

                  {triggerType === 'event' && (
                    <div className="space-y-2">
                      <Label htmlFor="event-type">Event Type</Label>
                      <Select
                        value={(triggerConfig.eventType as string) || ''}
                        onValueChange={(v) => setTriggerConfig((prev) => ({ ...prev, eventType: v }))}
                      >
                        <SelectTrigger id="event-type">
                          <SelectValue placeholder="Select event" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="contact.created">Contact Created</SelectItem>
                          <SelectItem value="contact.updated">Contact Updated</SelectItem>
                          <SelectItem value="deal.created">Deal Created</SelectItem>
                          <SelectItem value="deal.stage_changed">Deal Stage Changed</SelectItem>
                          <SelectItem value="deal.won">Deal Won</SelectItem>
                          <SelectItem value="deal.lost">Deal Lost</SelectItem>
                          <SelectItem value="test_drive.booked">Test Drive Booked</SelectItem>
                          <SelectItem value="test_drive.completed">Test Drive Completed</SelectItem>
                          <SelectItem value="vehicle.sold">Vehicle Sold</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </PageContainer>

      {/* Node Config Sheet */}
      <Sheet open={!!selectedNode} onOpenChange={(open) => !open && setSelectedNode(null)}>
        <SheetContent className="sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              {selectedNode && (
                <>
                  {(() => {
                    const nodeConfig = NODE_TYPES.find((n) => n.type === selectedNode.type)
                    const Icon = nodeConfig?.icon || Settings
                    return <Icon className="h-5 w-5" />
                  })()}
                  {selectedNode.label}
                </>
              )}
            </SheetTitle>
            <SheetDescription>Configure this workflow step</SheetDescription>
          </SheetHeader>

          {selectedNode && (
            <ScrollArea className="h-[calc(100vh-180px)] pr-4">
              <div className="mt-6 space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="node-label">Step Name</Label>
                  <Input
                    id="node-label"
                    value={selectedNode.label}
                    onChange={(e) => handleUpdateNode(selectedNode.id, { label: e.target.value })}
                  />
                </div>

                <Separator />

                {/* Node-specific configuration using new editors */}
                {selectedNode.type === 'email' && (
                  <EmailNodeEditor
                    node={selectedNode}
                    onUpdate={(updates) => handleUpdateNode(selectedNode.id, updates)}
                  />
                )}

                {selectedNode.type === 'sms' && (
                  <SMSNodeEditor
                    node={selectedNode}
                    onUpdate={(updates) => handleUpdateNode(selectedNode.id, updates)}
                  />
                )}

                {selectedNode.type === 'whatsapp' && (
                  <WhatsAppNodeEditor
                    node={selectedNode}
                    onUpdate={(updates) => handleUpdateNode(selectedNode.id, updates)}
                  />
                )}

                {selectedNode.type === 'condition' && (
                  <ConditionNodeEditor
                    node={selectedNode}
                    onUpdate={(updates) => handleUpdateNode(selectedNode.id, updates)}
                  />
                )}

                {selectedNode.type === 'ab_split' && (
                  <ABSplitNodeEditor
                    node={selectedNode}
                    onUpdate={(updates) => handleUpdateNode(selectedNode.id, updates)}
                  />
                )}

                {selectedNode.type === 'wait' && (
                  <WaitNodeEditor
                    node={selectedNode}
                    onUpdate={(updates) => handleUpdateNode(selectedNode.id, updates)}
                  />
                )}

                {selectedNode.type === 'ai_generate' && (
                  <AIGenerateNodeEditor
                    node={selectedNode}
                    onUpdate={(updates) => handleUpdateNode(selectedNode.id, updates)}
                  />
                )}

                {selectedNode.type === 'crm_action' && (
                  <CRMActionNodeEditor
                    node={selectedNode}
                    onUpdate={(updates) => handleUpdateNode(selectedNode.id, updates)}
                  />
                )}

                {selectedNode.type === 'webhook' && (
                  <WebhookNodeEditor
                    node={selectedNode}
                    onUpdate={(updates) => handleUpdateNode(selectedNode.id, updates)}
                  />
                )}

                {selectedNode.type === 'loop' && (
                  <LoopNodeEditor
                    node={selectedNode}
                    onUpdate={(updates) => handleUpdateNode(selectedNode.id, updates)}
                  />
                )}

                <Separator />

                {/* Delete button */}
                <Button variant="destructive" className="w-full" onClick={() => handleDeleteNode(selectedNode.id)}>
                  <Trash2 className="h-4 w-4" />
                  Delete Step
                </Button>
              </div>
            </ScrollArea>
          )}
        </SheetContent>
      </Sheet>

      {/* Trigger Config Sheet */}
      <Sheet open={showTriggerConfig} onOpenChange={setShowTriggerConfig}>
        <SheetContent className="sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Play className="h-5 w-5" />
              Configure Trigger
            </SheetTitle>
            <SheetDescription>Set up how this workflow starts</SheetDescription>
          </SheetHeader>

          <div className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label>Trigger Type</Label>
              <div className="grid gap-2">
                {TRIGGER_TYPES.map((trigger) => (
                  <button
                    key={trigger.type}
                    onClick={() => setTriggerType(trigger.type)}
                    className={cn(
                      'flex items-center gap-3 rounded-lg border p-3 text-left transition-colors',
                      triggerType === trigger.type ? 'border-primary bg-primary/5' : 'hover:bg-muted'
                    )}
                  >
                    <trigger.icon className="h-5 w-5 text-muted-foreground" />
                    <div className="flex-1">
                      <div className="text-sm font-medium">{trigger.label}</div>
                      <div className="text-xs text-muted-foreground">{trigger.description}</div>
                    </div>
                    {triggerType === trigger.type && <ChevronRight className="h-4 w-4 text-primary" />}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Node Picker Sheet */}
      <Sheet open={showNodePicker} onOpenChange={setShowNodePicker}>
        <SheetContent className="sm:max-w-lg">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Add Step
            </SheetTitle>
            <SheetDescription>Choose a step to add to your workflow</SheetDescription>
          </SheetHeader>

          <ScrollArea className="mt-6 h-[calc(100vh-200px)]">
            <div className="space-y-6 pr-4">
              {/* Communication */}
              <div>
                <h4 className="mb-2 text-sm font-medium text-muted-foreground">Communication</h4>
                <div className="space-y-2">
                  {NODE_TYPES.filter((n) => n.category === 'communication').map((node) => (
                    <button
                      key={node.type}
                      onClick={() => handleAddNode(node.type)}
                      className="flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30">
                        <node.icon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <div className="font-medium">{node.label}</div>
                        <div className="text-sm text-muted-foreground">{node.description}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Control */}
              <div>
                <h4 className="mb-2 text-sm font-medium text-muted-foreground">Control Flow</h4>
                <div className="space-y-2">
                  {NODE_TYPES.filter((n) => n.category === 'control').map((node) => (
                    <button
                      key={node.type}
                      onClick={() => handleAddNode(node.type)}
                      className="flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30">
                        <node.icon className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                      </div>
                      <div>
                        <div className="font-medium">{node.label}</div>
                        <div className="text-sm text-muted-foreground">{node.description}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div>
                <h4 className="mb-2 text-sm font-medium text-muted-foreground">Actions</h4>
                <div className="space-y-2">
                  {NODE_TYPES.filter((n) => n.category === 'action').map((node) => (
                    <button
                      key={node.type}
                      onClick={() => handleAddNode(node.type)}
                      className="flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900/30">
                        <node.icon className="h-5 w-5 text-green-600 dark:text-green-400" />
                      </div>
                      <div>
                        <div className="font-medium">{node.label}</div>
                        <div className="text-sm text-muted-foreground">{node.description}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </>
  )
}
