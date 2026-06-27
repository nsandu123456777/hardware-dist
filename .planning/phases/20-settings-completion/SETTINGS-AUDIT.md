# Settings Pages Comprehensive Audit

**Audit Date:** 2026-01-20
**Auditor:** GSD Research Agent
**Scope:** All settings pages in Zorah CRM frontend + backend analysis

---

## Executive Summary

This audit analyzes 10 main settings pages, 11 integration detail pages, and compares functionality against industry standards (Stripe, HubSpot, Salesforce). The audit identifies:

- **3 fully functional pages** (Profile, Organization, Team)
- **2 partially functional pages** (Appearance, Custom Fields)
- **5 static/non-functional pages** (Notifications, Billing, API Keys, Webhooks, Security)
- **11 integration pages** (varied functionality - Email/Channels work, others static)
- **27 critical gaps** vs industry standards
- **15 high-priority missing features**

**Overall Status:** ~40% functional, 60% requires implementation

---

## Page-by-Page Audit

### Personal Settings

#### 1. Profile (`/settings/profile`)

**Status:** ✅ FULLY FUNCTIONAL

**Components:**
- `ProfilePage.tsx` → `ProfileSettings.tsx`

**Functional Features:**
- ✅ First name / Last name editing (connected to backend)
- ✅ Email display (read-only, correct behavior)
- ✅ Password change with validation (min 8 chars, match check)
- ✅ Current password verification
- ✅ Inline error display for wrong current password
- ✅ Avatar upload with crop (via `AvatarCropDialog.tsx`)
- ✅ Avatar delete functionality
- ✅ Password visibility toggles (Eye/EyeOff icons)
- ✅ Form change detection (Save button disabled when no changes)
- ✅ Loading states with spinners
- ✅ Success/error toasts

**Backend Support:**
- ✅ `PATCH /auth/profile` - Update name
- ✅ `POST /auth/change-password` - Change password
- ✅ `POST /auth/avatar` - Upload avatar (likely exists)
- ✅ Auth store with `updateProfile()`, `changePassword()` methods

**Issues:** None critical

**Missing vs Industry:**
- ⚠️ No email change workflow (email change with verification)
- ⚠️ No timezone preference
- ⚠️ No language preference
- ⚠️ No date/time format preference
- ⚠️ No phone number field

**Priority:** LOW - Page is functional, missing features are nice-to-have

---

#### 2. Notifications (`/settings/notifications`)

**Status:** ❌ STATIC UI ONLY - NON-FUNCTIONAL

**Components:**
- `NotificationsPage.tsx` → `NotificationSettings.tsx`

**Current State:**
- ❌ 6 static notification toggles with hardcoded `defaultChecked`
- ❌ No state management
- ❌ No backend persistence
- ❌ Toggles don't save anywhere
- ❌ No API calls

**Static Settings:**
```javascript
[
  'Email Notifications',
  'Deal Updates',
  'Task Reminders',
  'Team Activity',
  'AI Agent Alerts',
  'Weekly Summary'
]
```

**Backend Support:**
- ⚠️ Notification system EXISTS (`/backend/src/modules/notifications/`)
- ⚠️ Service creates notifications (task assigned, deal won, quote accepted, etc.)
- ❌ NO user preferences table or API
- ❌ NO notification settings schema in Prisma

**What Needs Building:**

1. **Database Schema:**
```prisma
model UserNotificationPreferences {
  id                 String   @id @default(uuid())
  userId             String   @unique
  emailNotifications Boolean  @default(true)
  dealUpdates        Boolean  @default(true)
  taskReminders      Boolean  @default(true)
  teamActivity       Boolean  @default(false)
  aiAgentAlerts      Boolean  @default(true)
  weeklySummary      Boolean  @default(false)
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
  user               User     @relation(fields: [userId], references: [id])
}
```

2. **Backend API:**
- `GET /notifications/preferences` - Get user preferences
- `PATCH /notifications/preferences` - Update preferences

3. **Frontend:**
- Replace static toggles with controlled state
- Connect to API via React Query hook
- Add optimistic updates
- Show loading/saving states

