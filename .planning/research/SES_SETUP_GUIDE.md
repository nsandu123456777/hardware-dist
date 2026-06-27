# AWS SES Setup Guide: Multi-Tenant Automotive CRM

**Domain:** Email sending infrastructure for multi-branch dealerships
**Researched:** 2026-01-25
**Stack:** Node.js/Fastify backend, BullMQ queues, @aws-sdk/client-ses v3
**Confidence:** HIGH

---

## Summary

Amazon SES provides enterprise-grade email sending with native multi-tenant support through the **Tenants feature** (released August 2025). Each dealership branch can be isolated as a separate tenant with independent reputation tracking, configuration sets, and automatic enforcement policies.

**Key advantages for automotive CRM:**
- Tenant-level reputation isolation (one dealership's bounce rate doesn't affect others)
- Built-in rate limiting and throttling protection
- Comprehensive authentication (SPF, DKIM, DMARC) for deliverability
- Flexible IP allocation (shared for most, dedicated for high-volume dealerships)

**Primary recommendation:** Use SES Tenants with shared IPs for standard dealership volumes, implement BullMQ rate limiting at 14 emails/sec default (or your specific quota), and configure custom MAIL FROM domains for DMARC compliance.

---

## 1. SES Multi-Tenant Setup

### Understanding SES Tenants

**Tenants** are isolated containers within a single AWS account that maintain separate reputation profiles. Introduced in August 2025, this feature is purpose-built for ISVs and multi-customer platforms like automotive CRMs.

**Benefits:**
- Independent reputation metrics per tenant (dealership/branch)
- Automatic pausing of problematic tenants without affecting others
- CloudWatch metrics segregated by TenantId and TenantName
- EventBridge notifications for reputation findings

**Limitations:**
- Regional scope (must configure per AWS region)
- Default limit: 10,000 tenants (can request up to 300,000)
- Cannot span multiple AWS accounts
- Flat structure (no nested tenants)

### Configuration Sets Per Tenant

**Architecture:**
```
AWS Account
├── Tenant: DealershipA-Branch1
│   ├── Identity: sales@dealershipa.com
│   ├── Configuration Set: dealershipa-branch1-emails
│   └── Reputation Policy: Standard
├── Tenant: DealershipA-Branch2
│   ├── Identity: sales@dealershipa.com (shared)
│   ├── Configuration Set: dealershipa-branch2-emails
│   └── Reputation Policy: Standard
└── Tenant: DealershipB-Branch1
    ├── Identity: sales@dealershipb.com
    ├── Configuration Set: dealershipb-emails
    └── Reputation Policy: Standard
```

**Best practice:** One tenant per branch for complete isolation. Shared identities are allowed (multiple tenants can use the same verified domain).

### Creating Tenants via AWS SDK

```typescript
// src/lib/ses/tenant-manager.ts
import { SESv2Client, CreateTenantCommand, CreateTenantResourceAssociationCommand } from '@aws-sdk/client-sesv2';

const sesClient = new SESv2Client({ region: 'us-east-1' });

export async function createDealershipTenant(
  branchId: string,
  branchName: string,
  domain: string,
  configSetName: string
) {
  const tenantName = `dealership-${branchId}`;

  // Step 1: Create tenant
  await sesClient.send(new CreateTenantCommand({
    TenantName: tenantName
  }));

  // Step 2: Associate verified identity
  await sesClient.send(new CreateTenantResourceAssociationCommand({
    TenantName: tenantName,
    ResourceArn: `arn:aws:ses:us-east-1:${process.env.AWS_ACCOUNT_ID}:identity/${domain}`
  }));

  // Step 3: Associate configuration set
  await sesClient.send(new CreateTenantResourceAssociationCommand({
    TenantName: tenantName,
    ResourceArn: `arn:aws:ses:us-east-1:${process.env.AWS_ACCOUNT_ID}:configuration-set/${configSetName}`
  }));

  return { tenantName, configSetName };
}
```

### Reputation Policies

| Policy | Behavior | Use Case |
|--------|----------|----------|
| **Standard** (Recommended) | Pauses tenant on high-severity findings (bounce >15%, complaint >3%) | Most dealerships |
| **Strict** | Pauses tenant on ANY findings (including low-severity) | High-risk or new dealerships |
| **None** | No automatic pausing | Manual monitoring only |

