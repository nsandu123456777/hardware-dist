# Phase 19: Settings Redesign

## Overview
Transform the Settings page from sidebar navigation to a modern Supabase/Stripe-style card grid with dedicated sub-pages and an integration marketplace.

## References
- **Research:** `.planning/phases/19-settings-redesign/SETTINGS-RESEARCH.md`
- **Functionality Audit:** `.planning/phases/19-settings-redesign/FUNCTIONALITY-AUDIT.md`

## Critical Constraint
**ZERO FUNCTIONALITY LOSS** - Every feature documented in FUNCTIONALITY-AUDIT.md must be preserved. All hooks, API calls, OAuth flows, and state management must work identically after redesign.

---

## Plans

### Plan 19-01: Foundation - Routing & Core Components
**Wave:** 1
**Files:** App.tsx, SettingsCard.tsx, SettingsBreadcrumb.tsx, SettingsLayout.tsx

Creates the routing foundation and reusable components for the new settings architecture.

### Plan 19-02: Settings Landing Page
**Wave:** 2
**Depends:** 19-01
**Files:** SettingsLanding.tsx

Card grid landing page with three groups: Personal Settings, Account Settings, Integrations & Automation.

### Plan 19-03: Personal Settings Pages (Profile, Notifications, Appearance)
**Wave:** 3
**Depends:** 19-02
**Files:** ProfilePage.tsx, NotificationsPage.tsx, AppearancePage.tsx

Migrate Profile, Notifications, and Appearance to dedicated pages with breadcrumbs. **Must preserve all ProfileSettings, NotificationSettings functionality.**

### Plan 19-04: Account Settings Pages (Organization, Team, Billing)
**Wave:** 4
**Depends:** 19-02
**Files:** OrganizationPage.tsx, TeamSecurityPage.tsx, BillingPage.tsx

Migrate Organization, Team+Security, and Billing to dedicated pages. **Must preserve all TenantSettings, TeamSettings functionality.**

### Plan 19-05: Integrations Marketplace
**Wave:** 5
**Depends:** 19-02
**Files:** IntegrationsMarketplace.tsx, IntegrationCard.tsx, integration types

Supabase-style integration browsing with categories, search, and filters. **Must preserve ALL integration functionality from EmailIntegrations, CalendarZoomIntegrations, ChannelsSettings.**

### Plan 19-06: API & Custom Fields Pages
**Wave:** 6
**Depends:** 19-02
**Files:** ApiWebhooksPage.tsx, CustomFieldsPage.tsx

Migrate API Keys, Webhooks, and Custom Fields to dedicated pages. **Must preserve CustomFieldsSettings functionality.**

### Plan 19-07: Cleanup & Polish
**Wave:** 7
**Depends:** 19-03, 19-04, 19-05, 19-06
**Files:** Delete old Settings.tsx, final polish

Remove old code, add transitions, verify all functionality against audit checklist.

---

## Success Criteria

1. All 90+ items in FUNCTIONALITY-AUDIT.md migration checklist pass
2. All OAuth flows work (Gmail, Outlook, Google Calendar, Zoom)
3. All CRUD operations work (Team, Email, Channels, Custom Fields)
4. TypeScript compiles without errors
5. No console errors in browser
6. Visual design matches Supabase/Stripe patterns