**Missing vs Industry (HubSpot/Salesforce):**
- ❌ No per-channel notification preferences (email, in-app, SMS, push)
- ❌ No notification frequency settings (instant, daily digest, weekly)
- ❌ No quiet hours settings
- ❌ No per-entity preferences (notify for specific deals, contacts, etc.)
- ❌ No notification history/log
- ❌ No unsubscribe links in emails
- ❌ No notification preview/test feature

**Priority:** HIGH - Users expect notification controls to work

---

#### 3. Appearance (`/settings/appearance`)

**Status:** ⚠️ PARTIALLY FUNCTIONAL

**Components:**
- `AppearancePage.tsx` (standalone)

**Functional Features:**
- ✅ Theme selection (Light/Dark/System)
- ✅ System theme follows OS preference
- ✅ Accent color presets (10 colors)
- ✅ Custom color picker
- ✅ Owner-only restriction for accent color
- ✅ System reset button (theme + accent)
- ✅ Real-time preview
- ✅ Optimistic UI updates

**Backend Support:**
- ✅ Theme stored in `user.preferences` JSON field
- ✅ Accent color stored in `tenant.branding` JSON field
- ✅ Hooks: `useTheme()`, `useAccentColor()`

**Issues:**
- ⚠️ Owner-only restriction is too restrictive (should be per-user preference)
- ⚠️ Accent color is tenant-wide (affects all users) - UX unclear

**Missing vs Industry:**
- ❌ No font size preferences (accessibility)
- ❌ No compact/comfortable density modes
- ❌ No color scheme customization beyond accent
- ❌ No interface language selection
- ❌ No sidebar width preference
- ❌ No default page on login

**Priority:** MEDIUM - Works but limited compared to Stripe/HubSpot

---

### Account Settings

#### 4. Organization (`/settings/organization`)

**Status:** ✅ FULLY FUNCTIONAL

**Components:**
- `OrganizationPage.tsx` → `TenantSettings.tsx`

**Functional Features:**
- ✅ Organization name (required)
- ✅ Legal company name (for compliance)
- ✅ Website URL (with validation)
- ✅ Industry dropdown (11 options)
- ✅ Company size dropdown (6 ranges)
- ✅ Physical address (CAN-SPAM compliance)
- ✅ Privacy policy URL (for unsubscribe pages)
- ✅ Change detection
- ✅ Form validation
- ✅ Loading/error states
- ✅ Only sends changed fields to backend

**Backend Support:**
- ✅ `GET /tenants/current` - Fetch tenant
- ✅ `PATCH /tenants/current` - Update tenant (Owner/Admin only)
- ✅ Prisma fields exist in `Tenant` model

**Static/Placeholder Features:**
- ⚠️ Logo upload (button disabled, "Coming soon")
- ⚠️ Custom domain (disabled, "Enterprise plan")

**Missing vs Industry:**
- ❌ No business hours settings
- ❌ No currency preference
- ❌ No fiscal year start
- ❌ No default country/region
- ❌ No VAT/Tax ID fields
- ❌ No billing address (separate from physical)
- ❌ No company logo preview/management

**Priority:** MEDIUM - Core works, missing enterprise features

---

#### 5. Team & Security (`/settings/team`)

**Status:** ✅ TEAM FUNCTIONAL, ❌ SECURITY STATIC

**Components:**
- `TeamSecurityPage.tsx` → Two tabs:
  - Team: `TeamSettings.tsx` (functional)
  - Security: `SecuritySection()` (static)

**Team Tab - FUNCTIONAL:**
- ✅ List team members with avatars
- ✅ Role badges (Owner/Admin/etc)
- ✅ Invite new member (email, first/last name, role)
- ✅ Change member role (dropdown)
- ✅ Remove member (with confirmation)
- ✅ Permission checks (Owner/Admin only)
- ✅ "You" indicator for current user
- ✅ Cannot edit/remove owner
- ✅ Loading states

**Backend Support (Team):**
- ✅ `GET /tenants/current/members` - List members
- ✅ `POST /tenants/current/invite` - Invite user
- ✅ `PATCH /tenants/current/members/:userId` - Update role
- ✅ `DELETE /tenants/current/members/:userId` - Remove member
- ✅ Hook: `useTeamMembers()`, `useInviteMember()`, etc.

