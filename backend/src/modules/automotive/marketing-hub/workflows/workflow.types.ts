/**
 * Marketing Workflow Types
 *
 * Defines all types for the visual workflow builder (n8n-style).
 * These types are aligned with the Prisma schema and the zorah-workflows project.
 */

import type {
  MarketingWorkflowStatus,
  MarketingWorkflowType,
  WorkflowExecutionStatus,
} from '../../../../generated/prisma/client.js'

// Re-export Prisma enums for convenience
export type { MarketingWorkflowStatus, MarketingWorkflowType, WorkflowExecutionStatus }

// ============================================
// NODE TYPES
// ============================================

/**
 * Node types available in the workflow builder.
 * Marketing-specific nodes designed for campaigns.
 */
export type WorkflowNodeType =
  | 'trigger' // Entry point (insight, schedule, audience, manual)
  | 'email' // Send email action
  | 'sms' // Send SMS action
  | 'whatsapp' // Send WhatsApp message
  | 'condition' // Branch based on condition
  | 'ab_split' // A/B test split
  | 'wait' // Time delay
  | 'ai_generate' // AI content generation (copy/image)
  | 'crm_action' // CRM action (update contact, create deal, etc.)
  | 'webhook' // Call external webhook
  | 'loop' // Iterate over collection
  | 'merge' // Merge parallel branches
  | 'end' // Terminal node

/**
 * Trigger types that can start a workflow.
 */
export type TriggerType =
  | 'manual' // User clicks "Run Now"
  | 'schedule' // Cron-based scheduling
  | 'insight' // Triggered from AI insight action
  | 'event' // Triggered by CRM event (deal won, contact created, etc.)
  | 'audience' // Triggered when contact enters audience segment
  | 'webhook' // External webhook trigger

// ============================================
// CONDITION TYPES
// ============================================

export type ConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'greater_than'
  | 'less_than'
  | 'greater_than_or_equals'
  | 'less_than_or_equals'
  | 'is_empty'
  | 'is_not_empty'
  | 'starts_with'
  | 'ends_with'
  | 'matches_regex'
  | 'in_list'
  | 'not_in_list'

export type ConditionLogic = 'AND' | 'OR'

export interface ConditionRule {
  field: string
  operator: ConditionOperator
  value?: string | number | boolean | string[]
}

export interface ConditionConfig {
  logic: ConditionLogic
  rules: ConditionRule[]
}

// ============================================
// NODE CONFIG TYPES
// ============================================

/**
 * Configuration for trigger node.
 */
export interface TriggerNodeConfig {
  triggerType: TriggerType
  // Schedule trigger
  cron?: string
  timezone?: string
  // Insight trigger
  insightType?: string
  insightPriority?: string
  // Event trigger
  eventType?: string
  eventFilter?: Record<string, unknown>
  // Audience trigger
  audienceId?: string
  audienceFilter?: ConditionConfig
}

/**
 * Configuration for email node.
 */
export interface EmailNodeConfig {
  templateId?: string
  subject: string
  body: string // HTML or Markdown
  fromName?: string
  replyTo?: string
  trackOpens?: boolean
  trackClicks?: boolean
  // For A/B variants
  variantId?: string
}

/**
 * Configuration for SMS node.
 */
export interface SmsNodeConfig {
  message: string
  senderId?: string
}

/**
 * Configuration for WhatsApp node.
 */
export interface WhatsAppNodeConfig {
  templateName?: string
  templateParams?: Record<string, string>
  message?: string
}

/**
 * Configuration for condition node.
 */
export interface ConditionNodeConfig {
  condition: ConditionConfig
  trueBranch?: string // Node ID for true branch
  falseBranch?: string // Node ID for false branch
}

/**
 * Configuration for A/B split node.
 */
export interface ABSplitNodeConfig {
  variants: Array<{
    id: string
    name: string
    weight: number // Percentage (0-100)
    nodeId?: string // Target node for this variant
  }>
  metric: 'opens' | 'clicks' | 'conversions' | 'replies'
  testDuration?: number // Hours to run test before selecting winner
  autoSelectWinner?: boolean
}

/**
 * Configuration for wait node.
 */
