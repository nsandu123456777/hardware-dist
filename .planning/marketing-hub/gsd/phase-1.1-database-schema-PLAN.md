# Phase 1.1: Database Schema & Migrations

## Context

This is the first phase of the Marketing Hub implementation. We're building the database foundation for a production-grade, AI-powered closed-loop marketing system.

**Reference Documents**:
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/08-DATABASE-STRATEGY.md` - Full database design
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/02-DATA-GOVERNANCE.md` - Multi-tenancy patterns

## Existing Patterns to Follow

The codebase uses:
- Prisma ORM with PostgreSQL
- Schema located at `backend/prisma/schema.prisma`
- Existing tables follow pattern: `tenant_id` for isolation, `deleted_at` for soft delete
- UUIDs for all primary keys
- `created_at`, `updated_at` timestamps on all tables

## Tasks

### Task 1: Add Marketing Hub models to Prisma schema

Add the following models to `backend/prisma/schema.prisma`:

1. **MarketingHubInsight** - AI-generated insights
2. **MarketingHubPromotionalOffer** - Promotional offers
3. **MarketingHubCreative** - Ad creatives
4. **MarketingHubCampaign** - Marketing campaigns
5. **MarketingHubCampaignRecipient** - Campaign recipients (many per campaign)
6. **MarketingHubInquiry** - Inbound inquiries
7. **MarketingHubEmailLog** - Email delivery tracking
8. **MarketingHubAiUsageLog** - AI cost tracking
9. **MarketingHubAuditLog** - Audit trail
10. **MarketingHubConsent** - POPIA consent records
11. **MarketingHubConfig** - Tenant/branch configuration

### Task 2: Create migration file

Run `npx prisma migrate dev --name add_marketing_hub_tables` to generate migration.

### Task 3: Create custom SQL for partitioning and advanced indexes

Since Prisma doesn't support partitioning natively, create a separate SQL migration for:
- Table partitioning (insights, inquiries, email_logs by month)
- GIN indexes for JSONB columns
- BRIN indexes for time-series data
- Partial indexes for common query patterns
- Full-text search indexes

### Task 4: Create materialized views

Create materialized views for analytics:
- `mv_campaign_performance` - Campaign metrics by day
- `mv_inquiry_funnel` - Inquiry conversion funnel
- `mv_insight_action_rate` - Insight effectiveness

### Task 5: Verify schema and run type generation

- Run `npx prisma generate` to update Prisma client
- Verify all models are accessible

## File Changes

### Files to Modify:
- `backend/prisma/schema.prisma` - Add all Marketing Hub models

### Files to Create:
- `backend/prisma/migrations/[timestamp]_add_marketing_hub_tables/migration.sql` (auto-generated)
- `backend/prisma/migrations/20260125_marketing_hub_partitions/migration.sql` (manual - partitions & indexes)
- `backend/prisma/migrations/20260125_marketing_hub_views/migration.sql` (manual - materialized views)

## Model Specifications

### MarketingHubInsight
```prisma
model MarketingHubInsight {
  id              String    @id @default(uuid())
  tenantId        String    @map("tenant_id")
  branchId        String?   @map("branch_id")

  type            String    // stale_inventory, price_adjustment, cross_sell, etc.
  priority        String    @default("medium") // low, medium, high, critical
  status          String    @default("new") // new, reviewed, actioned, dismissed, expired

  targetType      String    @map("target_type") // vehicle, contact, market
  targetId        String?   @map("target_id")

  title           String
  description     String
  reasoning       String?
  confidence      Float

  suggestedAction Json?     @map("suggested_action")

  sourceAgentId   String    @map("source_agent_id")
  sourceRunId     String?   @map("source_run_id")
  dataPoints      Json      @default("[]") @map("data_points")

  createdAt       DateTime  @default(now()) @map("created_at")
  reviewedAt      DateTime? @map("reviewed_at")
  reviewedBy      String?   @map("reviewed_by")
  actionedAt      DateTime? @map("actioned_at")
  expiresAt       DateTime? @map("expires_at")
  deletedAt       DateTime? @map("deleted_at")

  tenant          Tenant    @relation(fields: [tenantId], references: [id])
  branch          Branch?   @relation(fields: [branchId], references: [id])
  reviewer        User?     @relation("InsightReviewer", fields: [reviewedBy], references: [id])

  @@index([tenantId, branchId, status])
  @@index([tenantId, type, priority])
  @@index([tenantId, targetType, targetId])
  @@map("marketing_hub_insights")
}
```

