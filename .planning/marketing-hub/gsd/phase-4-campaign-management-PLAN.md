# Phase 4: Campaign Management

## Context

This phase implements campaign orchestration - creating, scheduling, and delivering marketing campaigns that combine promotional offers with creatives.

**Reference Documents**:
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/10-IMPLEMENTATION-PLAN.md` - Phase 4 details

## Overview

The Campaign Management system consists of:
1. **Campaign Builder** - Create campaigns with audience, offer, creative
2. **Scheduler** - Schedule campaigns for future delivery
3. **Delivery System** - Send via SES, track delivery
4. **A/B Testing** - Split test creatives, select winners
5. **Real-time Metrics** - Track opens, clicks, conversions

## File Structure

```
backend/src/modules/automotive/marketing-hub/
├── campaigns/
│   ├── index.ts                    # Barrel export
│   ├── campaign.schema.ts          # Zod validation
│   ├── campaign.service.ts         # CRUD + orchestration
│   ├── campaign.controller.ts      # API controller
│   ├── campaign.routes.ts          # Route definitions
│   ├── audience/
│   │   ├── index.ts
│   │   ├── audience-builder.ts     # Build recipient lists
│   │   └── consent-filter.ts       # POPIA consent filtering
│   ├── scheduler/
│   │   ├── index.ts
│   │   └── campaign-scheduler.ts   # Schedule management
│   ├── delivery/
│   │   ├── index.ts
│   │   ├── batch-processor.ts      # Batch email sending
│   │   ├── rate-limiter.ts         # Send rate control
│   │   └── status-tracker.ts       # Delivery tracking
│   ├── ab-testing/
│   │   ├── index.ts
│   │   ├── variant-assigner.ts     # Assign recipients to variants
│   │   ├── statistics.ts           # Statistical significance
│   │   └── winner-selector.ts      # Auto-select winners
│   └── webhooks/
│       ├── index.ts
│       └── ses-webhook.handler.ts  # SES event processing
├── queues/processors/
│   ├── campaign-scheduler.processor.ts
│   ├── campaign-delivery.processor.ts
│   └── campaign-metrics.processor.ts
```

## Campaign Types

```typescript
type CampaignType =
  | 'email'           // Single email blast
  | 'sms'             // SMS campaign
  | 'multi_channel'   // Email + SMS
  | 'drip'            // Sequence over time
  | 'triggered';      // Event-based
```

## Campaign Status Flow

```
draft → scheduled → running → completed
              ↘ paused ↗
         cancelled
```

## Audience Building

Build recipient lists from:
- All contacts in branch
- Smart group members
- Previous campaign responders
- Insight target contacts
- Custom filters (tags, purchase history)

Filter by:
- Consent status (POPIA)
- Email validity
- Unsubscribe status
- Previous campaign fatigue

## API Endpoints

### Campaign Routes (/marketing-hub/campaigns)
- GET / - List campaigns
- GET /:id - Get campaign detail
- POST / - Create campaign
- PATCH /:id - Update campaign
- DELETE /:id - Delete campaign
- POST /:id/build-audience - Build recipient list
- GET /:id/audience-preview - Preview recipients
- POST /:id/schedule - Schedule campaign
- POST /:id/launch - Launch immediately
- POST /:id/pause - Pause running campaign
- POST /:id/resume - Resume paused campaign
- POST /:id/cancel - Cancel campaign
- GET /:id/metrics - Real-time metrics
- GET /:id/recipients - List recipients with status

### A/B Testing Endpoints
- POST /:id/configure-ab-test - Set up A/B test
- GET /:id/ab-results - Get test results
- POST /:id/select-winner - Manually select winner
- POST /:id/auto-select-winner - Auto-select with stats

### Webhook Endpoints
- POST /webhooks/ses - SES event webhook

## Queue Jobs

### ProcessCampaignJob
```typescript
{
  tenantId: string;
  campaignId: string;
  action: 'launch' | 'pause' | 'resume' | 'cancel';
}
```

### SendCampaignBatchJob
```typescript
{
  tenantId: string;
  campaignId: string;
  batchNumber: number;
  recipientIds: string[];
}
```

### UpdateCampaignMetricsJob
```typescript
{
  tenantId: string;
  campaignId: string;
  event: 'sent' | 'delivered' | 'opened' | 'clicked' | 'bounced' | 'complained';
  recipientId: string;
  metadata?: Record<string, unknown>;
}
```

## Delivery Flow

1. Campaign launched
2. Build recipient list with consent filtering
3. Create campaign_recipients records
4. Split into batches (config: defaultBatchSize)
5. Add batch jobs to queue
6. Batch processor sends via SES
7. SES webhooks update delivery status
8. Real-time metrics update
9. Campaign completes when all batches done

## A/B Testing

1. Configure test (which variants, % split)
2. Assign recipients to variants on build
3. Send variant-specific content
4. Track variant metrics separately
5. Calculate statistical significance
6. Auto-select winner when significant OR
7. Manual winner selection
8. Can resend to losers with winner content

## SES Webhook Events

- Send
- Delivery
- Bounce (soft/hard)
- Complaint
- Open (pixel tracking)
- Click (link tracking)
- Unsubscribe

Each event updates:
- campaign_recipients record
- Campaign aggregate metrics
- Contact email status (for bounces)