export interface WaitNodeConfig {
  duration: number
  unit: 'minutes' | 'hours' | 'days' | 'weeks'
  // Or wait until specific time
  waitUntil?: string // ISO datetime
  // Or wait for event
  waitForEvent?: string
  eventTimeout?: number // Hours
}

/**
 * Configuration for AI generate node.
 */
export interface AIGenerateNodeConfig {
  generationType: 'copy' | 'image' | 'subject_line' | 'sms'
  prompt: string
  // Copy generation
  tone?: 'professional' | 'casual' | 'urgent' | 'friendly'
  maxLength?: number
  // Image generation
  brandAssetId?: string
  imageStyle?: string
  dimensions?: { width: number; height: number }
  // Output variable
  outputVariable: string
}

/**
 * Configuration for CRM action node.
 */
export interface CRMActionNodeConfig {
  action:
    | 'update_contact'
    | 'create_deal'
    | 'update_deal'
    | 'create_activity'
    | 'add_tag'
    | 'remove_tag'
    | 'update_lifecycle_stage'
    | 'assign_owner'
  entityType?: 'contact' | 'deal' | 'company'
  fields?: Record<string, unknown>
  tags?: string[]
  ownerId?: string
  lifecycleStage?: string
}

/**
 * Configuration for webhook node.
 */
export interface WebhookNodeConfig {
  url: string
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  headers?: Record<string, string>
  body?: Record<string, unknown>
  retryOnFailure?: boolean
  maxRetries?: number
}

/**
 * Configuration for loop node.
 */
export interface LoopNodeConfig {
  collection: string // Variable path to iterate over
  itemVariable: string // Variable name for current item
  indexVariable?: string // Variable name for index
  maxIterations?: number
}

/**
 * Base type for all node configs.
 * Uses Record<string, unknown> to allow JSON serialization compatibility.
 */
export type NodeConfig = Record<string, unknown>

// ============================================
// WORKFLOW NODE
// ============================================

/**
 * A single node in the workflow graph.
 */
export interface WorkflowNode {
  id: string
  type: WorkflowNodeType
  label?: string
  description?: string
  config: NodeConfig
  position?: { x: number; y: number }
  // Error handling
  onError?: 'stop' | 'continue' | 'error_branch'
  retryCount?: number
  retryDelayMs?: number
}

// ============================================
// WORKFLOW EDGE
// ============================================

/**
 * Edge handle types for conditional branching.
 */
export type EdgeHandle = 'default' | 'true' | 'false' | 'error' | 'loop_body' | 'loop_done' | string // string for A/B variant IDs

/**
 * An edge connecting two nodes in the workflow graph.
 */
export interface WorkflowEdge {
  id: string
  source: string // Source node ID
  target: string // Target node ID
  sourceHandle?: EdgeHandle
  label?: string
}

// ============================================
// WORKFLOW CONFIG
// ============================================

/**
 * Complete workflow configuration.
 * This is what gets stored in the database as JSON.
 */
export interface WorkflowConfig {
  version: 2
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
}

// ============================================
// EXECUTION TYPES
// ============================================

/**
 * Result of executing a single node.
 */
export interface NodeExecutionResult {
  nodeId: string
  nodeType: WorkflowNodeType
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped'
  startedAt?: string
  completedAt?: string
  durationMs?: number
  output?: unknown
  error?: string
  // For condition nodes
  conditionMet?: boolean
  // For A/B split nodes
  selectedVariant?: string
  // For email/sms nodes
  recipientCount?: number
  sentCount?: number
  failedCount?: number
}

/**
 * Context available during workflow execution.
 * Contains variables that can be referenced in node configs.
 */
export interface ExecutionContext {
  // Trigger data
  trigger: {
    type: TriggerType
    data?: Record<string, unknown>
    insightId?: string
    promotionId?: string
  }
  // Target entity (vehicle, contact, etc.)
  entity?: {
    type: string
    id: string
    data: Record<string, unknown>
  }
  // Recipients
  recipients?: Array<{
    id: string
    email?: string
    phone?: string
    firstName?: string
    lastName?: string
    [key: string]: unknown
  }>
  // Variables set by previous nodes
  variables: Record<string, unknown>
  // AI generation outputs
  aiOutputs: Record<string, unknown>
  // Tenant context
  tenantId: string
  branchId?: string
  userId?: string
}