### MarketingHubPromotionalOffer
```prisma
model MarketingHubPromotionalOffer {
  id              String    @id @default(uuid())
  tenantId        String    @map("tenant_id")
  branchId        String?   @map("branch_id")

  name            String
  type            String    // percentage_discount, fixed_discount, trade_in_bonus, etc.
  status          String    @default("draft") // draft, pending_approval, active, paused, expired, cancelled

  targetAudience  Json      @default("{}") @map("target_audience")
  targetVehicles  Json?     @map("target_vehicles")
  targetContacts  Json?     @map("target_contacts")

  discountType    String?   @map("discount_type")
  discountValue   Decimal?  @map("discount_value") @db.Decimal(10, 2)
  discountPercent Decimal?  @map("discount_percent") @db.Decimal(5, 2)
  minPurchase     Decimal?  @map("min_purchase") @db.Decimal(10, 2)
  maxDiscount     Decimal?  @map("max_discount") @db.Decimal(10, 2)

  validFrom       DateTime  @map("valid_from")
  validUntil      DateTime  @map("valid_until")

  termsConditions String?   @map("terms_conditions")
  redemptionLimit Int?      @map("redemption_limit")
  redemptionCount Int       @default(0) @map("redemption_count")

  sourceInsightId String?   @map("source_insight_id")
  sourceType      String    @default("manual") @map("source_type")

  requiresApproval Boolean  @default(false) @map("requires_approval")
  approvedAt      DateTime? @map("approved_at")
  approvedBy      String?   @map("approved_by")

  createdAt       DateTime  @default(now()) @map("created_at")
  createdBy       String    @map("created_by")
  updatedAt       DateTime  @updatedAt @map("updated_at")
  deletedAt       DateTime? @map("deleted_at")

  tenant          Tenant    @relation(fields: [tenantId], references: [id])
  branch          Branch?   @relation(fields: [branchId], references: [id])
  sourceInsight   MarketingHubInsight? @relation(fields: [sourceInsightId], references: [id])
  creator         User      @relation("OfferCreator", fields: [createdBy], references: [id])
  approver        User?     @relation("OfferApprover", fields: [approvedBy], references: [id])
  creatives       MarketingHubCreative[]
  campaigns       MarketingHubCampaign[]

  @@index([tenantId, branchId, status])
  @@index([tenantId, type])
  @@index([validUntil])
  @@map("marketing_hub_promotional_offers")
}
```

### MarketingHubCreative
```prisma
model MarketingHubCreative {
  id                    String    @id @default(uuid())
  tenantId              String    @map("tenant_id")
  branchId              String?   @map("branch_id")

  promotionalOfferId    String?   @map("promotional_offer_id")

  name                  String
  channel               String    // email, sms, whatsapp, social, display
  format                String    // html, plain_text, image, video
  status                String    @default("draft") // draft, generating, pending_review, approved, rejected, archived

  content               Json
  variants              Json      @default("[]")
  winningVariantId      String?   @map("winning_variant_id")

  aiModel               String?   @map("ai_model")
  aiPromptUsed          String?   @map("ai_prompt_used")
  generationParams      Json?     @map("generation_params")

  brandComplianceScore  Float?    @map("brand_compliance_score")
  brandComplianceIssues Json?     @map("brand_compliance_issues")
  complianceCheckedAt   DateTime? @map("compliance_checked_at")

  requiresApproval      Boolean   @default(true) @map("requires_approval")
  approvedAt            DateTime? @map("approved_at")
  approvedBy            String?   @map("approved_by")
  rejectionReason       String?   @map("rejection_reason")

  totalSends            Int       @default(0) @map("total_sends")
  totalOpens            Int       @default(0) @map("total_opens")
  totalClicks           Int       @default(0) @map("total_clicks")
  totalConversions      Int       @default(0) @map("total_conversions")

  createdAt             DateTime  @default(now()) @map("created_at")
  createdBy             String    @map("created_by")
  updatedAt             DateTime  @updatedAt @map("updated_at")
  deletedAt             DateTime? @map("deleted_at")

  tenant                Tenant    @relation(fields: [tenantId], references: [id])
  branch                Branch?   @relation(fields: [branchId], references: [id])
  promotionalOffer      MarketingHubPromotionalOffer? @relation(fields: [promotionalOfferId], references: [id])
  creator               User      @relation("CreativeCreator", fields: [createdBy], references: [id])
  approver              User?     @relation("CreativeApprover", fields: [approvedBy], references: [id])
  campaigns             MarketingHubCampaign[]

  @@index([tenantId, branchId, status])
  @@index([promotionalOfferId])
  @@index([tenantId, channel, status])
  @@map("marketing_hub_creatives")
}
```

