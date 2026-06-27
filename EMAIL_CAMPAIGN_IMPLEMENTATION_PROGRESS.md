# Email Campaign System Implementation Progress

## Completed Work

### 1. Database Schema ✅
**Location:** `/backend/prisma/schema.prisma`

Created comprehensive schema with:
- `EmailTemplate` - Template management with branch/department scoping
- `Campaign` - Campaign execution with full analytics
- `CampaignSend` - Individual email tracking
- `CampaignOpen` - Open event tracking (multiple per send)
- `CampaignClick` - Click event tracking (multiple per send)
- `EmailSuppression` - Bounce/complaint suppression list

**Key Features:**
- Per-branch + department scoping (branchId, departmentId)
- Full SES integration (sesMessageId, sesTenantName)
- Comprehensive tracking (opens, clicks, bounces, complaints)
- Template builder JSON state storage
- Campaign segmentation criteria as JSON

**Migration:** Successfully applied to database (38 statements)

### 2. TypeScript Types ✅
**Location:** `/backend/src/modules/campaigns/campaign.types.ts`

Defined:
- `CampaignSegmentation` - Vehicle, contact, service history filters
- `CampaignMetadata` - Custom campaign data
- `EmailTemplateBranding` - Colors, logos, styling
- `TemplateBuilderState` - Visual editor state
- All input/output types for API

### 3. Validation Schemas ✅
**Location:** `/backend/src/modules/campaigns/campaign.schema.ts`

Zod schemas for:
- Template creation/update
- Campaign creation/update
- Segmentation criteria
- Suppression management
- Test email sending

## Remaining Work

### Backend

#### 1. Email Template Service
**File:** `/backend/src/modules/campaigns/email-template.service.ts`

**Methods needed:**
- `createTemplate(input, createdBy, tenantId)` - Create template with access control
- `updateTemplate(id, input, userId, tenantId)` - Update template
- `deleteTemplate(id, userId, tenantId)` - Soft delete/deactivate
- `getTemplate(id, userId, tenantId)` - Get single with access check
- `listTemplates(tenantId, branchId?, departmentId?)` - List with filtering
- `renderTemplate(templateId, personalizationData)` - Render HTML with tokens

**Access Control:**
- Use `channelScope.ts` pattern for branch/department filtering
- Corporate users see all
- Branch users see branch + workspace templates
- Department users see department + branch + workspace templates

#### 2. Campaign Service
**File:** `/backend/src/modules/campaigns/campaign.service.ts`

**Methods needed:**
- `createCampaign(input, createdBy, tenantId)` - Create campaign
- `updateCampaign(id, input, userId, tenantId)` - Update campaign
- `deleteCampaign(id, userId, tenantId)` - Delete campaign
- `getCampaign(id, userId, tenantId)` - Get with stats
- `listCampaigns(tenantId, branchId?, filters?)` - List campaigns
- `getRecipients(campaignId)` - Calculate recipients based on segmentation
- `executeCampaign(campaignId)` - Queue campaign for sending
- `pauseCampaign(campaignId)` - Pause active campaign
- `resumeCampaign(campaignId)` - Resume paused campaign
- `getCampaignStats(campaignId)` - Get real-time statistics

**Segmentation Logic:**
- Query contacts based on `CampaignSegmentation` criteria
- Join with vehicles for automotive-specific filters
- Exclude suppressed emails
- Apply branch/department scoping

#### 3. SES Email Sender
**File:** `/backend/src/lib/ses/ses-email-sender.ts`

**Reference:** `.planning/research/SES_SETUP_GUIDE.md`

**Methods needed:**
- `sendEmail(params)` - Send via SES with tenant isolation
- `getTenantForBranch(branchId)` - Get SES tenant config
- `checkTenantHealth(tenantName)` - Check reputation status