**Configure via SDK:**
```typescript
import { UpdateReputationEntityPolicyCommand } from '@aws-sdk/client-sesv2';

await sesClient.send(new UpdateReputationEntityPolicyCommand({
  ReputationEntityType: 'RESOURCE',
  ReputationEntityReference: `arn:aws:ses:us-east-1:${accountId}:tenant/${tenantId}`,
  ReputationEntityPolicy: 'arn:aws:ses:us-east-1:aws:reputation-policy/standard'
}));
```

### Sending Email with Tenants

```typescript
// src/lib/ses/email-sender.ts
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';

const sesClient = new SESv2Client({ region: 'us-east-1' });

export async function sendDealershipEmail({
  tenantName,
  configSetName,
  fromEmail,
  toEmail,
  subject,
  htmlBody,
  textBody
}: {
  tenantName: string;
  configSetName: string;
  fromEmail: string;
  toEmail: string;
  subject: string;
  htmlBody: string;
  textBody: string;
}) {
  const command = new SendEmailCommand({
    TenantName: tenantName, // Critical: Specify tenant for reputation isolation
    FromEmailAddress: fromEmail,
    Destination: {
      ToAddresses: [toEmail]
    },
    Content: {
      Simple: {
        Subject: {
          Data: subject,
          Charset: 'UTF-8'
        },
        Body: {
          Html: {
            Data: htmlBody,
            Charset: 'UTF-8'
          },
          Text: {
            Data: textBody,
            Charset: 'UTF-8'
          }
        }
      }
    },
    ConfigurationSetName: configSetName // Must be associated with tenant
  });

  try {
    const result = await sesClient.send(command);
    return { success: true, messageId: result.MessageId };
  } catch (error) {
    if (error.name === 'MessageRejected') {
      // Tenant may be paused due to reputation issues
      throw new Error(`Email rejected for tenant ${tenantName}: ${error.message}`);
    }
    throw error;
  }
}
```

### Monitoring Tenant Reputation

```typescript
// src/lib/ses/reputation-monitor.ts
import { SESv2Client, GetTenantCommand, ListRecommendationsCommand } from '@aws-sdk/client-sesv2';

export async function checkTenantStatus(tenantName: string) {
  const tenant = await sesClient.send(new GetTenantCommand({ TenantName: tenantName }));

  return {
    sendingStatus: tenant.SendingStatus, // ENABLED, DISABLED, PAUSED
    reputationStatus: tenant.ReputationStatus
  };
}

export async function getTenantReputationFindings(tenantArn: string) {
  const findings = await sesClient.send(new ListRecommendationsCommand({
    Filter: { RESOURCE_ARN: tenantArn }
  }));

  return findings.Recommendations?.map(rec => ({
    type: rec.Type, // BOUNCE, COMPLAINT, BLOCKLIST
    severity: rec.Impact, // HIGH, MEDIUM, LOW
    description: rec.Description,
    status: rec.Status, // OPEN, CLOSED
    createdAt: rec.CreatedTimestamp
  })) || [];
}
```

---

## 2. Rate Limiting & Throttling

### Default SES Rate Limits

| Account Status | Daily Quota | Sending Rate |
|----------------|-------------|--------------|
| **Sandbox** | 200 emails/day | 1 email/sec |
| **Production (new)** | 100,000 emails/day | 14 emails/sec (typical) |
| **Production (established)** | Variable (auto-increased) | 50+ emails/sec |

**Critical:** The 14 emails/sec is a **typical starting rate** for new production accounts. Actual quotas vary based on use case and are set per AWS region.

**SES throttling behavior:**
- Returns `Throttling - Maximum sending rate exceeded` error
- Does NOT queue rejected messages
- Application must implement retry logic

### Requesting Quota Increases

**Process:**
1. Submit production access request via AWS Console (SES > Account dashboard)
2. Include daily volume estimate and sending rate requirements
3. AWS Support responds within 24 hours
4. Quotas may auto-increase over time based on sending quality

