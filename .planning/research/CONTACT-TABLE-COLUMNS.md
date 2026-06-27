# Research: Optimal Contact Table Columns for Hybrid Stripe + CRM + AI Platform

**Researched:** 2026-01-19
**Domain:** Contact Management / CRM Table Design
**Confidence:** HIGH

## Summary

This research analyzes optimal contact table columns for Zorah CRM, a unique hybrid platform combining Stripe-like billing, traditional CRM features, and AI voice automation. The goal is to redesign the main Contacts page table to match the table component used on the "contacts > groups" page while selecting the most valuable columns for this specific use case.

**Primary recommendation:** Implement a 3-tier column visibility strategy (Always Visible → Desktop Default → Optional) with 8-10 total columns, prioritizing billing metrics (Total Revenue, Outstanding Balance), engagement indicators (Last Activity, Lifecycle Stage), and AI automation status (Email Consent, Active Sequences) alongside traditional contact fields.

**Key finding:** Unlike traditional CRMs that prioritize sales pipeline fields, hybrid billing+CRM platforms should surface financial metrics (customer value, payment status) and compliance/consent fields (required for AI voice/email automation) at the contact list level, not buried in detail views.

## Current State Analysis

### Existing Contact Schema (Prisma)

The Contact model contains **42 distinct fields** across these categories:

**Core Identity (6 fields):**
- id, tenantId, firstName, lastName, email, phone, mobile

**Address & Social (9 fields):**
- addressLine1, addressLine2, city, state, postalCode, country
- linkedinUrl, twitterHandle, jobTitle, department

**CRM Classification (4 fields):**
- lifecycleStage (lead → mql → sql → opportunity → customer → evangelist → churned)
- leadScore (0-100)
- source
- tags (array)

**Ownership & Relationships (3 fields):**
- ownerId
- companyId
- customFields (JSON)

**Communication Preferences (8 fields):**
- doNotCall, doNotEmail
- emailConsent, emailConsentDate, emailConsentIp, emailConsentSource
- bounceCount, lastBouncedAt
- unsubscribeReason, unsubscribedAt

**Activity Tracking (2 fields):**
- lastActivityAt
- createdAt, updatedAt, deletedAt, createdBy

**Normalized Fields (internal, 3 fields):**
- emailNormalized, phoneNormalized, mobileNormalized

### Existing Related Data (Available for Aggregation)

**Revenue/Billing Relations:**
- `deals` - Deal value, pipeline stage, probability
- `quotes` - Quote total, status (draft/sent/accepted/rejected), validUntil
- `invoices` - Invoice total, status (draft/sent/paid/overdue/cancelled), dueDate, paidAt
- Payment data available through invoices

**Engagement Relations:**
- `activities` - Tasks, notes, calls, meetings, emails
- `conversations` - Multi-channel conversations (email, WhatsApp, Instagram, Facebook, etc.)
- `bookings` - Scheduled meetings, status

**AI/Automation Relations:**
- `sequenceEnrollments` - Active email/voice sequences
- `sequenceEmails` - Email delivery status within sequences
- `consentLogs` - Audit trail for compliance

**Organization:**
- `groupMemberships` - Static and smart group memberships
- `company` - Company relationship with name

### Current Contacts.tsx Implementation

**Current columns (8 visible):**
1. ✅ Name (always visible) - Avatar + full name + job title
2. ✅ Company (always visible) - Company name with icon
3. Contact - Email + phone (hidden on mobile, visible md+)
4. Stage - Lifecycle stage badge (hidden on mobile/tablet, visible lg+)
5. Score - Lead score badge (hidden on mobile/tablet, visible lg+)
6. Tags - Tag badges (hidden except xl+)
7. Groups - Group dots indicator (hidden except xl+)
8. Owner - Owner name (hidden except xl+)

**Responsive breakpoints:**
- Mobile: Name + Company only (2 columns)
- Tablet (md): + Contact info (3 columns)
- Desktop (lg): + Stage + Score (5 columns)
- Wide (xl): + Tags + Groups + Owner (8 columns)

**Missing from current view:**
- ❌ No billing/revenue metrics
- ❌ No last activity date
- ❌ No email consent status (critical for AI automation)
- ❌ No active sequence indicator
- ❌ No deal count or deal value

### ContactGroupDetail.tsx Reference Table

**Current implementation (5-6 columns):**
1. Checkbox (if static group)
2. Name
3. Email
4. Job Title
5. Company
6. Added/Created date

This is a **simpler, flatter table** using shadcn/ui `Table` component (not the custom table from Contacts.tsx).

## Industry Research Findings

### Traditional CRM Standard Columns

According to research on HubSpot, Salesforce, Pipedrive, and Close CRM:

**HubSpot Default Contact List Columns:**
- Contact name (identity + quick duplicate check)
- Email (required for outreach, unique identifier)
- Phone (essential for cold calling workflows)
- Contact owner (assignment/responsibility)
- Lifecycle stage (lead funnel position)
- Create date (recency sorting)
- Last activity date (engagement recency)
- Lead status (qualification state)