### MarketingHubCampaign
```prisma
model MarketingHubCampaign {
  id                  String    @id @default(uuid())
  tenantId            String    @map("tenant_id")
  branchId            String?   @map("branch_id")

  name                String
  description         String?
  type                String    // email, sms, multi_channel, drip, triggered
  status              String    @default("draft") // draft, scheduled, running, paused, completed, cancelled

  promotionalOfferId  String?   @map("promotional_offer_id")
  creativeId          String?   @map("creative_id")

  targetAudience      Json      @map("target_audience")
  estimatedReach      Int?      @map("estimated_reach")

  scheduledAt         DateTime? @map("scheduled_at")
  startedAt           DateTime? @map("started_at")
  completedAt         DateTime? @map("completed_at")

  settings            Json      @default("{}")

  budgetLimit         Decimal?  @map("budget_limit") @db.Decimal(10, 2)
  budgetSpent         Decimal   @default(0) @map("budget_spent") @db.Decimal(10, 2)

  totalRecipients     Int       @default(0) @map("total_recipients")
  totalSent           Int       @default(0) @map("total_sent")
  totalDelivered      Int       @default(0) @map("total_delivered")
  totalBounced        Int       @default(0) @map("total_bounced")
  totalOpened         Int       @default(0) @map("total_opened")
  totalClicked        Int       @default(0) @map("total_clicked")
  totalConverted      Int       @default(0) @map("total_converted")
  totalUnsubscribed   Int       @default(0) @map("total_unsubscribed")

  createdAt           DateTime  @default(now()) @map("created_at")
  createdBy           String    @map("created_by")
  updatedAt           DateTime  @updatedAt @map("updated_at")
  deletedAt           DateTime? @map("deleted_at")

  tenant              Tenant    @relation(fields: [tenantId], references: [id])
  branch              Branch?   @relation(fields: [branchId], references: [id])
  promotionalOffer    MarketingHubPromotionalOffer? @relation(fields: [promotionalOfferId], references: [id])
  creative            MarketingHubCreative? @relation(fields: [creativeId], references: [id])
  creator             User      @relation("CampaignCreator", fields: [createdBy], references: [id])
  recipients          MarketingHubCampaignRecipient[]
  inquiries           MarketingHubInquiry[]

  @@index([tenantId, branchId, status])
  @@index([scheduledAt])
  @@index([promotionalOfferId])
  @@index([creativeId])
  @@map("marketing_hub_campaigns")
}
```

### MarketingHubCampaignRecipient
```prisma
model MarketingHubCampaignRecipient {
  id              String    @id @default(uuid())
  campaignId      String    @map("campaign_id")
  contactId       String    @map("contact_id")

  variantId       String?   @map("variant_id")

  status          String    @default("pending") // pending, sent, delivered, bounced, failed
  sentAt          DateTime? @map("sent_at")
  deliveredAt     DateTime? @map("delivered_at")
  bouncedAt       DateTime? @map("bounced_at")
  bounceReason    String?   @map("bounce_reason")

  openedAt        DateTime? @map("opened_at")
  openCount       Int       @default(0) @map("open_count")
  clickedAt       DateTime? @map("clicked_at")
  clickCount      Int       @default(0) @map("click_count")
  clicks          Json      @default("[]")

  convertedAt     DateTime? @map("converted_at")
  conversionValue Decimal?  @map("conversion_value") @db.Decimal(10, 2)

  unsubscribedAt  DateTime? @map("unsubscribed_at")
  unsubscribeReason String? @map("unsubscribe_reason")

  metadata        Json      @default("{}")

  createdAt       DateTime  @default(now()) @map("created_at")

  campaign        MarketingHubCampaign @relation(fields: [campaignId], references: [id])
  contact         Contact   @relation(fields: [contactId], references: [id])

  @@index([contactId, createdAt(sort: Desc)])
  @@index([campaignId, status])
  @@index([campaignId, variantId, status])
  @@map("marketing_hub_campaign_recipients")
}
```