**Integration:**
```typescript
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';

// Send with tenant isolation
await sesClient.send(new SendEmailCommand({
  TenantName: sesTenantName,
  FromEmailAddress: fromEmail,
  Destination: { ToAddresses: [toEmail] },
  Content: { /* ... */ },
  ConfigurationSetName: configSetName,
  EmailTags: [
    { Name: 'campaign_id', Value: campaignId },
    { Name: 'campaign_send_id', Value: sendId }
  ]
}));
```

#### 4. BullMQ Queue Setup
**File:** `/backend/src/queues/email-campaign-queue.ts`

**Reference:** `.planning/research/CAMPAIGN_QUEUE_ARCHITECTURE.md`

**Queues:**
- `email:campaign` - Campaign execution (parent jobs)
- `email:campaign-send` - Individual email sends (child jobs)

**Worker:**
```typescript
const campaignWorker = new Worker(
  'email:campaign-send',
  async (job) => {
    const { campaignSendId } = job.data;
    // Fetch send record, render template, send via SES
  },
  {
    connection: redisConnection,
    concurrency: 10,
    limiter: {
      max: 14, // SES rate limit
      duration: 1000
    }
  }
);
```

**Flow:**
1. `executeCampaign` creates parent job
2. Parent job creates child jobs for each recipient (batched)
3. Child jobs send emails via SES
4. Parent aggregates results

#### 5. SES Webhook Handler
**File:** `/backend/src/modules/campaigns/webhooks/ses-webhook.controller.ts`

**Reference:** `.planning/research/SES_WEBHOOKS_TRACKING.md`

**Handle:**
- SNS subscription confirmation (auto-confirm)
- Bounce events (permanent = suppress)
- Complaint events (always suppress)
- Delivery events (update status)
- Open events (create CampaignOpen record)
- Click events (create CampaignClick record)

**Security:**
- Validate SNS signature using `sns-validator` package
- Update CampaignSend status
- Update campaign aggregates
- Create suppression records

#### 6. Suppression Service
**File:** `/backend/src/modules/campaigns/suppression.service.ts`

**Methods:**
- `addSuppression(email, reason, source, metadata)` - Add to list
- `removeSuppression(email)` - Manual removal
- `isS suppressed(email)` - Check if email suppressed
- `listSuppressions(tenantId, filters)` - List suppressions
- `importSuppressions(emails, source)` - Bulk import

#### 7. Fastify Routes
**File:** `/backend/src/modules/campaigns/campaign.routes.ts`

**Endpoints:**
```
POST   /api/campaigns/templates                  Create template
GET    /api/campaigns/templates                  List templates
GET    /api/campaigns/templates/:id              Get template
PUT    /api/campaigns/templates/:id              Update template
DELETE /api/campaigns/templates/:id              Delete template
POST   /api/campaigns/templates/:id/test         Send test email

POST   /api/campaigns                            Create campaign
GET    /api/campaigns                            List campaigns
GET    /api/campaigns/:id                        Get campaign
PUT    /api/campaigns/:id                        Update campaign
DELETE /api/campaigns/:id                        Delete campaign
POST   /api/campaigns/:id/execute                Execute campaign
POST   /api/campaigns/:id/pause                  Pause campaign
POST   /api/campaigns/:id/resume                 Resume campaign
GET    /api/campaigns/:id/stats                  Get stats
GET    /api/campaigns/:id/recipients             Preview recipients

POST   /webhooks/ses                             SES webhook handler

GET    /api/campaigns/suppressions               List suppressions
POST   /api/campaigns/suppressions               Add suppression
DELETE /api/campaigns/suppressions/:id           Remove suppression
```

### Frontend

#### 1. API Hooks
**File:** `/frontend/src/hooks/api/useCampaigns.ts`

**Hooks needed:**
- `useEmailTemplates()` - List templates
- `useEmailTemplate(id)` - Get template
- `useCreateEmailTemplate()` - Create mutation
- `useUpdateEmailTemplate()` - Update mutation
- `useDeleteEmailTemplate()` - Delete mutation
- `useSendTestEmail()` - Send test mutation
- `useCampaigns()` - List campaigns
- `useCampaign(id)` - Get campaign with stats
- `useCreateCampaign()` - Create mutation
- `useUpdateCampaign()` - Update mutation
- `useDeleteCampaign()` - Delete mutation
- `useExecuteCampaign()` - Execute mutation
- `useCampaignRecipients(id)` - Preview recipients
- `useSuppressions()` - List suppressions