**Automatic increases:**
AWS may proactively increase quotas before you reach limits if you maintain:
- Low bounce rates (<5%)
- Low complaint rates (<0.1%)
- Consistent sending patterns

### BullMQ Rate Limiting Implementation

BullMQ provides built-in rate limiting that works across multiple workers and nodes using Redis as the shared state store.

**Installation:**
```bash
npm install bullmq ioredis
```

**Queue configuration with static rate limit:**
```typescript
// src/queues/email-queue.ts
import { Queue, Worker, Job } from 'bullmq';
import { sendDealershipEmail } from '../lib/ses/email-sender';

const emailQueue = new Queue('dealership-emails', {
  connection: {
    host: process.env.REDIS_HOST,
    port: parseInt(process.env.REDIS_PORT || '6379')
  }
});

// Worker with rate limiting
const emailWorker = new Worker(
  'dealership-emails',
  async (job: Job) => {
    const { tenantName, configSetName, emailData } = job.data;

    try {
      const result = await sendDealershipEmail({
        tenantName,
        configSetName,
        ...emailData
      });

      return result;
    } catch (error) {
      if (error.name === 'Throttling') {
        // Re-throw as rate limit error to retry
        throw Worker.RateLimitError();
      }
      throw error;
    }
  },
  {
    connection: {
      host: process.env.REDIS_HOST,
      port: parseInt(process.env.REDIS_PORT || '6379')
    },
    limiter: {
      max: 14, // Match your SES sending rate quota
      duration: 1000, // 1 second
      groupKey: 'tenant' // Optional: rate limit per tenant instead of globally
    },
    concurrency: 5 // Process up to 5 jobs concurrently (still subject to rate limit)
  }
);

emailWorker.on('failed', (job, error) => {
  console.error(`Email job ${job?.id} failed:`, error);
});

export { emailQueue, emailWorker };
```

**Dynamic rate limiting (handling SES throttling):**
```typescript
// Advanced: Adjust rate limit based on SES throttling responses
import { Worker } from 'bullmq';

const adaptiveEmailWorker = new Worker(
  'dealership-emails',
  async (job: Job) => {
    try {
      return await sendDealershipEmail(job.data);
    } catch (error) {
      if (error.name === 'Throttling' || error.$metadata?.httpStatusCode === 429) {
        // Dynamically rate-limit the queue for 5 seconds
        await job.rateLimit(5000);
        throw Worker.RateLimitError(); // Job will be retried after rate limit expires
      }
      throw error;
    }
  },
  {
    connection: redisConnection,
    limiter: {
      max: 14,
      duration: 1000
    }
  }
);
```

**Adding jobs to the queue:**
```typescript
// src/services/email-service.ts
import { emailQueue } from '../queues/email-queue';

export async function queueDealershipEmail(
  branchId: string,
  emailData: EmailData
) {
  const tenant = await getTenantForBranch(branchId);

  await emailQueue.add(
    'send-email',
    {
      tenantName: tenant.tenantName,
      configSetName: tenant.configSetName,
      emailData
    },
    {
      attempts: 3, // Retry failed jobs up to 3 times
      backoff: {
        type: 'exponential',
        delay: 2000 // Start with 2 second delay, then 4s, 8s
      },
      removeOnComplete: true, // Clean up after success
      removeOnFail: false // Keep failed jobs for debugging
    }
  );
}
```

**Multi-tenant rate limiting:**
```typescript
// Rate limit per dealership tenant instead of globally
const emailWorker = new Worker(
  'dealership-emails',
  processorFunction,
  {
    limiter: {
      max: 14,
      duration: 1000,
      groupKey: (job) => job.data.tenantName // Separate rate limit per tenant
    }
  }
);
```

---

## 3. Email Authentication (SPF, DKIM, DMARC)

### Why Authentication Matters

Email authentication prevents spoofing, improves deliverability, and ensures compliance with modern email standards. Major email providers (Gmail, Outlook) increasingly require DMARC alignment.

**Authentication flow:**
```
1. DKIM: SES signs email with private key
2. SPF: Receiving server checks authorized senders
3. DMARC: Verifies alignment with From: domain
4. Deliverability: Authenticated emails bypass spam filters
```

