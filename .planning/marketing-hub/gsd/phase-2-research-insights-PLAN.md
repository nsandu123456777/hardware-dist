# Phase 2: Research & Insights

## Context

This phase implements AI research agents that analyze inventory, customer data, and market conditions to generate actionable marketing insights.

**Reference Documents**:
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/10-IMPLEMENTATION-PLAN.md` - Phase 2 details

## Overview

The Research & Insights system consists of:
1. **Research Agents** - AI-powered analyzers that run on schedule or on-demand
2. **Insight Service** - Manages generated insights (CRUD, deduplication, expiration)
3. **Insight API** - REST endpoints for frontend
4. **Queue Processors** - Background job handlers

## Sub-Phases

### Phase 2.1: Research Agent Framework
- Base agent class with common patterns
- Inventory Intelligence Agent
- Customer Lifecycle Agent
- Market Conditions Agent (placeholder)
- Competitive Intelligence Agent (placeholder)

### Phase 2.2: Insight Management
- Insight service (CRUD)
- Insight deduplication
- Priority scoring
- Expiration handling
- Action workflows

### Phase 2.3: Research API & Frontend Hooks
- REST endpoints for insights
- Research run triggers
- TanStack Query hooks for frontend

## File Structure

```
backend/src/modules/automotive/marketing-hub/
├── research/
│   ├── index.ts                     # Barrel export
│   ├── agents/
│   │   ├── index.ts
│   │   ├── base.agent.ts            # Abstract base agent
│   │   ├── inventory-intelligence.agent.ts
│   │   ├── customer-lifecycle.agent.ts
│   │   ├── market-conditions.agent.ts
│   │   └── competitive-intelligence.agent.ts
│   ├── research.orchestrator.ts     # Schedules and runs agents
│   ├── research.service.ts          # Agent run management
│   ├── research.controller.ts       # API controller
│   └── research.routes.ts           # Route definitions
├── insights/
│   ├── index.ts                     # Barrel export
│   ├── insight.schema.ts            # Zod validation
│   ├── insight.service.ts           # CRUD + business logic
│   ├── insight.controller.ts        # API controller
│   ├── insight.routes.ts            # Route definitions
│   ├── deduplication.ts             # Duplicate detection
│   └── scoring.ts                   # Priority scoring
├── queues/processors/
│   ├── research-agent.processor.ts  # Job processor
│   └── insight-generation.processor.ts
```

## Agent Design

### Base Agent Interface

```typescript
export interface ResearchAgentResult {
  agentId: string;
  runId: string;
  insights: GeneratedInsight[];
  metadata: {
    itemsAnalyzed: number;
    duration: number;
    errors?: string[];
  };
}

export interface GeneratedInsight {
  type: InsightType;
  priority: 'low' | 'medium' | 'high' | 'critical';
  targetType: 'vehicle' | 'contact' | 'market';
  targetId?: string;
  title: string;
  description: string;
  reasoning: string;
  confidence: number;
  suggestedAction?: {
    type: string;
    parameters: Record<string, unknown>;
  };
  dataPoints: DataPoint[];
}
```

### Inventory Intelligence Agent

Analyzes vehicle inventory to identify:
- Stale inventory (days on lot > threshold)
- Overpriced vehicles (vs market)
- Price adjustment opportunities
- Low-performing listings

### Customer Lifecycle Agent

Analyzes contacts to identify:
- Service reminders (based on last service date)
- Lease expiry opportunities
- Trade-in timing
- Cross-sell opportunities (service → sales)

## Insight Workflow

```
Agent Runs → Generates Raw Insights → Deduplication → Scoring → Save to DB
                                                          ↓
User Reviews → Actions (Create Offer, Dismiss, etc.) → Track Outcomes
```

## API Endpoints

### Research Routes (/marketing-hub/research)
- GET /agents - List available agents
- GET /agents/:agentId/runs - List agent runs
- POST /agents/:agentId/run - Trigger agent run
- GET /runs/:runId - Get run status/results

### Insight Routes (/marketing-hub/insights)
- GET / - List insights (paginated, filtered)
- GET /:id - Get insight detail
- PATCH /:id - Update insight (review, action, dismiss)
- POST /:id/action - Execute suggested action
- GET /stats - Get insight statistics

## Queue Jobs

### RunResearchAgentJob
```typescript
{
  tenantId: string;
  agentId: string;
  runId: string;
  params?: Record<string, unknown>;
}
```

### GenerateInsightJob
```typescript
{
  tenantId: string;
  branchId?: string;
  agentId: string;
  runId: string;
  insight: GeneratedInsight;
}
```

## Implementation Priorities

1. First implement the base agent framework
2. Implement Inventory Intelligence Agent (most tangible value)
3. Implement Insight Service
4. Add API endpoints
5. Implement Customer Lifecycle Agent
6. Add queue processors for background execution