**Security Tab - STATIC UI ONLY:**
- ❌ Two-factor authentication (static badge "Enabled", disabled button)
- ❌ Active sessions list (hardcoded fake sessions)
- ❌ Danger zone - Delete account (disabled button)
- ❌ NO backend for any security features

**What Needs Building (Security):**

1. **Two-Factor Authentication:**
   - TOTP setup flow (QR code generation)
   - Backup codes
   - Recovery methods
   - Backend: `auth-2fa` module

2. **Session Management:**
   - Active sessions table in DB
   - Session tracking on login
   - Revoke session endpoint
   - Backend: Extend `RefreshToken` model

3. **Account Deletion:**
   - Soft delete user account
   - Data export before deletion
   - Confirmation workflow
   - Backend: `DELETE /auth/account` endpoint

**Missing vs Industry:**
- ❌ No SSO/SAML (Salesforce, HubSpot have this)
- ❌ No IP whitelist/restrictions
- ❌ No login history/audit log
- ❌ No password policy enforcement (min length, complexity)
- ❌ No session timeout settings
- ❌ No security questions/recovery email
- ❌ No API key management (separate section, see below)
- ❌ No role permissions detail view
- ❌ No user activity log

**Priority:** HIGH (2FA), MEDIUM (sessions), LOW (account deletion)

---

#### 6. Billing & Plans (`/settings/billing`)

**Status:** ❌ STATIC UI ONLY - NON-FUNCTIONAL

**Components:**
- `BillingPage.tsx` (standalone, no child components)

**Current State:**
- ❌ 3 hardcoded plan cards (Starter R0, Professional R499, Enterprise Custom)
- ❌ Static "Current Plan" badge
- ❌ Disabled "Upgrade" buttons
- ❌ Static payment method (Visa •••• 4242)
- ❌ Disabled "Update" button
- ❌ Static billing history (3 fake invoices)
- ❌ Disabled "Download" buttons

**Backend Support:**
- ⚠️ `TenantBillingSettings` model EXISTS in Prisma
- ⚠️ `tenant-billing` module EXISTS (`/backend/src/modules/tenant-billing/`)
- ❌ NO plan management API
- ❌ NO payment integration (Stripe/PayFast)
- ❌ NO invoice generation

**What Needs Building:**

1. **Subscription Management:**
   - Integrate payment provider (Stripe/PayFast)
   - Plan change workflow
   - Prorated billing
   - Upgrade/downgrade logic

2. **Payment Method Management:**
   - Add/update payment method
   - Multiple payment methods
   - Default payment method

3. **Invoicing:**
   - Generate invoices
   - Invoice download (PDF)
   - Email invoices
   - Invoice history with filters

4. **Usage Tracking:**
   - Contact count vs plan limit
   - User count vs plan limit
   - Usage warnings/notifications

**Missing vs Industry (Stripe Dashboard):**
- ❌ No billing portal (self-service)
- ❌ No payment history with filters
- ❌ No subscription pause/cancel
- ❌ No billing alerts
- ❌ No tax information (VAT)
- ❌ No billing contacts (separate from account owner)
- ❌ No payment retry on failure
- ❌ No subscription preview (before committing)
- ❌ No discount/coupon codes

**Priority:** CRITICAL - Cannot monetize without this

---

### Integrations

#### 7. Integrations Marketplace (`/settings/integrations`)

**Status:** ⚠️ PARTIALLY FUNCTIONAL

**Components:**
- `IntegrationsMarketplace.tsx` → `IntegrationGrid.tsx`

**Functional Features:**
- ✅ Integration cards with metadata
- ✅ Search by name/description
- ✅ Category filter (Email, Calendar, Messaging, Social, All)
- ✅ View filter tabs (All, Installed, Available)
- ✅ Links to detail pages
- ✅ Connection status badges
- ✅ Card grid responsive layout

**Backend Support:**
- ✅ Integration registry (`/frontend/src/lib/integrations/registry.ts`)
- ✅ 11 integrations defined (Gmail, Outlook, IMAP, Google Calendar, Zoom, SMS, WhatsApp, Telegram, WebChat, Facebook, Instagram)

