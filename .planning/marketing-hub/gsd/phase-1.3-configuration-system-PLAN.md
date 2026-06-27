# Phase 1.3: Configuration System

## Context

This phase implements the tenant/branch configuration system for Marketing Hub. It enables per-tenant and per-branch customization of AI settings, campaign rules, and feature flags.

**Reference Documents**:
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/05-CONFIGURATION.md` - Full configuration spec

## Tasks

### Task 1: Create Configuration Schema (Zod)

Define the complete configuration schema with all nested sections:
- Research Agents config (enabled agents, schedules, thresholds)
- Promotion Rules (approval thresholds, default validity)
- Creative Generation (default channels, brand compliance threshold)
- Campaign Settings (batch size, rate limits, tracking)
- Inquiry Handling (auto-response rules, routing, SLA)
- AI Budget (monthly limits, cost tracking)

### Task 2: Create Configuration Service

Implement ConfigService with:
- Get config (with tenant → branch inheritance)
- Update config (partial updates)
- Reset to defaults
- Config validation
- Caching (Redis) with invalidation

### Task 3: Create Feature Flag System

Implement feature flags with:
- Flag definitions
- Percentage rollout support
- Per-tenant flag overrides
- Flag evaluation service

### Task 4: Create Default Configuration

Define system defaults that apply when no tenant/branch config exists.

### Task 5: Create Configuration API

REST endpoints for:
- GET /config - Get effective config
- PATCH /config - Update config
- GET /config/defaults - Get system defaults
- POST /config/reset - Reset to defaults

### Task 6: Create Configuration Types

Export TypeScript types for use across the application.

## File Structure

```
backend/src/modules/automotive/marketing-hub/
├── config/
│   ├── index.ts                  # Barrel export
│   ├── config.schema.ts          # Zod schemas
│   ├── config.types.ts           # TypeScript types
│   ├── config.service.ts         # Configuration service
│   ├── config.controller.ts      # API controller
│   ├── config.routes.ts          # Route definitions
│   ├── config.defaults.ts        # Default configuration
│   └── feature-flags.ts          # Feature flag system
```

## Configuration Schema Structure

```typescript
const MarketingHubConfigSchema = z.object({
  // Research Agents Configuration
  researchAgents: z.object({
    inventoryIntelligence: z.object({
      enabled: z.boolean(),
      schedule: z.string(), // cron expression
      thresholds: z.object({
        staleDays: z.number(),
        priceDropPercent: z.number(),
      }),
    }),
    customerLifecycle: z.object({
      enabled: z.boolean(),
      schedule: z.string(),
      triggers: z.object({
        serviceReminder: z.object({ enabled: z.boolean(), daysBefore: z.number() }),
        leaseExpiry: z.object({ enabled: z.boolean(), monthsBefore: z.number() }),
      }),
    }),
    marketConditions: z.object({
      enabled: z.boolean(),
      schedule: z.string(),
    }),
    competitiveIntelligence: z.object({
      enabled: z.boolean(),
      schedule: z.string(),
      competitors: z.array(z.string()),
    }),
  }),

  // Promotion Rules
  promotionRules: z.object({
    requireApprovalAbove: z.number(), // Amount threshold
    defaultValidityDays: z.number(),
    maxDiscountPercent: z.number(),
    allowedDiscountTypes: z.array(z.string()),
  }),

  // Creative Generation
  creativeGeneration: z.object({
    defaultChannels: z.array(z.enum(['email', 'sms', 'whatsapp', 'social'])),
    brandComplianceThreshold: z.number(), // 0-1
    requireApproval: z.boolean(),
    aiModel: z.string(),
    maxVariants: z.number(),
  }),

  // Campaign Settings
  campaignSettings: z.object({
    defaultBatchSize: z.number(),
    maxRecipientsPerCampaign: z.number(),
    sendRatePerSecond: z.number(),
    trackOpens: z.boolean(),
    trackClicks: z.boolean(),
    unsubscribeFooter: z.boolean(),
  }),

  // Inquiry Handling
  inquiryHandling: z.object({
    autoResponseEnabled: z.boolean(),
    autoResponseDelay: z.number(), // seconds
    autoResponseConfidenceThreshold: z.number(),
    routingRules: z.array(z.object({
      condition: z.string(),
      assignTo: z.string(),
    })),
    slaMinutes: z.object({
      firstResponse: z.number(),
      resolution: z.number(),
    }),
  }),

  // AI Budget
  aiBudget: z.object({
    monthlyLimit: z.number(), // in dollars
    alertThreshold: z.number(), // percentage
    hardCap: z.boolean(),
  }),

  // Email Settings
  emailSettings: z.object({
    defaultSender: z.string().email().optional(),
    replyTo: z.string().email().optional(),
    branchSenders: z.record(z.string()).optional(), // branchId -> email
  }),
});
```

## Validation Checklist

- [ ] Zod schema validates correctly
- [ ] Config service inherits tenant → branch correctly
- [ ] Cache invalidation works on update
- [ ] Feature flags evaluate correctly
- [ ] API endpoints return proper responses
- [ ] Types are exported for use elsewhere
