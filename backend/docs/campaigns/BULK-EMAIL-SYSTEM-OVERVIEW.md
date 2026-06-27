# Bulk Email Campaign System - Functional Overview

> How the email campaign system works from a business and logic perspective

## Table of Contents

1. [What This System Does](#what-this-system-does)
2. [Key Concepts](#key-concepts)
3. [The Campaign Lifecycle](#the-campaign-lifecycle)
4. [Audience Targeting (Segmentation)](#audience-targeting-segmentation)
5. [Email Delivery Flow](#email-delivery-flow)
6. [Event Tracking](#event-tracking)
7. [Suppression List Management](#suppression-list-management)
8. [Scheduled Campaigns](#scheduled-campaigns)
9. [Compliance & Deliverability](#compliance--deliverability)
10. [Multi-Tenant & Branch Architecture](#multi-tenant--branch-architecture)

---

## What This System Does

The bulk email campaign system allows Group1 Auto South Africa to send marketing and transactional emails to hundreds or thousands of customers at once. It supports:

- **Branch-level campaigns**: Individual dealerships send to their customer base
- **Corporate campaigns**: Head office sends to all Group1 customers across branches
- **Automated scheduling**: Set campaigns to send at a specific date/time
- **Real-time tracking**: See opens, clicks, bounces, and complaints as they happen
- **Deliverability protection**: Automatically stops sending to bad addresses

---

## Key Concepts

### Campaign
A campaign is a single email blast sent to a group of recipients. It has:
- A **name** and **type** (promotional, service reminder, etc.)
- An **email template** with the content to send
- **Segmentation rules** defining who receives it
- A **status** tracking its progress (draft → scheduled → sending → completed)

### Email Template
Reusable email designs with personalization tokens like `{{firstName}}` that get replaced with actual customer data when sent.

### Segmentation
Rules that define who receives the campaign. For example:
- All customers who bought a Toyota in the last 2 years
- Customers at the Sandton branch with mileage over 50,000km

### Suppression List
A list of email addresses that should never receive campaigns. Includes:
- **Bounced emails**: Addresses that don't exist
- **Complaints**: People who marked your email as spam
- **Unsubscribes**: People who opted out

### CampaignSend
A record of each individual email sent within a campaign. Tracks whether it was delivered, opened, clicked, bounced, etc.

---

## The Campaign Lifecycle

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CAMPAIGN LIFECYCLE                           │
└─────────────────────────────────────────────────────────────────────┘

    ┌──────────┐     ┌────────────┐     ┌─────────┐     ┌───────────┐
    │  DRAFT   │────▶│ SCHEDULED  │────▶│ SENDING │────▶│ COMPLETED │
    └──────────┘     └────────────┘     └─────────┘     └───────────┘
         │                 │                 │
         │                 │                 ▼
         │                 │           ┌──────────┐
         │                 │           │  PAUSED  │
         │                 │           └──────────┘
         │                 │                 │
         ▼                 ▼                 ▼
    ┌──────────────────────────────────────────┐
    │              FAILED                       │
    └──────────────────────────────────────────┘
```

### Status Definitions

| Status | Meaning |
|--------|---------|
| **Draft** | Campaign created but not yet sent. Can be edited or deleted. |
| **Scheduled** | Campaign will send automatically at the scheduled time. |
| **Sending** | Campaign is actively being sent. May take minutes for large audiences. |
| **Paused** | Campaign was paused mid-send. Can be resumed. |
| **Completed** | All emails have been sent. View results and analytics. |
| **Failed** | Something went wrong. Check error details. |

### Lifecycle Actions

1. **Create**: User fills out campaign form → saved as Draft
2. **Schedule** (optional): Set future send date → becomes Scheduled
3. **Execute**: Click "Send Now" → becomes Sending
4. **Pause** (optional): Stop mid-send → becomes Paused
5. **Resume** (optional): Continue paused campaign → back to Sending
6. **Complete**: All emails sent → becomes Completed

---

## Audience Targeting (Segmentation)

Segmentation determines who receives your campaign. You can combine multiple criteria:

### Vehicle-Based Targeting
| Criteria | Example | Use Case |
|----------|---------|----------|
| Make | Toyota, BMW, Ford | Brand-specific promotions |
| Model | Camry, X5, Ranger | Model-specific service campaigns |
| Year Range | 2018-2022 | Warranty expiration reminders |
| Mileage Range | 80,000-120,000 km | High-mileage service offers |

### Contact-Based Targeting
| Criteria | Example | Use Case |
|----------|---------|----------|
| Lifecycle Stage | Lead, Customer, Churned | Re-engagement campaigns |
| Tags | VIP, Fleet, Trade-In | Special customer segments |
| Last Service | 90+ days ago | Service reminder campaigns |

### Location-Based Targeting
| Criteria | Example | Use Case |
|----------|---------|----------|
| Branch | Sandton, Centurion | Branch-specific promotions |
| Department | Sales, Service, Parts | Department-specific offers |

### Time-Based Targeting
| Criteria | Example | Use Case |
|----------|---------|----------|
| Purchase Date After | 2023-01-01 | New customer welcome series |
| Purchase Date Before | 2022-01-01 | Loyalty campaigns |

### How Recipient Count Works

When you set up segmentation, the system shows an **estimated recipient count**:

1. System queries contacts matching ALL your criteria
2. Filters to only contacts with valid, verified emails
3. Excludes any suppressed email addresses
4. Returns the count and a sample of 5 contacts

The count updates in real-time as you adjust filters.

---

## Email Delivery Flow

Here's what happens when you click "Send Now":

```
┌─────────────────────────────────────────────────────────────────────┐
│                     EMAIL DELIVERY FLOW                             │
└─────────────────────────────────────────────────────────────────────┘

Step 1: QUEUE PREPARATION
┌─────────────────────────────────────────────────────────────────────┐
│  Campaign Execute Request                                           │
│  ├── Recalculate recipients (might have changed since draft)        │
│  ├── Split into batches of 1,000 recipients each                    │
│  └── Create background jobs in Redis queue                          │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
Step 2: BATCH PROCESSING (runs in worker process)
┌─────────────────────────────────────────────────────────────────────┐
│  For each batch of 1,000 recipients:                                │
│  ├── Load email template                                            │
│  ├── Check suppression list (skip bounced/complained emails)        │
│  └── For each recipient:                                            │
│      ├── Personalize template (replace {{firstName}}, etc.)         │
│      ├── Create CampaignSend record (status: pending)               │
│      ├── Add unsubscribe headers (legal compliance)                 │
│      ├── Send via AWS SES                                           │
│      └── Update CampaignSend with result (sent or failed)           │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
Step 3: COMPLETION
┌─────────────────────────────────────────────────────────────────────┐
│  When all batches complete:                                         │
│  ├── Aggregate statistics (sent, failed, etc.)                      │
│  ├── Update campaign status to "completed"                          │
│  └── Campaign results now visible in dashboard                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Batch Processing Details

**Why batches of 1,000?**
- Prevents memory issues with large campaigns
- Allows parallel processing (multiple batches at once)
- If one batch fails, others can continue
- Progress updates every 100 emails

**Rate Limiting**
- AWS SES has sending limits (14 emails/second standard)
- System automatically throttles to stay within limits
- Prevents account suspension from sending too fast

---

## Event Tracking

After emails are sent, AWS SES reports back what happened to each one:

```
┌─────────────────────────────────────────────────────────────────────┐
│                     EMAIL EVENT TRACKING                            │
└─────────────────────────────────────────────────────────────────────┘

Email Sent ───▶ AWS SES ───▶ Recipient's Email Server
                  │
                  │ Events sent back via webhook
                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│  EVENT TYPES                                                        │
├─────────────────────────────────────────────────────────────────────┤
│  ✅ DELIVERY   │ Email accepted by recipient's server               │
│  👁️ OPEN       │ Recipient opened the email (pixel tracking)        │
│  🖱️ CLICK      │ Recipient clicked a link in the email              │
│  ❌ BOUNCE     │ Email couldn't be delivered                        │
│  ⚠️ COMPLAINT  │ Recipient marked email as spam                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Event Definitions

| Event | What It Means | Action Taken |
|-------|--------------|--------------|
| **Delivery** | The recipient's mail server accepted the email | Update status to "delivered" |
| **Open** | Recipient opened the email | Track open timestamp and count |
| **Click** | Recipient clicked a link | Track click URL, timestamp, count |
| **Bounce** | Email couldn't be delivered | Mark as bounced, may suppress |
| **Complaint** | Recipient marked as spam | Mark as complained, always suppress |

### Bounce Types

| Type | Meaning | System Response |
|------|---------|-----------------|
| **Permanent** | Address doesn't exist | Add to suppression list (never send again) |
| **Transient** | Temporary issue (mailbox full, server down) | Keep monitoring, may retry |
| **Undetermined** | Unknown cause | Treat as permanent (safer) |

### Metrics Calculated

From these events, the system calculates:

| Metric | Formula | Industry Benchmark |
|--------|---------|-------------------|
| Delivery Rate | delivered / sent | 95%+ |
| Open Rate | unique opens / delivered | 15-25% |
| Click Rate | unique clicks / delivered | 2-5% |
| Bounce Rate | bounced / sent | <2% |
| Complaint Rate | complained / sent | <0.1% |

---

## Suppression List Management

The suppression list protects your sender reputation and ensures legal compliance.

### How Emails Get Suppressed

```
┌─────────────────────────────────────────────────────────────────────┐
│                    SUPPRESSION SOURCES                              │
└─────────────────────────────────────────────────────────────────────┘

┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│   SES WEBHOOK    │     │  UNSUBSCRIBE     │     │  MANUAL IMPORT   │
│                  │     │                  │     │                  │
│  Bounces         │     │  One-click       │     │  CSV upload      │
│  Complaints      │     │  Landing page    │     │  Admin action    │
└────────┬─────────┘     └────────┬─────────┘     └────────┬─────────┘
         │                        │                        │
         └────────────────────────┼────────────────────────┘
                                  │
                                  ▼
                    ┌──────────────────────────┐
                    │   SUPPRESSION LIST       │
                    │                          │
                    │  email@example.com       │
                    │  reason: BOUNCE          │
                    │  source: ses_webhook     │
                    │  date: 2024-01-15        │
                    └──────────────────────────┘
```

### Suppression Reasons

| Reason | Severity | Can Be Removed? | Notes |
|--------|----------|-----------------|-------|
| **COMPLAINT** | Critical | ❌ No | CAN-SPAM requires honoring spam reports forever |
| **BOUNCE** | High | ⚠️ Permanent: No, Transient: Yes | Permanent = invalid address |
| **UNSUBSCRIBE** | Medium | ✅ Yes | Can re-opt-in if they request |
| **MANUAL** | Low | ✅ Yes | Added by admin |

### What Happens During Campaign Send

```
Before sending each batch:
1. Get all recipient emails
2. Query suppression list for those emails
3. Split into "allowed" and "suppressed"
4. Only send to "allowed" emails
5. Suppressed emails are silently skipped (not counted as failed)
```

---

## Scheduled Campaigns

Campaigns can be scheduled to send at a specific date/time.

### How Scheduling Works

```
┌─────────────────────────────────────────────────────────────────────┐
│                    SCHEDULED CAMPAIGN FLOW                          │
└─────────────────────────────────────────────────────────────────────┘

User creates campaign
with scheduledFor = "2024-02-15 09:00 AM"
              │
              ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Campaign saved with:                                               │
│  - status = "scheduled"                                             │
│  - scheduledFor = 2024-02-15T09:00:00Z                              │
└─────────────────────────────────────────────────────────────────────┘
              │
              │  (Background job runs every minute)
              ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Scheduled Campaign Processor:                                      │
│  - Checks: Is scheduledFor <= now?                                  │
│  - If yes: Trigger campaign execution                               │
│  - Update status to "sending"                                       │
└─────────────────────────────────────────────────────────────────────┘
              │
              ▼
    Normal email delivery flow
```

### Scheduling Considerations

- **Timezone**: Scheduled time is stored in UTC. Conversion happens in the frontend.
- **Precision**: Campaigns execute within 1 minute of scheduled time.
- **Failures**: If execution fails, campaign is marked "failed" (won't retry forever).
- **Editing**: Scheduled campaigns can be edited until execution starts.

---

## Compliance & Deliverability

The system includes several features to ensure legal compliance and good deliverability.

### CAN-SPAM / GDPR Compliance

| Requirement | How System Handles It |
|-------------|----------------------|
| Unsubscribe option | List-Unsubscribe header + link in every email |
| Honor unsubscribes | Suppression list checked before every send |
| Sender identification | From address must be verified in SES |
| Physical address | Should be in email template footer |
| No deceptive subjects | User responsibility (template approval process) |

### One-Click Unsubscribe (RFC 8058)

Every campaign email includes:
```
List-Unsubscribe: <https://api.example.com/unsubscribe?token=...>
List-Unsubscribe-Post: List-Unsubscribe=One-Click
```

This allows email clients (Gmail, Outlook) to show an "Unsubscribe" button that works with one click.

### Sender Reputation Protection

| Risk | Mitigation |
|------|------------|
| High bounce rate | Auto-suppress bounced addresses |
| Spam complaints | Auto-suppress + immediate removal |
| Sending to bad lists | Suppression check before every send |
| Sending too fast | Rate limiting (14/second) |
| Invalid From address | SES requires verified domains |

---

## Multi-Tenant & Branch Architecture

The system supports multiple tenants (organizations) and branches within each tenant.

### Access Hierarchy

```
┌─────────────────────────────────────────────────────────────────────┐
│                      ACCESS HIERARCHY                               │
└─────────────────────────────────────────────────────────────────────┘

Tenant (Group1 Auto)
    │
    ├── Corporate Users
    │   └── Can see/manage ALL campaigns across all branches
    │
    └── Branches
        ├── Sandton Dealership
        │   ├── Branch Users → See only Sandton campaigns
        │   └── Department Users → See only their department's campaigns
        │
        ├── Centurion Dealership
        │   ├── Branch Users → See only Centurion campaigns
        │   └── Department Users → See only their department's campaigns
        │
        └── Cape Town Dealership
            └── ...
```

### Campaign Scoping

| Campaign Scope | Who Can See | Who Can Edit |
|----------------|-------------|--------------|
| Tenant-wide (branchId = null) | All users in tenant | Corporate users |
| Branch-specific | Corporate + that branch's users | Corporate + branch managers |
| Department-specific | Corporate + that department | Corporate + department managers |

### From Address Configuration

Each branch can configure their own sending email. The system checks these sources in priority order:

| Priority | Source | Description |
|----------|--------|-------------|
| 1 | `branch.settings.campaignFromEmail` | Explicit campaign-specific email for branch |
| 2 | `branch.email` | General branch contact email |
| 3 | `tenant.settings.campaignFromEmail` | Tenant-wide campaign email |
| 4 | `tenant.settings.defaultFromEmail` | Tenant-wide default email |
| 5 | `AWS_SES_FROM_EMAIL` env var | System environment variable |
| 6 | Hardcoded fallback | `noreply@zorah.app` |

All addresses must be verified in AWS SES before use.

---

## Real-Time Progress Tracking

When a campaign is sending, users can see real-time progress:

### How Progress Works

```
┌─────────────────────────────────────────────────────────────────────┐
│                    REAL-TIME PROGRESS TRACKING                       │
└─────────────────────────────────────────────────────────────────────┘

Campaign execution starts
        │
        ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Batch Workers Process Recipients                                    │
│  ├── After each batch completes:                                     │
│  │   ├── Atomically increment sent_count, failed_count, bounced_count│
│  │   └── Progress visible in UI immediately                          │
│  └── Frontend polls /campaigns/:id/progress every 2 seconds          │
└─────────────────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Progress Display Shows:                                             │
│  ├── X of Y emails sent (percentage)                                 │
│  ├── N of M batches completed                                        │
│  └── Visual progress bar                                             │
└─────────────────────────────────────────────────────────────────────┘
```

### Progress Metrics

| Metric | Source | Update Frequency |
|--------|--------|------------------|
| Sent Count | Database (incremented after each batch) | Every batch (~1000 emails) |
| Batch Progress | BullMQ job states | Real-time via queue query |
| Email Progress | `sentCount / totalRecipients` | Every 2 seconds (polling) |

---

## A/B Testing

The system supports A/B testing to optimize campaign performance. A/B tests are **fully integrated** with campaign execution—recipients are automatically split between variants during sending, and variant-level metrics are tracked in real-time.

### What You Can Test

| Test Type | What It Tests | Best For |
|-----------|---------------|----------|
| Subject Line | Different email subjects | Improving open rates |
| Sender Name | Different "From" names | Testing personalization |
| Content | Different email body content | Improving click rates |
| Send Time | Different sending times | Optimal delivery timing |

### How A/B Testing Works

```
┌─────────────────────────────────────────────────────────────────────┐
│                      A/B TEST LIFECYCLE                              │
└─────────────────────────────────────────────────────────────────────┘

1. Create Test (attached to draft campaign)
   ├── Define 2-4 variants (Control, Variant A, Variant B, etc.)
   ├── Set traffic allocation (e.g., 50%/50% or 33%/33%/34%)
   ├── Configure variant subject lines and/or content
   └── Set winner criteria (open rate, click rate, conversion rate)

2. Execute Campaign
   ├── A/B test auto-starts when campaign executes
   ├── Each recipient is deterministically assigned to a variant
   ├── Variant's subject/content used instead of template
   └── Each send records which variant it belongs to (variantId)

3. Track Results
   ├── SES webhooks update variant stats (delivered, opened, clicked)
   ├── Live comparison chart shows variant performance
   └── Statistical significance calculated in real-time

4. Select Winner
   ├── Automatic (when confidence level reached) or manual selection
   └── "Send Winner to Remaining" sends winning variant to unsent recipients
```

### A/B Test Settings

| Setting | Description | Typical Values |
|---------|-------------|----------------|
| Confidence Level | Statistical confidence required | 90%, 95%, 99% |
| Minimum Sample Size | Emails per variant before declaring winner | 50-10,000 |
| Test Duration | Maximum time to run test | 1-168 hours |

### Variant Assignment

Recipients are assigned to variants **deterministically** based on their position in the recipient list:

```
Example: 60% Control / 40% Variant A with 1000 recipients

Recipients 0-599   → Control (60%)
Recipients 600-999 → Variant A (40%)
```

This ensures:
- **Reproducibility**: If a campaign is paused and resumed, recipients get the same variant
- **Even distribution**: Traffic allocation percentages are honored accurately
- **Trackability**: Each `CampaignSend` record stores its `variantId`

### Variant-Level Metrics

Each variant tracks independently:
- **Sent**: Emails queued for this variant
- **Delivered**: Successfully delivered
- **Opened**: Unique opens
- **Clicked**: Unique clicks
- **Bounced**: Failed deliveries

These metrics are updated atomically via SES webhooks.

### Send Winner to Remaining

After selecting a winner, you can send the winning variant to recipients who haven't received the campaign yet:

1. Click "Send to Remaining" on the A/B test results
2. System finds contacts matching segmentation who haven't received the campaign
3. Only the winning variant is queued (100% allocation)
4. Campaign status returns to "sending"

---

## Campaign Editing

### What Can Be Edited

| Campaign Status | Can Edit? | Notes |
|-----------------|-----------|-------|
| **Draft** | ✅ Yes | Full editing - name, template, segmentation, schedule |
| **Scheduled** | ✅ Yes | Can modify until execution starts |
| **Sending** | ❌ No | Can only pause/resume |
| **Paused** | ❌ No | Can only resume or wait for completion |
| **Completed** | ❌ No | Historical record - cannot modify |
| **Failed** | ❌ No | Can delete, create new campaign instead |

### Editing Scheduled Campaigns

Users can edit scheduled campaigns until the scheduled time is reached:
- Navigate to campaign detail page
- Click "Edit" button
- Modify any field (name, template, audience, schedule)
- Save changes

If the scheduled time passes while editing, the campaign will execute with the original settings.

---

## Campaign Builder Wizard

The campaign creation process uses a multi-step wizard that guides users through all configuration options.

### Wizard Steps

```
┌─────────────────────────────────────────────────────────────────────┐
│                    CAMPAIGN BUILDER WIZARD                           │
└─────────────────────────────────────────────────────────────────────┘

    Step 1         Step 2         Step 3         Step 4         Step 5
    ┌─────┐       ┌─────┐       ┌─────┐       ┌─────┐       ┌─────┐
    │INFO │──────▶│AUDI-│──────▶│ A/B │──────▶│SCHE-│──────▶│REVI-│
    │     │       │ENCE │       │TEST │       │DULE │       │EW   │
    └─────┘       └─────┘       └─────┘       └─────┘       └─────┘
```

| Step | What You Configure |
|------|-------------------|
| **1. Info** | Campaign name, type, email template selection + preview |
| **2. Audience** | Segmentation filters (vehicle, contact, date-based) + recipient count preview |
| **3. A/B Test** | Optional: Enable testing, select test type, configure variants |
| **4. Schedule** | Send immediately or schedule for later |
| **5. Review** | Final summary including A/B test config, template preview |

### A/B Testing in the Wizard

The A/B testing step allows you to set up split tests during campaign creation:

1. **Toggle to enable** - A/B testing is optional, off by default
2. **Test type selection** - Choose what you want to test:
   - Subject Line (with AI generation)
   - Email Content
   - Send Time
   - Sender Name
3. **Variant management** - Configure 2-4 variants with:
   - Traffic allocation sliders (percentages must total 100%)
   - Dynamic fields based on test type
   - Add/remove variant buttons
4. **Winner settings** - Configure criteria, confidence level, sample size, duration

When the campaign is created/sent, the A/B test is automatically created and linked.

---

## Summary

The bulk email campaign system provides:

1. **Easy campaign creation** with a 5-step wizard (including A/B testing)
2. **Powerful segmentation** to target the right customers
3. **Built-in A/B testing** to optimize campaign performance
4. **Reliable delivery** through AWS SES with rate limiting
5. **Real-time tracking** of opens, clicks, bounces, and complaints
6. **Automatic suppression** to protect sender reputation
7. **Scheduled sending** for future campaigns
8. **Legal compliance** with CAN-SPAM and GDPR requirements
9. **Multi-branch support** with proper access controls

The system is designed to be production-ready for sending hundreds of thousands of emails while maintaining high deliverability and legal compliance.