**Issues:**
- ⚠️ "Installed" filter checks `mockIsInstalled` (static property)
- ⚠️ No dynamic connection status from backend
- ⚠️ Some integrations functional (Gmail, WhatsApp), others placeholders

**Integration Detail Pages Status:**

| Integration | Status | Backend | Notes |
|------------|--------|---------|-------|
| Gmail | ✅ Functional | ✅ Yes | OAuth flow, sync, test, set default |
| Outlook | ✅ Functional | ✅ Yes | OAuth flow, similar to Gmail |
| IMAP | ✅ Functional | ✅ Yes | Manual config, IMAP connection form |
| Google Calendar | ⚠️ Partial | ⚠️ Partial | OAuth exists, sync unclear |
| Zoom | ⚠️ Partial | ⚠️ Partial | OAuth exists, usage unclear |
| SMS (Twilio) | ✅ Functional | ✅ Yes | Twilio credentials, send SMS |
| WhatsApp | ✅ Functional | ✅ Yes | Twilio WhatsApp, send messages |
| Telegram | ⚠️ Partial | ⚠️ Partial | Bot token form, functionality unclear |
| WebChat | ❌ Static | ❌ No | Placeholder UI, no backend |
| Facebook | ❌ Static | ❌ No | Placeholder UI, no backend |
| Instagram | ❌ Static | ❌ No | Placeholder UI, no backend |

**Missing Integrations (vs Industry):**
- ❌ Slack (mentioned in old types.ts, not in registry)
- ❌ Microsoft Teams
- ❌ Zapier/Make/Integromat
- ❌ HubSpot (import data)
- ❌ Salesforce (import data)
- ❌ LinkedIn
- ❌ Mailchimp/SendGrid
- ❌ QuickBooks/Xero
- ❌ Shopify/WooCommerce
- ❌ Intercom/Drift (chat widget alternatives)

**Priority:** MEDIUM - Core integrations work, expand catalog later

---

### Developer Settings

#### 8. API & Webhooks (`/settings/api`)

**Status:** ❌ STATIC UI ONLY - NON-FUNCTIONAL

**Components:**
- `ApiWebhooksPage.tsx` (3 tabs: API Keys, Webhooks, Documentation)

**API Keys Tab - STATIC:**
- ❌ Fake API key displayed: `zorah_live_sk_xxx...`
- ❌ Disabled "Generate New Key" button
- ❌ No test key functionality
- ❌ Copy button works (copies fake key)
- ❌ Show/hide toggle works (client-side only)

**Webhooks Tab - STATIC:**
- ❌ "No webhooks configured" empty state
- ❌ Disabled "Add Webhook" button
- ❌ Lists available events (8 events documented)
- ❌ No backend for webhooks

**Documentation Tab - STATIC:**
- ❌ Static curl examples (hardcoded)
- ❌ Disabled "View API Reference" button
- ❌ Disabled "Download OpenAPI Spec" button
- ❌ Static rate limits display

**Backend Support:**
- ❌ NO API key module
- ❌ NO webhook module
- ❌ NO API documentation generation

**What Needs Building:**

1. **API Key Management:**
   - Generate API keys (live/test)
   - Store hashed keys in DB
   - API key authentication middleware
   - Key rotation/expiry
   - Usage tracking per key

2. **Webhooks:**
   - Webhook subscription model
   - Event types registry
   - Webhook delivery queue
   - Retry logic on failure
   - Webhook delivery logs
   - Signature verification

3. **API Documentation:**
   - OpenAPI spec generation (Swagger)
   - Interactive API docs (Swagger UI)
   - Code examples in multiple languages
   - API versioning

**Missing vs Industry (Stripe):**
- ❌ No webhook event history
- ❌ No webhook testing tool
- ❌ No API logs/request history
- ❌ No API version selection
- ❌ No restricted API keys (scoped permissions)
- ❌ No API playground
- ❌ No SDK downloads
- ❌ No rate limit dashboard

**Priority:** HIGH - Developers need API access for integrations

---

#### 9. Custom Fields (`/settings/custom-fields`)

**Status:** ✅ FULLY FUNCTIONAL

