# Phase 1.5: Core Services & Middleware

## Context

This phase implements the foundational services and middleware that will be used across all Marketing Hub modules. These are the building blocks for the feature modules.

**Reference Documents**:
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/01-ENGINEERING-STANDARDS.md` - Service patterns
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/07-API-STANDARDS.md` - API standards
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/09-SECURITY-COMPLIANCE.md` - Security patterns

## Tasks

### Task 1: Create Base Service Class

Abstract base service that:
- Holds Prisma client reference
- Provides tenant filtering helpers
- Includes logging and tracing
- Handles common error patterns

### Task 2: Create Audit Service

Service for logging all mutations to MarketingHubAuditLog:
- Log entity changes
- Track user actions
- Store IP and user agent
- Include trace IDs

### Task 3: Create AI Client Wrapper

Unified client for AI providers:
- Support Claude (Anthropic) and Gemini (Google)
- Circuit breaker for resilience
- Cost tracking
- Timeout handling
- Fallback between providers

### Task 4: Create Email Client (SES)

AWS SES client wrapper for:
- Sending transactional emails
- Campaign batch sending
- Tracking tags for webhooks
- Template support

### Task 5: Create Cache Service

Redis caching utilities:
- Get/set with TTL
- Invalidation patterns
- Cache-aside helpers
- Tenant-scoped keys

### Task 6: Create Consent Service

POPIA consent management:
- Check consent status
- Grant/revoke consent
- Filter contacts by consent
- Audit consent changes

### Task 7: Create Marketing Hub Middleware

Fastify middleware for Marketing Hub routes:
- Permission checking (marketing_hub:*)
- Branch access validation
- Request logging
- Error handling

## File Structure

```
backend/src/modules/automotive/marketing-hub/
├── services/
│   ├── index.ts               # Barrel export
│   ├── base.service.ts        # Abstract base service
│   ├── audit.service.ts       # Audit logging service
│   ├── cache.service.ts       # Redis caching utilities
│   └── consent.service.ts     # POPIA consent management
├── integrations/
│   ├── index.ts               # Barrel export
│   ├── ai/
│   │   ├── index.ts
│   │   ├── ai-client.ts       # Unified AI client
│   │   ├── anthropic.ts       # Claude-specific
│   │   ├── google.ts          # Gemini-specific
│   │   └── circuit-breaker.ts # Resilience
│   └── email/
│       ├── index.ts
│       └── ses-client.ts      # AWS SES client
├── middleware/
│   ├── index.ts               # Barrel export
│   ├── permission.ts          # Marketing Hub permissions
│   ├── branch-access.ts       # Branch access validation
│   └── error-handler.ts       # Error handling
```

## Implementation Details

### Base Service Pattern

```typescript
export abstract class BaseService {
  protected prisma: PrismaClient;
  protected logger: Logger;

  constructor() {
    this.prisma = getPrisma();
    this.logger = createLogger(this.constructor.name);
  }

  protected tenantFilter(ctx: TenantContext) {
    return {
      tenantId: ctx.tenantId,
      ...(ctx.branchId ? { branchId: ctx.branchId } : {}),
    };
  }

  protected async withAudit<T>(
    ctx: TenantContext,
    entityType: string,
    entityId: string,
    action: string,
    operation: () => Promise<T>
  ): Promise<T> {
    const result = await operation();
    await auditService.log({
      tenantId: ctx.tenantId,
      branchId: ctx.branchId,
      userId: ctx.userId,
      entityType,
      entityId,
      action,
    });
    return result;
  }
}
```

### AI Client Pattern

```typescript
export class AIClient {
  private anthropic: Anthropic;
  private google: GoogleGenerativeAI;
  private circuitBreaker: CircuitBreaker;

  async complete(request: AIRequest, ctx: TenantContext): Promise<AIResponse> {
    // Try primary provider
    // Fall back if circuit open
    // Track usage and cost
    // Log to AI usage table
  }
}
```

### Permission Constants

```typescript
export const MARKETING_HUB_PERMISSIONS = {
  RESEARCH_READ: 'marketing_hub:research:read',
  RESEARCH_EXECUTE: 'marketing_hub:research:execute',
  INSIGHTS_READ: 'marketing_hub:insights:read',
  INSIGHTS_ACTION: 'marketing_hub:insights:action',
  PROMOTIONS_READ: 'marketing_hub:promotions:read',
  PROMOTIONS_CREATE: 'marketing_hub:promotions:create',
  PROMOTIONS_APPROVE: 'marketing_hub:promotions:approve',
  CREATIVES_READ: 'marketing_hub:creatives:read',
  CREATIVES_GENERATE: 'marketing_hub:creatives:generate',
  CREATIVES_APPROVE: 'marketing_hub:creatives:approve',
  CAMPAIGNS_READ: 'marketing_hub:campaigns:read',
  CAMPAIGNS_CREATE: 'marketing_hub:campaigns:create',
  CAMPAIGNS_LAUNCH: 'marketing_hub:campaigns:launch',
  INQUIRIES_READ: 'marketing_hub:inquiries:read',
  INQUIRIES_RESPOND: 'marketing_hub:inquiries:respond',
  ANALYTICS_READ: 'marketing_hub:analytics:read',
  CONFIG_READ: 'marketing_hub:config:read',
  CONFIG_EDIT: 'marketing_hub:config:edit',
} as const;
```