### DKIM Setup (Easy DKIM)

**Recommended:** Use Easy DKIM for automatic key management.

**Steps:**
1. Navigate to SES Console > Verified Identities > Select domain
2. Click "Edit" in DKIM Configuration section
3. Enable "Easy DKIM"
4. Copy 3 CNAME records provided by AWS
5. Add CNAME records to your DNS provider

**Example CNAME records:**
```
Name: abc123._domainkey.dealership.com
Type: CNAME
Value: abc123.dkim.amazonses.com

Name: def456._domainkey.dealership.com
Type: CNAME
Value: def456.dkim.amazonses.com

Name: ghi789._domainkey.dealership.com
Type: CNAME
Value: ghi789.dkim.amazonses.com
```

**Verification:** DNS propagation takes up to 72 hours. SES Console will show "Successful" banner when verified.

### Custom MAIL FROM Domain Setup

**Why:** By default, SES uses `amazonses.com` as the Return-Path, which breaks SPF alignment for DMARC. A custom MAIL FROM domain fixes this.

**Requirements:**
- Must be a subdomain of your verified domain
- Cannot be used for sending/receiving regular emails
- Requires MX record for bounce/complaint handling

**Recommended subdomain naming:**
```
bounce.dealership.com  (for dealership.com)
mail.dealership.com    (alternative)
```

**DNS records required:**

| Name | Type | Value | TTL |
|------|------|-------|-----|
| `bounce.dealership.com` | MX | `10 feedback-smtp.us-east-1.amazonses.com` | 300 |
| `bounce.dealership.com` | TXT | `"v=spf1 include:amazonses.com ~all"` | 300 |

**Setup via AWS Console:**
1. SES > Verified Identities > Select domain
2. Custom MAIL FROM domain > Edit
3. Check "Use a custom MAIL FROM domain"
4. Enter subdomain (e.g., `bounce.dealership.com`)
5. Select "Use default MAIL FROM domain" for MX failure behavior
6. Save and publish DNS records

**Setup via SDK:**
```typescript
import { SESv2Client, PutEmailIdentityMailFromAttributesCommand } from '@aws-sdk/client-sesv2';

await sesClient.send(new PutEmailIdentityMailFromAttributesCommand({
  EmailIdentity: 'dealership.com',
  MailFromDomain: 'bounce.dealership.com',
  BehaviorOnMxFailure: 'USE_DEFAULT_VALUE' // Fallback to amazonses.com if MX fails
}));
```

**Verification timeline:**
- DNS propagation: Up to 72 hours
- Status: "Pending" → "Success"
- Email notification sent when complete

### SPF Configuration

**SPF record structure:**
```
"v=spf1 include:amazonses.com ~all"
```

**Breakdown:**
- `v=spf1` - SPF version
- `include:amazonses.com` - Authorize SES to send on your behalf
- `~all` - Soft fail for unauthorized senders (recommended over `-all`)

**Critical:** Add SPF record to your **custom MAIL FROM subdomain**, not your main domain (unless your main domain sends no other emails).

**DNS record:**
```
Name: bounce.dealership.com
Type: TXT
Value: "v=spf1 include:amazonses.com ~all"
TTL: 300
```

### DMARC Configuration

**Purpose:** DMARC ensures alignment between From: domain and either SPF or DKIM (or both).

**DMARC policy options:**

| Policy | Behavior | Use Case |
|--------|----------|----------|
| `p=none` | Monitor only, no enforcement | Initial setup, collecting reports |
| `p=quarantine` | Suspicious emails go to spam | Transitioning to enforcement |
| `p=reject` | Reject unauthenticated emails | Full enforcement |

**Recommended DMARC record for dealerships:**
```
Name: _dmarc.dealership.com
Type: TXT
Value: "v=DMARC1; p=quarantine; rua=mailto:dmarc-reports@dealership.com; ruf=mailto:dmarc-forensics@dealership.com; pct=100; aspf=r; adkim=r"
TTL: 300
```