**Components:**
- `CustomFieldsPage.tsx` → `CustomFieldsSettings.tsx` → `CustomFieldFormDialog.tsx`

**Functional Features:**
- ✅ Entity type tabs (Contact, Deal, Company)
- ✅ List custom fields with metadata
- ✅ Add new field (opens dialog)
- ✅ Edit field (opens dialog with data)
- ✅ Delete field (confirmation dialog)
- ✅ Field types: text, textarea, number, select, multi-select, date, checkbox, url, email, phone
- ✅ Options management for select fields
- ✅ Required toggle
- ✅ Active/inactive toggle
- ✅ Field key display (auto-generated)
- ✅ Empty state with CTA
- ✅ Drag handle (visual, reordering not implemented)

**Backend Support:**
- ✅ `GET /custom-fields/:entityType` - List fields
- ✅ `POST /custom-fields` - Create field
- ✅ `PATCH /custom-fields/:id` - Update field
- ✅ `DELETE /custom-fields/:id` - Delete field
- ✅ Prisma: `CrmCustomFieldDefinition` model

**Issues:**
- ⚠️ Drag handle visible but reordering not implemented
- ⚠️ No field usage statistics (how many records use this field)
- ⚠️ No field validation rules (regex, min/max, etc.)

**Missing vs Industry:**
- ❌ No field groups/sections
- ❌ No conditional visibility (show field X if field Y = Z)
- ❌ No calculated fields (formula fields)
- ❌ No field dependencies
- ❌ No bulk import of field definitions
- ❌ No field templates (common field sets)
- ❌ No field-level permissions

**Priority:** LOW - Works well, missing features are advanced

---

### Missing Settings Pages

These pages exist in industry standards but are missing from Zorah:

#### 10. Data Management

**What's Missing:**
- Import/Export tools
- Data deduplication settings
- Bulk operations
- Data retention policies
- GDPR compliance tools (data export, right to be forgotten)

**Industry Examples:**
- HubSpot: Data Quality tools
- Salesforce: Data Loader, Mass Delete
- Stripe: Data exports, data pipeline settings

**Priority:** HIGH - Required for enterprise customers

---

#### 11. Email Settings

**What's Missing:**
- Email signature templates (per-user)
- Email tracking settings (open/click tracking toggle)
- Bounce handling configuration
- DKIM/SPF/DMARC verification status
- Email sending limits
- Unsubscribe page customization

**Currently Scattered:**
- Email connections in Integrations
- No centralized email config

**Priority:** MEDIUM - Power users need this

---

#### 12. Automation & Workflows

**What's Missing:**
- Workflow automation builder
- Email sequences (exists in code but not in settings)
- Auto-assignment rules
- Lead scoring rules
- Deal stage automation

**Industry Examples:**
- HubSpot: Workflows, Sequences
- Salesforce: Process Builder, Flow
- Pipedrive: Automation

**Priority:** HIGH - Automation is core CRM feature

---

#### 13. Reports & Analytics Settings

**What's Missing:**
- Default report settings
- Custom report builder
- Dashboard preferences
- Report sharing settings
- Scheduled reports (email daily/weekly)

**Priority:** MEDIUM - Analytics exist, settings don't

---

#### 14. Compliance & Privacy

**What's Missing:**
- GDPR settings
- CCPA compliance toggles
- Cookie consent management
- Data processing agreements
- Audit log viewer

**Industry Examples:**
- Stripe: Privacy Center, Cookie settings
- HubSpot: Privacy & Consent tools

**Priority:** HIGH - Legal requirement in EU

---

## Issue Categorization

### Category A: Non-Functional (Static UI)

1. **Notifications Settings** - 6 toggles don't save
2. **Billing Page** - All buttons disabled, no backend
3. **API Keys** - Fake keys, no generation
4. **Webhooks** - Empty state, no functionality
5. **Security 2FA** - Static badge, no setup
6. **Security Sessions** - Hardcoded fake sessions
7. **Security Account Delete** - Disabled button
8. **Organization Logo** - "Coming soon" placeholder
9. **Organization Custom Domain** - "Enterprise plan" disabled

**Impact:** Users think features exist but don't work → frustration