### MarketingHubInquiry
```prisma
model MarketingHubInquiry {
  id                    String    @id @default(uuid())
  tenantId              String    @map("tenant_id")
  branchId              String?   @map("branch_id")

  source                String    // website, facebook, autotrader, cars_co_za, email, whatsapp, phone, walkin, api
  sourceId              String?   @map("source_id")
  channel               String    // form, email, chat, social, phone, walkin

  contactId             String?   @map("contact_id")
  contactEmail          String?   @map("contact_email")
  contactPhone          String?   @map("contact_phone")
  contactName           String?   @map("contact_name")

  vehicleId             String?   @map("vehicle_id")
  vehicleInterest       Json?     @map("vehicle_interest")

  subject               String?
  message               String
  rawData               Json?     @map("raw_data")

  intent                String?   // purchase, test_drive, trade_in, service, finance, parts, general
  intentConfidence      Float?    @map("intent_confidence")
  sentiment             String?   // positive, neutral, negative
  urgency               String?   // low, medium, high
  classificationModel   String?   @map("classification_model")
  classificationReasoning String? @map("classification_reasoning")

  status                String    @default("new") // new, classified, assigned, in_progress, responded, resolved, spam
  autoResponded         Boolean   @default(false) @map("auto_responded")
  autoResponseId        String?   @map("auto_response_id")

  assignedTo            String?   @map("assigned_to")
  assignedAt            DateTime? @map("assigned_at")

  resolvedAt            DateTime? @map("resolved_at")
  resolvedBy            String?   @map("resolved_by")
  resolutionNotes       String?   @map("resolution_notes")
  resolutionOutcome     String?   @map("resolution_outcome")

  dealId                String?   @map("deal_id")
  convertedAt           DateTime? @map("converted_at")

  campaignId            String?   @map("campaign_id")

  createdAt             DateTime  @default(now()) @map("created_at")
  updatedAt             DateTime  @updatedAt @map("updated_at")

  tenant                Tenant    @relation(fields: [tenantId], references: [id])
  branch                Branch?   @relation(fields: [branchId], references: [id])
  contact               Contact?  @relation(fields: [contactId], references: [id])
  vehicle               Vehicle?  @relation(fields: [vehicleId], references: [id])
  assignee              User?     @relation("InquiryAssignee", fields: [assignedTo], references: [id])
  resolver              User?     @relation("InquiryResolver", fields: [resolvedBy], references: [id])
  deal                  Deal?     @relation(fields: [dealId], references: [id])
  campaign              MarketingHubCampaign? @relation(fields: [campaignId], references: [id])

  @@index([tenantId, branchId, status])
  @@index([tenantId, source, createdAt(sort: Desc)])
  @@index([contactId])
  @@index([vehicleId])
  @@index([tenantId, branchId, urgency, createdAt])
  @@map("marketing_hub_inquiries")
}
```

### MarketingHubEmailLog
```prisma
model MarketingHubEmailLog {
  id              String    @id @default(uuid())
  tenantId        String    @map("tenant_id")
  branchId        String?   @map("branch_id")

  campaignId      String?   @map("campaign_id")
  recipientId     String?   @map("recipient_id")

  messageId       String    @unique @map("message_id")
  recipients      String[]
  subject         String

  status          String    // sent, delivered, bounced, complained
  sentAt          DateTime  @map("sent_at")
  deliveredAt     DateTime? @map("delivered_at")
  bouncedAt       DateTime? @map("bounced_at")
  bounceType      String?   @map("bounce_type")
  bounceSubType   String?   @map("bounce_sub_type")
  complainedAt    DateTime? @map("complained_at")

  openedAt        DateTime? @map("opened_at")
  openCount       Int       @default(0) @map("open_count")
  clickedAt       DateTime? @map("clicked_at")
  clickCount      Int       @default(0) @map("click_count")

  metadata        Json      @default("{}")

  createdAt       DateTime  @default(now()) @map("created_at")

  tenant          Tenant    @relation(fields: [tenantId], references: [id])
  branch          Branch?   @relation(fields: [branchId], references: [id])

  @@index([tenantId, branchId, status])
  @@index([campaignId])
  @@index([messageId])
  @@map("marketing_hub_email_logs")
}
```

