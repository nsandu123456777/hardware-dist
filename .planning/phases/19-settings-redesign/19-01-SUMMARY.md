---
phase: 19-settings-redesign
plan: 01
subsystem: settings-ui
tags: [settings, routing, components, foundation]
completed: 2026-01-20
duration: 5 min

dependencies:
  requires: []
  provides:
    - settings-routing-foundation
    - settings-card-component
    - settings-breadcrumb-component
    - settings-page-wrapper-component
  affects:
    - 19-02-settings-landing-page
    - 19-03-profile-page-migration
    - all-subsequent-settings-migrations

tech-stack:
  added: []
  patterns:
    - hub-and-spoke-settings-navigation
    - placeholder-components-during-migration
    - consistent-settings-page-layout

key-files:
  created:
    - frontend/src/components/settings/SettingsCard.tsx
    - frontend/src/components/settings/SettingsBreadcrumb.tsx
    - frontend/src/components/settings/SettingsPageWrapper.tsx
  modified:
    - frontend/src/components/settings/index.ts
    - frontend/src/App.tsx

decisions:
  - id: settings-hub-spoke-pattern
    decision: Use hub-and-spoke pattern with /settings landing page and /settings/* sub-pages
    rationale: Matches Stripe/Supabase patterns, better scalability than single-page tabs
    alternatives: Single-page with tabs (current), Nested sidebar navigation

  - id: placeholder-during-migration
    decision: Add all routes with placeholders upfront, migrate content incrementally
    rationale: Routes exist early, no 404s, clear "coming soon" message to users
    alternatives: Add routes only when pages ready (risk of 404s during development)

  - id: route-ordering
    decision: Sub-routes defined before main /settings route in App.tsx
    rationale: React Router matches first route that fits - specific routes must come first
    alternatives: Use index route (more complex, less explicit)

  - id: breadcrumb-always-starts-settings
    decision: Breadcrumb component always starts with "Settings" link
    rationale: Consistent navigation pattern, users always know how to get back
    alternatives: Pass entire breadcrumb array (more flexible but less consistent)

metrics:
  tasks-completed: 5
  components-created: 3
  routes-added: 9
  typescript-errors: 0
---

# Phase 19 Plan 01: Settings Redesign Foundation

**One-liner:** Routing infrastructure and reusable UI components for hub-and-spoke settings architecture

## What Was Built

Created the foundational routing and component infrastructure for the Settings redesign (Phase 19). Established a hub-and-spoke pattern with a central /settings landing page and 9 sub-pages for specific settings categories.

### Components Created

**1. SettingsCard** (`frontend/src/components/settings/SettingsCard.tsx`)
- Clickable card for settings landing page grid
- Props: `to`, `icon`, `title`, `description`, `badge`, `badgeVariant`, `disabled`, `disabledReason`
- Visual design: Icon in colored circle, primary-colored title link, description text
- Hover states and disabled styling
- Badge support for showing connection counts or status

**2. SettingsBreadcrumb** (`frontend/src/components/settings/SettingsBreadcrumb.tsx`)
- Breadcrumb navigation for settings sub-pages
- Always starts with "Settings" link to /settings
- Supports multi-level navigation (e.g., Settings > Integrations > Email)
- Last item displayed as current page (no link)
- ChevronRight separators between items

**3. SettingsPageWrapper** (`frontend/src/components/settings/SettingsPageWrapper.tsx`)
- Wrapper providing consistent layout for all settings sub-pages
- Includes: breadcrumb navigation, page title/description, optional action buttons
- Configurable max-width: `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `4xl`, or `none` (full-width)
- Uses PageContainer for consistent app-wide padding

### Routing Structure

Added 9 new sub-routes to App.tsx (before existing /settings route):
- `/settings/profile` - Personal profile and password
- `/settings/notifications` - Notification preferences
- `/settings/appearance` - Theme and accent color
- `/settings/organization` - Tenant/workspace settings
- `/settings/team` - Team members and roles
- `/settings/billing` - Subscription and billing (static for now)
- `/settings/integrations` - Email, Calendar, Zoom, Channels
- `/settings/api` - API keys and developer settings (static for now)
- `/settings/custom-fields` - Custom field definitions

**Placeholder Component:**
Created `SettingsPlaceholder` component that displays:
- Page title (capitalized from route param)
- "This page is being migrated. Coming soon!" message
- Link back to /settings

All routes render placeholders during migration. Subsequent plans will replace placeholders with real content.

### Exports

Updated `frontend/src/components/settings/index.ts`:
- Added exports for SettingsCard, SettingsBreadcrumb, SettingsPageWrapper
- Exported all TypeScript type definitions (SettingsCardProps, SettingsBreadcrumbProps, BreadcrumbItem, SettingsPageWrapperProps)
- Preserved all existing exports (no breaking changes)

## Technical Implementation

**Route Ordering (Critical):**
React Router matches routes in definition order. Sub-routes (`/settings/profile`) must be defined BEFORE the catch-all `/settings` route, otherwise the catch-all matches first.

**Component Design Patterns:**
- **SettingsCard**: Uses `cn()` utility for conditional styling, Link component for navigation, Badge for status indicators
- **SettingsBreadcrumb**: Maps over items array, conditionally renders Link vs span for last item
- **SettingsPageWrapper**: Composes PageContainer + SettingsBreadcrumb + flexible content area, max-width classes for form pages vs full-width for lists

**TypeScript:**
- All components fully typed with exported interfaces
- Props documented with JSDoc comments for IntelliSense
- No TypeScript errors after implementation

## Verification

All success criteria met:
- ✅ TypeScript compiles without errors (`tsc --noEmit` passes)
- ✅ SettingsCard component exists and exports correctly
- ✅ SettingsBreadcrumb component exists and exports correctly
- ✅ SettingsPageWrapper component exists and exports correctly
- ✅ All three components exported from settings index
- ✅ 9 new routes added to App.tsx
- ✅ Routes ordered correctly (sub-routes before main route)
- ✅ Placeholder component created for migration state

## Decisions Made

1. **Hub-and-Spoke Pattern**: Chose landing page grid with sub-pages over single-page tabs. Better aligns with modern patterns (Stripe, Supabase) and scales better with large settings sections.

2. **Placeholder Approach**: Added all routes with placeholders upfront rather than incrementally. Prevents 404 errors during development and gives users clear "coming soon" messages.

3. **Route Ordering**: Defined specific sub-routes before main /settings route. React Router's first-match behavior requires this ordering.

4. **Breadcrumb Design**: Breadcrumb always starts with "Settings" link. Provides consistent navigation and clear "back" action.

5. **No Nested Suspense**: Placeholder uses inline Suspense per route. Avoids nested Suspense boundaries since routes are inside Layout's Outlet Suspense.

## Deviations from Plan

None - plan executed exactly as written.

## Next Phase Readiness

**Ready for Phase 19-02:** Settings Landing Page
- All routing infrastructure in place
- SettingsCard component ready for landing page grid
- Existing Settings.tsx can be replaced with new landing page

**Blockers:** None

**Dependencies:**
- All components use existing shadcn/ui primitives (Badge, PageContainer)
- React Router patterns already established in App.tsx
- No new packages required

## Testing Notes

**Manual Testing Required (19-02):**
- Navigate to /settings (current page still renders)
- Navigate to /settings/profile (placeholder renders)
- Click "Back to Settings" link (returns to /settings)
- Verify all 9 sub-routes render placeholders

**Future Testing (subsequent plans):**
- Each sub-page migration should verify breadcrumb navigation
- Test SettingsCard interactions (hover states, disabled states, badges)
- Test SettingsPageWrapper with different maxWidth values

## Performance Impact

**Bundle Size:**
- +3 small components (~5KB total)
- No new dependencies
- PageLoader already code-split

**Route Performance:**
- Sub-routes use same Suspense/lazy loading as existing routes
- No performance degradation expected

## Migration Path

This plan establishes the foundation. Subsequent plans will:

1. **19-02**: Replace Settings.tsx with new landing page using SettingsCard grid
2. **19-03**: Migrate Profile section to /settings/profile using SettingsPageWrapper
3. **19-04**: Migrate Notifications section to /settings/notifications
4. **19-05**: Migrate Appearance section to /settings/appearance
5. **19-06**: Migrate Organization section to /settings/organization
6. **19-07**: Migrate Team section to /settings/team
7. **19-08**: Migrate Integrations to /settings/integrations with sub-sections
8. **19-09**: Migrate Custom Fields to /settings/custom-fields
9. **19-10**: Migrate static sections (Billing, API, Security)

Each migration will:
- Replace placeholder with real component
- Preserve 100% of existing functionality
- Use SettingsPageWrapper for consistent layout
- Update FUNCTIONALITY-AUDIT.md checklist

## Commits

| Hash | Message |
|------|---------|
| 40c65e87 | feat(19-01): create SettingsCard component |
| b68958a7 | feat(19-01): create SettingsBreadcrumb component |
| 9e4cb2ae | feat(19-01): create SettingsPageWrapper component |
| 74bea20d | feat(19-01): export new settings architecture components |
| b301b312 | feat(19-01): add settings sub-routes to App.tsx |

---

**Status:** Complete ✅
**Zero Functionality Loss:** N/A (no existing functionality changed)
**Foundation Ready:** Yes - Plan 19-02 can proceed