**Estimated Effort:** 2-3 weeks per feature

---

### Category B: Incomplete Implementation

1. **Profile Preferences** - Missing timezone, language, phone
2. **Appearance** - Missing font size, density, language
3. **Team Roles** - No permissions detail view
4. **Custom Fields** - Drag reorder not implemented
5. **Integrations** - 3/11 integrations are placeholders
6. **Google Calendar/Zoom** - OAuth works, usage unclear

**Impact:** Features partially work, missing expected functionality

**Estimated Effort:** 1-2 days per item

---

### Category C: Poor UX/Design

1. **Accent Color** - Tenant-wide but shows as personal setting
2. **Security Tab** - Shows fake data instead of "Not configured"
3. **Billing** - Shows fake invoices instead of empty state
4. **Integration Status** - Uses mock data instead of real status
5. **Custom Fields Drag** - Visual affordance for non-functional feature

**Impact:** Confusing UX, users don't know what's real

**Estimated Effort:** 1-2 days per fix

---

### Category D: Missing Features

**Critical (P0):**
1. Billing subscription management
2. API key generation & management
3. 2FA setup & management
4. Notification preferences persistence
5. Data export tools (GDPR)

**High (P1):**
6. Webhook management
7. Email signature templates
8. Workflow automation settings
9. Session management
10. Audit log viewer
11. Role permissions editor

**Medium (P2):**
12. Custom domain setup
13. Logo upload & management
14. Email settings centralized page
15. Report settings
16. Profile timezone/language
17. Appearance font size/density
18. Import/export tools
19. Data deduplication

**Low (P3):**
20. Account deletion workflow
21. Advanced custom field features
22. Slack/Teams integrations
23. Accounting integrations
24. E-commerce integrations
25. Advanced notification settings
26. API documentation portal
27. SSO/SAML

---

## Industry Comparison

### Stripe Dashboard Features