**Parameters explained:**
- `p=quarantine` - Send suspicious emails to spam
- `rua=` - Aggregate reports email (daily summaries)
- `ruf=` - Forensic reports email (individual failures)
- `pct=100` - Apply policy to 100% of emails
- `aspf=r` - Relaxed SPF alignment (required for custom MAIL FROM subdomains)
- `adkim=r` - Relaxed DKIM alignment (matches subdomains)

**DMARC alignment requirements:**
- **SPF alignment:** MAIL FROM domain (bounce.dealership.com) must align with From: domain (dealership.com) - achieved via custom MAIL FROM
- **DKIM alignment:** DKIM signature domain (dealership.com) must align with From: domain - achieved via Easy DKIM

**Start with monitoring:**
```
"v=DMARC1; p=none; rua=mailto:dmarc-reports@dealership.com; aspf=r; adkim=r"
```

Monitor reports for 1-2 weeks, then escalate to `p=quarantine`, then `p=reject`.

### Multi-Region Considerations

Authentication setup is **region-specific**. If sending from multiple AWS regions (e.g., us-east-1 and eu-west-1), you must:

1. Verify identities in each region
2. Configure Easy DKIM in each region (same CNAME records work)
3. Set up custom MAIL FROM in each region (same DNS records work)
4. DMARC is global (one record for all regions)

---

## 4. Dedicated IPs vs Shared IPs

### Volume-Based Decision Matrix

| Daily Volume | Monthly Volume | Recommendation |
|--------------|----------------|----------------|
| <10,000 emails | <300,000 emails | **Shared IPs** |
| 10,000-50,000 | 300,000-1.5M | **Shared IPs** (monitor reputation) |
| 50,000-175,000 | 1.5M-5M | **Consider Dedicated IPs (Managed)** |
| >175,000+ | >5M+ | **Dedicated IPs (Standard or Managed)** |

**Key threshold:** AWS recommends **175,000 emails/day sustained** as the minimum for dedicated IPs to maintain reputation.

### Shared IP Addresses

**Best for:**
- Most automotive dealerships (typically 500-5,000 emails/day)
- Irregular sending patterns (spikes during sales events)
- Variable volumes across branches
- Cost-conscious deployments

**Advantages:**
- Pre-warmed (ready to send immediately)
- No minimum volume requirements
- Included in standard SES pricing (no extra cost)
- Shared reputation managed by AWS
- Handles irregular sending spikes

**Considerations:**
- Shared reputation with other SES users
- Less control over IP reputation
- Cannot customize reverse DNS (PTR records)

**When to avoid:**
- Very high volume (>175k/day sustained)
- Need complete reputation control
- Regulatory requirements for dedicated IPs

### Dedicated IPs (Standard)

**Best for:**
- High-volume dealership groups (>175k emails/day)
- Consistent, predictable sending patterns
- Complete reputation control requirements
- Multiple brands/dealerships needing separate IP reputations

**Pricing:** $24.95 per IP per month

**Warm-up requirement:**
Dedicated IPs start with **zero reputation**. Must gradually increase volume:

| Day | Recommended Volume |
|-----|-------------------|
| 1 | 50-200 emails |
| 2 | 500-1,000 emails |
| 3 | 2,000-5,000 emails |
| 7 | 10,000-20,000 emails |
| 14 | 50,000+ emails |
| 30 | Full volume |

**Critical:** Sending large volumes immediately on a new IP damages reputation. AWS provides detailed warm-up plans.

**IP pool configuration:**
```typescript
// Assign dedicated IP pool to configuration set
import { SESv2Client, PutConfigurationSetDeliveryOptionsCommand } from '@aws-sdk/client-sesv2';

await sesClient.send(new PutConfigurationSetDeliveryOptionsCommand({
  ConfigurationSetName: 'dealership-high-volume',
  SendingPoolName: 'high-volume-dealerships' // Your dedicated IP pool name
}));
```

### Dedicated IPs (Managed) - Recommended for Growth

**Best for:**
- Growing dealership groups (variable but increasing volume)
- Irregular sending patterns but high peaks
- Want dedicated IP benefits without warm-up management
- Scaling from shared to dedicated as volume grows

**How it works:**
- AWS automatically allocates first IP when you reach "hundreds of emails over a few days"
- Machine learning manages warm-up process
- Automatic scaling (adds/removes IPs as volume changes)
- Per-message pricing instead of per-IP