### MarketingHubAiUsageLog
```prisma
model MarketingHubAiUsageLog {
  id              String    @id @default(uuid())
  tenantId        String    @map("tenant_id")
  branchId        String?   @map("branch_id")

  component       String    // research_agent, creative_generator, classifier, responder
  operation       String    // generate, classify, analyze
  model           String

  inputTokens     Int       @map("input_tokens")
  outputTokens    Int       @map("output_tokens")
  estimatedCost   Decimal   @map("estimated_cost") @db.Decimal(10, 6)

  latencyMs       Int       @map("latency_ms")
  success         Boolean   @default(true)
  errorMessage    String?   @map("error_message")

  metadata        Json      @default("{}")

  timestamp       DateTime  @default(now())

  tenant          Tenant    @relation(fields: [tenantId], references: [id])
  branch          Branch?   @relation(fields: [branchId], references: [id])

  @@index([tenantId, branchId, timestamp])
  @@index([tenantId, component, timestamp])
  @@map("marketing_hub_ai_usage_logs")
}
```

### MarketingHubAuditLog
```prisma
model MarketingHubAuditLog {
  id          String    @id @default(uuid())
  tenantId    String    @map("tenant_id")
  branchId    String?   @map("branch_id")
  userId      String?   @map("user_id")

  entityType  String    @map("entity_type")
  entityId    String    @map("entity_id")
  action      String

  details     Json      @default("{}")

  ipAddress   String?   @map("ip_address")
  userAgent   String?   @map("user_agent")
  traceId     String?   @map("trace_id")

  timestamp   DateTime  @default(now())

  tenant      Tenant    @relation(fields: [tenantId], references: [id])
  branch      Branch?   @relation(fields: [branchId], references: [id])
  user        User?     @relation(fields: [userId], references: [id])

  @@index([tenantId, branchId, timestamp])
  @@index([tenantId, entityType, entityId])
  @@index([tenantId, action, timestamp])
  @@map("marketing_hub_audit_logs")
}
```

### MarketingHubConsent
```prisma
model MarketingHubConsent {
  id              String    @id @default(uuid())
  tenantId        String    @map("tenant_id")
  contactId       String    @map("contact_id")

  consentType     String    @map("consent_type") // marketing_email, marketing_sms, marketing_whatsapp, data_processing
  granted         Boolean

  grantedAt       DateTime? @map("granted_at")
  revokedAt       DateTime? @map("revoked_at")

  source          String    // website, form, phone, import
  sourceDetails   String?   @map("source_details")
  ipAddress       String?   @map("ip_address")
  userAgent       String?   @map("user_agent")

  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")

  tenant          Tenant    @relation(fields: [tenantId], references: [id])
  contact         Contact   @relation(fields: [contactId], references: [id])

  @@unique([contactId, tenantId, consentType])
  @@index([tenantId, consentType, granted])
  @@map("marketing_hub_consents")
}
```

### MarketingHubConfig
```prisma
model MarketingHubConfig {
  id          String    @id @default(uuid())
  tenantId    String    @map("tenant_id")
  branchId    String?   @map("branch_id")

  config      Json

  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")

  tenant      Tenant    @relation(fields: [tenantId], references: [id])
  branch      Branch?   @relation(fields: [branchId], references: [id])

  @@unique([tenantId, branchId])
  @@map("marketing_hub_configs")
}
```

## Validation Checklist

- [ ] All models have tenant_id for isolation
- [ ] All models have proper indexes
- [ ] All models use @map for snake_case table names
- [ ] Relations are properly defined
- [ ] Decimal precision is correct for money fields
- [ ] JSON fields have proper defaults
- [ ] Soft delete (deletedAt) on appropriate models
- [ ] Timestamps (createdAt, updatedAt) on all models

## Post-Execution

After schema changes:
1. Run `npx prisma migrate dev --name add_marketing_hub_tables`
2. Run `npx prisma generate`
3. Verify TypeScript compilation: `npx tsc --noEmit`
