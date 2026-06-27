# Bulk Email Campaign System - Developer Guide

> Technical documentation for software engineers working on the email campaign system

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Database Schema](#database-schema)
3. [Backend Services](#backend-services)
4. [Job Queue System (BullMQ)](#job-queue-system-bullmq)
5. [AWS SES Integration](#aws-ses-integration)
6. [Frontend Components](#frontend-components)
7. [API Reference](#api-reference)
8. [Configuration](#configuration)
9. [Development Setup](#development-setup)
10. [Testing](#testing)
11. [Troubleshooting](#troubleshooting)

---

## Architecture Overview

### System Components

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           SYSTEM ARCHITECTURE                               │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────────┐     ┌──────────────────┐     ┌──────────────────────────┐
│    Frontend      │     │  Backend (API)   │     │   Worker Process         │
│                  │     │                  │     │                          │
│  React + Vite    │────▶│  Fastify         │────▶│  BullMQ Workers          │
│  React Query     │     │  Prisma ORM      │     │  Campaign Processor      │
│  TailwindCSS     │     │  Zod Validation  │     │  Scheduled Jobs          │
└──────────────────┘     └──────────────────┘     └──────────────────────────┘
                                  │                          │
                                  ▼                          ▼
                         ┌──────────────────┐     ┌──────────────────────────┐
                         │   PostgreSQL     │     │      Redis               │
                         │   (Supabase)     │     │   (Job Queues)           │
                         └──────────────────┘     └──────────────────────────┘
                                                             │
                                                             ▼
                                                  ┌──────────────────────────┐
                                                  │      AWS SES             │
                                                  │   (Email Delivery)       │
                                                  │                          │
                                                  │  ┌──────────────────┐    │
                                                  │  │  SNS Webhooks    │────┼──▶ Backend
                                                  │  │  (Event Tracking)│    │
                                                  │  └──────────────────┘    │
                                                  └──────────────────────────┘
```

### Key Files

| Component | File Path | Purpose |
|-----------|-----------|---------|
| Campaign Service | `backend/src/modules/campaigns/campaign.service.ts` | Business logic for campaigns |
| Campaign Routes | `backend/src/modules/campaigns/campaign.routes.ts` | HTTP API endpoints |
| Campaign Schema | `backend/src/modules/campaigns/campaign.schema.ts` | Zod validation schemas |
| Suppression Service | `backend/src/modules/campaigns/suppression.service.ts` | Email suppression management |
| Template Service | `backend/src/modules/campaigns/email-template.service.ts` | Email template CRUD |
| SES Sender | `backend/src/lib/ses/ses-email-sender.ts` | AWS SES email sending |
| Queue Service | `backend/src/jobs/email/campaign-queue-service.ts` | BullMQ job queuing |
| Campaign Worker | `backend/src/jobs/email/campaign-worker.ts` | Batch email processing |
| Scheduled Processor | `backend/src/jobs/email/scheduled-campaign-processor.ts` | Auto-execute scheduled campaigns |
| SES Webhooks | `backend/src/modules/campaigns/ses-webhook.routes.ts` | Handle SES events |
| Worker Entry | `backend/src/workers.ts` | Worker process entry point |
| Worker Coordinator | `backend/src/jobs/worker-coordinator.ts` | Worker lifecycle management |
| A/B Testing Service | `backend/src/modules/ab-testing/ab-testing.service.ts` | A/B test management |
| A/B Testing Routes | `backend/src/modules/ab-testing/ab-testing.routes.ts` | A/B test API endpoints |
| Frontend Hooks | `frontend/src/hooks/api/useCampaigns.ts` | React Query hooks |
| A/B Testing Hooks | `frontend/src/hooks/api/useABTests.ts` | A/B test React Query hooks |
| Campaign Builder | `frontend/src/pages/settings/CampaignBuilder.tsx` | Campaign creation/edit UI |
| Campaign Detail | `frontend/src/pages/settings/CampaignDetail.tsx` | Campaign details + A/B tests |
| Campaigns List | `frontend/src/pages/settings/Campaigns.tsx` | Campaign management UI |
| A/B Test Builder | `frontend/src/components/ab-testing/ABTestBuilder.tsx` | A/B test creation UI |
| A/B Test Results | `frontend/src/components/ab-testing/ABTestResults.tsx` | A/B test results display |

---

## Database Schema

### Campaign Table

```prisma
model Campaign {
  id               String    @id @default(uuid())
  tenantId         String    @map("tenant_id")
  branchId         String?   @map("branch_id")
  departmentId     String?   @map("department_id")
  templateId       String    @map("template_id")

  // Metadata
  name             String
  description      String?
  type             String    // service_reminder|inventory_alert|promotional|lease_maturity|deal_followup|recall_notification|seasonal
  metadata         Json      @default("{}")
  segmentation     Json?     @default("{}")

  // Lifecycle
  status           String    @default("draft")  // draft|scheduled|sending|completed|paused|failed
  scheduledFor     DateTime? @map("scheduled_for")
  startedAt        DateTime? @map("started_at")
  completedAt      DateTime? @map("completed_at")

  // Statistics
  totalRecipients  Int       @default(0)
  sentCount        Int       @default(0)        @map("sent_count")
  deliveredCount   Int       @default(0)        @map("delivered_count")
  openedCount      Int       @default(0)        @map("opened_count")
  clickedCount     Int       @default(0)        @map("clicked_count")
  bouncedCount     Int       @default(0)        @map("bounced_count")
  complainedCount  Int       @default(0)        @map("complained_count")
  failedCount      Int       @default(0)        @map("failed_count")

  // Audit
  createdBy        String    @map("created_by")
  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  // Relations
  tenant           Tenant    @relation(fields: [tenantId], references: [id])
  template         EmailTemplate @relation(fields: [templateId], references: [id])
  branch           Branch?   @relation(fields: [branchId], references: [id])
  department       Department? @relation(fields: [departmentId], references: [id])
  sends            CampaignSend[]

  @@index([tenantId])
  @@index([status])
  @@index([scheduledFor])
  @@map("campaigns")
}
```

### CampaignSend Table

```prisma
model CampaignSend {
  id               String    @id @default(uuid())
  campaignId       String    @map("campaign_id")
  contactId        String    @map("contact_id")

  // Email details
  toEmail          String    @map("to_email")
  fromEmail        String    @map("from_email")
  subject          String

  // SES tracking
  sesMessageId     String?   @map("ses_message_id")

  // A/B Testing - which variant this send belongs to
  variantId        String?   @map("variant_id")

  // Status
  status           String    @default("pending")  // pending|sent|delivered|opened|clicked|bounced|complained|failed
  sentAt           DateTime? @map("sent_at")
  deliveredAt      DateTime? @map("delivered_at")

  // Open tracking
  firstOpenedAt    DateTime? @map("first_opened_at")
  lastOpenedAt     DateTime? @map("last_opened_at")
  openCount        Int       @default(0) @map("open_count")

  // Click tracking
  firstClickedAt   DateTime? @map("first_clicked_at")
  lastClickedAt    DateTime? @map("last_clicked_at")
  clickCount       Int       @default(0) @map("click_count")

  // Error tracking
  errorMessage     String?   @map("error_message")
  bounceType       String?   @map("bounce_type")
  bounceSubtype    String?   @map("bounce_subtype")

  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  // Relations
  campaign         Campaign  @relation(fields: [campaignId], references: [id])
  contact          Contact   @relation(fields: [contactId], references: [id])
  variant          ABTestVariant? @relation(fields: [variantId], references: [id], onDelete: SetNull)

  @@index([campaignId])
  @@index([sesMessageId])
  @@index([status])
  @@index([variantId])
  @@map("campaign_sends")
}
```

### EmailSuppression Table

```prisma
model EmailSuppression {
  id               String    @id @default(uuid())
  tenantId         String    @map("tenant_id")
  email            String
  reason           String    // BOUNCE|COMPLAINT|UNSUBSCRIBE|MANUAL
  bounceType       String?   @map("bounce_type")
  bounceSubtype    String?   @map("bounce_subtype")
  source           String    // ses_webhook|manual|import|unsubscribe_link
  sourceId         String?   @map("source_id")
  metadata         Json      @default("{}")
  suppressedAt     DateTime  @default(now()) @map("suppressed_at")
  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  tenant           Tenant    @relation(fields: [tenantId], references: [id])

  @@unique([tenantId, email])
  @@index([tenantId])
  @@index([email])
  @@map("email_suppressions")
}
```

### EmailTemplate Table

```prisma
model EmailTemplate {
  id               String    @id @default(uuid())
  tenantId         String    @map("tenant_id")
  branchId         String?   @map("branch_id")
  departmentId     String?   @map("department_id")

  name             String
  subject          String
  description      String?
  html             String    @db.Text
  text             String?   @db.Text
  json             Json?     @default("{}")
  branding         Json?     @default("{}")
  type             String?
  isActive         Boolean   @default(true) @map("is_active")
  isDefault        Boolean   @default(false) @map("is_default")

  createdBy        String    @map("created_by")
  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  tenant           Tenant    @relation(fields: [tenantId], references: [id])
  campaigns        Campaign[]

  @@index([tenantId])
  @@map("email_templates")
}
```

### Segmentation JSON Schema

```typescript
interface CampaignSegmentation {
  // Vehicle filters
  vehicleMake?: string[];        // ["Toyota", "BMW"]
  vehicleModel?: string[];       // ["Camry", "X5"]
  vehicleYearMin?: number;       // 2018
  vehicleYearMax?: number;       // 2024
  mileageMin?: number;           // 0
  mileageMax?: number;           // 100000

  // Contact filters
  lifecycleStage?: string[];     // ["lead", "customer"]
  tags?: string[];               // ["vip", "fleet"]

  // Location filters
  branchIds?: string[];          // Branch UUIDs

  // Time filters
  purchaseDateAfter?: string;    // ISO date
  purchaseDateBefore?: string;   // ISO date
  lastServiceDaysAgo?: number;   // 90
}
```

---

## Backend Services

### Campaign Service (`campaign.service.ts`)

#### Key Methods

```typescript
class CampaignService {
  // CRUD Operations
  async create(request: FastifyRequest, input: CreateCampaignInput): Promise<Campaign>
  async update(request: FastifyRequest, id: string, input: UpdateCampaignInput): Promise<Campaign>
  async delete(request: FastifyRequest, id: string): Promise<void>
  async getById(request: FastifyRequest, id: string): Promise<Campaign>
  async list(request: FastifyRequest, query: CampaignListQuery): Promise<PaginatedResult<Campaign>>

  // Campaign execution
  async execute(request: FastifyRequest, id: string): Promise<Campaign>
  async pause(request: FastifyRequest, id: string): Promise<Campaign>
  async resume(request: FastifyRequest, id: string): Promise<Campaign>

  // Analytics
  async getStats(request: FastifyRequest, id: string): Promise<CampaignStats>
  async getProgress(request: FastifyRequest, id: string): Promise<CampaignProgress>
  async previewRecipients(request: FastifyRequest, input: PreviewInput): Promise<PreviewResult>
}

// CampaignProgress interface
interface CampaignProgress {
  status: string;
  totalBatches: number;
  completedBatches: number;
  batchProgress: number;      // 0-100
  sentCount: number;
  totalRecipients: number;
  emailProgress: number;      // 0-100
}
```

#### Recipient Calculation

```typescript
// Location: campaign.service.ts, calculateRecipients()

async function calculateRecipients(
  tenantId: string,
  segmentation?: CampaignSegmentation,
  branchId?: string,
  departmentId?: string
): Promise<string[]> {
  const where: Prisma.ContactWhereInput = {
    tenantId,
    email: { not: null },
    emailVerified: true,
  };

  // Apply segmentation filters...
  // Returns array of contact IDs
}
```

### Suppression Service (`suppression.service.ts`)

#### Key Methods

```typescript
class SuppressionService {
  // Check suppression
  async isSuppressed(tenantId: string, email: string): Promise<boolean>
  async filterSuppressed(tenantId: string, emails: string[]): Promise<FilterResult>

  // Manage suppression
  async suppress(tenantId: string, input: SuppressInput, sourceId?: string): Promise<EmailSuppression>
  async unsuppress(request: FastifyRequest, email: string): Promise<void>
  async bulkSuppress(tenantId: string, emails: string[], reason: string, source: string): Promise<BulkResult>

  // Query
  async list(request: FastifyRequest, query: ListQuery): Promise<PaginatedResult>
  async getStats(request: FastifyRequest): Promise<SuppressionStats>
  async export(request: FastifyRequest): Promise<string[]>
}
```

#### Severity Hierarchy

```typescript
// Higher severity wins when updating existing suppression
const SEVERITY: Record<string, number> = {
  COMPLAINT: 4,  // Highest - cannot be removed
  BOUNCE: 3,
  UNSUBSCRIBE: 2,
  MANUAL: 1,     // Lowest
};
```

### SES Email Sender (`ses-email-sender.ts`)

#### Interface

```typescript
interface SendEmailOptions {
  tenantName?: string;           // SES tenant for reputation isolation
  configSetName: string;         // SES ConfigSet for event tracking
  fromEmail: string;
  toEmail: string | string[];
  subject: string;
  htmlBody: string;
  textBody?: string;
  tags?: Record<string, string>; // SES message tags
  headers?: Array<{ name: string; value: string }>;
  replyTo?: string;
}

interface SendEmailResult {
  success: boolean;
  messageId?: string;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
}

async function sendEmailViaSES(options: SendEmailOptions): Promise<SendEmailResult>
```

#### Error Classification

```typescript
// Permanent errors (do not retry)
const PERMANENT_ERRORS = [
  'MessageRejected',
  'MailFromDomainNotVerified',
  'ConfigurationSetDoesNotExist',
  'InvalidParameterValue',
  'AccountSendingPausedException',
];

// Retryable errors
const RETRYABLE_ERRORS = [
  'Throttling',
  'ServiceUnavailable',
  'InternalServiceException',
  'RequestTimeout',
];
```

---

## Job Queue System (BullMQ)

### Queue Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           BULLMQ QUEUE STRUCTURE                            │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────┐
│  email:campaign-parent  │  Aggregates results from child jobs
│  (Priority: Low)        │
└───────────┬─────────────┘
            │ Creates children
            ▼
┌─────────────────────────┐
│    email:campaign       │  Processes batches of 1000 recipients
│  (Priority: Medium)     │
│  Concurrency: 10        │
│  Rate: 14/sec           │
└───────────┬─────────────┘
            │ On permanent failure
            ▼
┌─────────────────────────┐
│  email:dead-letter      │  Stores failed jobs for review
│  (DLQ)                  │
└─────────────────────────┘

┌─────────────────────────┐
│ email:scheduled-campaigns│  Repeatable: Every 1 minute
│  (Scheduler)            │  Checks for due scheduled campaigns
└─────────────────────────┘
```

### Queue Service (`campaign-queue-service.ts`)

```typescript
interface ABTestVariantData {
  id: string;
  name: string;
  percentage: number;
  subject: string | null;
  previewText: string | null;
  content: string | null;
}

interface ABTestData {
  id: string;
  variants: ABTestVariantData[];
}

interface QueueCampaignParams {
  campaignId: string;
  templateId: string;
  tenantId: string;
  recipients: Array<{
    contactId: string;
    email: string;
    firstName: string;
    lastName: string;
  }>;
  fromEmail: string;
  configSetName: string;
  tenantName?: string;
  abTest?: ABTestData;  // A/B test data for variant routing
}

// Queues campaign with parent/child job structure
async function queueCampaign(params: QueueCampaignParams): Promise<void> {
  const BATCH_SIZE = 1000;
  const batches = chunkArray(recipients, BATCH_SIZE);

  // Track cumulative index for deterministic A/B test variant assignment
  let cumulativeRecipientIndex = 0;

  // FlowProducer creates parent with children
  await flowProducer.add({
    name: 'campaign-execution',
    queueName: 'email:campaign-parent',
    data: { campaignId, totalRecipients, totalBatches, abTestId: abTest?.id },
    children: batches.map((batch, idx) => {
      const batchStartIndex = cumulativeRecipientIndex;
      cumulativeRecipientIndex += batch.length;
      return {
        name: 'send-batch',
        queueName: 'email:campaign',
        data: {
          campaignId, templateId, tenantId,
          batchIndex: idx,
          batchStartIndex,          // For deterministic variant assignment
          totalRecipients,          // Total for percentage calculation
          recipients: batch,
          abTest,                   // A/B test data passed to workers
          ...
        },
      };
    }),
  });
}
```

### Campaign Worker (`campaign-worker.ts`)

```typescript
// Factory function creates all workers
function createCampaignWorkers(connection: RedisConnectionOptions): CampaignWorkers {
  return {
    campaignWorker: new Worker('email:campaign', processBatch, {
      connection,
      concurrency: 10,
      limiter: { max: 14, duration: 1000 }, // AWS SES rate limit
    }),

    campaignParentWorker: new Worker('email:campaign-parent', processParent, {
      connection,
      concurrency: 5,
    }),

    dlqWorker: new Worker('email:dead-letter', processDLQ, {
      connection,
      concurrency: 1,
    }),
  };
}
```

### Batch Processing Logic

```typescript
async function processBatch(job: Job<BatchJobData>): Promise<BatchResult> {
  const {
    campaignId, templateId, tenantId, recipients, fromEmail, configSetName,
    batchStartIndex, totalRecipients, abTest
  } = job.data;

  // 1. Load template
  const template = await prisma.emailTemplate.findUnique({ where: { id: templateId } });

  // 2. Filter suppressed emails
  const { allowed } = await suppressionService.filterSuppressed(tenantId, recipients.map(r => r.email));
  const filteredRecipients = recipients.filter(r => allowed.includes(r.email.toLowerCase()));

  // 3. Process each recipient
  const stats = { sent: 0, failed: 0, bounced: 0 };
  const variantStats = new Map<string, { sent: number; failed: number }>();  // Track per-variant stats

  for (let i = 0; i < filteredRecipients.length; i++) {
    const recipient = filteredRecipients[i];

    // A/B TEST: Assign recipient to variant (if test active)
    const globalRecipientIndex = (batchStartIndex || 0) + i;
    const variant = abTest
      ? assignRecipientToVariant(globalRecipientIndex, totalRecipients || 1, abTest.variants)
      : null;

    // Use variant's subject/content if provided, otherwise fall back to template
    const subjectToUse = variant?.subject || template.subject;
    const htmlToUse = variant?.content || template.html;

    // Personalize template
    const { html, subject } = renderTemplate(htmlToUse, subjectToUse, {
      firstName: recipient.firstName,
      lastName: recipient.lastName,
      email: recipient.email,
    });

    // Create CampaignSend record with variantId
    const campaignSend = await prisma.campaignSend.create({
      data: {
        campaignId,
        contactId: recipient.contactId,
        toEmail: recipient.email,
        variantId: variant?.id || null,  // Track which variant this send belongs to
        ...
      },
    });

    // Generate unsubscribe headers
    const unsubscribeToken = generateUnsubscribeToken({ tenantId, contactId, email });
    const unsubscribeUrl = `${BACKEND_URL}/api/compliance/unsubscribe/list?token=${token}`;

    // Send via SES
    const result = await sendEmailViaSES({
      configSetName,
      fromEmail,
      toEmail: recipient.email,
      subject,
      htmlBody: html,
      tags: { campaign_send_id: campaignSend.id, tenant_id: tenantId, campaign_id: campaignId },
      headers: [
        { name: 'List-Unsubscribe', value: `<${unsubscribeUrl}>` },
        { name: 'List-Unsubscribe-Post', value: 'List-Unsubscribe=One-Click' },
      ],
    });

    // Update CampaignSend with result
    await prisma.campaignSend.update({
      where: { id: campaignSend.id },
      data: result.success
        ? { status: 'sent', sesMessageId: result.messageId, sentAt: new Date() }
        : { status: 'failed', errorMessage: result.error?.message },
    });

    result.success ? stats.sent++ : stats.failed++;

    // Track variant-level stats
    if (variant) {
      const vStats = variantStats.get(variant.id) || { sent: 0, failed: 0 };
      result.success ? vStats.sent++ : vStats.failed++;
      variantStats.set(variant.id, vStats);
    }
  }

  // Atomically increment campaign stats after batch completes
  await prisma.$executeRaw`
    UPDATE campaigns
    SET
      sent_count = sent_count + ${stats.sent},
      failed_count = failed_count + ${stats.failed},
      bounced_count = bounced_count + ${stats.bounced},
      updated_at = NOW()
    WHERE id = ${campaignId}::uuid
  `;

  // Atomically update A/B test variant stats
  for (const [variantId, vStats] of variantStats) {
    await prisma.$executeRaw`
      UPDATE ab_test_variants
      SET sent = sent + ${vStats.sent}, updated_at = NOW()
      WHERE id = ${variantId}
    `;
  }

  return stats;
}

// A/B Test Variant Assignment (deterministic based on position)
function assignRecipientToVariant(
  recipientIndex: number,
  totalRecipients: number,
  variants: ABTestVariantData[]
): ABTestVariantData | null {
  if (!variants || variants.length === 0) return null;
  if (variants.length === 1) return variants[0];  // Forced winner scenario

  const normalizedPosition = recipientIndex / totalRecipients;
  let cumulative = 0;

  for (const variant of variants) {
    cumulative += variant.percentage / 100;
    if (normalizedPosition < cumulative) return variant;
  }

  return variants[variants.length - 1];  // Fallback
}
```

### Scheduled Campaign Processor

```typescript
// Runs every minute via repeatable job
async function processScheduledCampaigns(job: Job): Promise<{ processed: number }> {
  const dueCampaigns = await prisma.campaign.findMany({
    where: {
      status: 'scheduled',
      scheduledFor: { lte: new Date() },
    },
  });

  for (const campaign of dueCampaigns) {
    try {
      await executeCampaign(campaign);
    } catch (error) {
      // Mark failed to prevent infinite retry
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: { status: 'failed' },
      });
    }
  }

  return { processed: dueCampaigns.length };
}

// Add repeatable job on startup
await queue.add('check-scheduled', { type: 'check-scheduled-campaigns' }, {
  repeat: { pattern: '* * * * *' }, // Every minute
});
```

---

## AWS SES Integration

### SES Webhook Events

Events are sent from SES → SNS Topic → HTTP Webhook endpoint.

```typescript
// Webhook route: POST /webhooks/ses
interface SNSMessage {
  Type: 'SubscriptionConfirmation' | 'Notification';
  MessageId: string;
  TopicArn: string;
  Message: string;           // JSON-encoded SES event
  Timestamp: string;
  SignatureVersion: string;  // "1" or "2"
  Signature: string;         // Base64 signature
  SigningCertURL: string;    // AWS certificate URL
}

interface SESEvent {
  eventType: 'Bounce' | 'Complaint' | 'Delivery' | 'Open' | 'Click';
  mail: {
    messageId: string;
    tags: Record<string, string[]>;  // campaign_send_id, tenant_id, campaign_id
  };
  bounce?: { bounceType: string; bounceSubType: string; bouncedRecipients: [...] };
  complaint?: { complainedRecipients: [...] };
  delivery?: { timestamp: string; recipients: string[] };
  open?: { timestamp: string; ipAddress: string };
  click?: { timestamp: string; link: string };
}
```

### SNS Signature Verification

```typescript
async function verifySignature(message: SNSMessage): Promise<boolean> {
  // 1. Validate cert URL is from AWS
  if (!isValidCertUrl(message.SigningCertURL)) return false;

  // 2. Fetch certificate (cached for 1 hour)
  const cert = await fetchCertificate(message.SigningCertURL);

  // 3. Build signing string (field order matters!)
  const stringToSign = buildSigningString(message);

  // 4. Verify signature
  const algorithm = message.SignatureVersion === '2' ? 'sha256' : 'sha1';
  const verifier = crypto.createVerify(algorithm);
  verifier.update(stringToSign);
  return verifier.verify(cert, Buffer.from(message.Signature, 'base64'));
}

function isValidCertUrl(url: string): boolean {
  const parsed = new URL(url);
  return (
    parsed.protocol === 'https:' &&
    /^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$/.test(parsed.hostname) &&
    parsed.pathname.endsWith('.pem')
  );
}
```

### Event Handlers

All SES event handlers now update both campaign stats AND A/B test variant stats.

```typescript
async function handleBounce(campaignSendId: string, tenantId: string, event: SESEvent): Promise<void> {
  const { bounce } = event;
  const isPermanent = bounce.bounceType === 'Permanent';

  // Get the campaign send to check for variant
  const campaignSend = await prisma.campaignSend.findUnique({
    where: { id: campaignSendId },
    select: { variantId: true },
  });

  // Update send record
  await prisma.campaignSend.update({
    where: { id: campaignSendId },
    data: { status: 'bounced' },
  });

  // Update campaign stats
  await prisma.$executeRaw`
    UPDATE campaigns SET bounced_count = bounced_count + 1
    WHERE id = (SELECT campaign_id FROM campaign_sends WHERE id = ${campaignSendId})
  `;

  // Update A/B test variant bounced count if applicable
  if (campaignSend?.variantId) {
    await prisma.$executeRaw`
      UPDATE ab_test_variants SET bounced = bounced + 1, updated_at = NOW()
      WHERE id = ${campaignSend.variantId}
    `;
  }

  // Add to suppression list (permanent bounces only)
  if (isPermanent && tenantId) {
    await suppressionService.suppress(tenantId, {
      email: bounce.bouncedRecipients[0].emailAddress,
      reason: 'BOUNCE',
      source: 'ses_webhook',
    });
  }
}

async function handleDelivery(campaignSendId: string, event: SESEvent): Promise<void> {
  const campaignSend = await prisma.campaignSend.findUnique({
    where: { id: campaignSendId },
    select: { variantId: true },
  });

  await prisma.campaignSend.update({ ... });
  await prisma.$executeRaw`UPDATE campaigns SET delivered_count = delivered_count + 1 ...`;

  // Update variant delivered count
  if (campaignSend?.variantId) {
    await prisma.$executeRaw`
      UPDATE ab_test_variants SET delivered = delivered + 1, updated_at = NOW()
      WHERE id = ${campaignSend.variantId}
    `;
  }
}

async function handleOpen(campaignSendId: string, event: SESEvent): Promise<void> {
  const campaignSend = await prisma.campaignSend.findUnique({
    where: { id: campaignSendId },
    select: { variantId: true, firstOpenedAt: true },
  });

  const isFirstOpen = !campaignSend?.firstOpenedAt;

  await prisma.campaignSend.update({ ... });
  await prisma.$executeRaw`UPDATE campaigns SET opened_count = ... `;

  // Update variant opened count (only count first open per recipient)
  if (campaignSend?.variantId && isFirstOpen) {
    await prisma.$executeRaw`
      UPDATE ab_test_variants SET opened = opened + 1, updated_at = NOW()
      WHERE id = ${campaignSend.variantId}
    `;
  }
}

async function handleClick(campaignSendId: string, event: SESEvent): Promise<void> {
  const campaignSend = await prisma.campaignSend.findUnique({
    where: { id: campaignSendId },
    select: { variantId: true, firstClickedAt: true },
  });

  const isFirstClick = !campaignSend?.firstClickedAt;

  await prisma.campaignSend.update({ ... });
  await prisma.$executeRaw`UPDATE campaigns SET clicked_count = ... `;

  // Update variant clicked count (only count first click per recipient)
  if (campaignSend?.variantId && isFirstClick) {
    await prisma.$executeRaw`
      UPDATE ab_test_variants SET clicked = clicked + 1, updated_at = NOW()
      WHERE id = ${campaignSend.variantId}
    `;
  }
}
```

---

## Frontend Components

### React Query Hooks (`useCampaigns.ts`)

```typescript
// Query keys for cache management
export const campaignKeys = {
  all: ['campaigns'] as const,
  lists: () => [...campaignKeys.all, 'list'] as const,
  list: (params: CampaignListParams) => [...campaignKeys.lists(), params] as const,
  details: () => [...campaignKeys.all, 'detail'] as const,
  detail: (id: string) => [...campaignKeys.details(), id] as const,
  stats: (id: string) => [...campaignKeys.all, 'stats', id] as const,
  progress: (id: string) => [...campaignKeys.all, 'progress', id] as const,
  previewRecipients: (seg: CampaignSegmentation | undefined) =>
    [...campaignKeys.all, 'preview-recipients', seg] as const,
};

// Hooks
export function useCampaigns(params?: CampaignListParams)
export function useCampaign(id: string, options?: { refetchInterval?: number | false })
export function useCampaignStats(id: string)
export function useCampaignProgress(id: string, status?: string)  // Auto-polls every 2s when sending
export function useCreateCampaign()
export function useUpdateCampaign()
export function useDeleteCampaign()
export function useExecuteCampaign()
export function usePauseCampaign()
export function useResumeCampaign()
export function usePreviewRecipients(params: PreviewParams, options?: { enabled?: boolean })

// A/B Testing Hooks (from useABTests.ts)
export function useABTests(params?: { campaignId?: string; status?: ABTestStatus })
export function useABTest(id: string)
export function useABTestResults(id: string)  // Auto-refreshes every 30s while running
export function useCreateABTest()
export function useUpdateABTest()
export function useDeleteABTest()
export function useStartABTest()
export function useStopABTest()
export function useSelectWinner()
export function useSendWinnerToRemaining()  // Send winning variant to remaining recipients
```

### Campaign Builder (`CampaignBuilder.tsx`)

Multi-step wizard with 5 steps. Supports both create and edit modes, including inline A/B test configuration.

```typescript
type Step = 'info' | 'audience' | 'abtest' | 'schedule' | 'review';

// Step 1: Info - Name, type, template selection + template preview
// Step 2: Audience - Segmentation filters + recipient preview
// Step 3: A/B Test - Optional: Enable, configure test type, variants, winner settings
// Step 4: Schedule - Immediate or scheduled send
// Step 5: Review - Summary + A/B test config + template preview + execute

function CampaignBuilder() {
  const { id } = useParams<{ id: string }>();  // Edit mode if id present
  const isEditMode = !!id;

  const [currentStep, setCurrentStep] = useState<Step>('info');
  const [segmentation, setSegmentation] = useState<CampaignSegmentation>({});

  // A/B Test state
  const [enableABTest, setEnableABTest] = useState(false);
  const [abTestType, setABTestType] = useState<ABTestType>('subject_line');
  const [abWinnerCriteria, setABWinnerCriteria] = useState<WinnerCriteria>('open_rate');
  const [abVariants, setABVariants] = useState<ABVariant[]>([
    { name: 'Variant A', percentage: 50, subjectLine: '', previewText: '', senderName: '', content: '' },
    { name: 'Variant B', percentage: 50, subjectLine: '', previewText: '', senderName: '', content: '' },
  ]);

  // Load existing campaign data for edit mode
  const { data: existingCampaign } = useCampaign(id || '');

  // Populate form when editing
  useEffect(() => {
    if (existingCampaign && isEditMode) {
      setName(existingCampaign.name);
      setTemplateId(existingCampaign.templateId);
      setSegmentation(existingCampaign.segmentation);
      // ... etc
    }
  }, [existingCampaign, isEditMode]);

  // Live recipient preview
  const { data: previewData, isLoading } = usePreviewRecipients(
    { segmentation },
    { enabled: currentStep === 'audience' || currentStep === 'review' }
  );

  // Template preview - shows when template is selected
  const selectedTemplate = templates.find(t => t.id === templateId);
  // Renders EmailPreview component with selectedTemplate.html

  const estimatedRecipients = previewData?.count ?? 0;

  // On submit: Create campaign, then create A/B test if enabled
  const handleCreateAndSend = async () => {
    const campaign = await createCampaign.mutateAsync({ ... });

    if (enableABTest) {
      await createABTest.mutateAsync({
        campaignId: campaign.id,
        name: `${name} - A/B Test`,
        testType: abTestType,
        winnerCriteria: abWinnerCriteria,
        variants: abVariants.map(v => ({ ... })),
      });
    }

    await executeCampaign.mutateAsync(campaign.id);
  };
  // ...
}

// A/B Test Types available in wizard
const AB_TEST_TYPES = [
  { value: 'subject_line', label: 'Subject Line', icon: Mail },
  { value: 'content', label: 'Email Content', icon: FileText },
  { value: 'send_time', label: 'Send Time', icon: Clock },
  { value: 'sender_name', label: 'Sender Name', icon: User },
];

// Winner Criteria options
const WINNER_CRITERIA = [
  { value: 'open_rate', label: 'Open Rate' },
  { value: 'click_rate', label: 'Click Rate' },
  { value: 'conversion_rate', label: 'Conversion Rate' },
];
```

### Routes

```typescript
// App.tsx routes
<Route path="campaigns/new" element={<CampaignBuilder />} />           // Create mode (5-step wizard with A/B test)
<Route path="campaigns/:id/edit" element={<CampaignBuilder />} />      // Edit mode
<Route path="campaigns/:id" element={<CampaignDetail />} />            // View details + A/B test results
```

### A/B Test Configuration Flow

When A/B testing is enabled in the wizard:

1. **Step 3 (A/B Test)** - User enables toggle, configures:
   - Test type (subject line, content, etc.)
   - Variants (2-4) with traffic allocation percentages
   - Variant-specific content (subject lines, etc.)
   - Winner criteria and confidence settings

2. **Step 5 (Review)** - Shows A/B test summary:
   - Test type badge
   - Number of variants
   - Per-variant details (subject, percentage)

3. **On Submit** - `handleCreateAndSend()`:
   ```typescript
   // 1. Create campaign
   const campaign = await createCampaign.mutateAsync({ ... });

   // 2. Create A/B test if enabled
   if (enableABTest) {
     await createABTest.mutateAsync({
       campaignId: campaign.id,
       name: `${name} - A/B Test`,
       testType: abTestType,
       winnerCriteria: abWinnerCriteria,
       confidenceLevel: abConfidenceLevel,
       minimumSampleSize: abMinSampleSize,
       testDurationHours: abTestDuration,
       variants: abVariants.map(v => ({
         name: v.name,
         percentage: v.percentage,
         subjectLine: v.subjectLine || undefined,
         previewText: v.previewText || undefined,
         senderName: v.senderName || undefined,
         content: v.content || undefined,
       })),
     });
   }

   // 3. Execute campaign (A/B test auto-starts)
   await executeCampaign.mutateAsync(campaign.id);
   ```

4. **Campaign Execution** - Backend detects A/B test and:
   - Auto-starts the test (status: draft → running)
   - Passes variant data to queue workers
   - Workers assign recipients to variants deterministically
   - SES webhooks update variant-level stats

---

## A/B Testing Module

### Overview

The A/B testing module allows creating split tests for email campaigns. Tests are attached to campaigns and run concurrently with the campaign execution.

### Database Schema

```prisma
model ABTest {
  id               String    @id @default(uuid())
  tenantId         String    @map("tenant_id")
  campaignId       String    @map("campaign_id")

  name             String
  description      String?
  testType         String    @map("test_type")  // subject_line|content|send_time|sender_name
  status           String    @default("draft")   // draft|running|paused|completed|cancelled

  // Winner configuration
  winnerCriteria   String    @map("winner_criteria")  // open_rate|click_rate|conversion_rate
  confidenceLevel  Int       @default(95) @map("confidence_level")  // 90|95|99
  minimumSampleSize Int      @default(100) @map("minimum_sample_size")
  testDurationHours Int      @default(24) @map("test_duration_hours")

  // Results
  winnerId         String?   @map("winner_id")
  winnerDeclaredAt DateTime? @map("winner_declared_at")

  // Audit
  createdBy        String    @map("created_by")
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt

  // Relations
  tenant           Tenant    @relation(fields: [tenantId], references: [id])
  campaign         Campaign  @relation(fields: [campaignId], references: [id])
  variants         ABTestVariant[]

  @@map("ab_tests")
}

model ABTestVariant {
  id               String    @id @default(uuid())
  testId           String    @map("test_id")

  name             String               // "Variant A", "Variant B"
  percentage       Int                  // Traffic allocation (0-100)

  // Variant content (depends on testType)
  subjectLine      String?   @map("subject_line")
  previewText      String?   @map("preview_text")
  senderName       String?   @map("sender_name")
  content          String?   @db.Text

  // Results
  sentCount        Int       @default(0) @map("sent_count")
  deliveredCount   Int       @default(0) @map("delivered_count")
  openedCount      Int       @default(0) @map("opened_count")
  clickedCount     Int       @default(0) @map("clicked_count")
  convertedCount   Int       @default(0) @map("converted_count")

  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt

  // Relations
  test             ABTest    @relation(fields: [testId], references: [id], onDelete: Cascade)

  @@map("ab_test_variants")
}
```

### A/B Testing Service

```typescript
class ABTestingService {
  async create(request: FastifyRequest, input: CreateABTestInput): Promise<ABTest>
  async update(request: FastifyRequest, id: string, input: UpdateABTestInput): Promise<ABTest>
  async delete(request: FastifyRequest, id: string): Promise<void>
  async getById(request: FastifyRequest, id: string): Promise<ABTest>
  async list(request: FastifyRequest, query: ABTestListQuery): Promise<PaginatedResult<ABTest>>

  async start(request: FastifyRequest, id: string): Promise<ABTest>
  async stop(request: FastifyRequest, id: string): Promise<ABTest>
  async getResults(request: FastifyRequest, id: string): Promise<ABTestResults>
  async selectWinner(request: FastifyRequest, id: string, variantId: string): Promise<ABTest>

  // Send winning variant to recipients who haven't received the campaign yet
  async sendWinnerToRemaining(request: FastifyRequest, id: string): Promise<{ queuedRecipients: number }>
}
```

### Campaign Service - A/B Test Integration

When a campaign with an attached A/B test executes:

```typescript
async execute(request: FastifyRequest, id: string, options?: { forcedVariantId?: string }): Promise<Campaign> {
  // ... recipient calculation ...

  // Check for active A/B test linked to this campaign
  const activeABTest = await prisma.aBTest.findFirst({
    where: {
      campaignId: id,
      status: { in: ['draft', 'running'] },
    },
    include: { variants: { orderBy: { createdAt: 'asc' } } },
  });

  // Auto-start A/B test when campaign executes
  if (activeABTest && activeABTest.status === 'draft') {
    await prisma.aBTest.update({
      where: { id: activeABTest.id },
      data: { status: 'running', startedAt: new Date() },
    });
  }

  // Prepare A/B test data for queue
  let abTestData = activeABTest ? {
    id: activeABTest.id,
    variants: activeABTest.variants.map(v => ({
      id: v.id, name: v.name, percentage: v.percentage,
      subject: v.subject, previewText: v.previewText, content: v.content,
    })),
  } : undefined;

  // If forced variant specified (send winner to remaining), use only that variant at 100%
  if (options?.forcedVariantId && activeABTest) {
    const forcedVariant = activeABTest.variants.find(v => v.id === options.forcedVariantId);
    if (forcedVariant) {
      abTestData = {
        id: activeABTest.id,
        variants: [{ ...forcedVariant, percentage: 100 }],
      };
    }
  }

  await queueCampaign({ ..., abTest: abTestData });
}
```

### Statistical Significance

The system calculates statistical significance using:

```typescript
interface ABTestResults {
  status: string;
  testType: string;
  winnerCriteria: string;
  confidenceLevel: number;
  variants: Array<{
    id: string;
    name: string;
    sentCount: number;
    openRate: number;
    clickRate: number;
    conversionRate: number;
    isWinner: boolean;
    isStatisticallySignificant: boolean;
    confidenceInterval: { lower: number; upper: number };
  }>;
  canDeclareWinner: boolean;
  recommendedWinnerId?: string;
}
```

### Frontend Integration

```typescript
// CampaignDetail.tsx - A/B Test Integration

function CampaignDetail() {
  const { id } = useParams();
  const [showABTestBuilder, setShowABTestBuilder] = useState(false);

  // Fetch A/B tests for this campaign
  const { data: abTestsData } = useABTests({ campaignId: id });
  const abTests = abTestsData?.tests || [];

  return (
    <>
      {/* A/B Test button for draft campaigns */}
      {campaign.status === 'draft' && (
        <Button onClick={() => setShowABTestBuilder(true)}>
          <FlaskConical /> A/B Test
        </Button>
      )}

      {/* Display existing tests */}
      {abTests.map(test => (
        <ABTestResults key={test.id} test={test} />
      ))}

      {/* A/B Test Builder Modal */}
      <ABTestBuilder
        campaignId={id}
        campaignName={campaign.name}
        open={showABTestBuilder}
        onOpenChange={setShowABTestBuilder}
      />
    </>
  );
}
```

---

## API Reference

### Campaign Endpoints

| Method | Path | Description | Permission |
|--------|------|-------------|------------|
| GET | `/campaigns` | List campaigns | campaigns.read |
| GET | `/campaigns/:id` | Get campaign | campaigns.read |
| POST | `/campaigns` | Create campaign | campaigns.create |
| PATCH | `/campaigns/:id` | Update campaign | campaigns.update |
| DELETE | `/campaigns/:id` | Delete campaign | campaigns.delete |
| GET | `/campaigns/:id/stats` | Get statistics | campaigns.read |
| GET | `/campaigns/:id/progress` | Get real-time progress (for sending campaigns) | campaigns.read |
| POST | `/campaigns/:id/execute` | Execute campaign | campaigns.create |
| POST | `/campaigns/:id/pause` | Pause campaign | campaigns.update |
| POST | `/campaigns/:id/resume` | Resume campaign | campaigns.update |
| POST | `/campaigns/preview-recipients` | Preview audience | campaigns.read |

### A/B Testing Endpoints

| Method | Path | Description | Permission |
|--------|------|-------------|------------|
| GET | `/ab-tests` | List A/B tests | campaigns.read |
| GET | `/ab-tests/:id` | Get A/B test | campaigns.read |
| POST | `/ab-tests` | Create A/B test | campaigns.create |
| PUT | `/ab-tests/:id` | Update A/B test | campaigns.update |
| DELETE | `/ab-tests/:id` | Delete A/B test | campaigns.delete |
| GET | `/ab-tests/:id/results` | Get test results | campaigns.read |
| POST | `/ab-tests/:id/start` | Start A/B test | campaigns.update |
| POST | `/ab-tests/:id/stop` | Stop A/B test | campaigns.update |
| POST | `/ab-tests/:id/select-winner` | Select winning variant | campaigns.update |
| POST | `/ab-tests/:id/send-winner-to-remaining` | Send winner to unsent recipients | campaigns.update |

### Request/Response Examples

```typescript
// POST /campaigns
{
  "name": "Spring Service Reminder",
  "description": "Reminder for spring vehicle service",
  "type": "service_reminder",
  "templateId": "uuid-of-template",
  "segmentation": {
    "vehicleYearMin": 2020,
    "lifecycleStage": ["customer"],
    "lastServiceDaysAgo": 90
  },
  "scheduledFor": "2024-03-15T09:00:00Z"  // Optional
}

// Response
{
  "success": true,
  "data": {
    "id": "campaign-uuid",
    "status": "draft",
    "totalRecipients": 1250,
    // ...
  }
}
```

### Suppression Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/email-suppressions` | List suppressed emails |
| POST | `/email-suppressions` | Add suppression |
| DELETE | `/email-suppressions/:email` | Remove suppression |
| POST | `/email-suppressions/bulk` | Bulk add |
| GET | `/email-suppressions/export` | Export all |
| GET | `/email-suppressions/stats` | Get statistics |

### Webhook Endpoint

| Method | Path | Description |
|--------|------|-------------|
| POST | `/webhooks/ses` | SES event webhook (public, signature verified) |

---

## Configuration

### Environment Variables

```bash
# Required
DATABASE_URL="postgresql://user:pass@host/db"
REDIS_URL="redis://user:pass@host:6379/0"
BACKEND_URL="https://api.example.com"
FRONTEND_URL="https://app.example.com"
JWT_SECRET="<32+ characters>"

# AWS SES (required for campaigns)
AWS_REGION="us-east-1"
AWS_ACCESS_KEY_ID="AKIA..."
AWS_SECRET_ACCESS_KEY="..."
AWS_SES_CONFIG_SET="zorah-campaigns"
AWS_SES_FROM_EMAIL="noreply@yourdomain.com"
```

### From Email Resolution

When executing a campaign, the system determines the "From" email address using this priority order:

```typescript
// In campaign.service.ts execute() and scheduled-campaign-processor.ts

// 1. Check branch-specific campaign email (if campaign has branchId)
const branchSettings = branch?.settings as Record<string, unknown> | null;
const fromEmail =
  (branchSettings?.campaignFromEmail as string) ||   // Priority 1: Branch campaign email
  branch?.email ||                                    // Priority 2: Branch contact email
  (tenantSettings?.campaignFromEmail as string) ||   // Priority 3: Tenant campaign email
  (tenantSettings?.defaultFromEmail as string) ||    // Priority 4: Tenant default email
  process.env.AWS_SES_FROM_EMAIL ||                  // Priority 5: Environment variable
  'noreply@zorah.app';                               // Priority 6: Hardcoded fallback
```

This allows:
- Different branches to send from their own email addresses
- Tenant-wide default for branches without specific configuration
- System fallback for development/testing

### AWS SES Configuration

1. **Verify sending domain** in SES console (DKIM, SPF, DMARC)
2. **Create Configuration Set** named `zorah-campaigns`:
   - Enable: Bounce, Complaint, Delivery, Open, Click tracking
   - Destination: SNS Topic
3. **Create SNS Topic** and subscribe webhook:
   - Protocol: HTTPS
   - Endpoint: `https://api.example.com/webhooks/ses`
4. **Request production access** if needed (sandbox limits sending)

---

## Development Setup

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Redis 6+
- AWS Account with SES access

### Local Setup

```bash
# Clone and install
git clone <repo>
cd zorah_crm
npm install

# Setup environment
cp backend/.env.example backend/.env
# Edit .env with your configuration

# Run database migrations
cd backend
npx prisma migrate dev

# Start services (3 terminals)
npm run dev          # API server (port 4000)
npm run dev:workers  # Worker process
cd ../frontend && npm run dev  # Frontend (port 5173)
```

### Running Workers Locally

```bash
# Development (with hot reload)
npm run dev:workers

# Production
npm run start:workers
```

### Testing Webhooks Locally

Use ngrok to expose local endpoint:

```bash
ngrok http 4000
# Configure SNS subscription to: https://xxxx.ngrok.io/webhooks/ses
```

---

## Testing

### Unit Tests

```bash
# Run all tests
npm test

# Run specific test file
npm test -- campaign.service.test.ts

# Run with coverage
npm test -- --coverage
```

### Test Scenarios

```typescript
describe('Campaign Service', () => {
  it('should create draft campaign', async () => { ... });
  it('should calculate recipients with segmentation', async () => { ... });
  it('should execute campaign and queue jobs', async () => { ... });
  it('should prevent editing completed campaigns', async () => { ... });
});

describe('Suppression Service', () => {
  it('should filter suppressed emails', async () => { ... });
  it('should not allow removing complaints', async () => { ... });
  it('should handle bulk import', async () => { ... });
});

describe('Campaign Worker', () => {
  it('should process batch and create sends', async () => { ... });
  it('should skip suppressed recipients', async () => { ... });
  it('should handle SES errors gracefully', async () => { ... });
});
```

### Manual Testing Checklist

- [ ] Create campaign with various segmentation filters
- [ ] Preview recipients shows correct count
- [ ] Execute campaign and verify emails sent
- [ ] Verify webhook events update send records
- [ ] Test bounce handling and suppression
- [ ] Test scheduled campaign auto-execution
- [ ] Test pause/resume functionality

---

## Troubleshooting

### Common Issues

#### Campaign stuck in "sending" status

1. Check worker process is running: `npm run dev:workers`
2. Check Redis connection: `redis-cli ping`
3. Check job queue: `npx bull-board` or Redis CLI
4. Check logs for errors

#### Webhook events not processing

1. Verify SNS subscription is confirmed
2. Check webhook URL is correct and accessible
3. Verify SNS signature validation:
   ```typescript
   // Check logs for: "SNS signature verification failed"
   // Ensure SigningCertURL is from AWS
   ```
4. Check `campaign_send_id` exists in SES tags

#### High bounce rate

1. Review suppression list size
2. Check recipient list age/quality
3. Verify email addresses are validated
4. Check SES account reputation

#### Workers not starting

1. Check `REDIS_URL` is configured
2. Check Redis is accessible
3. Check for startup errors in logs:
   ```bash
   npm run dev:workers 2>&1 | grep -i error
   ```

### Logging

Key log messages to monitor:

```
// Campaign queued
"Campaign execution queued" { campaignId, tenantId, recipients }

// Batch processing
"Processing campaign batch" { campaignId, batchIndex, recipientCount }
"Batch processing completed" { campaignId, batchIndex, stats }

// Webhook events
"Bounce event processed" { campaignSendId, email, bounceType }
"Complaint event processed" { campaignSendId, email }

// Errors
"Failed to send email via SES" { error, to, campaignId }
"SNS signature verification failed" { messageId }
```

### Monitoring Queries

```sql
-- Campaign statistics
SELECT status, COUNT(*) FROM campaigns GROUP BY status;

-- Recent campaign sends
SELECT status, COUNT(*) FROM campaign_sends
WHERE created_at > NOW() - INTERVAL '1 hour' GROUP BY status;

-- Suppression reasons
SELECT reason, COUNT(*) FROM email_suppressions GROUP BY reason;

-- Bounce rate by campaign
SELECT c.name,
       cs.bounced_count::float / NULLIF(c.total_recipients, 0) as bounce_rate
FROM campaigns c
WHERE c.status = 'completed'
ORDER BY bounce_rate DESC LIMIT 10;
```

---

## Additional Resources

- [AWS SES Developer Guide](https://docs.aws.amazon.com/ses/latest/dg/)
- [BullMQ Documentation](https://docs.bullmq.io/)
- [CAN-SPAM Act Compliance](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business)
- [RFC 8058 - One-Click Unsubscribe](https://datatracker.ietf.org/doc/html/rfc8058)