**Pricing:** Monthly base fee + per-message charge (see AWS SES pricing page)

**Advantages:**
- No manual warm-up required
- Automatic scaling
- Better for irregular patterns than standard dedicated IPs
- Reputation managed intelligently

**When to use:**
- Transitioning from shared IPs
- Volume growing but unpredictable
- Want dedicated IP benefits with less management

### Hybrid Approach for Multi-Branch CRM

**Strategy:** Segment by sending pattern and volume

```
Configuration Sets:
├── shared-transactional (Shared IPs)
│   ├── Customer confirmations
│   ├── Service reminders
│   └── Test drive scheduling
├── shared-marketing (Shared IPs)
│   ├── Monthly newsletters (low-volume branches)
│   └── Promotional emails (<5k/day branches)
└── dedicated-high-volume (Dedicated IPs Managed)
    ├── High-volume marketing (>20k/day branches)
    └── Multi-dealership campaigns
```

**Implementation:**
```typescript
// Route to appropriate configuration set based on branch volume
export function getConfigSetForBranch(branchId: string, emailType: 'transactional' | 'marketing') {
  const branch = getBranchMetrics(branchId);

  if (emailType === 'transactional') {
    return 'shared-transactional'; // Always use shared for transactional
  }

  // Marketing emails: use dedicated for high-volume branches
  if (branch.avgDailyVolume > 20000) {
    return 'dedicated-high-volume';
  }

  return 'shared-marketing';
}
```

### Automotive Dealership Volume Benchmarks

**Typical dealership email volumes:**

| Dealership Size | Daily Volume | Annual Volume | IP Recommendation |
|----------------|--------------|---------------|-------------------|
| Small (1-2 locations) | 500-2,000 | 180k-730k | Shared |
| Medium (3-8 locations) | 2,000-10,000 | 730k-3.6M | Shared |
| Large (9-20 locations) | 10,000-50,000 | 3.6M-18M | Dedicated (Managed) |
| Enterprise (20+ locations) | 50,000-200,000+ | 18M-73M+ | Dedicated (Standard) |

**Email type breakdown:**
- **Transactional** (20-30%): Service reminders, confirmations, invoices
- **Marketing** (70-80%): Promotions, newsletters, inventory updates
- **Peak periods:** Month-end sales (2-3x normal volume)

**Recommendation for this CRM:**
- Start with **Shared IPs** for all tenants
- Monitor per-tenant volume in CloudWatch
- Upgrade high-volume tenants (>20k/day sustained) to **Dedicated IPs (Managed)**
- Keep transactional emails on shared IPs (predictable, low volume)

---

## Implementation Checklist

**Phase 1: Core Setup**
- [ ] Create AWS SES account and request production access
- [ ] Verify primary domains for dealerships
- [ ] Configure Easy DKIM for each domain
- [ ] Set up custom MAIL FROM subdomains
- [ ] Add SPF records to MAIL FROM subdomains
- [ ] Configure DMARC with `p=none` for monitoring

**Phase 2: Multi-Tenant Configuration**
- [ ] Create SES Tenant per dealership branch
- [ ] Create Configuration Sets per tenant
- [ ] Associate identities and config sets to tenants
- [ ] Set reputation policies (Standard recommended)
- [ ] Configure EventBridge for reputation alerts

**Phase 3: Rate Limiting & Queue Setup**
- [ ] Install BullMQ and Redis
- [ ] Create email queue with rate limiter (match SES quota)
- [ ] Implement email worker with tenant routing
- [ ] Test throttling behavior and retries
- [ ] Monitor queue metrics

**Phase 4: Monitoring & Optimization**
- [ ] Set up CloudWatch dashboards for tenant metrics
- [ ] Configure alerts for bounce/complaint thresholds
- [ ] Monitor DMARC aggregate reports
- [ ] Review tenant reputation findings weekly
- [ ] Request quota increases as needed

