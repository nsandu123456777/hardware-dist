# Phase 5: Inquiry Handling

## Context

This phase implements the inquiry handling system - ingesting leads from multiple sources, AI-powered classification, smart routing, auto-responses, and CRM deal conversion.

**Reference Documents**:
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/10-IMPLEMENTATION-PLAN.md` - Phase 5 details

## Overview

The Inquiry Handling system consists of:
1. **Ingestion Layer** - Webhooks for multiple lead sources
2. **AI Classifier** - Intent, sentiment, urgency classification
3. **Router** - Smart assignment to sales reps
4. **Auto-Responder** - AI-generated contextual responses
5. **Deal Converter** - Create CRM deals from qualified inquiries

## File Structure

```
backend/src/modules/automotive/marketing-hub/
├── inquiries/
│   ├── index.ts                      # Barrel export
│   ├── inquiry.schema.ts             # Zod validation
│   ├── inquiry.service.ts            # CRUD + business logic
│   ├── inquiry.controller.ts         # API controller
│   ├── inquiry.routes.ts             # Route definitions
│   ├── ingestion/
│   │   ├── index.ts
│   │   ├── webhook.handler.ts        # Unified webhook processor
│   │   ├── sources/
│   │   │   ├── index.ts
│   │   │   ├── website-form.ts       # Website form submissions
│   │   │   ├── facebook-leads.ts     # Facebook Lead Ads
│   │   │   ├── autotrader.ts         # AutoTrader.co.za leads
│   │   │   └── cars-coza.ts          # Cars.co.za leads
│   │   └── normalizer.ts             # Normalize to common format
│   ├── classification/
│   │   ├── index.ts
│   │   ├── ai-classifier.ts          # Intent/sentiment/urgency
│   │   ├── intent-types.ts           # Intent taxonomy
│   │   └── rules-classifier.ts       # Rule-based fallback
│   ├── routing/
│   │   ├── index.ts
│   │   ├── router.ts                 # Main routing logic
│   │   ├── assignment-rules.ts       # Assignment rule engine
│   │   ├── load-balancer.ts          # Rep workload balancing
│   │   └── escalation.ts             # Escalation handling
│   ├── response/
│   │   ├── index.ts
│   │   ├── auto-responder.ts         # AI response generation
│   │   ├── templates.ts              # Response templates
│   │   └── approval-queue.ts         # Human approval for responses
│   └── conversion/
│       ├── index.ts
│       └── deal-converter.ts         # Create deals from inquiries
├── queues/processors/
│   ├── inquiry-ingestion.processor.ts
│   ├── inquiry-classification.processor.ts
│   ├── inquiry-routing.processor.ts
│   └── inquiry-response.processor.ts
```

## Inquiry Sources

| Source | Webhook Format | Auth Method |
|--------|---------------|-------------|
| Website Form | Custom JSON | API Key |
| Facebook Lead Ads | Facebook Webhook | Verify Token |
| AutoTrader.co.za | Custom XML/JSON | API Key |
| Cars.co.za | Custom JSON | API Key |

## Classification Taxonomy

### Intent Types
```typescript
type InquiryIntent =
  | 'purchase_inquiry'      // Interested in buying
  | 'trade_in_inquiry'      // Has vehicle to trade
  | 'finance_inquiry'       // Finance questions
  | 'test_drive_request'    // Wants test drive
  | 'price_inquiry'         // Price questions
  | 'availability_inquiry'  // Stock questions
  | 'service_inquiry'       // Service related
  | 'parts_inquiry'         // Parts related
  | 'complaint'             // Complaint/issue
  | 'general_inquiry';      // Other
```

### Sentiment Levels
```typescript
type Sentiment = 'positive' | 'neutral' | 'negative';
```

### Urgency Levels
```typescript
type Urgency = 'low' | 'medium' | 'high' | 'critical';
```

## Inquiry Status Flow

```
received → classifying → classified → routing → assigned →
    ↘ responded → converted (deal created)
    ↘ closed
```

## API Endpoints

### Inquiry Routes (/marketing-hub/inquiries)
- GET / - List inquiries (paginated, filtered)
- GET /:id - Get inquiry detail
- PATCH /:id - Update inquiry (assign, respond, close)
- POST /:id/classify - Re-classify inquiry
- POST /:id/assign - Manually assign
- POST /:id/respond - Send response
- POST /:id/convert - Convert to deal
- GET /stats - Get inquiry statistics
- GET /queue - Get unassigned queue

### Webhook Routes (/marketing-hub/webhooks/inquiries)
- POST /website - Website form webhook
- POST /facebook - Facebook Lead Ads webhook
- GET /facebook - Facebook verification endpoint
- POST /autotrader - AutoTrader webhook
- POST /cars-coza - Cars.co.za webhook

## Routing Rules

### Assignment Criteria
1. **Branch matching** - Route to inquiry's branch
2. **Vehicle specialist** - If specific vehicle, match to listing agent
3. **Workload balancing** - Distribute based on current load
4. **Round-robin** - Fair distribution within criteria
5. **Escalation** - High urgency to managers

### Workload Metrics
- Active inquiries assigned
- Response time history
- Conversion rate
- Online/offline status

## Auto-Response Logic

### Response Triggers
- All inquiries get acknowledgment (immediate)
- Vehicle inquiries get vehicle details
- Test drive requests get availability check
- Finance inquiries get qualification questions

### Response Approval
- Low urgency: Auto-send
- Medium urgency: Auto-send with review
- High/Critical: Queue for human approval

## Queue Jobs

### IngestInquiryJob
```typescript
{
  tenantId: string;
  branchId?: string;
  source: InquirySource;
  rawPayload: Record<string, unknown>;
  receivedAt: Date;
}
```

### ClassifyInquiryJob
```typescript
{
  tenantId: string;
  inquiryId: string;
}
```

### RouteInquiryJob
```typescript
{
  tenantId: string;
  inquiryId: string;
  classification: {
    intent: InquiryIntent;
    sentiment: Sentiment;
    urgency: Urgency;
  };
}
```

### GenerateResponseJob
```typescript
{
  tenantId: string;
  inquiryId: string;
  responseType: 'acknowledgment' | 'detailed' | 'follow_up';
}
```

## Deal Conversion

When converting inquiry to deal:
1. Create/update Contact from inquiry data
2. Create Deal with source = 'marketing_inquiry'
3. Link inquiry to deal
4. Copy vehicle interest to deal
5. Transfer notes and history
6. Mark inquiry as converted
