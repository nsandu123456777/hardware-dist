# Phase 20: Settings Completion Roadmap

## Overview

Complete all settings pages from 40% functional to industry-standard quality. This phase transforms static UI into fully functional features with proper backend persistence, professional UX patterns, and comprehensive functionality.

## References

- **Settings Audit:** `.planning/phases/20-settings-completion/SETTINGS-AUDIT.md`
- **Phase 19 (Redesign):** `.planning/phases/19-settings-redesign/`
- **Industry Research:** Stripe Dashboard, HubSpot CRM, Salesforce Setup Menu

## Current State

| Category | Status | Issues |
|----------|--------|--------|
| Profile | ✅ Functional | Missing timezone, language |
| Organization | ✅ Functional | Missing logo upload |
| Team | ✅ Functional | - |
| Custom Fields | ✅ Functional | Drag reorder not working |
| Notifications | ❌ Static | Toggles don't save |
| Security | ❌ Static | Fake 2FA, fake sessions |
| Billing | ❌ Static | Fake data everywhere |
| API Keys | ❌ Static | Fake key display |
| Webhooks | ❌ Static | Empty placeholder |
| Appearance | ⚠️ Partial | Missing font size, density |

## Timeline Estimate

| Phase | Name | Duration | Wave |
|-------|------|----------|------|
| 20.1 | Honest States & Quick Fixes | 2 days | 1 |
| 20.2 | Notification Preferences | 3 days | 2 |
| 20.3 | API Key Management | 4 days | 2 |
| 20.4 | Security Features | 5 days | 3 |
| 20.5 | Billing & Subscriptions | 7 days | 3 |
| 20.6 | Webhooks System | 5 days | 4 |
| 20.7 | Profile & Appearance Enhancements | 3 days | 4 |
| 20.8 | Data Management | 4 days | 5 |
| 20.9 | UI Polish & Consistency | 3 days | 6 |

**Total: ~36 days (7-8 weeks)**

## Dependency Graph

```
Wave 1: 20.1 (Foundation - honest states)
           │
           ▼
Wave 2: 20.2 (Notifications) ─┬─ 20.3 (API Keys)
                              │
           ┌──────────────────┘
           ▼
Wave 3: 20.4 (Security) ──────┬─ 20.5 (Billing)
                              │
           ┌──────────────────┘
           ▼
Wave 4: 20.6 (Webhooks) ──────┬─ 20.7 (Profile/Appearance)
                              │
           ┌──────────────────┘
           ▼
Wave 5: 20.8 (Data Management)
           │
           ▼
Wave 6: 20.9 (UI Polish)
```

## Phase Summaries

### Phase 20.1: Honest States & Quick Fixes
**Priority: CRITICAL**

Remove misleading UI, add "Coming Soon" indicators, fix static data displays. Critical for user trust.

**Key Changes:**
- Security tab: "Not Configured" instead of fake "Enabled"
- Sessions: "Coming soon" instead of fake device list
- Billing: Empty states instead of fake invoices
- API Keys: "Generate your first key" instead of fake key
- Create reusable `ComingSoonBadge` and `EmptyState` components

### Phase 20.2: Notification Preferences
**Priority: HIGH**

Full implementation of notification settings with database persistence.

**Key Changes:**
- New `UserNotificationPreferences` Prisma model
- Backend API: GET/PATCH `/notification-preferences`
- Frontend: Controlled toggles with optimistic updates
- Per-channel (email, in-app) and per-category preferences

### Phase 20.3: API Key Management
**Priority: HIGH**

Secure API key generation, storage, and management.

**Key Changes:**
- New `ApiKey` Prisma model (hashed storage)
- Backend: Generate, list (masked), revoke, delete
- API key authentication middleware
- Frontend: Copy-once modal, key list with actions

### Phase 20.4: Security Features
**Priority: HIGH**

2FA, session management, login history.

**Key Changes:**
- TOTP-based 2FA with QR code setup
- Active sessions list with revoke
- Login history display
- Account deletion workflow

### Phase 20.5: Billing & Subscriptions
**Priority: CRITICAL (for monetization)**

Plan management and subscription handling.

**Key Changes:**
- Plan definitions with limits
- Usage tracking and enforcement
- Invoice display
- Payment integration preparation (Stripe/PayFast)

### Phase 20.6: Webhooks System
**Priority: MEDIUM**

Webhook management and delivery.

**Key Changes:**
- Webhook endpoint CRUD
- Event type registry
- Delivery queue with retries
- Delivery logs and testing

### Phase 20.7: Profile & Appearance Enhancements
**Priority: MEDIUM**

User preferences and accessibility.

**Key Changes:**
- Timezone and language preferences
- Font size and density modes
- Accessibility options (reduced motion, high contrast)

### Phase 20.8: Data Management
**Priority: HIGH (GDPR)**

Export, import, and compliance tools.

**Key Changes:**
- CSV/JSON export for all entities
- Basic CSV import
- GDPR data export
- Data retention settings

### Phase 20.9: UI Polish & Consistency
**Priority: LOW**

Visual refinement across all settings.

**Key Changes:**
- Consistent card styles
- Improved form layouts
- Better status indicators
- Professional empty states

## Success Criteria

1. **All toggles/inputs persist** - No static UI, all user interactions save to database
2. **Professional empty states** - No fake data, clear "Coming Soon" or "Get Started" states
3. **Industry-standard features** - Match Stripe/HubSpot feature parity for core settings
4. **TypeScript strict** - No any types, full type safety
5. **Loading states** - All async operations show appropriate feedback
6. **Error handling** - User-friendly error messages with recovery options
7. **Accessibility** - WCAG 2.2 compliance for all new components

## Industry Comparison Targets

### From Stripe
- Clean API key management with copy-once pattern
- Webhook delivery logs with retry status
- Clear test vs live mode distinction

### From HubSpot
- Organized notification preferences by category
- Per-channel notification controls
- Data quality tools

### From Salesforce
- Comprehensive setup menu organization
- Quick Find search for settings
- Audit trail for changes

## Risk Mitigation

1. **Billing Integration Complexity**
   - Start with plan display and usage tracking
   - Add payment processing incrementally
   - Use Stripe's hosted checkout initially

2. **2FA Implementation**
   - Use battle-tested `otplib` library
   - Provide backup codes for recovery
   - Allow disabling with verification

3. **Data Export Performance**
   - Use background jobs for large exports
   - Stream data rather than loading all in memory
   - Provide progress feedback

## Next Steps

1. Execute Phase 20.1 to establish honest UI state
2. Execute Phase 20.2 and 20.3 in parallel (high ROI)
3. Prioritize Phase 20.5 (Billing) before launch
4. Security features (20.4) before enterprise sales