**Phase 5: Production Hardening**
- [ ] Escalate DMARC policy to `p=quarantine` after 2 weeks
- [ ] Escalate DMARC policy to `p=reject` after 4 weeks
- [ ] Implement dead-letter queue for failed emails
- [ ] Set up tenant volume tracking for IP recommendations
- [ ] Document runbook for reputation issues

---

## Code Examples

### Complete Email Service

```typescript
// src/services/email.service.ts
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { emailQueue } from '../queues/email-queue';
import { getTenantForBranch } from './tenant.service';

const sesClient = new SESv2Client({ region: process.env.AWS_REGION });

interface EmailOptions {
  branchId: string;
  to: string | string[];
  from?: string;
  subject: string;
  html: string;
  text: string;
  tags?: Record<string, string>;
}

export async function sendEmail(options: EmailOptions) {
  const tenant = await getTenantForBranch(options.branchId);
  const toAddresses = Array.isArray(options.to) ? options.to : [options.to];

  // Queue email for rate-limited sending
  await emailQueue.add(
    'send-email',
    {
      tenantName: tenant.tenantName,
      configSetName: tenant.configSetName,
      fromEmail: options.from || `noreply@${tenant.domain}`,
      toAddresses,
      subject: options.subject,
      htmlBody: options.html,
      textBody: options.text,
      tags: options.tags
    },
    {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 }
    }
  );
}

// Worker processor function (in email-queue.ts)
export async function processEmailJob(job: Job) {
  const {
    tenantName,
    configSetName,
    fromEmail,
    toAddresses,
    subject,
    htmlBody,
    textBody,
    tags
  } = job.data;

  const command = new SendEmailCommand({
    TenantName: tenantName,
    FromEmailAddress: fromEmail,
    Destination: { ToAddresses: toAddresses },
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: 'UTF-8' },
        Body: {
          Html: { Data: htmlBody, Charset: 'UTF-8' },
          Text: { Data: textBody, Charset: 'UTF-8' }
        }
      }
    },
    ConfigurationSetName: configSetName,
    EmailTags: tags ? Object.entries(tags).map(([k, v]) => ({ Name: k, Value: v })) : undefined
  });

  try {
    const result = await sesClient.send(command);
    return { messageId: result.MessageId };
  } catch (error) {
    if (error.name === 'Throttling') {
      throw Worker.RateLimitError(); // Retry after rate limit
    }
    throw error;
  }
}
```

### Tenant Management Service

```typescript
// src/services/tenant.service.ts
import {
  SESv2Client,
  CreateTenantCommand,
  CreateTenantResourceAssociationCommand,
  GetTenantCommand,
  ListRecommendationsCommand
} from '@aws-sdk/client-sesv2';

const sesClient = new SESv2Client({ region: process.env.AWS_REGION });

export interface TenantConfig {
  tenantName: string;
  configSetName: string;
  domain: string;
  branchId: string;
}

const tenantCache = new Map<string, TenantConfig>();

export async function getTenantForBranch(branchId: string): Promise<TenantConfig> {
  if (tenantCache.has(branchId)) {
    return tenantCache.get(branchId)!;
  }

  // Fetch from database
  const tenant = await fetchTenantFromDB(branchId);
  tenantCache.set(branchId, tenant);
  return tenant;
}

export async function createTenant(
  branchId: string,
  domain: string,
  configSetName: string
): Promise<TenantConfig> {
  const tenantName = `dealership-branch-${branchId}`;

  // Create tenant
  await sesClient.send(new CreateTenantCommand({ TenantName: tenantName }));

  // Associate identity
  await sesClient.send(new CreateTenantResourceAssociationCommand({
    TenantName: tenantName,
    ResourceArn: `arn:aws:ses:${process.env.AWS_REGION}:${process.env.AWS_ACCOUNT_ID}:identity/${domain}`
  }));

  // Associate configuration set
  await sesClient.send(new CreateTenantResourceAssociationCommand({
    TenantName: tenantName,
    ResourceArn: `arn:aws:ses:${process.env.AWS_REGION}:${process.env.AWS_ACCOUNT_ID}:configuration-set/${configSetName}`
  }));

  const config = { tenantName, configSetName, domain, branchId };
  tenantCache.set(branchId, config);

  return config;
}

export async function checkTenantHealth(tenantName: string) {
  // Get tenant status
  const tenant = await sesClient.send(new GetTenantCommand({ TenantName: tenantName }));

  // Get reputation findings
  const tenantArn = `arn:aws:ses:${process.env.AWS_REGION}:${process.env.AWS_ACCOUNT_ID}:tenant/${tenantName}`;
  const findings = await sesClient.send(new ListRecommendationsCommand({
    Filter: { RESOURCE_ARN: tenantArn }
  }));

  return {
    sendingEnabled: tenant.SendingStatus === 'ENABLED',
    hasFindings: (findings.Recommendations?.length || 0) > 0,
    findings: findings.Recommendations?.map(rec => ({
      type: rec.Type,
      severity: rec.Impact,
      description: rec.Description
    }))
  };
}
```

