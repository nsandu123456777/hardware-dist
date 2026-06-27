/**
 * Marketing Workflow Zod Schemas
 *
 * Validation schemas for workflow API requests.
 */

import { z } from 'zod'

// ============================================
// ENUMS
// ============================================

export const WorkflowNodeTypeSchema = z.enum([
  'trigger',
  'email',
  'sms',
  'whatsapp',
  'condition',
  'ab_split',
  'wait',
  'ai_generate',
  'crm_action',
  'webhook',
  'loop',
  'merge',
  'end',
])

export const TriggerTypeSchema = z.enum(['manual', 'schedule', 'insight', 'event', 'audience', 'webhook'])

export const ConditionOperatorSchema = z.enum([
  'equals',
  'not_equals',
  'contains',
  'not_contains',
  'greater_than',
  'less_than',
  'greater_than_or_equals',
  'less_than_or_equals',
  'is_empty',
  'is_not_empty',
  'starts_with',
  'ends_with',
  'matches_regex',
  'in_list',
  'not_in_list',
])

export const ConditionLogicSchema = z.enum(['AND', 'OR'])

export const MarketingWorkflowStatusSchema = z.enum([
  'draft',
  'scheduled',
  'active',
  'paused',
  'completed',
  'failed',
  'archived',
])

export const MarketingWorkflowTypeSchema = z.enum([
  'campaign',
  'automation',
  'sequence',
  'nurture',
  'triggered',
  'insight_action',
])

// ============================================
// CONDITION SCHEMAS
// ============================================

export const ConditionRuleSchema = z.object({
  field: z.string().min(1),
  operator: ConditionOperatorSchema,
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).optional(),
})

export const ConditionConfigSchema = z.object({
  logic: ConditionLogicSchema.default('AND'),
  rules: z.array(ConditionRuleSchema).min(1),
})

// ============================================
// NODE CONFIG SCHEMAS
// ============================================

export const TriggerNodeConfigSchema = z.object({
  triggerType: TriggerTypeSchema,
  cron: z.string().optional(),
  timezone: z.string().optional(),
  insightType: z.string().optional(),
  insightPriority: z.string().optional(),
  eventType: z.string().optional(),
  eventFilter: z.record(z.unknown()).optional(),
  audienceId: z.string().optional(),
  audienceFilter: ConditionConfigSchema.optional(),
})

export const EmailNodeConfigSchema = z.object({
  templateId: z.string().uuid().optional(),
  subject: z.string().min(1).max(200),
  body: z.string().min(1),
  fromName: z.string().optional(),
  replyTo: z.string().email().optional(),
  trackOpens: z.boolean().default(true),
  trackClicks: z.boolean().default(true),
  variantId: z.string().optional(),
})

export const SmsNodeConfigSchema = z.object({
  message: z.string().min(1).max(1600),
  senderId: z.string().optional(),
})

export const WhatsAppNodeConfigSchema = z.object({
  templateName: z.string().optional(),
  templateParams: z.record(z.string()).optional(),
  message: z.string().optional(),
})

export const ConditionNodeConfigSchema = z.object({
  condition: ConditionConfigSchema,
  trueBranch: z.string().optional(),
  falseBranch: z.string().optional(),
})

export const ABSplitNodeConfigSchema = z.object({
  variants: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        weight: z.number().min(0).max(100),
        nodeId: z.string().optional(),
      })
    )
    .min(2)
    .max(5),
  metric: z.enum(['opens', 'clicks', 'conversions', 'replies']),
  testDuration: z.number().positive().optional(),
  autoSelectWinner: z.boolean().default(false),
})

export const WaitNodeConfigSchema = z.object({
  duration: z.number().positive().optional(),
  unit: z.enum(['minutes', 'hours', 'days', 'weeks']).optional(),
  waitUntil: z.string().datetime().optional(),
  waitForEvent: z.string().optional(),
  eventTimeout: z.number().positive().optional(),
})

export const AIGenerateNodeConfigSchema = z.object({
  generationType: z.enum(['copy', 'image', 'subject_line', 'sms']),
  prompt: z.string().min(1),
  tone: z.enum(['professional', 'casual', 'urgent', 'friendly']).optional(),
  maxLength: z.number().positive().optional(),
  brandAssetId: z.string().uuid().optional(),
  imageStyle: z.string().optional(),
  dimensions: z
    .object({
      width: z.number().positive(),
      height: z.number().positive(),
    })
    .optional(),
  outputVariable: z.string().min(1),
})

