# Marketing Workflow Builder - Comprehensive Implementation Plan

## Executive Summary

This plan consolidates the fragmented marketing module (7 sidebar items, 10+ pages) into a **unified workflow-based Marketing Hub** with a visual n8n-style campaign builder. The goal is to create a seamless pipeline from insights → campaigns → inquiries → deals.

**Current State:** ~60,000 lines of marketing code across 28 database models, 163 backend files, and multiple disconnected frontend pages.

**Target State:** Single Marketing entry point with visual workflow builder, preserving all functionality while enabling end-to-end campaign automation.

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Navigation Restructure](#2-navigation-restructure)
3. [Database Schema Changes](#3-database-schema-changes)
4. [Backend Implementation](#4-backend-implementation)
5. [Frontend Implementation](#5-frontend-implementation)
6. [Component Porting from zorah-workflows](#6-component-porting-from-zorah-workflows)
7. [Migration Strategy](#7-migration-strategy)
8. [File Reference Index](#8-file-reference-index)
9. [Implementation Phases](#9-implementation-phases)

---

## 1. Architecture Overview

### Current Architecture (Fragmented)

```
Sidebar:
├── Marketing              → /marketing (MarketingCommandCenter.tsx)
├── Insights               → /marketing/insights (Insights.tsx)
├── Promotions Hub         → /marketing/promotions (Promotions.tsx)
├── Inquiry Queue          → /marketing/inquiries (InquiryQueue.tsx)
├── Marketing Analytics    → /marketing/analytics (Analytics.tsx)
├── Marketing Reports      → /marketing/reports (Reports.tsx)
└── Campaigns              → /campaigns (in settings: Campaigns.tsx, CampaignBuilder.tsx)

Additional:
├── Sequences              → /sequences (Sequences.tsx, SequenceDetail.tsx)
└── Automations            → /automations (uses useGroupAutomations.ts)
```

### Target Architecture (Unified)

```
Sidebar:
└── Marketing              → /marketing (Single entry point)

Within /marketing:
┌─────────────────────────────────────────────────────────────────────────────┐
│  MARKETING                                                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│  [Dashboard] [Workflows] [Inquiries] [Performance]           [Settings ⚙️]  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  Dashboard:    Command center with insights, pipeline health, quick actions │
│  Workflows:    Visual campaign builder + campaign list (n8n-style)          │
│  Inquiries:    Inquiry queue (preserved from current)                       │
│  Performance:  Analytics + Reports (merged)                                 │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           DATA SOURCES                                       │
├─────────────────────────────────────────────────────────────────────────────┤
│ Vehicles │ Contacts │ Deals │ Trade-Ins │ Test Drives │ F&I │ Promotions   │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         RESEARCH AGENTS                                      │
├─────────────────────────────────────────────────────────────────────────────┤
│ InventoryIntelligence │ CustomerLifecycle │ MarketIntelligence              │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    INSIGHTS (Actionable Recommendations)                     │
├─────────────────────────────────────────────────────────────────────────────┤
│ Type: stale_inventory, price_adjustment, lease_expiry, trade_in_opportunity │
│ Status: new → reviewed → actioned/dismissed                                 │
│ Actions: [Create Campaign] [Create Promotion] [Create Task] [Dismiss]       │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                    ┌───────────────┴───────────────┐
                    ▼                               ▼
┌─────────────────────────────┐   ┌─────────────────────────────────────────┐
│      PROMOTIONAL OFFERS      │   │         CAMPAIGN WORKFLOWS              │
├─────────────────────────────┤   ├─────────────────────────────────────────┤
│ Discount, Trade-In Bonus,   │   │ Visual workflow with nodes:             │
│ Finance Special, etc.       │   │ Trigger → Actions → Conditions → End    │
│ Linked to source insight    │   │                                         │
└─────────────────────────────┘   │ Node Types:                             │
              │                   │ • Triggers: Insight, Schedule, Event    │
              │                   │ • Channels: Email, SMS, WhatsApp, Ad    │
              │                   │ • Logic: A/B Split, Wait, Filter        │
              │                   │ • AI: Generate Copy, Generate Image     │
              └──────────────────▶│ • CRM: Create Deal, Create Task         │
                                  └─────────────────────────────────────────┘
                                                    │
                                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         CAMPAIGN EXECUTION                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│ Audience Building → Content Generation → Multi-Channel Delivery → Tracking  │
└─────────────────────────────────────────────────────────────────────────────┘
                                                    │
                                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                    INQUIRY HANDLING (Preserved)                              │
├─────────────────────────────────────────────────────────────────────────────┤
│ Sources: AutoTrader, Cars.co.za, Facebook, Website, Email, WhatsApp        │
│ AI Classification → Routing → Response (with approval) → Deal Conversion   │
└─────────────────────────────────────────────────────────────────────────────┘
                                                    │
                                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         CRM INTEGRATION                                      │
├─────────────────────────────────────────────────────────────────────────────┤
│ Contact updated │ Deal created │ Task assigned │ Activity logged            │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Navigation Restructure

### Files to Modify

**`/frontend/src/lib/constants.ts`** (lines 218-229)

Current:
```typescript
{
  id: 'marketing',
  label: 'Marketing',
  items: [
    '/marketing',
    '/marketing/insights',
    '/marketing/promotions',
    '/marketing/inquiries',
    '/marketing/analytics',
    '/marketing/reports',
    '/campaigns',
  ],
},
```

Target:
```typescript
{
  id: 'marketing',
  label: 'Marketing',
  items: [
    '/marketing',           // Single entry - tabs handle sub-navigation
  ],
},
```

### URL Structure

| Current URL | Target URL | Notes |
|-------------|------------|-------|
| `/marketing` | `/marketing` | Keep - becomes main hub |
| `/marketing/insights` | `/marketing?tab=dashboard` | Merge into dashboard |
| `/marketing/promotions` | `/marketing?tab=workflows` | Accessed via workflow context |
| `/marketing/inquiries` | `/marketing?tab=inquiries` | Keep as dedicated tab |
| `/marketing/analytics` | `/marketing?tab=performance` | Merge with reports |
| `/marketing/reports` | `/marketing?tab=performance` | Merge with analytics |
| `/campaigns` | `/marketing?tab=workflows` | Deprecated - use workflow builder |
| `/settings/campaigns` | `/marketing?tab=workflows` | Deprecated |
| `/sequences` | `/marketing?tab=workflows` | Sequences become workflow templates |

### Backward Compatibility

Add redirects in `App.tsx` router:
```typescript
// Redirect legacy marketing routes to new unified hub
<Route path="/marketing/insights" element={<Navigate to="/marketing?tab=dashboard" replace />} />
<Route path="/marketing/promotions" element={<Navigate to="/marketing?tab=workflows" replace />} />
<Route path="/marketing/analytics" element={<Navigate to="/marketing?tab=performance" replace />} />
<Route path="/marketing/reports" element={<Navigate to="/marketing?tab=performance" replace />} />
<Route path="/campaigns" element={<Navigate to="/marketing?tab=workflows" replace />} />
<Route path="/sequences" element={<Navigate to="/marketing?tab=workflows" replace />} />
```

---

## 3. Database Schema Changes

### New Model: MarketingWorkflow

Add to `/backend/prisma/schema.prisma`:

```prisma
// Marketing Workflow - Visual campaign builder workflows
model MarketingWorkflow {
  id                String   @id @default(uuid())
  tenantId          String   @map("tenant_id")
  branchId          String?  @map("branch_id")

  // Metadata
  name              String
  description       String?
  status            MarketingWorkflowStatus @default(draft)
  workflowType      MarketingWorkflowType   @default(campaign)

  // Workflow Definition (V2 graph-based)
  version           Int      @default(2)
  nodes             Json     // WorkflowNode[]
  edges             Json     // WorkflowEdge[]

  // Trigger Configuration
  triggerType       String   @map("trigger_type")  // manual, schedule, insight, event, audience
  triggerConfig     Json?    @map("trigger_config")

  // Schedule (for scheduled workflows)
  cronExpression    String?  @map("cron_expression")
  timezone          String?  @default("Africa/Johannesburg")
  nextRunAt         DateTime? @map("next_run_at")

  // Source Tracking
  sourceInsightId   String?  @map("source_insight_id")
  sourcePromotionId String?  @map("source_promotion_id")

  // Audience/Target
  audienceType      String?  @map("audience_type")  // dynamic_group, segment, list, all
  audienceConfig    Json?    @map("audience_config")
  estimatedReach    Int?     @map("estimated_reach")

  // Context (entity this workflow operates on)
  primaryEntity     String?  @map("primary_entity")  // vehicle, contact, promotion
  entityId          String?  @map("entity_id")
  contextVariables  Json?    @map("context_variables")

  // Goals & Metrics
  primaryGoal       String?  @map("primary_goal")  // opens, clicks, conversions, replies
  targetValue       Decimal? @map("target_value")

  // Execution Stats
  runCount          Int      @default(0) @map("run_count")
  lastRunAt         DateTime? @map("last_run_at")
  lastRunStatus     String?  @map("last_run_status")

  // Audit
  createdBy         String?  @map("created_by")
  createdAt         DateTime @default(now()) @map("created_at")
  updatedAt         DateTime @updatedAt @map("updated_at")

  // Relations
  tenant            Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  branch            Branch?  @relation(fields: [branchId], references: [id])
  sourceInsight     MarketingHubInsight? @relation(fields: [sourceInsightId], references: [id])
  sourcePromotion   MarketingHubPromotionalOffer? @relation(fields: [sourcePromotionId], references: [id])
  createdByUser     User?    @relation(fields: [createdBy], references: [id])
  executions        MarketingWorkflowExecution[]

  @@index([tenantId])
  @@index([status])
  @@index([triggerType])
  @@index([nextRunAt])
  @@map("marketing_workflows")
}

enum MarketingWorkflowStatus {
  draft
  scheduled
  active
  paused
  completed
  archived
}

enum MarketingWorkflowType {
  campaign        // One-time or recurring campaign
  sequence        // Multi-step drip sequence
  triggered       // Event-triggered automation
  insight_action  // Created from insight action
}

// Workflow Execution - Tracks each run of a workflow
model MarketingWorkflowExecution {
  id              String   @id @default(uuid())
  workflowId      String   @map("workflow_id")
  tenantId        String   @map("tenant_id")

  // Execution State
  status          WorkflowExecutionStatus @default(pending)
  executionPath   String[] @map("execution_path")  // Node IDs in order executed
  currentNodeId   String?  @map("current_node_id")

  // Node Results
  nodeResults     Json     @map("node_results")  // NodeExecutionResult[]

  // Timing
  startedAt       DateTime? @map("started_at")
  completedAt     DateTime? @map("completed_at")
  durationMs      Int?     @map("duration_ms")

  // Results
  recipientCount  Int?     @map("recipient_count")
  successCount    Int?     @map("success_count")
  failureCount    Int?     @map("failure_count")
  finalOutput     Json?    @map("final_output")
  error           String?

  // Trigger Context
  triggerData     Json?    @map("trigger_data")  // Data from trigger (insight, webhook, etc.)

  // Audit
  triggeredBy     String?  @map("triggered_by")  // user_id or 'system'
  createdAt       DateTime @default(now()) @map("created_at")

  // Relations
  workflow        MarketingWorkflow @relation(fields: [workflowId], references: [id], onDelete: Cascade)
  tenant          Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@index([workflowId])
  @@index([tenantId])
  @@index([status])
  @@index([startedAt])
  @@map("marketing_workflow_executions")
}

enum WorkflowExecutionStatus {
  pending
  running
  waiting_approval
  completed
  failed
  cancelled
}
```

### Extend Existing Models

**MarketingHubInsight** - Add workflow relation:
```prisma
// Add to MarketingHubInsight model
createdWorkflows  MarketingWorkflow[] @relation("InsightWorkflows")
```

**MarketingHubPromotionalOffer** - Add workflow relation:
```prisma
// Add to MarketingHubPromotionalOffer model
createdWorkflows  MarketingWorkflow[] @relation("PromotionWorkflows")
```

### Migration Notes

1. Existing `MarketingHubCampaign` data can be migrated to `MarketingWorkflow`
2. Existing `Sequence` data can be migrated to `MarketingWorkflow` with type='sequence'
3. Keep legacy models for backward compatibility during transition

---

## 4. Backend Implementation

### 4.1 New Workflow Module

Create: `/backend/src/modules/automotive/marketing-hub/workflows/`

```
workflows/
├── workflow.service.ts          # Core CRUD and execution
├── workflow.controller.ts       # HTTP handlers
├── workflow.routes.ts           # Route definitions
├── workflow.schema.ts           # Zod validation schemas
├── workflow.types.ts            # TypeScript types
├── index.ts                     # Module exports
│
├── execution/                   # Workflow execution engine
│   ├── executor.ts              # Main execution orchestrator
│   ├── node-handlers/           # Per-node-type execution handlers
│   │   ├── trigger.handler.ts
│   │   ├── email.handler.ts
│   │   ├── sms.handler.ts
│   │   ├── condition.handler.ts
│   │   ├── ab-split.handler.ts
│   │   ├── wait.handler.ts
│   │   ├── ai-generate.handler.ts
│   │   ├── crm-action.handler.ts
│   │   └── index.ts
│   ├── context.ts               # Execution context management
│   └── variable-resolver.ts     # {{variable}} resolution
│
├── scheduler/                   # Cron-based scheduling
│   ├── workflow-scheduler.ts
│   └── cron-utils.ts
│
└── templates/                   # Pre-built workflow templates
    ├── template.service.ts
    └── default-templates.ts
```

### 4.2 Workflow Service

**`workflow.service.ts`** - Core service implementation:

```typescript
import { TenantContext } from '@/types/tenant';
import { prisma } from '@/lib/prisma';
import { WorkflowExecutor } from './execution/executor';
import { WorkflowScheduler } from './scheduler/workflow-scheduler';

export class WorkflowService {
  private executor: WorkflowExecutor;
  private scheduler: WorkflowScheduler;

  constructor() {
    this.executor = new WorkflowExecutor();
    this.scheduler = new WorkflowScheduler();
  }

  // ==================== CRUD ====================

  async list(ctx: TenantContext, params: WorkflowListParams) {
    return prisma.marketingWorkflow.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(params.status && { status: params.status }),
        ...(params.type && { workflowType: params.type }),
        ...(params.branchId && { branchId: params.branchId }),
      },
      include: {
        sourceInsight: { select: { id: true, title: true, type: true } },
        sourcePromotion: { select: { id: true, name: true, type: true } },
        createdByUser: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { executions: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getById(ctx: TenantContext, id: string) {
    return prisma.marketingWorkflow.findFirst({
      where: { id, tenantId: ctx.tenantId },
      include: {
        sourceInsight: true,
        sourcePromotion: true,
        executions: {
          take: 10,
          orderBy: { startedAt: 'desc' },
        },
      },
    });
  }

  async create(ctx: TenantContext, data: CreateWorkflowInput) {
    const workflow = await prisma.marketingWorkflow.create({
      data: {
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        createdBy: ctx.userId,
        ...data,
        // Calculate next run if scheduled
        nextRunAt: data.triggerType === 'schedule' && data.cronExpression
          ? this.scheduler.calculateNextRun(data.cronExpression, data.timezone)
          : null,
      },
    });

    // Register with scheduler if needed
    if (workflow.status === 'active' && workflow.triggerType === 'schedule') {
      await this.scheduler.registerWorkflow(workflow);
    }

    return workflow;
  }

  async update(ctx: TenantContext, id: string, data: UpdateWorkflowInput) {
    const existing = await this.getById(ctx, id);
    if (!existing) throw new Error('Workflow not found');

    const workflow = await prisma.marketingWorkflow.update({
      where: { id },
      data: {
        ...data,
        updatedAt: new Date(),
        // Recalculate next run if schedule changed
        ...(data.cronExpression && {
          nextRunAt: this.scheduler.calculateNextRun(
            data.cronExpression,
            data.timezone || existing.timezone
          ),
        }),
      },
    });

    // Update scheduler registration
    await this.scheduler.updateWorkflow(workflow);

    return workflow;
  }

  async delete(ctx: TenantContext, id: string) {
    const workflow = await this.getById(ctx, id);
    if (!workflow) throw new Error('Workflow not found');

    // Unregister from scheduler
    await this.scheduler.unregisterWorkflow(id);

    return prisma.marketingWorkflow.delete({ where: { id } });
  }

  // ==================== EXECUTION ====================

  async execute(ctx: TenantContext, id: string, triggerData?: Record<string, unknown>) {
    const workflow = await this.getById(ctx, id);
    if (!workflow) throw new Error('Workflow not found');
    if (workflow.status !== 'active' && workflow.status !== 'draft') {
      throw new Error('Workflow is not executable');
    }

    return this.executor.execute(ctx, workflow, triggerData);
  }

  async getExecution(ctx: TenantContext, executionId: string) {
    return prisma.marketingWorkflowExecution.findFirst({
      where: { id: executionId, tenantId: ctx.tenantId },
      include: {
        workflow: { select: { id: true, name: true } },
      },
    });
  }

  async listExecutions(ctx: TenantContext, workflowId: string, params: ExecutionListParams) {
    return prisma.marketingWorkflowExecution.findMany({
      where: {
        workflowId,
        tenantId: ctx.tenantId,
        ...(params.status && { status: params.status }),
      },
      orderBy: { startedAt: 'desc' },
      take: params.limit || 20,
      skip: params.offset || 0,
    });
  }

  // ==================== INSIGHT ACTIONS ====================

  async createFromInsight(ctx: TenantContext, insightId: string, actionType: string) {
    const insight = await prisma.marketingHubInsight.findFirst({
      where: { id: insightId, tenantId: ctx.tenantId },
    });
    if (!insight) throw new Error('Insight not found');

    const suggestedAction = (insight.suggestedAction as any)?.[actionType];
    if (!suggestedAction) throw new Error('No suggested action of this type');

    // Build workflow from insight's suggested action
    const workflowConfig = this.buildWorkflowFromInsight(insight, suggestedAction);

    const workflow = await this.create(ctx, {
      name: `${insight.title} - ${actionType}`,
      description: `Auto-generated from insight: ${insight.description}`,
      workflowType: 'insight_action',
      triggerType: 'manual',
      sourceInsightId: insightId,
      ...workflowConfig,
    });

    // Mark insight as actioned
    await prisma.marketingHubInsight.update({
      where: { id: insightId },
      data: {
        status: 'actioned',
        actionedAt: new Date(),
      },
    });

    return workflow;
  }

  private buildWorkflowFromInsight(insight: any, action: any): Partial<CreateWorkflowInput> {
    // Build nodes based on action type
    const nodes: WorkflowNode[] = [];
    const edges: WorkflowEdge[] = [];

    // Start with trigger node
    nodes.push({
      id: 'trigger',
      type: 'trigger',
      label: 'Start',
      config: {},
    });

    // Add action node based on insight type
    switch (action.type) {
      case 'create_campaign':
        nodes.push({
          id: 'email',
          type: 'action',
          action_type: 'send_email',
          label: 'Send Email',
          config: {
            subject: action.parameters?.subject || `Special Offer: ${insight.title}`,
            template: 'price_drop_alert',
            dynamicFields: {
              vehicleId: action.parameters?.vehicleId,
              discount: action.parameters?.suggestedReduction,
            },
          },
        });
        edges.push({ id: 'e1', source: 'trigger', target: 'email' });
        break;

      case 'update_price':
        nodes.push({
          id: 'update',
          type: 'action',
          action_type: 'crm_update',
          label: 'Update Vehicle Price',
          config: {
            entity: 'vehicle',
            entityId: action.parameters?.vehicleId,
            field: 'listPrice',
            value: action.parameters?.newPrice,
          },
        });
        edges.push({ id: 'e1', source: 'trigger', target: 'update' });
        break;

      case 'create_task':
        nodes.push({
          id: 'task',
          type: 'action',
          action_type: 'create_task',
          label: 'Create Follow-up Task',
          config: {
            title: action.parameters?.title || `Follow up: ${insight.title}`,
            assignTo: action.parameters?.assignTo,
            dueIn: action.parameters?.dueIn || '24h',
          },
        });
        edges.push({ id: 'e1', source: 'trigger', target: 'task' });
        break;
    }

    // Add end node
    nodes.push({ id: 'end', type: 'end', label: 'End', config: {} });
    edges.push({ id: 'e-end', source: nodes[nodes.length - 2].id, target: 'end' });

    return {
      nodes: nodes as any,
      edges: edges as any,
      audienceType: action.parameters?.audienceType || 'segment',
      audienceConfig: action.parameters?.audience || {},
      primaryEntity: insight.targetType,
      entityId: insight.targetId,
    };
  }

  // ==================== TEMPLATES ====================

  async listTemplates(ctx: TenantContext) {
    // Return both system templates and user-created templates
    return [
      ...getDefaultTemplates(),
      ...(await prisma.marketingWorkflow.findMany({
        where: {
          tenantId: ctx.tenantId,
          status: 'archived', // Archived workflows can serve as templates
          // Or add a separate isTemplate flag
        },
      })),
    ];
  }

  async createFromTemplate(ctx: TenantContext, templateId: string, overrides: Partial<CreateWorkflowInput>) {
    const template = await this.getById(ctx, templateId);
    if (!template) {
      // Check system templates
      const systemTemplate = getDefaultTemplates().find(t => t.id === templateId);
      if (!systemTemplate) throw new Error('Template not found');
      return this.create(ctx, { ...systemTemplate, ...overrides });
    }

    return this.create(ctx, {
      name: overrides.name || `Copy of ${template.name}`,
      description: template.description,
      workflowType: template.workflowType,
      triggerType: template.triggerType,
      triggerConfig: template.triggerConfig as any,
      nodes: template.nodes as any,
      edges: template.edges as any,
      audienceType: template.audienceType,
      audienceConfig: template.audienceConfig as any,
      ...overrides,
    });
  }
}
```

### 4.3 Workflow Executor

**`execution/executor.ts`**:

```typescript
import { TenantContext } from '@/types/tenant';
import { prisma } from '@/lib/prisma';
import { NodeHandler, getNodeHandler } from './node-handlers';
import { ExecutionContext } from './context';
import { resolveVariables } from './variable-resolver';

export class WorkflowExecutor {
  async execute(
    ctx: TenantContext,
    workflow: MarketingWorkflow,
    triggerData?: Record<string, unknown>
  ): Promise<MarketingWorkflowExecution> {
    // Create execution record
    const execution = await prisma.marketingWorkflowExecution.create({
      data: {
        workflowId: workflow.id,
        tenantId: ctx.tenantId,
        status: 'running',
        startedAt: new Date(),
        triggerData: triggerData || {},
        nodeResults: [],
        executionPath: [],
        triggeredBy: ctx.userId || 'system',
      },
    });

    try {
      // Build execution context
      const execContext = new ExecutionContext({
        tenantId: ctx.tenantId,
        branchId: ctx.branchId,
        userId: ctx.userId,
        workflowId: workflow.id,
        executionId: execution.id,
        triggerData,
        variables: {},
      });

      // Get nodes and edges from workflow
      const nodes = workflow.nodes as WorkflowNode[];
      const edges = workflow.edges as WorkflowEdge[];

      // Find trigger node
      const triggerNode = nodes.find(n => n.type === 'trigger');
      if (!triggerNode) throw new Error('No trigger node found');

      // Execute starting from trigger
      const result = await this.executeNode(
        execContext,
        triggerNode,
        nodes,
        edges,
        []
      );

      // Update execution record with results
      await prisma.marketingWorkflowExecution.update({
        where: { id: execution.id },
        data: {
          status: 'completed',
          completedAt: new Date(),
          durationMs: Date.now() - execution.startedAt!.getTime(),
          executionPath: result.path,
          nodeResults: result.nodeResults,
          finalOutput: result.output,
          successCount: result.successCount,
          failureCount: result.failureCount,
        },
      });

      // Update workflow run stats
      await prisma.marketingWorkflow.update({
        where: { id: workflow.id },
        data: {
          runCount: { increment: 1 },
          lastRunAt: new Date(),
          lastRunStatus: 'completed',
        },
      });

      return prisma.marketingWorkflowExecution.findUnique({
        where: { id: execution.id },
      }) as Promise<MarketingWorkflowExecution>;

    } catch (error) {
      // Update execution as failed
      await prisma.marketingWorkflowExecution.update({
        where: { id: execution.id },
        data: {
          status: 'failed',
          completedAt: new Date(),
          durationMs: Date.now() - execution.startedAt!.getTime(),
          error: (error as Error).message,
        },
      });

      // Update workflow run stats
      await prisma.marketingWorkflow.update({
        where: { id: workflow.id },
        data: {
          runCount: { increment: 1 },
          lastRunAt: new Date(),
          lastRunStatus: 'failed',
        },
      });

      throw error;
    }
  }

  private async executeNode(
    ctx: ExecutionContext,
    node: WorkflowNode,
    allNodes: WorkflowNode[],
    allEdges: WorkflowEdge[],
    pathSoFar: string[]
  ): Promise<ExecutionResult> {
    const newPath = [...pathSoFar, node.id];
    const nodeResults: NodeExecutionResult[] = [];

    // Get handler for this node type
    const handler = getNodeHandler(node.type, node.action_type);
    if (!handler) {
      throw new Error(`No handler for node type: ${node.type}/${node.action_type}`);
    }

    // Resolve variables in node config
    const resolvedConfig = resolveVariables(node.config, ctx.variables);

    // Execute the node
    const startTime = Date.now();
    let result: NodeHandlerResult;

    try {
      result = await handler.execute(ctx, { ...node, config: resolvedConfig });

      nodeResults.push({
        node_id: node.id,
        node_type: node.type,
        action_type: node.action_type,
        status: 'completed',
        output: result.output,
        duration_ms: Date.now() - startTime,
        condition_met: result.conditionMet,
      });

      // Store output in context for use by subsequent nodes
      ctx.variables[node.id] = result.output;

    } catch (error) {
      nodeResults.push({
        node_id: node.id,
        node_type: node.type,
        action_type: node.action_type,
        status: 'failed',
        error: (error as Error).message,
        duration_ms: Date.now() - startTime,
      });

      // Check error handling strategy
      if (node.on_error === 'continue') {
        // Continue to next node despite error
      } else if (node.on_error === 'error_branch') {
        // Follow error edge if exists
        const errorEdge = allEdges.find(e => e.source === node.id && e.source_handle === 'error');
        if (errorEdge) {
          const errorNode = allNodes.find(n => n.id === errorEdge.target);
          if (errorNode) {
            const errorResult = await this.executeNode(ctx, errorNode, allNodes, allEdges, newPath);
            return {
              path: [...newPath, ...errorResult.path],
              nodeResults: [...nodeResults, ...errorResult.nodeResults],
              output: errorResult.output,
              successCount: errorResult.successCount,
              failureCount: errorResult.failureCount + 1,
            };
          }
        }
      }

      // Default: stop execution
      if (node.on_error !== 'continue') {
        throw error;
      }
    }

    // Find next node(s) to execute
    const outgoingEdges = allEdges.filter(e => e.source === node.id);

    if (outgoingEdges.length === 0) {
      // End of workflow
      return {
        path: newPath,
        nodeResults,
        output: result?.output,
        successCount: 1,
        failureCount: 0,
      };
    }

    // Handle condition nodes (multiple outgoing edges)
    if (node.type === 'condition' || node.action_type === 'ab_split') {
      // Determine which edge to follow based on condition result
      const edgeToFollow = outgoingEdges.find(e => {
        if (result?.conditionMet === true && e.source_handle === 'true') return true;
        if (result?.conditionMet === false && e.source_handle === 'false') return true;
        // For A/B split, conditionMet contains the variant ID
        if (e.source_handle === result?.conditionMet) return true;
        return false;
      }) || outgoingEdges.find(e => e.source_handle === 'default');

      if (edgeToFollow) {
        const nextNode = allNodes.find(n => n.id === edgeToFollow.target);
        if (nextNode) {
          const nextResult = await this.executeNode(ctx, nextNode, allNodes, allEdges, newPath);
          return {
            path: [...newPath, ...nextResult.path],
            nodeResults: [...nodeResults, ...nextResult.nodeResults],
            output: nextResult.output,
            successCount: nextResult.successCount + 1,
            failureCount: nextResult.failureCount,
          };
        }
      }
    }

    // Standard flow - follow default edge
    const defaultEdge = outgoingEdges.find(e => !e.source_handle || e.source_handle === 'default');
    if (defaultEdge) {
      const nextNode = allNodes.find(n => n.id === defaultEdge.target);
      if (nextNode) {
        const nextResult = await this.executeNode(ctx, nextNode, allNodes, allEdges, newPath);
        return {
          path: [...newPath, ...nextResult.path],
          nodeResults: [...nodeResults, ...nextResult.nodeResults],
          output: nextResult.output,
          successCount: nextResult.successCount + 1,
          failureCount: nextResult.failureCount,
        };
      }
    }

    return {
      path: newPath,
      nodeResults,
      output: result?.output,
      successCount: 1,
      failureCount: 0,
    };
  }
}
```

### 4.4 Node Handlers

Create individual handlers in `execution/node-handlers/`:

**`email.handler.ts`**:
```typescript
import { NodeHandler, NodeHandlerResult } from './types';
import { ExecutionContext } from '../context';
import { campaignService } from '../../campaigns/campaign.service';
import { creativeService } from '../../creatives/creative.service';

export const emailHandler: NodeHandler = {
  type: 'action',
  actionType: 'send_email',

  async execute(ctx: ExecutionContext, node: WorkflowNode): Promise<NodeHandlerResult> {
    const config = node.config as EmailNodeConfig;

    // Get audience from context or node config
    const recipients = await this.getRecipients(ctx, config);

    // Generate or get email content
    let content = config.content;
    if (config.useAI) {
      content = await creativeService.generateEmailContent(ctx.tenantContext, {
        subject: config.subject,
        prompt: config.aiPrompt,
        context: ctx.variables,
      });
    }

    // Send emails via campaign service
    const result = await campaignService.sendBatch(ctx.tenantContext, {
      recipients,
      subject: config.subject,
      content,
      fromName: config.fromName,
      replyTo: config.replyTo,
      trackOpens: config.trackOpens ?? true,
      trackClicks: config.trackClicks ?? true,
    });

    return {
      output: {
        sent: result.sent,
        failed: result.failed,
        recipientCount: recipients.length,
      },
    };
  },

  async getRecipients(ctx: ExecutionContext, config: EmailNodeConfig) {
    if (config.recipientType === 'from_trigger') {
      // Recipients come from trigger data (e.g., insight target)
      return ctx.triggerData?.recipients || [];
    }
    if (config.recipientType === 'dynamic_group') {
      // Query dynamic group
      return await getDynamicGroupMembers(ctx.tenantId, config.dynamicGroupId);
    }
    if (config.recipientType === 'segment') {
      // Query segment
      return await getSegmentContacts(ctx.tenantId, config.segmentConfig);
    }
    return [];
  },
};
```

**`condition.handler.ts`**:
```typescript
export const conditionHandler: NodeHandler = {
  type: 'condition',

  async execute(ctx: ExecutionContext, node: WorkflowNode): Promise<NodeHandlerResult> {
    const config = node.config as ConditionNodeConfig;

    // Evaluate condition rules
    const conditionMet = evaluateCondition(config.rules, ctx.variables, config.logic);

    return {
      output: { conditionMet },
      conditionMet,
    };
  },
};

function evaluateCondition(
  rules: ConditionRule[],
  variables: Record<string, any>,
  logic: 'AND' | 'OR' = 'AND'
): boolean {
  const results = rules.map(rule => {
    const fieldValue = getNestedValue(variables, rule.field);
    return evaluateRule(fieldValue, rule.operator, rule.value);
  });

  return logic === 'AND'
    ? results.every(r => r)
    : results.some(r => r);
}
```

**`ab-split.handler.ts`**:
```typescript
export const abSplitHandler: NodeHandler = {
  type: 'action',
  actionType: 'ab_split',

  async execute(ctx: ExecutionContext, node: WorkflowNode): Promise<NodeHandlerResult> {
    const config = node.config as ABSplitNodeConfig;

    // Determine variant based on percentage split
    const random = Math.random() * 100;
    let cumulative = 0;
    let selectedVariant = config.variants[0].id;

    for (const variant of config.variants) {
      cumulative += variant.percentage;
      if (random <= cumulative) {
        selectedVariant = variant.id;
        break;
      }
    }

    // Log variant assignment for analytics
    await logVariantAssignment(ctx.executionId, node.id, selectedVariant);

    return {
      output: { variant: selectedVariant },
      conditionMet: selectedVariant, // Used to determine which edge to follow
    };
  },
};
```

### 4.5 API Routes

**`workflow.routes.ts`**:

```typescript
import { FastifyInstance } from 'fastify';
import { WorkflowController } from './workflow.controller';

export async function workflowRoutes(fastify: FastifyInstance) {
  const controller = new WorkflowController();

  // CRUD
  fastify.get('/workflows', controller.list);
  fastify.get('/workflows/:id', controller.getById);
  fastify.post('/workflows', controller.create);
  fastify.put('/workflows/:id', controller.update);
  fastify.delete('/workflows/:id', controller.delete);

  // Execution
  fastify.post('/workflows/:id/execute', controller.execute);
  fastify.get('/workflows/:id/executions', controller.listExecutions);
  fastify.get('/executions/:executionId', controller.getExecution);

  // Insight actions
  fastify.post('/insights/:insightId/create-workflow', controller.createFromInsight);

  // Templates
  fastify.get('/workflow-templates', controller.listTemplates);
  fastify.post('/workflow-templates/:templateId/create', controller.createFromTemplate);

  // Audience preview
  fastify.post('/workflows/preview-audience', controller.previewAudience);

  // Node-specific
  fastify.post('/workflows/generate-content', controller.generateContent);
  fastify.post('/workflows/preview-email', controller.previewEmail);
}
```

---

## 5. Frontend Implementation

### 5.1 New Page Structure

Replace multiple pages with single unified Marketing page:

**`/frontend/src/pages/Marketing.tsx`** (New - replaces MarketingCommandCenter.tsx):

```typescript
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { PageContainer } from '@/components/layout/PageContainer'
import { MarketingDashboard } from '@/components/marketing/MarketingDashboard'
import { WorkflowsTab } from '@/components/marketing/WorkflowsTab'
import { InquiriesTab } from '@/components/marketing/InquiriesTab'
import { PerformanceTab } from '@/components/marketing/PerformanceTab'
import { Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'

const TABS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'workflows', label: 'Workflows' },
  { id: 'inquiries', label: 'Inquiries' },
  { id: 'performance', label: 'Performance' },
] as const

type TabId = typeof TABS[number]['id']

export default function Marketing() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = (searchParams.get('tab') as TabId) || 'dashboard'

  const setActiveTab = (tab: TabId) => {
    setSearchParams({ tab })
  }

  return (
    <PageContainer>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Marketing</h1>
          <p className="text-muted-foreground">
            Manage campaigns, track inquiries, and analyze performance
          </p>
        </div>
        <Button variant="outline" size="sm">
          <Settings className="h-4 w-4 mr-2" />
          Settings
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabId)}>
        <TabsList className="mb-6">
          {TABS.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="dashboard">
          <MarketingDashboard />
        </TabsContent>

        <TabsContent value="workflows">
          <WorkflowsTab />
        </TabsContent>

        <TabsContent value="inquiries">
          <InquiriesTab />
        </TabsContent>

        <TabsContent value="performance">
          <PerformanceTab />
        </TabsContent>
      </Tabs>
    </PageContainer>
  )
}
```

### 5.2 Component Structure

Create new components directory:

```
/frontend/src/components/marketing/
├── MarketingDashboard.tsx       # Dashboard tab (insights + quick actions)
├── WorkflowsTab.tsx             # Workflows list + builder
├── InquiriesTab.tsx             # Inquiry queue (from existing)
├── PerformanceTab.tsx           # Analytics + Reports merged
│
├── dashboard/
│   ├── InsightCards.tsx         # Actionable insight cards
│   ├── PipelineHealth.tsx       # Pipeline visualization
│   ├── QuickActions.tsx         # Quick action buttons
│   └── RecentActivity.tsx       # Activity feed
│
├── workflows/
│   ├── WorkflowList.tsx         # Campaign/workflow list
│   ├── WorkflowBuilder.tsx      # Main builder container
│   ├── WorkflowCanvas.tsx       # Ported from zorah-workflows
│   ├── WorkflowSidebar.tsx      # Node palette + settings
│   ├── NodeEditorPanel.tsx      # Node configuration panel
│   └── nodes/                   # Marketing-specific nodes
│       ├── TriggerNode.tsx
│       ├── EmailNode.tsx
│       ├── SMSNode.tsx
│       ├── ConditionNode.tsx
│       ├── ABSplitNode.tsx
│       ├── WaitNode.tsx
│       ├── AIGenerateNode.tsx
│       ├── CRMActionNode.tsx
│       └── EndNode.tsx
│
├── performance/
│   ├── AnalyticsDashboard.tsx   # From existing Analytics.tsx
│   ├── ReportsPanel.tsx         # From existing Reports.tsx
│   └── MetricCards.tsx          # KPI cards
│
└── shared/
    ├── AudienceBuilder.tsx      # Reusable audience selector
    ├── VariablePicker.tsx       # {{variable}} picker
    └── TemplateSelector.tsx     # Email/content templates
```

### 5.3 Workflow Builder Component

**`/frontend/src/components/marketing/workflows/WorkflowBuilder.tsx`**:

```typescript
import { useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ReactFlowProvider } from '@xyflow/react'
import { WorkflowCanvas } from './WorkflowCanvas'
import { WorkflowSidebar } from './WorkflowSidebar'
import { NodeEditorPanel } from './NodeEditorPanel'
import { useWorkflow, useUpdateWorkflow, useExecuteWorkflow } from '@/hooks/api/useMarketingWorkflows'
import { Button } from '@/components/ui/button'
import { Play, Save, ArrowLeft, Settings } from 'lucide-react'
import type { WorkflowNode, WorkflowEdge, MarketingWorkflow } from '@/types/marketing-workflow'

interface WorkflowBuilderProps {
  workflowId?: string
  onClose?: () => void
}

export function WorkflowBuilder({ workflowId, onClose }: WorkflowBuilderProps) {
  const navigate = useNavigate()
  const { data: existingWorkflow } = useWorkflow(workflowId)
  const updateWorkflow = useUpdateWorkflow()
  const executeWorkflow = useExecuteWorkflow()

  // Workflow state
  const [nodes, setNodes] = useState<WorkflowNode[]>(
    existingWorkflow?.nodes || getDefaultNodes()
  )
  const [edges, setEdges] = useState<WorkflowEdge[]>(
    existingWorkflow?.edges || []
  )
  const [workflowConfig, setWorkflowConfig] = useState<Partial<MarketingWorkflow>>(
    existingWorkflow || getDefaultConfig()
  )

  // Editor state
  const [selectedNode, setSelectedNode] = useState<WorkflowNode | null>(null)
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [editingType, setEditingType] = useState<'trigger' | 'node' | 'add-node' | null>(null)

  // Handlers
  const handleNodeClick = useCallback((type: 'trigger' | 'node' | 'add-node', data: any) => {
    setEditingType(type)
    setSelectedNode(data)
    setIsPanelOpen(true)
  }, [])

  const handleNodeUpdate = useCallback((nodeId: string, updatedNode: Partial<WorkflowNode>) => {
    setNodes(prev => prev.map(n =>
      n.id === nodeId ? { ...n, ...updatedNode } : n
    ))
  }, [])

  const handleAddNode = useCallback((nodeType: string, actionType: string, config: any) => {
    const newNode: WorkflowNode = {
      id: `node_${Date.now()}`,
      type: nodeType as any,
      action_type: actionType,
      label: getNodeLabel(actionType),
      config,
    }

    setNodes(prev => [...prev, newNode])

    // Auto-connect to last node before end
    const endNode = nodes.find(n => n.type === 'end')
    const lastNode = nodes.filter(n => n.type !== 'end').pop()

    if (lastNode && endNode) {
      // Remove edge to end, add edge to new node, add edge from new to end
      setEdges(prev => {
        const withoutEndEdge = prev.filter(e => e.target !== endNode.id || e.source !== lastNode.id)
        return [
          ...withoutEndEdge,
          { id: `e_${lastNode.id}_${newNode.id}`, source: lastNode.id, target: newNode.id },
          { id: `e_${newNode.id}_${endNode.id}`, source: newNode.id, target: endNode.id },
        ]
      })
    }

    setIsPanelOpen(false)
  }, [nodes])

  const handleDeleteNode = useCallback((nodeId: string) => {
    // Don't allow deleting trigger or end nodes
    const node = nodes.find(n => n.id === nodeId)
    if (node?.type === 'trigger' || node?.type === 'end') return

    // Remove node and reconnect edges
    const incomingEdges = edges.filter(e => e.target === nodeId)
    const outgoingEdges = edges.filter(e => e.source === nodeId)

    setNodes(prev => prev.filter(n => n.id !== nodeId))
    setEdges(prev => {
      const withoutNodeEdges = prev.filter(e => e.source !== nodeId && e.target !== nodeId)
      // Reconnect: for each incoming, connect to each outgoing target
      const reconnections = incomingEdges.flatMap(incoming =>
        outgoingEdges.map(outgoing => ({
          id: `e_${incoming.source}_${outgoing.target}`,
          source: incoming.source,
          target: outgoing.target,
          source_handle: incoming.source_handle,
        }))
      )
      return [...withoutNodeEdges, ...reconnections]
    })

    setIsPanelOpen(false)
    setSelectedNode(null)
  }, [nodes, edges])

  const handleSave = async (status: 'draft' | 'active' = 'draft') => {
    const data = {
      ...workflowConfig,
      nodes,
      edges,
      status,
    }

    if (workflowId) {
      await updateWorkflow.mutateAsync({ id: workflowId, data })
    } else {
      // Create new
      // await createWorkflow.mutateAsync(data)
    }
  }

  const handleExecute = async () => {
    if (!workflowId) {
      // Save first
      await handleSave('active')
    }
    await executeWorkflow.mutateAsync(workflowId!)
  }

  return (
    <ReactFlowProvider>
      <div className="h-[calc(100vh-200px)] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={onClose || (() => navigate(-1))}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <div>
              <input
                type="text"
                value={workflowConfig.name || ''}
                onChange={(e) => setWorkflowConfig(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Workflow name..."
                className="text-lg font-semibold bg-transparent border-none focus:outline-none"
              />
              <p className="text-sm text-muted-foreground">
                {workflowConfig.workflowType || 'campaign'} • {nodes.length} nodes
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => handleSave('draft')}>
              <Save className="h-4 w-4 mr-2" />
              Save Draft
            </Button>
            <Button size="sm" onClick={handleExecute}>
              <Play className="h-4 w-4 mr-2" />
              Run
            </Button>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 flex">
          {/* Sidebar - Node Palette */}
          <WorkflowSidebar
            onAddNode={(type, actionType) => {
              setEditingType('add-node')
              setSelectedNode({ type, action_type: actionType } as any)
              setIsPanelOpen(true)
            }}
            workflowConfig={workflowConfig}
            onConfigChange={setWorkflowConfig}
          />

          {/* Canvas */}
          <div className="flex-1 relative">
            <WorkflowCanvas
              nodes={nodes}
              edges={edges}
              onNodesChange={setNodes}
              onEdgesChange={setEdges}
              onNodeClick={handleNodeClick}
              editable={true}
            />
          </div>

          {/* Node Editor Panel */}
          <NodeEditorPanel
            isOpen={isPanelOpen}
            onClose={() => setIsPanelOpen(false)}
            editingType={editingType}
            node={selectedNode}
            onUpdateNode={handleNodeUpdate}
            onAddNode={handleAddNode}
            onDeleteNode={handleDeleteNode}
            workflowConfig={workflowConfig}
          />
        </div>
      </div>
    </ReactFlowProvider>
  )
}

function getDefaultNodes(): WorkflowNode[] {
  return [
    { id: 'trigger', type: 'trigger', label: 'Start', config: {} },
    { id: 'end', type: 'end', label: 'End', config: {} },
  ]
}

function getDefaultConfig(): Partial<MarketingWorkflow> {
  return {
    name: 'New Campaign',
    workflowType: 'campaign',
    triggerType: 'manual',
    status: 'draft',
  }
}
```

### 5.4 Marketing-Specific Node Types

**`/frontend/src/components/marketing/workflows/nodes/EmailNode.tsx`**:

```typescript
import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import { Mail, Loader2, Check, X, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface EmailNodeData {
  label: string
  subject?: string
  recipientCount?: number
  status?: 'pending' | 'running' | 'completed' | 'failed'
  stats?: { sent: number; opened: number; clicked: number }
  editable?: boolean
  onClick?: () => void
}

export const EmailNode = memo(({ data }: { data: EmailNodeData }) => {
  return (
    <div
      className={cn(
        'flex flex-col items-center group relative',
        data.editable && data.onClick && 'cursor-pointer'
      )}
      onClick={data.onClick}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="default"
        className="!w-3 !h-3 !border-2 !bg-green-500 !border-green-300"
      />

      <div
        className={cn(
          'min-w-[200px] rounded-xl border-2 p-4 shadow-lg transition-all bg-white',
          'border-green-500/50 shadow-green-500/20',
          data.status === 'running' && 'ring-2 ring-green-500 ring-offset-2',
          data.status === 'completed' && 'ring-2 ring-emerald-500 ring-offset-2',
          data.status === 'failed' && 'ring-2 ring-red-500 ring-offset-2',
          data.editable && 'group-hover:ring-2 group-hover:ring-primary/50'
        )}
      >
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-green-500/20">
            {data.status === 'running' ? (
              <Loader2 className="w-5 h-5 text-green-600 animate-spin" />
            ) : data.status === 'completed' ? (
              <Check className="w-5 h-5 text-emerald-600" />
            ) : data.status === 'failed' ? (
              <X className="w-5 h-5 text-red-600" />
            ) : (
              <Mail className="w-5 h-5 text-green-600" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm truncate">{data.label}</p>
            {data.subject && (
              <p className="text-xs text-muted-foreground truncate">
                {data.subject}
              </p>
            )}
          </div>
        </div>

        {/* Stats row */}
        {data.stats && (
          <div className="mt-3 pt-3 border-t flex justify-between text-xs text-muted-foreground">
            <span>{data.stats.sent} sent</span>
            <span>{data.stats.opened} opened</span>
            <span>{data.stats.clicked} clicked</span>
          </div>
        )}

        {data.recipientCount && !data.stats && (
          <p className="mt-2 text-xs text-muted-foreground">
            {data.recipientCount} recipients
          </p>
        )}
      </div>

      {data.editable && (
        <div className="absolute -right-1 -top-1 w-5 h-5 rounded-full bg-primary flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg z-10">
          <Pencil className="w-3 h-3 text-white" />
        </div>
      )}

      <Handle
        type="source"
        position={Position.Right}
        id="default"
        className="!w-3 !h-3 !border-2 !bg-green-500 !border-green-300"
      />
    </div>
  )
})

EmailNode.displayName = 'EmailNode'
```

**`/frontend/src/components/marketing/workflows/nodes/ABSplitNode.tsx`**:

```typescript
import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import { GitBranch, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ABSplitNodeData {
  label: string
  variants: Array<{ id: string; name: string; percentage: number }>
  status?: 'pending' | 'running' | 'completed' | 'failed'
  selectedVariant?: string
  editable?: boolean
  onClick?: () => void
}

export const ABSplitNode = memo(({ data }: { data: ABSplitNodeData }) => {
  return (
    <div
      className={cn(
        'flex flex-col items-center group relative',
        data.editable && data.onClick && 'cursor-pointer'
      )}
      onClick={data.onClick}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="default"
        className="!w-3 !h-3 !border-2 !bg-purple-500 !border-purple-300"
      />

      <div
        className={cn(
          'min-w-[180px] rounded-xl border-2 p-4 shadow-lg bg-white',
          'border-purple-500/50 shadow-purple-500/20'
        )}
      >
        <div className="flex items-center gap-3 mb-3">
          <div className="p-2 rounded-lg bg-purple-500/20">
            <GitBranch className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <p className="font-medium text-sm">{data.label}</p>
            <p className="text-xs text-muted-foreground">A/B Split</p>
          </div>
        </div>

        {/* Variant bars */}
        <div className="space-y-2">
          {data.variants.map((variant, i) => (
            <div key={variant.id} className="flex items-center gap-2">
              <div
                className={cn(
                  'h-2 rounded-full',
                  i === 0 ? 'bg-blue-500' : i === 1 ? 'bg-orange-500' : 'bg-green-500',
                  data.selectedVariant === variant.id && 'ring-2 ring-offset-1'
                )}
                style={{ width: `${variant.percentage}%` }}
              />
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {variant.name} ({variant.percentage}%)
              </span>
            </div>
          ))}
        </div>
      </div>

      {data.editable && (
        <div className="absolute -right-1 -top-1 w-5 h-5 rounded-full bg-primary flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg z-10">
          <Pencil className="w-3 h-3 text-white" />
        </div>
      )}

      {/* Multiple output handles for variants */}
      {data.variants.map((variant, i) => (
        <Handle
          key={variant.id}
          type="source"
          position={Position.Right}
          id={variant.id}
          className={cn(
            '!w-3 !h-3 !border-2',
            i === 0 ? '!bg-blue-500 !border-blue-300' :
            i === 1 ? '!bg-orange-500 !border-orange-300' :
            '!bg-green-500 !border-green-300'
          )}
          style={{ top: `${30 + i * 25}%` }}
        />
      ))}
    </div>
  )
})

ABSplitNode.displayName = 'ABSplitNode'
```

### 5.5 New Hooks

**`/frontend/src/hooks/api/useMarketingWorkflows.ts`**:

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { MarketingWorkflow, WorkflowExecution } from '@/types/marketing-workflow'

// Query keys
export const workflowKeys = {
  all: ['marketing-workflows'] as const,
  lists: () => [...workflowKeys.all, 'list'] as const,
  list: (params: WorkflowListParams) => [...workflowKeys.lists(), params] as const,
  details: () => [...workflowKeys.all, 'detail'] as const,
  detail: (id: string) => [...workflowKeys.details(), id] as const,
  executions: (workflowId: string) => [...workflowKeys.all, 'executions', workflowId] as const,
  templates: () => [...workflowKeys.all, 'templates'] as const,
}

// Types
export interface WorkflowListParams {
  status?: string
  type?: string
  branchId?: string
}

// List workflows
export function useWorkflows(params: WorkflowListParams = {}) {
  return useQuery({
    queryKey: workflowKeys.list(params),
    queryFn: async () => {
      const response = await api.get<{ data: MarketingWorkflow[] }>(
        '/marketing-hub/workflows',
        { params }
      )
      return response.data.data
    },
  })
}

// Get single workflow
export function useWorkflow(id?: string) {
  return useQuery({
    queryKey: workflowKeys.detail(id!),
    queryFn: async () => {
      const response = await api.get<{ data: MarketingWorkflow }>(
        `/marketing-hub/workflows/${id}`
      )
      return response.data.data
    },
    enabled: !!id,
  })
}

// Create workflow
export function useCreateWorkflow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: Partial<MarketingWorkflow>) => {
      const response = await api.post<{ data: MarketingWorkflow }>(
        '/marketing-hub/workflows',
        data
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.lists() })
    },
  })
}

// Update workflow
export function useUpdateWorkflow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<MarketingWorkflow> }) => {
      const response = await api.put<{ data: MarketingWorkflow }>(
        `/marketing-hub/workflows/${id}`,
        data
      )
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: workflowKeys.lists() })
    },
  })
}

// Delete workflow
export function useDeleteWorkflow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/marketing-hub/workflows/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.lists() })
    },
  })
}

// Execute workflow
export function useExecuteWorkflow() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string, triggerData?: Record<string, unknown>) => {
      const response = await api.post<{ data: WorkflowExecution }>(
        `/marketing-hub/workflows/${id}/execute`,
        { triggerData }
      )
      return response.data.data
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: workflowKeys.executions(id) })
    },
  })
}

// Get workflow executions
export function useWorkflowExecutions(workflowId: string) {
  return useQuery({
    queryKey: workflowKeys.executions(workflowId),
    queryFn: async () => {
      const response = await api.get<{ data: WorkflowExecution[] }>(
        `/marketing-hub/workflows/${workflowId}/executions`
      )
      return response.data.data
    },
    enabled: !!workflowId,
  })
}

// Create workflow from insight
export function useCreateWorkflowFromInsight() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ insightId, actionType }: { insightId: string; actionType: string }) => {
      const response = await api.post<{ data: MarketingWorkflow }>(
        `/marketing-hub/insights/${insightId}/create-workflow`,
        { actionType }
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.lists() })
      queryClient.invalidateQueries({ queryKey: ['insights'] })
    },
  })
}

// Get workflow templates
export function useWorkflowTemplates() {
  return useQuery({
    queryKey: workflowKeys.templates(),
    queryFn: async () => {
      const response = await api.get<{ data: MarketingWorkflow[] }>(
        '/marketing-hub/workflow-templates'
      )
      return response.data.data
    },
  })
}

// Preview audience
export function usePreviewAudience() {
  return useMutation({
    mutationFn: async (audienceConfig: any) => {
      const response = await api.post<{ data: { count: number; sample: any[] } }>(
        '/marketing-hub/workflows/preview-audience',
        audienceConfig
      )
      return response.data.data
    },
  })
}

// Generate content (AI)
export function useGenerateContent() {
  return useMutation({
    mutationFn: async (params: { type: 'email' | 'sms' | 'subject'; prompt: string; context?: any }) => {
      const response = await api.post<{ data: { content: string } }>(
        '/marketing-hub/workflows/generate-content',
        params
      )
      return response.data.data
    },
  })
}
```

---

## 6. Component Porting from zorah-workflows

### Files to Port

| Source (zorah-workflows) | Target (zorah_crm) | Changes Required |
|--------------------------|-------------------|------------------|
| `components/workflows/WorkflowCanvas.tsx` | `components/marketing/workflows/WorkflowCanvas.tsx` | Change layout to left-to-right, update imports |
| `components/workflows/workflow-nodes/StartNode.tsx` | `components/marketing/workflows/nodes/TriggerNode.tsx` | Add marketing trigger types (insight, audience) |
| `components/workflows/workflow-nodes/ActionNode.tsx` | Split into specific nodes | Create EmailNode, SMSNode, etc. |
| `components/workflows/workflow-nodes/ConditionNode.tsx` | `components/marketing/workflows/nodes/ConditionNode.tsx` | Keep as-is, update styling |
| `components/workflows/workflow-nodes/EndNode.tsx` | `components/marketing/workflows/nodes/EndNode.tsx` | Keep as-is |
| `components/workflows/editors/NodeEditorPanel.tsx` | `components/marketing/workflows/NodeEditorPanel.tsx` | Replace action configs with marketing nodes |
| `components/workflows/AutomationsList.tsx` | `components/marketing/workflows/WorkflowList.tsx` | Rename, update types |
| `types/workflow.ts` | `types/marketing-workflow.ts` | Extend with marketing-specific types |
| `hooks/useAutomations.ts` | (reference only) | Use as pattern for useMarketingWorkflows |

### Layout Change: Top-to-Bottom → Left-to-Right

In `WorkflowCanvas.tsx`, modify `calculateNodePositions()`:

```typescript
// Change layout direction
const HORIZONTAL_SPACING = 250;  // Distance between layers (left to right)
const VERTICAL_SPACING = 120;    // Distance between siblings (top to bottom)
const START_X = 100;
const START_Y = 200;

function calculateNodePositions(nodes, edges) {
  // ... same BFS layer assignment ...

  // Swap X and Y in position assignment
  for (let layer = 0; layer <= maxLayer; layer++) {
    const nodesInLayer = layerNodes[layer] || [];
    const count = nodesInLayer.length;
    const totalHeight = (count - 1) * VERTICAL_SPACING;
    const startY = START_Y - totalHeight / 2;

    nodesInLayer.forEach((nodeId, idx) => {
      positions[nodeId] = {
        x: START_X + layer * HORIZONTAL_SPACING,  // Layer determines X
        y: count === 1 ? START_Y : startY + idx * VERTICAL_SPACING,  // Sibling determines Y
      };
    });
  }

  return positions;
}
```

Also update Handle positions on nodes:
- Input handles: `Position.Left` (instead of `Position.Top`)
- Output handles: `Position.Right` (instead of `Position.Bottom`)

### Install Required Dependencies

```bash
cd frontend
npm install @xyflow/react
```

---

## 7. Migration Strategy

### Phase 1: Foundation (Week 1-2)

1. **Database Migration**
   - Add `MarketingWorkflow` and `MarketingWorkflowExecution` models
   - Run Prisma migration
   - Keep existing models intact

2. **Backend Workflow Module**
   - Create workflow service, controller, routes
   - Implement basic CRUD operations
   - Add execution engine scaffold

3. **Install Frontend Dependencies**
   - Add @xyflow/react to frontend
   - Create type definitions

### Phase 2: Workflow Builder (Week 3-4)

1. **Port Canvas Components**
   - WorkflowCanvas with left-to-right layout
   - All node components (trigger, end, condition)
   - Node editor panel

2. **Create Marketing Nodes**
   - EmailNode, SMSNode, WhatsAppNode
   - ABSplitNode, WaitNode
   - AIGenerateNode, CRMActionNode

3. **Build Workflow List**
   - Port AutomationsList as WorkflowList
   - Add filtering, search, status badges

### Phase 3: Execution Engine (Week 5-6)

1. **Node Handlers**
   - Implement all node type handlers
   - Connect to existing services (campaign, creative, inquiry)
   - Add variable resolution

2. **Scheduler Integration**
   - Cron-based scheduling
   - Queue integration for background execution

3. **Execution Tracking**
   - Real-time status updates
   - Execution history and logs

### Phase 4: Integration (Week 7-8)

1. **Insight Actions**
   - Connect "Take Action" to workflow creation
   - Pre-populate workflow from insight data
   - Mark insights as actioned

2. **Dashboard Integration**
   - Embed insights in dashboard
   - Quick action buttons to builder
   - Pipeline health visualization

3. **Performance Tab**
   - Merge Analytics and Reports
   - Campaign performance tied to workflows
   - ROI tracking

### Phase 5: Migration & Cleanup (Week 9-10)

1. **Data Migration**
   - Migrate existing Campaigns to Workflows
   - Migrate Sequences to Workflows
   - Verify data integrity

2. **Navigation Update**
   - Update sidebar to single Marketing entry
   - Add redirects for old URLs
   - Update all internal links

3. **Deprecate Old Pages**
   - Remove old page components
   - Clean up unused hooks
   - Update documentation

---

## 8. File Reference Index

### Files to CREATE

```
/frontend/src/
├── pages/
│   └── Marketing.tsx                           # New unified marketing page
├── components/marketing/
│   ├── MarketingDashboard.tsx                  # Dashboard tab content
│   ├── WorkflowsTab.tsx                        # Workflows tab content
│   ├── InquiriesTab.tsx                        # Wraps existing InquiryQueue
│   ├── PerformanceTab.tsx                      # Merged analytics/reports
│   ├── dashboard/
│   │   ├── InsightCards.tsx                    # Actionable insight cards
│   │   ├── PipelineHealth.tsx                  # Pipeline visualization
│   │   ├── QuickActions.tsx                    # Quick action buttons
│   │   └── RecentActivity.tsx                  # Activity feed
│   ├── workflows/
│   │   ├── WorkflowList.tsx                    # Campaign list
│   │   ├── WorkflowBuilder.tsx                 # Builder container
│   │   ├── WorkflowCanvas.tsx                  # React Flow canvas
│   │   ├── WorkflowSidebar.tsx                 # Node palette
│   │   ├── NodeEditorPanel.tsx                 # Node config panel
│   │   └── nodes/
│   │       ├── TriggerNode.tsx
│   │       ├── EmailNode.tsx
│   │       ├── SMSNode.tsx
│   │       ├── WhatsAppNode.tsx
│   │       ├── SocialNode.tsx
│   │       ├── ConditionNode.tsx
│   │       ├── ABSplitNode.tsx
│   │       ├── WaitNode.tsx
│   │       ├── AIGenerateNode.tsx
│   │       ├── CRMActionNode.tsx
│   │       └── EndNode.tsx
│   ├── performance/
│   │   ├── AnalyticsDashboard.tsx
│   │   ├── ReportsPanel.tsx
│   │   └── MetricCards.tsx
│   └── shared/
│       ├── AudienceBuilder.tsx
│       ├── VariablePicker.tsx
│       └── TemplateSelector.tsx
├── hooks/api/
│   └── useMarketingWorkflows.ts                # New workflow hooks
└── types/
    └── marketing-workflow.ts                   # Workflow type definitions

/backend/src/modules/automotive/marketing-hub/
└── workflows/
    ├── workflow.service.ts
    ├── workflow.controller.ts
    ├── workflow.routes.ts
    ├── workflow.schema.ts
    ├── workflow.types.ts
    ├── index.ts
    ├── execution/
    │   ├── executor.ts
    │   ├── context.ts
    │   ├── variable-resolver.ts
    │   └── node-handlers/
    │       ├── index.ts
    │       ├── types.ts
    │       ├── trigger.handler.ts
    │       ├── email.handler.ts
    │       ├── sms.handler.ts
    │       ├── condition.handler.ts
    │       ├── ab-split.handler.ts
    │       ├── wait.handler.ts
    │       ├── ai-generate.handler.ts
    │       └── crm-action.handler.ts
    ├── scheduler/
    │   ├── workflow-scheduler.ts
    │   └── cron-utils.ts
    └── templates/
        ├── template.service.ts
        └── default-templates.ts
```

### Files to MODIFY

```
/frontend/src/
├── App.tsx                                     # Add redirects, update routes
├── lib/constants.ts                            # Update navigation config
└── components/layout/Sidebar.tsx               # Simplify marketing section

/backend/
├── prisma/schema.prisma                        # Add workflow models
└── src/modules/automotive/marketing-hub/
    ├── index.ts                                # Register workflow routes
    └── insights/insight.service.ts             # Add createWorkflowFromInsight
```

### Files to PRESERVE (Keep functional, accessed via new UI)

```
/frontend/src/
├── pages/marketing-hub/InquiryQueue.tsx        # Wrap in InquiriesTab
├── hooks/api/useMarketingHub.ts                # Keep all hooks
├── hooks/api/useCampaigns.ts                   # Keep for legacy data
├── hooks/api/useMarketingAnalytics.ts          # Keep for performance tab
├── components/brand-hub/*                      # Keep, access via settings
├── components/creative-studio/*                # Keep, integrate in node editors
└── components/campaign-intelligence/*          # Keep, use for suggestions

/backend/src/modules/automotive/marketing-hub/
├── analytics/*                                 # Keep all analytics
├── campaigns/*                                 # Keep, used by workflow executor
├── creatives/*                                 # Keep, used by AI nodes
├── inquiries/*                                 # Keep all inquiry handling
├── insights/*                                  # Keep, add workflow creation
├── promotions/*                                # Keep all promotions
├── research/*                                  # Keep all research agents
└── queues/*                                    # Keep all queue processors
```

### Files to DEPRECATE (After migration complete)

```
/frontend/src/pages/
├── MarketingCommandCenter.tsx                  # Replaced by Marketing.tsx
├── Sequences.tsx                               # Workflows replace sequences
├── SequenceDetail.tsx                          # Workflows replace sequences
├── marketing-hub/Analytics.tsx                 # Merged into PerformanceTab
├── marketing-hub/Reports.tsx                   # Merged into PerformanceTab
├── marketing-hub/Insights.tsx                  # Merged into Dashboard
├── marketing-hub/Promotions.tsx                # Accessed via workflow context
└── settings/
    ├── Campaigns.tsx                           # Replaced by WorkflowList
    ├── CampaignBuilder.tsx                     # Replaced by WorkflowBuilder
    └── CampaignDetail.tsx                      # Replaced by workflow detail
```

---

## 9. Implementation Phases

### Phase 1: Foundation
- [ ] Create Prisma schema for MarketingWorkflow and MarketingWorkflowExecution
- [ ] Run database migration
- [ ] Create backend workflow module structure
- [ ] Implement workflow.service.ts CRUD operations
- [ ] Create workflow.routes.ts and workflow.controller.ts
- [ ] Install @xyflow/react in frontend
- [ ] Create marketing-workflow.ts type definitions

### Phase 2: Workflow Builder UI
- [ ] Port WorkflowCanvas.tsx with left-to-right layout
- [ ] Create TriggerNode component
- [ ] Create EmailNode component
- [ ] Create SMSNode component
- [ ] Create ConditionNode component
- [ ] Create ABSplitNode component
- [ ] Create WaitNode component
- [ ] Create AIGenerateNode component
- [ ] Create CRMActionNode component
- [ ] Create EndNode component
- [ ] Create WorkflowSidebar (node palette)
- [ ] Create NodeEditorPanel
- [ ] Create WorkflowBuilder container
- [ ] Create WorkflowList component
- [ ] Create useMarketingWorkflows.ts hooks

### Phase 3: Execution Engine
- [ ] Create ExecutionContext class
- [ ] Create variable-resolver.ts
- [ ] Create executor.ts orchestrator
- [ ] Implement trigger.handler.ts
- [ ] Implement email.handler.ts (integrate with campaign service)
- [ ] Implement sms.handler.ts
- [ ] Implement condition.handler.ts
- [ ] Implement ab-split.handler.ts
- [ ] Implement wait.handler.ts
- [ ] Implement ai-generate.handler.ts (integrate with creative service)
- [ ] Implement crm-action.handler.ts
- [ ] Create workflow-scheduler.ts
- [ ] Create cron-utils.ts

### Phase 4: Page Integration
- [ ] Create Marketing.tsx unified page
- [ ] Create MarketingDashboard.tsx (dashboard tab)
- [ ] Create WorkflowsTab.tsx
- [ ] Create InquiriesTab.tsx (wrap existing)
- [ ] Create PerformanceTab.tsx (merge analytics/reports)
- [ ] Create InsightCards.tsx with working actions
- [ ] Create PipelineHealth.tsx
- [ ] Implement insight "Take Action" → workflow creation
- [ ] Connect insights to workflow builder

### Phase 5: Navigation & Migration
- [ ] Update constants.ts navigation config
- [ ] Update App.tsx with redirects
- [ ] Migrate existing Campaign data to MarketingWorkflow
- [ ] Migrate existing Sequence data to MarketingWorkflow
- [ ] Test all redirects work correctly
- [ ] Remove deprecated page imports from App.tsx
- [ ] Update any hardcoded links throughout app

### Phase 6: Polish & Testing
- [ ] Add workflow templates (default-templates.ts)
- [ ] Add workflow duplication feature
- [ ] Add workflow export/import
- [ ] End-to-end testing of workflow execution
- [ ] Performance testing with large audiences
- [ ] Documentation update

---

## Summary

This plan consolidates ~60,000 lines of fragmented marketing code into a unified, workflow-based system. Key outcomes:

1. **Single Entry Point**: `/marketing` with 4 tabs instead of 7+ sidebar items
2. **Visual Campaign Builder**: n8n-style drag-and-drop workflow creation
3. **Actionable Insights**: "Take Action" on insights actually creates campaigns
4. **End-to-End Flow**: Insight → Workflow → Execution → Inquiry → Deal
5. **Preserved Functionality**: All existing features accessible through new UI
6. **Data Relationships**: Workflows linked to vehicles, contacts, promotions, insights

The implementation leverages existing code from zorah-workflows while adding marketing-specific nodes and integrating with the existing backend services.