// ============================================
// API TYPES
// ============================================

/**
 * Parameters for listing workflows.
 */
export interface WorkflowListParams {
  status?: MarketingWorkflowStatus
  type?: MarketingWorkflowType
  branchId?: string
  search?: string
  page?: number
  limit?: number
}

/**
 * Parameters for creating a workflow.
 */
export interface CreateWorkflowParams {
  name: string
  description?: string
  workflowType?: MarketingWorkflowType
  triggerType: TriggerType
  triggerConfig?: Record<string, unknown>
  branchId?: string
  // Source tracking
  sourceInsightId?: string
  sourcePromotionId?: string
  // Audience
  audienceType?: string
  audienceConfig?: Record<string, unknown>
  // Entity context
  primaryEntity?: string
  entityId?: string
  contextVariables?: Record<string, unknown>
  // Initial workflow config
  nodes?: WorkflowNode[]
  edges?: WorkflowEdge[]
}

/**
 * Parameters for updating a workflow.
 */
export interface UpdateWorkflowParams {
  name?: string
  description?: string
  status?: MarketingWorkflowStatus
  triggerType?: TriggerType
  triggerConfig?: Record<string, unknown>
  cronExpression?: string
  timezone?: string
  audienceType?: string
  audienceConfig?: Record<string, unknown>
  primaryGoal?: string
  targetValue?: number
  nodes?: WorkflowNode[]
  edges?: WorkflowEdge[]
}

/**
 * Parameters for executing a workflow.
 */
export interface ExecuteWorkflowParams {
  workflowId: string
  triggeredBy?: string
  triggerData?: Record<string, unknown>
  dryRun?: boolean
}

/**
 * Workflow with related data for API responses.
 */
export interface WorkflowWithRelations {
  id: string
  tenantId: string
  branchId: string | null
  name: string
  description: string | null
  status: MarketingWorkflowStatus
  workflowType: MarketingWorkflowType
  version: number
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
  triggerType: string
  triggerConfig: Record<string, unknown> | null
  cronExpression: string | null
  timezone: string | null
  nextRunAt: Date | null
  sourceInsightId: string | null
  sourcePromotionId: string | null
  audienceType: string | null
  audienceConfig: Record<string, unknown> | null
  estimatedReach: number | null
  primaryEntity: string | null
  entityId: string | null
  contextVariables: Record<string, unknown> | null
  primaryGoal: string | null
  targetValue: number | null
  runCount: number
  lastRunAt: Date | null
  lastRunStatus: string | null
  createdBy: string | null
  createdAt: Date
  updatedAt: Date
  // Relations
  sourceInsight?: {
    id: string
    title: string
    type: string
  } | null
  sourcePromotion?: {
    id: string
    name: string
    type: string
  } | null
  createdByUser?: {
    id: string
    firstName: string
    lastName: string
  } | null
  _count?: {
    executions: number
  }
}

/**
 * Execution with workflow data for API responses.
 */
export interface ExecutionWithWorkflow {
  id: string
  workflowId: string
  tenantId: string
  status: WorkflowExecutionStatus
  executionPath: string[]
  currentNodeId: string | null
  nodeResults: NodeExecutionResult[]
  startedAt: Date | null
  completedAt: Date | null
  durationMs: number | null
  recipientCount: number | null
  successCount: number | null
  failureCount: number | null
  finalOutput: unknown
  error: string | null
  triggerData: Record<string, unknown> | null
  triggeredBy: string | null
  createdAt: Date
  // Relations
  workflow?: {
    id: string
    name: string
    workflowType: MarketingWorkflowType
  }
}

// ============================================
// TEMPLATE TYPES
// ============================================

/**
 * Pre-built workflow template.
 */
export interface WorkflowTemplate {
  id: string
  name: string
  description: string
  category: 'engagement' | 'nurture' | 'promotion' | 'event' | 'reactivation'
  previewImage?: string
  config: WorkflowConfig
  triggerType: TriggerType
  triggerConfig?: Record<string, unknown>
  tags: string[]
}