export const CRMActionNodeConfigSchema = z.object({
  action: z.enum([
    'update_contact',
    'create_deal',
    'update_deal',
    'create_activity',
    'add_tag',
    'remove_tag',
    'update_lifecycle_stage',
    'assign_owner',
  ]),
  entityType: z.enum(['contact', 'deal', 'company']).optional(),
  fields: z.record(z.unknown()).optional(),
  tags: z.array(z.string()).optional(),
  ownerId: z.string().uuid().optional(),
  lifecycleStage: z.string().optional(),
})

export const WebhookNodeConfigSchema = z.object({
  url: z.string().url(),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  headers: z.record(z.string()).optional(),
  body: z.record(z.unknown()).optional(),
  retryOnFailure: z.boolean().default(false),
  maxRetries: z.number().int().min(0).max(5).default(3),
})

export const LoopNodeConfigSchema = z.object({
  collection: z.string().min(1),
  itemVariable: z.string().min(1),
  indexVariable: z.string().optional(),
  maxIterations: z.number().positive().optional(),
})

// Generic node config for extensibility
export const NodeConfigSchema = z.record(z.unknown())

// ============================================
// NODE & EDGE SCHEMAS
// ============================================

export const WorkflowNodeSchema = z.object({
  id: z.string().min(1),
  type: WorkflowNodeTypeSchema,
  label: z.string().optional(),
  description: z.string().optional(),
  config: NodeConfigSchema,
  position: z
    .object({
      x: z.number(),
      y: z.number(),
    })
    .optional(),
  onError: z.enum(['stop', 'continue', 'error_branch']).optional(),
  retryCount: z.number().int().min(0).max(5).optional(),
  retryDelayMs: z.number().int().min(0).optional(),
})

export const WorkflowEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
  sourceHandle: z.string().optional(),
  label: z.string().optional(),
})

export const WorkflowConfigSchema = z.object({
  version: z.literal(2),
  nodes: z.array(WorkflowNodeSchema),
  edges: z.array(WorkflowEdgeSchema),
})

// ============================================
// API REQUEST SCHEMAS
// ============================================

export const CreateWorkflowSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  workflowType: MarketingWorkflowTypeSchema.default('campaign'),
  triggerType: TriggerTypeSchema,
  triggerConfig: z.record(z.unknown()).optional(),
  branchId: z.string().uuid().optional(),
  sourceInsightId: z.string().uuid().optional(),
  sourcePromotionId: z.string().uuid().optional(),
  audienceType: z.string().optional(),
  audienceConfig: z.record(z.unknown()).optional(),
  primaryEntity: z.string().optional(),
  entityId: z.string().uuid().optional(),
  contextVariables: z.record(z.unknown()).optional(),
  nodes: z.array(WorkflowNodeSchema).default([]),
  edges: z.array(WorkflowEdgeSchema).default([]),
})

export const UpdateWorkflowSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional().nullable(),
  status: MarketingWorkflowStatusSchema.optional(),
  triggerType: TriggerTypeSchema.optional(),
  triggerConfig: z.record(z.unknown()).optional().nullable(),
  cronExpression: z.string().optional().nullable(),
  timezone: z.string().optional(),
  audienceType: z.string().optional().nullable(),
  audienceConfig: z.record(z.unknown()).optional().nullable(),
  primaryGoal: z.string().optional().nullable(),
  targetValue: z.number().optional().nullable(),
  nodes: z.array(WorkflowNodeSchema).optional(),
  edges: z.array(WorkflowEdgeSchema).optional(),
})

export const ListWorkflowsSchema = z.object({
  status: MarketingWorkflowStatusSchema.optional(),
  type: MarketingWorkflowTypeSchema.optional(),
  branchId: z.string().uuid().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export const ExecuteWorkflowSchema = z.object({
  triggerData: z.record(z.unknown()).optional(),
  dryRun: z.boolean().default(false),
})

export const ListExecutionsSchema = z.object({
  workflowId: z.string().uuid().optional(),
  status: z.enum(['pending', 'running', 'waiting_approval', 'completed', 'failed', 'cancelled']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

// ============================================
// TYPE EXPORTS
// ============================================

export type CreateWorkflowInput = z.infer<typeof CreateWorkflowSchema>
export type UpdateWorkflowInput = z.infer<typeof UpdateWorkflowSchema>
export type ListWorkflowsInput = z.infer<typeof ListWorkflowsSchema>
export type ExecuteWorkflowInput = z.infer<typeof ExecuteWorkflowSchema>
export type ListExecutionsInput = z.infer<typeof ListExecutionsSchema>