#### 2. Email Template Builder Page
**File:** `/frontend/src/pages/EmailTemplateBuilder.tsx`

**Reference:** `/frontend/src/pages/QuoteTemplateBuilder.tsx` (for pattern)

**Features:**
- Left panel: Template editor with tabs
  - Basic Info (name, subject, description)
  - Branding (colors, logo, header/footer text)
  - Content (visual builder sections OR HTML editor)
- Right panel: Live preview (desktop/mobile toggle)
- Personalization token selector ({{firstName}}, {{vehicleMake}}, etc.)
- Save/update/test buttons
- Branch/department selector (corporate users only)

**Builder Sections:**
- Header (logo, company name, optional text)
- Text block (rich text editor)
- Image (upload or URL)
- Button (CTA with link)
- Vehicle info (dynamic vehicle data)
- Divider
- Footer (unsubscribe, address, legal)

#### 3. Email Templates List Page
**File:** `/frontend/src/pages/EmailTemplates.tsx`

**Features:**
- Table view: Name, Type, Branch, Status, Created, Actions
- Filter by: Branch, Department, Type, Active/Inactive
- Search by name
- Create new button → EmailTemplateBuilder
- Clone template action
- Preview template modal
- Delete template confirmation

#### 4. Campaign Builder Page
**File:** `/frontend/src/pages/CampaignBuilder.tsx`

**Features:**
- Step 1: Basic Info (name, description, type, branch/department)
- Step 2: Template Selection (select from dropdown, preview)
- Step 3: Audience Segmentation
  - Vehicle filters (make, model, year, mileage)
  - Contact filters (lifecycle stage, tags)
  - Service history filters
  - Preview recipient count
- Step 4: Schedule (now or future date/time)
- Save as draft or schedule

#### 5. Campaign Detail Page
**File:** `/frontend/src/pages/CampaignDetail.tsx`

**Features:**
- Header: Name, status badge, actions (execute, pause, delete)
- Stats cards:
  - Total sent, delivered, opened, clicked
  - Open rate %, click rate %, bounce rate %
- Timeline chart (sends over time)
- Recipients table with status filters
- Individual send details modal (opens, clicks, timestamps)

#### 6. Campaign List Page
**File:** `/frontend/src/pages/Campaigns.tsx`

**Features:**
- Table view: Name, Type, Status, Recipients, Stats, Scheduled, Actions
- Filter by: Status, Type, Branch, Department, Date range
- Search by name
- Create new button → CampaignBuilder
- Status badges (draft, scheduled, sending, completed, failed)
- Quick stats tooltip

#### 7. Reusable Components

**Template Preview Component:**
**File:** `/frontend/src/components/campaigns/EmailTemplatePreview.tsx`
- Renders template HTML in iframe
- Desktop/mobile toggle
- Personalization data injection

**Audience Selector Component:**
**File:** `/frontend/src/components/campaigns/AudienceSelector.tsx`
- Segmentation criteria form
- Real-time recipient count preview
- Save/load segments

**Campaign Stats Card:**
**File:** `/frontend/src/components/campaigns/CampaignStatsCard.tsx`
- Displays key metrics
- Progress bars for rates
- Trend indicators

### Configuration & Environment

**Required Environment Variables:**
```env
# AWS SES
AWS_REGION=us-east-1
AWS_ACCOUNT_ID=123456789012
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...

# Redis (for BullMQ)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=...

# SES Configuration
SES_DEFAULT_FROM_EMAIL=noreply@yourdomain.com
SES_DEFAULT_CONFIGURATION_SET=campaign-tracking

# SNS Webhook
SNS_WEBHOOK_URL=https://yourapp.com/webhooks/ses
```

