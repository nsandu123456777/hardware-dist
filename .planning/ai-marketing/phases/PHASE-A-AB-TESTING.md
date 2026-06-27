# Phase A: A/B Testing Backend

## Objective
Create complete A/B testing backend infrastructure to support the existing frontend components.

## Context
- Frontend components exist: `ABTestBuilder.tsx`, `ABTestResults.tsx`
- Frontend hooks exist: `useABTests.ts`
- Database models exist: `ABTest`, `ABTestVariant`
- Backend routes/service: DO NOT EXIST

## Files to Create

### 1. ab-testing.types.ts
Types matching frontend expectations

### 2. ab-testing.schema.ts
Zod validation schemas for API endpoints

### 3. ab-testing.utils.ts
Statistical significance calculation utilities

### 4. ab-testing.service.ts
Business logic for A/B test management

### 5. ab-testing.routes.ts
Fastify routes for A/B testing API

### 6. index.ts
Module exports

## API Endpoints Needed (from frontend hooks)

```typescript
// From useABTests.ts:
GET    /ab-tests           - List A/B tests
GET    /ab-tests/:id       - Get single test
GET    /ab-tests/:id/results - Get test results
POST   /ab-tests           - Create test
PUT    /ab-tests/:id       - Update test
DELETE /ab-tests/:id       - Delete test
POST   /ab-tests/:id/start - Start test
POST   /ab-tests/:id/stop  - Stop test
POST   /ab-tests/:id/select-winner - Select winner
```

## Response Formats (from frontend types)

### ABTest
```typescript
{
  id: string;
  tenantId: string;
  campaignId: string;
  name: string;
  description?: string;
  testType: 'subject_line' | 'content' | 'send_time' | 'sender_name';
  status: 'draft' | 'running' | 'paused' | 'completed' | 'cancelled';
  winnerCriteria: 'open_rate' | 'click_rate' | 'conversion_rate';
  confidenceLevel: number;
  minimumSampleSize: number;
  testDurationHours: number;
  startedAt?: Date;
  completedAt?: Date;
  winnerId?: string;
  variants: ABTestVariant[];
}
```

### ABTestVariant
```typescript
{
  id: string;
  testId: string;
  name: string;
  percentage: number;
  subjectLine?: string;
  previewText?: string;
  senderName?: string;
  content?: string;
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  converted: number;
  bounced: number;
  isWinner: boolean;
}
```

### ABTestResults
```typescript
{
  test: ABTest;
  variants: Array<ABTestVariant & {
    openRate: number;
    clickRate: number;
    conversionRate: number;
  }>;
  status: 'running' | 'completed';
  isSignificant: boolean;
  confidenceReached: boolean;
  recommendedWinner?: string;
}
```

## Statistical Significance Formula

Use z-test for proportions:
```
z = (p1 - p2) / sqrt(p_pooled * (1 - p_pooled) * (1/n1 + 1/n2))

where:
- p1, p2 = conversion rates for variants
- n1, n2 = sample sizes
- p_pooled = (x1 + x2) / (n1 + n2)
```

Confidence levels:
- 90% → z > 1.645
- 95% → z > 1.96
- 99% → z > 2.576

## Implementation Order
1. Types
2. Statistical utilities
3. Validation schemas
4. Service
5. Routes
6. Index exports
7. Register in app.ts

## Success Criteria
- All API endpoints return expected response shapes
- Statistical significance calculation works correctly
- Frontend hooks can successfully call all endpoints
- TypeScript compiles without errors