---

## Sources

### Official AWS Documentation (HIGH Confidence)
- [AWS SES Tenants Feature](https://docs.aws.amazon.com/ses/latest/dg/tenants.html)
- [AWS SDK for JavaScript v3 - SES Examples](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/ses-examples-sending-email.html)
- [Custom MAIL FROM Domain Setup](https://docs.aws.amazon.com/ses/latest/dg/mail-from.html)
- [Dedicated IP Addresses](https://docs.aws.amazon.com/ses/latest/dg/dedicated-ip.html)
- [SES Service Quotas](https://docs.aws.amazon.com/ses/latest/dg/quotas.html)
- [Managing SES Sending Limits](https://docs.aws.amazon.com/ses/latest/dg/manage-sending-quotas.html)
- [DMARC Compliance in SES](https://docs.aws.amazon.com/ses/latest/dg/send-email-authentication-dmarc.html)

### AWS Blog Posts (HIGH Confidence)
- [Tenant Management in SES (August 2025 Launch)](https://aws.amazon.com/blogs/messaging-and-targeting/improve-email-deliverability-with-tenant-management-in-amazon-ses/)
- [Multi-Tenant Email Management](https://aws.amazon.com/blogs/messaging-and-targeting/how-to-manage-email-sending-for-multiple-end-customers-using-amazon-ses/)
- [Handling Throttling Errors](https://aws.amazon.com/blogs/messaging-and-targeting/how-to-handle-a-throttling-maximum-sending-rate-exceeded-error/)

### BullMQ Documentation (HIGH Confidence)
- [BullMQ Rate Limiting Guide](https://docs.bullmq.io/guide/rate-limiting)
- [Rate Limit Recipes in NodeJS using BullMQ](https://blog.taskforce.sh/rate-limit-recipes-in-nodejs-using-bullmq/)

### Third-Party Guides (MEDIUM Confidence)
- [Amazon SES SPF and DKIM Configuration](https://easydmarc.com/blog/amazon-ses-spf-and-dkim-configuration/)
- [Amazon SES DMARC Setup Guide](https://powerdmarc.com/amazon-ses-dmarc-spf-dkim-setup/)

---

## Metadata

**Confidence breakdown:**
- SES Tenants feature: HIGH (official AWS documentation, released August 2025)
- @aws-sdk/client-ses v3 integration: HIGH (official SDK documentation)
- Rate limiting (14/sec): MEDIUM (typical for new production accounts, varies)
- Email authentication (SPF/DKIM/DMARC): HIGH (official AWS documentation)
- Dedicated vs Shared IPs: HIGH (official AWS documentation, 175k/day threshold)
- BullMQ integration: HIGH (official BullMQ documentation)

**Research date:** 2026-01-25
**Valid until:** 2026-03-25 (60 days - SES features stable, quotas may change)

**Open questions:**
- Exact initial production sending rate quota (varies per account, AWS Support confirms)
- Tenant feature availability in all AWS regions (documentation doesn't specify regional rollout)
- Pricing details for Dedicated IPs (Managed) - requires AWS pricing page check

**Recommended next steps:**
1. Request production access and confirm initial sending rate quota
2. Verify domains and complete DKIM/MAIL FROM setup
3. Create pilot tenant for one branch to test configuration
4. Implement BullMQ queue with rate limiting matching confirmed quota
5. Monitor DMARC reports for 2 weeks before enforcing policy