**NPM Packages to Install:**
```bash
cd /Users/joecronje/zorah_crm/backend
npm install @aws-sdk/client-sesv2 bullmq ioredis sns-validator

cd /Users/joecronje/zorah_crm/frontend
npm install @tanstack/react-query date-fns recharts
```

### AWS SES Setup

**Follow:** `.planning/research/SES_SETUP_GUIDE.md`

**Steps:**
1. Request production access (exit sandbox)
2. Verify domains (DKIM, DMARC, custom MAIL FROM)
3. Create SES Tenants (one per branch)
4. Create Configuration Sets (for tracking)
5. Set up SNS topics for webhooks
6. Subscribe webhook endpoint
7. Configure EventBridge (optional, for reputation alerts)

### Testing Strategy

**Unit Tests:**
- Template service: rendering, personalization
- Campaign service: segmentation logic, recipient calculation
- Suppression service: add/check/remove

**Integration Tests:**
- SES sending (use SES mailbox simulator)
- Webhook handling (mock SNS requests)
- Queue processing (use test Redis)

**E2E Tests:**
- Create template → create campaign → execute → verify sends
- Bounce handling → suppression creation
- Open/click tracking → stats update

## Next Immediate Steps

1. **Backend Services** - Build core business logic
2. **Queue Setup** - Configure BullMQ workers
3. **SES Integration** - Connect to AWS
4. **Webhook Handler** - Process SES events
5. **Frontend Pages** - Build UI
6. **Testing** - Verify end-to-end flow

## Architecture Notes

### Channel Scope Pattern (from channelScope.ts)
```typescript
// Corporate users: see all
if (effectiveCorporate) return { tenantId };

// Branch users: see branch + workspace
{ OR: [
  { scope: 'workspace' },
  { scope: 'branch', branchId: { in: branchIds } }
]}

// Department users: see department + branch + workspace
{ OR: [
  { scope: 'workspace' },
  { scope: 'branch', branchId: { in: branchIds } },
  { scope: 'department', branchId: p.branchId, departmentId: p.departmentId }
]}
```

### Personalization Tokens
Available in templates:
- `{{firstName}}`, `{{lastName}}`, `{{email}}`
- `{{vehicleMake}}`, `{{vehicleModel}}`, `{{vehicleYear}}`
- `{{branchName}}`, `{{branchAddress}}`, `{{branchPhone}}`
- `{{salesRepName}}`, `{{salesRepEmail}}`, `{{salesRepPhone}}`
- Custom fields from segmentation

### Campaign Execution Flow
1. User creates campaign with segmentation
2. User clicks "Execute" or schedules for later
3. Backend calculates recipients (apply segmentation + exclude suppressions)
4. Create CampaignSend records (pending status)
5. Queue parent job with batch of send IDs
6. Parent spawns child jobs (1000 sends per batch)
7. Child jobs render templates and send via SES
8. SES webhooks update statuses in real-time
9. Parent job aggregates results when all children complete
10. Campaign status → completed

### Error Handling
- **Permanent bounce:** Suppress immediately, don't retry
- **Transient bounce:** SES retries automatically
- **Throttling (429):** BullMQ rate limiter handles
- **Invalid email:** Mark as failed, don't suppress
- **Template error:** Fail campaign, notify admin

## References

All research documents in `.planning/research/`:
- `SES_SETUP_GUIDE.md` - AWS SES configuration
- `SES_WEBHOOKS_TRACKING.md` - Webhook implementation
- `AUTOMOTIVE_CAMPAIGN_TYPES.md` - Campaign types and personalization
- `CAMPAIGN_QUEUE_ARCHITECTURE.md` - BullMQ patterns

Existing code patterns:
- Quote template builder: `/frontend/src/pages/QuoteTemplateBuilder.tsx`
- Channel scope: `/backend/src/utils/channelScope.ts`
- Branch context: `/frontend/src/contexts/BranchContext.tsx`