Source: [HubSpot Default Contact Properties](https://knowledge.hubspot.com/properties/hubspots-default-contact-properties), [HubSpot Field Customization Guide](https://insidea.com/blog/hubspot/kb/complete-list-of-hubspot-default-contact-properties-explained/)

**Salesforce Contact List Best Practices:**
- Top 6 critical fields: Name, Email, Phone, Account (Company), Title, Owner
- Recommendation: Display up to 15 fields maximum
- Best practice: Replace "Created Date" with "MQL Date" or "Last Modified Date" for active sales teams
- Best practice: Show "Most Recent Source" rather than "Original Source" for attribution

Source: [Salesforce Contact Object Best Practices](https://www.salesforceben.com/salesforce-admins-best-practice-top-6-fields-on-the-contact-object/), [Salesforce List Views Best Practices](https://www.salesforceben.com/salesforce-list-views-best-practices-you-should-implement-right-away/)

**Pipedrive & Close CRM:**
- Deal-centric view with customer value metrics
- Revenue metrics: "Deals Won Amount", "Pipeline Value"
- Activity metrics: "Last Contact", "Next Activity"
- Customizable with drag-and-drop columns

Source: [Pipedrive Metric Builder](https://help.databox.com/overview-metric-builder-for-pipedrive-crm-deals), [Pipedrive vs Close Comparison](https://www.capterra.com/compare/132666-132667/Pipedrive-vs-Close-io)

**Key Patterns:**
1. **Name + Email + Phone are universal** - Identity trio appears in all CRMs
2. **Ownership is critical** - All CRMs show owner/assignee
3. **Date recency matters** - Most show last activity or last modified
4. **Stage/Status classification** - Lifecycle stage or lead status is standard
5. **Limit 8-15 columns** - More than 15 reduces scanability

### Billing-Focused CRM Columns

Research on Chargebee, Stripe Billing Analytics, and billing-integrated CRMs:

**Chargebee + CRM Integration:**
- **Average Revenue per Paid Customer (ARPPC)** - Monthly revenue per customer
- **Lifetime Value (LTV)** - Total projected revenue from customer
- **Monthly Recurring Revenue (MRR)** contribution per customer
- **Outstanding balance** - Unpaid invoice amounts
- **Subscription status** - Active, past due, cancelled
- **Payment health** - Failed payments, retry status

Source: [Chargebee Revenue Analytics](https://www.chargebee.com/docs/billing/2.0/reports-and-analytics/chargebee-analytics), [Chargebee + Salesforce Integration](https://www.chargebee.com/blog/power-crm-handle-recurring-payments-chargebee-salesforce/)

**Stripe Customer Metrics:**
- **MRR** (Monthly Recurring Revenue) per customer
- **Total Spend** / Lifetime Revenue
- **Outstanding Balance** - Unpaid invoices categorized by age
- **Subscriber Lifetime Value** - Estimated total revenue before churn
- **Churn risk indicators** - Contraction MRR, failed payments

Source: [Stripe MRR Analytics](https://stripe.com/resources/more/what-is-monthly-recurring-revenue), [Stripe Billing Analytics Dashboard](https://support.stripe.com/questions/billing-analytics-dashboard)

**Salesforce with CLV:**
- **Customer Lifetime Value (CLV)** field - Roll-up of all "closed won" opportunity amounts
- Displayed prominently in account/contact views
- Used for segmentation and prioritization

Source: [Calculating CLV in Salesforce](https://www.salesforceben.com/calculating-customer-lifetime-value-clv-with-salesforce/)

**Key Patterns:**
1. **Financial value is front-and-center** - Total revenue, LTV, MRR shown in list view
2. **Payment health indicators** - Outstanding balance, failed payments
3. **Subscription status** - Active, churned, at-risk
4. **Revenue trends** - Growth (expansion MRR) vs decline (contraction)

### AI/Automation CRM Columns

Research on AI voice agents (Vapi-style) and sequence automation:

**Consent & Compliance Fields:**
- **Email consent status** (boolean) - GDPR/TCPA compliance
- **Do Not Call** / **Do Not Email** flags - Suppression lists
- **Consent date** - When consent was granted
- **Voice consent** - Separate from email (for AI calling)
- **Opt-out reason** - Why contact unsubscribed

Source: [Voice AI Compliance Architecture](https://www.beconversive.com/blog/best-voice-ai-agents), [AI Agent CRM Integration](https://www.aalpha.net/blog/how-to-integrate-ai-agents-with-crm/)

**Sequence/Automation Status:**
- **Active sequences** - Which sequences contact is enrolled in
- **Sequence stage** - Current step in sequence
- **Last sequence activity** - Most recent automated touchpoint
- **Bounce count** - Email deliverability health
- **Response status** - Replied, clicked, opened

Source: [AI Voice Sequence Automation](https://getvoip.com/blog/ai-voice-agents/), [Sequence Workflow Triggers](https://monday.com/blog/crm-and-sales/ai-voice-agent-for-healthcare/)

**Engagement Scoring:**
- **Lead score** (0-100) - Composite engagement score
- **Engagement level** - Hot, warm, cold classification
- **Last meaningful interaction** - Last two-way conversation

**Key Patterns:**
1. **Compliance is non-negotiable** - Consent status must be visible before outreach
2. **Sequence visibility** - Know if contact is in automation before manual contact
3. **Deliverability health** - Bounce count affects sending reputation
4. **Engagement signals** - Last activity drives prioritization

### Mobile/Responsive Design Best Practices

Research on responsive CRM table design:

**Column Priority System:**
- Use `responsivePriority` parameter to control hide order
- Lower number = higher priority (stays visible longer)
- Example: `<th data-priority="1">Name</th>` stays visible first

Source: [DataTables Responsive Priority](https://datatables.net/reference/option/columns.responsivePriority), [jQuery Mobile Column Toggle](https://demos.jquerymobile.com/1.4.5/table-column-toggle/)

**Mobile CRM Design Principles (2026):**
- **Context-aware interfaces** - Mobile users need quick actions (call, email), not reports
- **Responsive reflow** - 3-column desktop → 2-column tablet → 1-column mobile
- **Priority-based hiding** - Hide right-to-left by priority, not position
- **Quick actions surface** - Keep action buttons (call, email) visible even on mobile

Source: [Mobile CRM Design Strategies](https://eseospace.com/blog/crm-design-for-mobile-adaptive-and-responsive-strategies/), [CRM Interface Design Principles](https://eseospace.com/blog/key-principles-of-effective-crm-interface-design/)

**Recommended Breakpoints:**
- **Mobile (< 768px):** 2-4 essential columns
- **Tablet (768-1024px):** 4-6 columns
- **Desktop (1024-1440px):** 6-10 columns
- **Wide (1440px+):** 10-15 columns max

**Key Patterns:**
1. **Name + primary action always visible** - Even on mobile
2. **Financial metrics prioritize over metadata** - Revenue > Created Date on small screens
3. **Action column sticky right** - Always accessible
4. **Data-priority attributes** - Explicit control over hide order

## Recommended Column Configuration

Based on industry research, current schema analysis, and Zorah's unique hybrid positioning:

### Tier 1: Always Visible (Mobile+)
*Never hidden, essential for identification and action*

| Column | Data Source | Why Critical | Responsive Priority |
|--------|-------------|--------------|---------------------|
| **Checkbox** | - | Bulk actions | 0 (never hide) |
| **Name** | `firstName`, `lastName`, `jobTitle` (subtitle) | Identity, primary key | 1 |
| **Company** | `company.name` | B2B context essential | 2 |
| **Actions** | - | Dropdown menu (view, edit, email, delete) | 0 (never hide) |

### Tier 2: Desktop Default (Tablet+, hidden on mobile)
*High-value fields shown by default on larger screens*

| Column | Data Source | Why Important | Responsive Priority |
|--------|-------------|---------------|---------------------|
| **Total Revenue** | `SUM(invoices.total WHERE status = 'paid')` | **UNIQUE TO HYBRID PLATFORM** - Customer value at a glance | 3 |
| **Lifecycle Stage** | `lifecycleStage` | Qualification status (lead → customer) | 4 |
| **Email Consent** | `emailConsent`, `doNotEmail` | **AI AUTOMATION CRITICAL** - Can we contact? | 5 |
| **Last Activity** | `lastActivityAt` | Engagement recency | 6 |

### Tier 3: Optional/Advanced (Desktop+, user can toggle)
*Valuable but less universal, shown on wide screens or when toggled*

| Column | Data Source | Why Useful | Default Visible? | Responsive Priority |
|--------|-------------|------------|------------------|---------------------|
| **Outstanding Balance** | `SUM(invoices.total WHERE status IN ('sent', 'overdue'))` | Payment follow-up needed | Yes (lg+) | 7 |
| **Lead Score** | `leadScore` | Prioritization (0-100) | Yes (lg+) | 8 |
| **Active Sequences** | `COUNT(sequenceEnrollments WHERE status = 'active')` | Avoid double-contact | Yes (xl+) | 9 |
| **Contact Info** | `email`, `phone` | Quick access for outreach | No (toggle) | 10 |
| **Owner** | `owner.firstName`, `owner.lastName` | Assignment/territory | Yes (xl+) | 11 |
| **Groups** | `groupMemberships` (dots) | Segmentation | No (toggle) | 12 |
| **Tags** | `tags` (badges) | Flexible classification | No (toggle) | 13 |
| **Deal Value** | `SUM(deals.value WHERE isWon IS NULL AND isLost IS NULL)` | Open pipeline | No (toggle) | 14 |
| **Last Invoice Date** | `MAX(invoices.issueDate)` | Billing cadence | No (toggle) | 15 |

### Column Configuration Summary

**Always On (4 columns):** Checkbox, Name, Company, Actions
**Desktop Default (4 columns):** Total Revenue, Lifecycle Stage, Email Consent, Last Activity
**Optional Toggle (10 columns):** Outstanding Balance, Lead Score, Active Sequences, Contact Info, Owner, Groups, Tags, Deal Value, Last Invoice Date

**Total available:** 18 column slots (4 always + 4 default + 10 optional)

**Responsive visibility:**
- **Mobile (< 768px):** 4 columns (Checkbox, Name, Company, Actions)
- **Tablet (768-1024px):** 8 columns (+ Total Revenue, Lifecycle Stage, Email Consent, Last Activity)
- **Desktop (1024-1440px):** 11 columns (+ Outstanding Balance, Lead Score, Active Sequences)
- **Wide (1440px+):** 14 columns (+ Owner)

## Business Logic Recommendations

### 1. Core Fields (MUST SHOW)

**Name + Company (Always Visible):**
- **Rationale:** Universal across all CRMs. Identity is non-negotiable.
- **Implementation:** Name with avatar, subtitle shows `jobTitle`. Company with building icon.
- **Mobile:** Both visible even on smallest screens (stacked vertically if needed).

**Checkbox + Actions (Always Visible):**
- **Rationale:** Bulk operations and quick actions are core UX.
- **Implementation:** Checkbox left, actions dropdown right (sticky).
- **Mobile:** Both remain accessible.

### 2. Stripe/Billing-Focused Fields (UNIQUE VALUE)

**Total Revenue (Desktop Default - Priority 3):**
- **Data:** `SUM(invoices.total WHERE status = 'paid')`
- **Rationale:** THIS IS YOUR DIFFERENTIATOR. Stripe-like platforms show customer value immediately. Prioritize over traditional CRM fields like "Created Date".
- **Display:** `R 45,230` with currency formatting. Sort descending by default to show top customers first.
- **Color coding:**
  - Green if > R 10k
  - Amber if R 1k - R 10k
  - Gray if R 0 (no revenue yet)

**Outstanding Balance (Desktop+ - Priority 7):**
- **Data:** `SUM(invoices.total WHERE status IN ('sent', 'overdue'))`
- **Rationale:** Payment follow-up is critical for billing platforms. Surfacing this prevents revenue leakage.
- **Display:** `R 3,200` in red/amber if overdue, normal if just sent.
- **Tooltip:** Breakdown - "2 invoices: 1 sent (R 2,000), 1 overdue (R 1,200)"
- **Sort:** Descending to surface collection priorities.

**Last Invoice Date (Optional Toggle - Priority 15):**
- **Data:** `MAX(invoices.issueDate)`
- **Rationale:** Useful for identifying billing cadence (monthly, annually) and customers who haven't been billed recently.
- **Display:** "14 Jan 2026" or "3 months ago" (relative).

### 3. AI/Automation-Related Fields (CRITICAL FOR COMPLIANCE)

**Email Consent (Desktop Default - Priority 5):**
- **Data:** `emailConsent AND NOT doNotEmail`
- **Rationale:** GDPR/TCPA compliance. Must know if contact can receive automated emails BEFORE enrolling in sequences or sending bulk emails.
- **Display:**
  - ✅ Green checkmark icon if `emailConsent = true AND doNotEmail = false`
  - ⛔ Red X icon if `doNotEmail = true`
  - ⚠️ Amber warning if `emailConsent = false` (no explicit consent)
- **Tooltip:** "Consented on 12 Jan 2026" or "No consent - manual emails only"
- **Filter:** MUST be filterable ("Can Email" / "Cannot Email")

**Active Sequences (Desktop+ Toggle - Priority 9):**
- **Data:** `COUNT(sequenceEnrollments WHERE status = 'active')`
- **Rationale:** Prevents double-contact. If contact is in 3 active sequences, adding them to another is spam.
- **Display:**
  - Badge showing "2 sequences" if > 0
  - "-" if 0
- **Tooltip:** List sequence names on hover
- **Filter:** "In Sequences" / "Not in Sequences"

**Lead Score (Desktop+ - Priority 8):**
- **Data:** `leadScore` (0-100)
- **Rationale:** AI-driven scoring helps prioritize outreach.
- **Display:** Badge with color gradient:
  - 80-100: Green "Hot"
  - 50-79: Amber "Warm"
  - 0-49: Gray "Cold"
- **Sort:** Descending to show hot leads first.

### 4. Engagement/Relationship Fields

**Last Activity (Desktop Default - Priority 6):**
- **Data:** `lastActivityAt`
- **Rationale:** Engagement recency is THE #1 signal for follow-up prioritization. More important than "Created Date".
- **Display:** "2 hours ago", "3 days ago", "2 months ago" (relative time)
- **Color coding:**
  - Green if < 7 days
  - Amber if 7-30 days
  - Red if > 30 days (at-risk)
- **Sort:** Descending (most recent first) OR ascending (oldest first for neglected contacts).

**Lifecycle Stage (Desktop Default - Priority 4):**
- **Data:** `lifecycleStage`
- **Rationale:** Qualification funnel position. Standard across all CRMs.
- **Display:** Badge with color (Lead=gray, MQL=blue, SQL=purple, Customer=green, Churned=red)
- **Filter:** Multi-select dropdown.

**Owner (Desktop+, Optional - Priority 11):**
- **Data:** `owner.firstName + owner.lastName`
- **Rationale:** Territory management and accountability.
- **Display:** "John D." (first name + last initial to save space)
- **Filter:** Dropdown of team members.

### 5. Organization/Classification Fields

**Groups (Optional Toggle - Priority 12):**
- **Data:** `groupMemberships` (array)
- **Rationale:** Segmentation visibility. Shows which static/smart groups contact belongs to.
- **Display:** Colored dots (max 3 shown, "+2 more" if > 3). Same as current implementation.
- **Tooltip:** Group names on hover.

**Tags (Optional Toggle - Priority 13):**
- **Data:** `tags` (string array)
- **Rationale:** Flexible, user-defined classification.
- **Display:** Badge pills (max 3 shown, "+X more" if > 3).
- **Filter:** Tag autocomplete multi-select.

### 6. Pipeline Fields (Optional)

**Deal Value (Optional Toggle - Priority 14):**
- **Data:** `SUM(deals.value WHERE isWon IS NULL AND isLost IS NULL)` (open deals only)
- **Rationale:** Shows pipeline value associated with contact.
- **Display:** "R 25,000 (2 deals)" - count + total value
- **Sort:** Descending by value.

## Aggregation Implementation Notes

Several recommended columns require aggregating related data. Here's how to implement efficiently:

### Backend: Add Aggregations to Contact List Query

**In `contact.service.ts` → `listContacts()`:**

```typescript
// Example aggregation structure (not actual code to write)
const contacts = await prisma.contact.findMany({
  where: { /* filters */ },
  include: {
    company: { select: { id: true, name: true } },
    owner: { select: { id: true, firstName: true, lastName: true } },
    groupMemberships: {
      where: { group: { deletedAt: null } },
      include: { group: { select: { id: true, name: true, color: true } } }
    },
    // NEW: Add aggregations
    _count: {
      select: {
        sequenceEnrollments: {
          where: { status: 'active' }
        }
      }
    }
  }
})

// Then add computed fields:
const contactsWithMetrics = contacts.map(contact => {
  return {
    ...contact,
    // These would ideally be computed in DB with GROUP BY for performance
    totalRevenue: contact.invoices
      ?.filter(inv => inv.status === 'paid')
      .reduce((sum, inv) => sum + Number(inv.total), 0) || 0,
    outstandingBalance: contact.invoices
      ?.filter(inv => ['sent', 'overdue'].includes(inv.status))
      .reduce((sum, inv) => sum + Number(inv.total), 0) || 0,
    openDealValue: contact.deals
      ?.filter(deal => !deal.isWon && !deal.isLost)
      .reduce((sum, deal) => sum + Number(deal.value), 0) || 0,
    activeSequenceCount: contact._count.sequenceEnrollments,
    canEmail: contact.emailConsent && !contact.doNotEmail
  }
})
```

**Performance Optimization:**
- For large datasets (1000+ contacts), use raw SQL with `GROUP BY` instead of N+1 queries
- Add database indexes on foreign keys: `invoices.contactId`, `deals.contactId`
- Cache aggregations in Redis for 5-10 minutes to reduce DB load
- Consider materialized view or nightly aggregate table for historical metrics

### Frontend: Update Contact Type

**In `types/api.ts`:**

```typescript
export interface ContactResponse {
  // ... existing fields ...

  // NEW: Computed metrics
  totalRevenue?: number
  outstandingBalance?: number
  openDealValue?: number
  activeSequenceCount?: number
  canEmail?: boolean
  lastInvoiceDate?: string | null
}
```

### UI Components for New Columns

**Revenue Display Component:**
```tsx
// components/contacts/RevenueBadge.tsx
export function RevenueBadge({ amount }: { amount: number }) {
  const formatted = new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
    minimumFractionDigits: 0
  }).format(amount)

  const colorClass = amount >= 10000
    ? 'text-green-600'
    : amount >= 1000
    ? 'text-amber-600'
    : 'text-muted-foreground'

  return <span className={colorClass}>{formatted}</span>
}
```

**Email Consent Indicator:**
```tsx
// components/contacts/EmailConsentBadge.tsx
export function EmailConsentBadge({
  emailConsent,
  doNotEmail,
  emailConsentDate
}: {
  emailConsent: boolean
  doNotEmail: boolean
  emailConsentDate?: string | null
}) {
  if (doNotEmail) {
    return (
      <Tooltip>
        <TooltipTrigger>
          <X className="h-4 w-4 text-red-500" />
        </TooltipTrigger>
        <TooltipContent>Do Not Email</TooltipContent>
      </Tooltip>
    )
  }

  if (!emailConsent) {
    return (
      <Tooltip>
        <TooltipTrigger>
          <AlertCircle className="h-4 w-4 text-amber-500" />
        </TooltipTrigger>
        <TooltipContent>No explicit consent</TooltipContent>
      </Tooltip>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger>
        <Check className="h-4 w-4 text-green-500" />
      </TooltipTrigger>
      <TooltipContent>
        Consented {emailConsentDate ? `on ${format(parseISO(emailConsentDate), 'MMM d, yyyy')}` : ''}
      </TooltipContent>
    </Tooltip>
  )
}
```

## Implementation Checklist

### Phase 1: Backend Aggregations
- [ ] Add aggregation logic to `contact.service.ts` → `listContacts()`
- [ ] Compute `totalRevenue` from paid invoices
- [ ] Compute `outstandingBalance` from sent/overdue invoices
- [ ] Compute `openDealValue` from open deals
- [ ] Compute `activeSequenceCount` from sequence enrollments
- [ ] Compute `canEmail` from `emailConsent && !doNotEmail`
- [ ] Add database indexes on `invoices.contactId`, `deals.contactId`, `sequenceEnrollments.contactId`
- [ ] Test performance with 1000+ contacts (target < 500ms)
- [ ] Update `ContactResponse` type in `contact.schema.ts`

### Phase 2: Frontend Column Components
- [ ] Create `RevenueBadge.tsx` component with color coding
- [ ] Create `OutstandingBalanceBadge.tsx` with overdue indicator
- [ ] Create `EmailConsentBadge.tsx` with icon + tooltip
- [ ] Create `ActiveSequencesBadge.tsx` with count + tooltip
- [ ] Create `LastActivityBadge.tsx` with relative time + color
- [ ] Update `CONTACTS_COLUMNS` configuration with new columns
- [ ] Add responsive priority values to each column

### Phase 3: Table Redesign
- [ ] Decide: Keep custom table from `Contacts.tsx` OR migrate to shadcn `Table` component from `ContactGroupDetail.tsx`
- [ ] If migrating to shadcn Table: Extract current features (column visibility, sorting, bulk actions)
- [ ] Implement responsive column hiding with `data-priority` attributes
- [ ] Add column visibility toggle menu (already exists via `ColumnVisibilityMenu`)
- [ ] Update mobile layout (stack to 4 essential columns)
- [ ] Test on mobile (375px), tablet (768px), desktop (1024px), wide (1440px)

### Phase 4: Sorting & Filtering
- [ ] Add sort handlers for new columns (Total Revenue, Outstanding Balance, Last Activity)
- [ ] Add filter for Email Consent ("Can Email" / "Cannot Email" / "All")
- [ ] Add filter for Active Sequences ("In Sequences" / "Not in Sequences" / "All")
- [ ] Add filter for Outstanding Balance ("Has Balance" / "No Balance" / "All")
- [ ] Update URL params to preserve sort/filter state

### Phase 5: Performance & Polish
- [ ] Implement pagination (already exists)
- [ ] Add loading skeleton for table rows
- [ ] Add empty state for "No contacts with outstanding balance" filtered view
- [ ] Optimize SQL queries (consider materialized view for metrics)
- [ ] Add tooltips for all badge components
- [ ] Test with 5000+ contacts (target < 1s load time)

## Migration Path: Current → Recommended

**Current Contacts.tsx:**
1. Checkbox
2. Name (avatar + name + job title)
3. Company
4. Contact (email + phone) - md+
5. Stage - lg+
6. Score - lg+
7. Tags - xl+
8. Groups - xl+
9. Owner - xl+
10. Actions

**Recommended (Phased Approach):**

**Phase A: Add Billing Columns (Quick Win)**
- Add `Total Revenue` column at position 4 (after Company, before Contact)
- Add `Outstanding Balance` at position 5
- Move existing columns right
- Result: Billing value immediately visible without removing existing columns

**Phase B: Add Compliance Column**
- Add `Email Consent` column at position 6
- Result: AI automation compliance visible before manual outreach

**Phase C: Optimize for Mobile**
- Review analytics: What % of users access on mobile?
- If > 20%, prioritize Total Revenue + Email Consent in mobile view
- Consider hiding Contact Info (email/phone) on mobile since actions menu provides quick call/email

**Phase D: Add AI Automation Columns**
- Add `Active Sequences` column (toggle, default off)
- Add `Last Activity` column (default on for desktop)

**Final Configuration After Migration:**
```
Mobile (4 cols):     [☑] Name | Company | Actions [⋮]
Tablet (8 cols):     [☑] Name | Company | Revenue | Stage | Consent | Activity | Actions [⋮]
Desktop (11 cols):   [☑] Name | Company | Revenue | Stage | Consent | Activity | Balance | Score | Sequences | Actions [⋮]
Wide (14 cols):      [☑] Name | Company | Revenue | Stage | Consent | Activity | Balance | Score | Sequences | Owner | Groups | Tags | Actions [⋮]
```

## Column Prioritization Rationale

### Why Total Revenue is Priority 3 (First to Show After Name/Company)

**Traditional CRM thinking:** Show Created Date, Lead Source, or Contact Info first.

**Billing-focused CRM reality:**
- Customer value drives prioritization ("Which contact is worth R 50k vs R 500?")
- Revenue history indicates relationship strength (paid 10x = trusted customer)
- Immediate ROI visibility ("Am I spending time on R 0 contacts or R 10k+ customers?")
- Stripe Dashboard shows MRR/Revenue prominently - users expect this

**Competitors:**
- Chargebee shows ARPPC (Average Revenue per Customer) in customer list
- Stripe Billing Analytics surfaces LTV and MRR at customer level
- HubSpot shows "Total Revenue" for contacts when deals integration is enabled

**User Story:**
> "As a salesperson, I want to see which contacts have paid us the most so I can prioritize high-value relationships and expansion opportunities."

### Why Email Consent is Priority 5 (Desktop Default)

**Traditional CRM thinking:** Email consent is buried in contact detail or settings.

**AI automation reality:**
- GDPR/TCPA fines can reach €20M or 4% of revenue - compliance is existential
- Sending to non-consented contacts damages sender reputation (affects ALL emails)
- AI sequences auto-enroll contacts - MUST verify consent before enrollment
- "Do Not Email" flag prevents legal liability

**Competitors:**
- ActiveCampaign shows consent status prominently
- Mailchimp highlights "Subscribed" vs "Unsubscribed" in contact list
- Klaviyo surfaces consent date and source

**User Story:**
> "As a marketing automation user, I need to know if a contact can legally receive automated emails BEFORE I enroll them in a sequence, or I risk fines and reputation damage."

### Why Last Activity is Priority 6 (Desktop Default)

**Traditional CRM thinking:** Show Created Date (when contact was added).

**Modern engagement-driven reality:**
- Recency predicts conversion ("Engaged 2 hours ago" = hot lead vs "No activity 6 months" = dead)
- Follow-up timing matters (contact within 24 hours of last activity = 3x response rate)
- Identifies at-risk customers (no activity > 90 days = churn risk)
- More actionable than Created Date

**Competitors:**
- Salesforce best practices recommend "Last Modified Date" over "Created Date"
- HubSpot defaults to showing "Last Activity Date"
- Pipedrive highlights "Last Contact" prominently

**User Story:**
> "As a sales rep, I want to see when I last interacted with each contact so I can prioritize timely follow-ups and identify neglected relationships."

### Why Outstanding Balance is Priority 7 (Desktop, Not Mobile)

**Why important:**
- Revenue leakage prevention (overdue invoices = lost cash flow)
- Collection prioritization (R 10k overdue > R 500 overdue)
- Customer health signal (always late = at-risk)

**Why not higher priority:**
- Only relevant for contacts with invoices (not all contacts)
- Less universal than Total Revenue (all customers have lifetime value, not all have balance)
- Mobile users unlikely to action collections on-the-go

**User Story:**
> "As an account manager, I want to see which contacts have unpaid invoices so I can follow up on collections during my weekly review."

## Edge Cases & Considerations

### Contacts with No Data

**Scenario:** New contact with no invoices, deals, or activities.

**Display:**
- Total Revenue: "R 0" or "-" (not blank)
- Outstanding Balance: "-" (blank is OK here)
- Last Activity: "Never" or "-"
- Active Sequences: "-" or "0"

**Rationale:** Distinguish between "no data" (new contact) vs "loading" (null).

### Performance with Large Datasets

**Scenario:** Tenant with 50,000+ contacts.

**Challenges:**
- Aggregating invoices/deals for all contacts is slow (N+1 queries)
- Pagination helps but initial page load still touches aggregations

**Solutions:**
1. **Materialized View:** Nightly job computes aggregates, stores in `contact_metrics` table
2. **Lazy Loading:** Only compute aggregates for current page (20 contacts), not all 50k
3. **Caching:** Redis cache for 10 minutes per contact
4. **Database Optimization:** Composite index on `(contactId, status)` for invoices

**Performance Targets:**
- < 500ms for 20 contacts (acceptable)
- < 1s for 100 contacts (stretch goal)
- < 5s for 1000 contacts (bulk export scenario)

### Timezone Handling for Dates

**Scenario:** Last Activity shows "2 hours ago" but contact is in different timezone.

**Decision:** Show relative time in **user's timezone** (not contact's).

**Rationale:** User cares about "when should I follow up" (in their own timezone), not "what time was it for the contact."

**Implementation:** Backend stores UTC, frontend converts to user's browser timezone.

### Currency Display

**Scenario:** Multi-currency support (contact in USD, another in EUR).

**Current State:** Zorah uses `currency` field on deals/invoices (defaults to "ZAR").

**Display Options:**
1. **Show contact's currency:** `$1,200` vs `R 15,000` (mixed in same column)
2. **Normalize to tenant currency:** Convert all to ZAR (requires exchange rates)
3. **Show both:** `$1,200 (R 22,800)` (verbose)

**Recommendation:** Show contact's currency (option 1) for accuracy. Add filter/sort by currency if needed.

### Null vs Zero for Metrics

**Scenario:** Contact has no invoices. Is Total Revenue `null` or `0`?

**Recommendation:**
- `null` = Data not loaded/error
- `0` = Contact has zero revenue (accurate)

**Display:**
- `null` → Show loading spinner or "—"
- `0` → Show "R 0" or "$0"

**Rationale:** Distinguish between "no data available" (error state) vs "confirmed zero" (business state).

## Sources

### Industry Standard CRM Columns
- [Complete List of HubSpot Default Contact Properties Explained - INSIDEA](https://insidea.com/blog/hubspot/kb/complete-list-of-hubspot-default-contact-properties-explained/)
- [HubSpot's default contact properties](https://knowledge.hubspot.com/properties/hubspots-default-contact-properties)
- [Customize segment columns - HubSpot](https://knowledge.hubspot.com/segments/how-to-customize-list-columns)
- [Salesforce Admins Best Practice: Top 6 Fields on the Contact Object | Salesforce Ben](https://www.salesforceben.com/salesforce-admins-best-practice-top-6-fields-on-the-contact-object/)
- [Work with Contact List Views - Salesforce Trailhead](https://trailhead.salesforce.com/content/learn/modules/contacts-list-view-step-by-step/work-with-contact-list-views)
- [Salesforce List Views: 7 Best Practices | Salesforce Ben](https://www.salesforceben.com/salesforce-list-views-best-practices-you-should-implement-right-away/)
- [Contact Fields - Salesforce Help](https://help.salesforce.com/s/articleView?id=sales.contacts_fields.htm&language=en_US&type=5)

### Billing-Focused CRM Integration
- [Chargebee CRM Integrations](https://www.chargebee.com/integrations/)
- [More Power To Your CRM: Handle Recurring Payments With Chargebee And Salesforce](https://www.chargebee.com/blog/power-crm-handle-recurring-payments-chargebee-salesforce/)
- [RevenueStory - Chargebee Analytics](https://www.chargebee.com/docs/billing/2.0/reports-and-analytics/chargebee-analytics)
- [Customer Analytics - Chargebee Docs](https://www.chargebee.com/docs/billing/2.0/reports-and-analytics/customer)
- [Monthly recurring revenue (MRR) explained | Stripe](https://stripe.com/resources/more/what-is-monthly-recurring-revenue)
- [Calculating Monthly Recurring Revenue (MRR) in Billing - Stripe Help](https://support.stripe.com/questions/calculating-monthly-recurring-revenue-(mrr)-in-billing)
- [Billing analytics dashboard - Stripe Help](https://support.stripe.com/questions/billing-analytics-dashboard)
- [Calculating Customer Lifetime Value (CLV) With Salesforce | Salesforce Ben](https://www.salesforceben.com/calculating-customer-lifetime-value-clv-with-salesforce/)
- [What Is Customer Lifetime Value (CLV) | Salesforce](https://www.salesforce.com/blog/customer-lifetime-value/)

### Pipedrive & Deal-Centric CRMs
- [Overview: Metric Builder for Pipedrive CRM (Deals)](https://help.databox.com/overview-metric-builder-for-pipedrive-crm-deals)
- [Compare Pipedrive vs Close 2026 | Capterra](https://www.capterra.com/compare/132666-132667/Pipedrive-vs-Close-io)
- [Pipedrive CRM Review 2026](https://www.emailtooltester.com/en/crm/pipedrive-review/)

### AI Voice Agents & Automation
- [Top 10 Voice AI Agents for Regulated Customer Success in 2026](https://www.beconversive.com/blog/best-voice-ai-agents)
- [Top 10 AI Voice Agent Platforms Guide (2026)](https://www.vellum.ai/blog/ai-voice-agent-platforms-guide)
- [Best AI Voice Agents for 2026 (Tested and Reviewed)](https://getvoip.com/blog/ai-voice-agents/)
- [How to Integrate AI Agents with CRM - 2025](https://www.aalpha.net/blog/how-to-integrate-ai-agents-with-crm/)
- [10 Best AI Voice Agents for Lead Generation (2026) - CloudTalk](https://www.cloudtalk.io/blog/best-automated-voice-agents-for-lead-generation/)
- [AI voice agents in healthcare: guide for revenue teams in 2026](https://monday.com/blog/crm-and-sales/ai-voice-agent-for-healthcare/)

### Responsive Design & Mobile CRM
- [Mobile CRM Design: Adaptive & Responsive Strategies](https://eseospace.com/blog/crm-design-for-mobile-adaptive-and-responsive-strategies/)
- [Key Principles of Effective CRM Interface Design (2026 Guide)](https://eseospace.com/blog/key-principles-of-effective-crm-interface-design/)
- [columns.responsivePriority - DataTables](https://datatables.net/reference/option/columns.responsivePriority)
- [Table: Column Toggle - jQuery Mobile Demos](https://demos.jquerymobile.com/1.4.5/table-column-toggle/)
- [CRM for mobile phone integration: best platforms compared in 2026](https://monday.com/blog/crm-and-sales/crm-for-phone/)

## Metadata

**Confidence breakdown:**
- Industry standards (HubSpot, Salesforce): HIGH - Official documentation and expert blog sources
- Billing integration patterns: HIGH - Verified with Stripe, Chargebee official docs
- AI automation fields: MEDIUM - Based on vendor blogs (not official CRM documentation)
- Current schema analysis: HIGH - Direct codebase analysis
- Aggregation implementation: HIGH - Prisma patterns are well-established

**Research date:** 2026-01-19
**Valid until:** 2026-02-19 (30 days - CRM UI patterns are stable)

**Assumptions:**
- Zorah targets B2B customers (Company field is essential)
- Revenue data is available via Invoice model (verified in schema)
- AI sequences will be a primary feature (based on schema having `sequenceEnrollments`)
- Multi-currency support exists but not primary focus (defaulting to ZAR is acceptable)
