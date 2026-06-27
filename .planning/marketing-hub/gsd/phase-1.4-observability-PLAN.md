# Phase 1.4: Observability Setup

## Context

This phase implements observability infrastructure for Marketing Hub including metrics, tracing, logging, and health checks.

**Reference Documents**:
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/03-OBSERVABILITY.md` - Full observability spec

## Tasks

### Task 1: Create Prometheus Metrics

Define metrics for:
- Insights: count by type/status, action rate
- Campaigns: sent, delivered, opened, clicked, bounced
- Inquiries: count by source, response time, conversion rate
- Creatives: generation count, compliance scores
- AI: token usage, latency, cost, errors

### Task 2: Create Health Check Endpoints

Implement health checks for:
- Database connectivity
- Redis connectivity
- Queue health (BullMQ)
- External services (AI providers)

### Task 3: Create Structured Logging Utilities

Create logging helpers that include:
- Tenant context
- Trace IDs
- Component identification
- Consistent format

### Task 4: Create Tracing Setup (OpenTelemetry-ready)

While we may not deploy full OTel yet, create the infrastructure:
- Trace context utilities
- Span creation helpers
- Context propagation

### Task 5: Create Metrics Service

Service for:
- Recording metrics
- Aggregating stats
- Exposing /metrics endpoint

## File Structure

```
backend/src/modules/automotive/marketing-hub/
├── observability/
│   ├── index.ts              # Barrel export
│   ├── metrics.ts            # Prometheus metrics definitions
│   ├── metrics.service.ts    # Metrics recording service
│   ├── health.ts             # Health check endpoints
│   ├── logging.ts            # Structured logging utilities
│   └── tracing.ts            # Tracing context utilities
```

## Metrics Definitions

```typescript
// Counters
marketing_hub_insights_total{type, status, tenant_id}
marketing_hub_campaigns_sent_total{channel, tenant_id}
marketing_hub_inquiries_total{source, channel, tenant_id}
marketing_hub_creatives_generated_total{channel, tenant_id}
marketing_hub_ai_requests_total{provider, model, operation}

// Gauges
marketing_hub_active_campaigns{tenant_id}
marketing_hub_pending_inquiries{tenant_id}
marketing_hub_queue_depth{queue_name}

// Histograms
marketing_hub_ai_latency_seconds{provider, model, operation}
marketing_hub_inquiry_response_time_seconds{tenant_id}
marketing_hub_campaign_delivery_time_seconds{channel}

// Summaries
marketing_hub_creative_compliance_score{channel}
marketing_hub_insight_confidence{type}
```

## Health Check Response Format

```typescript
interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  checks: {
    database: HealthStatus;
    redis: HealthStatus;
    queues: HealthStatus;
    aiProviders: {
      anthropic: HealthStatus;
      google: HealthStatus;
    };
  };
}

interface HealthStatus {
  status: 'up' | 'down' | 'degraded';
  latencyMs?: number;
  error?: string;
}
```