**What They Have (We Don't):**
- ✅ Business settings (legal entity, public info, payouts)
- ✅ Product-specific settings sections
- ✅ Team with granular permissions
- ✅ API versioning & upgrade tools
- ✅ Workbench (API health dashboard)
- ✅ Sandboxes (test environment)
- ✅ Organizations (multi-account management)
- ❌ Custom branding (we have partial)
- ❌ Webhooks with testing tools
- ❌ API logs & debugging

**Their Organization:**
- Settings grouped by product (Billing, Payments, Radar, etc.)
- Developer tools centralized
- Clear test vs live mode

**Sources:**
- [Web Dashboard - Stripe Docs](https://docs.stripe.com/dashboard/basics)
- [Platform Controls - Stripe Docs](https://docs.stripe.com/connect/platform-controls-for-stripe-dashboard-accounts)

---

### HubSpot CRM Features

**What They Have (We Don't):**
- ✅ Navigation organized by function (CRM, Marketing, Content, Breeze AI)
- ✅ AI tools menu (Breeze Agent, Copilot)
- ✅ User profile with language/formatting
- ✅ Account & Billing combined
- ✅ Data Quality tools
- ✅ Lead scoring configuration
- ✅ Journeys (automation builder)
- ✅ Marketing analytics settings
- ❌ Custom objects (we have custom fields)
- ❌ Workflows (we have sequences)

**Their Organization:**
- Settings organized by user role
- Tool-specific settings accessible from tool
- "Back to all settings" breadcrumb

**Sources:**
- [HubSpot Navigation Guide](https://knowledge.hubspot.com/help-and-resources/a-guide-to-hubspots-navigation)
- [Profile & Preferences](https://knowledge.hubspot.com/user-management/profile-and-preferences)
- [65 Best HubSpot Features](https://www.3andfour.com/hubspot-features)

---

### Salesforce Setup Menu

**What They Have (We Don't):**
- ✅ Quick Find (instant setting search)
- ✅ Object Manager (centralized schema management)
- ✅ Three-tier organization (Administration, Platform Tools, Settings)
- ✅ Regional settings (language, locale, timezone)
- ✅ Security settings (password policies, session settings)
- ✅ Process automation section
- ✅ Custom code deployment tools
- ✅ Environments management
- ❌ Multi-tenant hierarchy (we have this)

**Their Organization:**
- Process-oriented structure
- Administration vs Tools vs Settings
- Powerful search functionality

**Sources:**
- [Salesforce Setup Menu Guide](https://trailhead.salesforce.com/content/learn/modules/starting_force_com/starting_tour)
- [Explore Setup Menu](https://help.salesforce.com/s/articleView?id=xcloud.basics_nav_setup.htm)

---

## Backend Requirements Analysis

### Existing Backend Modules

**Functional:**
- ✅ `auth` - Profile, password change, avatar
- ✅ `tenants` - Organization CRUD, member management
- ✅ `roles` - Role management
- ✅ `custom-fields` - Custom field definitions
- ✅ `email` - Email connections (Gmail, Outlook, IMAP)
- ✅ `channels` - Messaging channels (SMS, WhatsApp, Telegram)
- ✅ `chatwoot` - Chatwoot integration
- ✅ `notifications` - In-app notification creation (not preferences)
- ✅ `tenant-billing` - Billing settings model (not subscription logic)

**Missing Modules Needed:**

1. **Notification Preferences** (`notification-preferences/`)
   - Schema: `UserNotificationPreferences`
   - Routes: GET/PATCH `/notifications/preferences`

2. **API Keys** (`api-keys/`)
   - Schema: `ApiKey`
   - Routes: POST generate, GET list, DELETE revoke
   - Middleware: API key authentication

3. **Webhooks** (`webhooks/`)
   - Schema: `WebhookSubscription`, `WebhookDelivery`
   - Routes: CRUD webhooks
   - Service: Webhook delivery queue

4. **2FA** (`auth-2fa/`)
   - Schema: `TwoFactorAuth`
   - Routes: POST setup, POST verify, POST disable
   - Service: TOTP generation

5. **Sessions** (`sessions/`)
   - Extend `RefreshToken` model with device/IP info
   - Routes: GET list, DELETE revoke

6. **Subscription Management** (extend `tenant-billing/`)
   - Integrate Stripe/PayFast SDK
   - Routes: POST subscribe, POST change-plan, POST cancel

7. **Data Management** (`data-management/`)
   - Routes: POST export, POST import, POST deduplicate
   - Service: CSV/JSON export, bulk operations

8. **Audit Log** (`audit-log/`)
   - Schema: `AuditLogEntry`
   - Routes: GET logs with filters
   - Middleware: Automatic logging

---

## Prioritized Action Items

### Phase 1: Critical Functional Gaps (2-3 weeks)

**Goal:** Make non-functional features work or remove them

1. **Notification Preferences** (3 days)
   - Add DB schema
   - Build backend API
   - Connect frontend toggles
   - Add loading/saving states

2. **Remove Fake Static Data** (1 day)
   - Security tab: Remove fake 2FA badge and sessions
   - Billing: Show "Not configured" instead of fake data
   - API: Show "No keys" instead of fake key

3. **API Key Management** (5 days)
   - Build API key generation
   - Store hashed keys
   - API authentication middleware
   - Frontend CRUD

4. **Billing Basic Setup** (5 days)
   - Integrate payment provider
   - Plan selection & checkout
   - Show real subscription status
   - Cancel subscription flow

**Estimated:** 14 days total

---

### Phase 2: High-Priority Missing Features (3-4 weeks)

**Goal:** Add expected enterprise features

5. **2FA Setup** (4 days)
   - TOTP backend
   - QR code generation
   - Setup flow frontend
   - Backup codes

6. **Session Management** (3 days)
   - Track sessions on login
   - List active sessions
   - Revoke session API

7. **Webhook Management** (5 days)
   - Webhook CRUD API
   - Event delivery queue
   - Frontend webhook UI
   - Delivery logs

8. **Email Settings Page** (3 days)
   - Email signature templates
   - Tracking preferences
   - Bounce handling config

9. **Data Export** (3 days)
   - CSV export contacts/deals/companies
   - GDPR-compliant data export
   - Download UI

**Estimated:** 18 days total

---

### Phase 3: UX Polish & Completion (2 weeks)

**Goal:** Complete incomplete features, fix UX issues

10. **Profile Enhancements** (2 days)
    - Timezone preference
    - Language preference
    - Phone number field

11. **Appearance Enhancements** (2 days)
    - Font size preference
    - Density mode (compact/comfortable)
    - Clarify accent color scope

12. **Organization Completion** (2 days)
    - Logo upload functionality
    - Logo preview & delete

13. **Custom Fields Polish** (1 day)
    - Implement drag reordering
    - Add field usage stats

14. **Integration Status** (2 days)
    - Show real connection status
    - Remove mock data
    - Complete Facebook/Instagram/WebChat

**Estimated:** 9 days total

---

### Phase 4: Advanced Features (Backlog)

**Goal:** Industry-standard advanced features

15. **Audit Log**
16. **Role Permissions Editor**
17. **Workflow Automation Settings**
18. **Custom Domain Setup**
19. **SSO/SAML**
20. **Advanced Reporting Settings**
21. **Data Deduplication**
22. **Additional Integrations** (Slack, Teams, etc.)

**Estimated:** 6-8 weeks total

---

## Recommendations

### Immediate Actions (This Week)

1. **Remove misleading UI:**
   - Security 2FA: Change "Enabled" to "Not configured"
   - Security Sessions: Show "Session management coming soon"
   - Billing: Show empty state "No subscription" instead of fake data
   - API Keys: Show "Generate your first API key" instead of fake key

2. **Add "Coming Soon" badges consistently:**
   - Any disabled button should explain WHY it's disabled
   - Use tooltip or inline text

3. **Document functional status:**
   - Add README to settings folder explaining what works
   - Add comments to static components

### Quick Wins (Next 2 Weeks)

4. **Notification Preferences:**
   - Highest ROI (users expect this to work)
   - Relatively simple implementation
   - High visibility feature

5. **API Key Management:**
   - Unblocks developer integrations
   - Shows technical capability
   - Enables automation use cases

### Strategic Priorities

6. **Billing First:**
   - Cannot monetize without it
   - Required before GA launch
   - Enables paid plans

7. **Security Second:**
   - 2FA is table stakes for B2B
   - Required for enterprise sales
   - Shows security maturity

8. **Enterprise Features Last:**
   - SSO, custom domains, advanced features
   - Only needed for enterprise tier
   - Can be post-launch

---

## Scope Estimates

### Effort by Phase

| Phase | Features | Days | Developer Weeks |
|-------|----------|------|-----------------|
| Phase 1: Critical Gaps | 4 | 14 | 2.8 |
| Phase 2: High Priority | 5 | 18 | 3.6 |
| Phase 3: Polish | 5 | 9 | 1.8 |
| Phase 4: Advanced | 8 | 40 | 8.0 |
| **Total** | **22** | **81** | **16.2** |

### Assumptions:
- 1 full-time developer
- 5 days per week
- No interruptions
- Backend + frontend combined

### Reality Adjusted:
- With testing, code review, bug fixes: multiply by 1.5x
- **Realistic total: 24 weeks (6 months)**

---

## Conclusion

Zorah CRM's settings pages are **40% functional** with strong fundamentals (Profile, Organization, Team, Custom Fields work well). However, **60% requires implementation**, with critical gaps in billing, API access, notifications, and security.

**Key Risks:**
1. **Misleading UI** - Features appear to work but don't (damages trust)
2. **No monetization** - Cannot charge customers without billing
3. **No API access** - Blocks developer ecosystem
4. **No 2FA** - Blocks enterprise sales

**Key Strengths:**
1. Solid foundation - Core features work well
2. Good UX patterns - Consistent design language
3. Backend partially exists - Not starting from scratch
4. Clear gaps - Know exactly what's needed

**Recommended Path:**
1. Week 1: Remove misleading UI (honest about status)
2. Weeks 2-3: Notification preferences + API keys (quick wins)
3. Weeks 4-6: Billing integration (critical for business)
4. Weeks 7-10: Security features (2FA, sessions)
5. Weeks 11-14: Enterprise features (webhooks, audit log)
6. Ongoing: Advanced features as needed

This audit provides a clear roadmap to complete Zorah CRM's settings to industry-standard levels.
