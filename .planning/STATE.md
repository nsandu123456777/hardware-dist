# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-01-16)

**Core value:** Unified communications that connect to your CRM data
**Current focus:** Phase 17 Complete — Ready for next milestone

## Current Position

Phase: Automotive 03 of 6 (Trade-In Processing)
Plan: 03-06 of 03-06 (Complete - Trade-In Pages)
Status: Automotive Phase 03 COMPLETE ✅ - Full trade-in management UI with list, detail, appraisal form, status workflow
Last activity: 2026-01-22 — Completed Automotive 03-06-PLAN.md (Trade-In List and Detail Pages)

Progress: █████████████ 181% (22 phases active, 160 of ~93 total plans)

### Automotive Phase 01 Execution (Complete ✅)
- **Plan 01-01**: Feature Flag Middleware and Tenant Setup - Feature flags, middleware, routes foundation, 17 tests ✅
- **Plan 01-02**: Branch Entity and API - Branch CRUD with location/business fields, permissions, 26 tests ✅
- **Plan 01-03**: BranchStaff and Staff Assignment - Many-to-many junction table, bulk operations, primary branch enforcement, 19 tests ✅
- **Plan 01-04**: Frontend Branch Management Pages - React UI with selector, CRUD pages, staff management, context + hooks, 3 tests ✅
- **Plan 01-05**: Tenant Provisioning - Atomic provisioning with branch, staff, pipeline creation, module flags, 13 tests ✅

### Automotive Phase 02.3 Execution (Complete ✅)
- **Plan 02.3-01**: Fix API Response Pattern Inconsistencies - Backend paginated() helper and frontend meta→pagination transformation, 3min ✅
- **Plan 02.3-02**: Update Standards and Prevention Guidelines - API_PATTERNS.md guide, controller/hook templates, Phase 3-7 enforcement, 2min ✅

### Automotive Phase 03 Execution (Complete ✅)
- **Plan 03-01**: Trade-In Entity and Migrations - Complete TradeIn schema with 7-state workflow, condition assessment, valuation tracking, 5min ✅
- **Plan 03-02**: Trade-In API Endpoints - CRUD API with paginated list, status transitions, contact management using vehicle patterns, 5min ✅
- **Plan 03-03**: Approval Workflow and Notifications - Threshold-based approval routing, manager notifications, 6 trade-in event types, 6min ✅
- **Plan 03-05**: Trade-In Media Capture - Signed URL upload pattern with category field (exterior/interior/damage/documents), 4-step frontend flow, 5min ✅
- **Plan 03-06**: Trade-In List and Detail Pages - Complete UI with list filters, detail tabs, appraisal form, status-based workflow, 7min ✅

### Phase 19 Execution (Extended)
**Original wave (Complete ✅):**
- **Plan 19-01**: Settings Redesign Foundation - routing + SettingsCard/Breadcrumb/PageWrapper components ✅
- **Plan 19-02**: Settings Landing Page - Stripe-style grouped card grid ✅
- **Plan 19-03**: Personal Settings Pages - Profile, Notifications, Appearance with breadcrumbs ✅
- **Plan 19-04**: Account Settings Pages - Organization, Team & Security (tabbed), Billing ✅
- **Plan 19-05**: Integrations Marketplace - Email, Calendar, Zoom, Channels pages ✅
- **Plan 19-06**: API & Custom Fields - Webhooks and Custom Fields management ✅
- **Plan 19-07**: Settings Cleanup - archived legacy Settings.tsx, verified build ✅

**Integrations Detail Pages wave (Complete ✅):**
- **Plan 19.1**: Integration Registry & Marketplace Cards - registry with logos, IntegrationCard component (executed, SUMMARY missing)
- **Plan 19.2**: Integration Detail Components - IntegrationDetailLayout, ConnectionCard, SharedCheckbox, 11 placeholder pages ✅
- **Plan 19.3**: Email Integration Detail Pages - Gmail, Outlook, IMAP with OAuth flows and inline forms ✅
- **Plan 19.4**: Calendar & Video Integration Detail Pages - Google Calendar OAuth with inline settings, Zoom OAuth ✅
- **Plan 19.5**: Channels Integration Detail Pages - SMS, WhatsApp, Telegram, Web Chat, Facebook, Instagram with inline forms ✅
- **Plan 19.6**: Legacy Settings File Cleanup - removed 4 legacy files (~1,926 lines), preserved CalendarZoomIntegrations ✅

### Phase 3A Execution (Complete ✅)
- **Plan 3A-01**: Database & Backend Foundation - Multi-provider payment gateway with PayFast, webhook processing, signature verification ✅
- **Plan 3A-02**: Settings API & Frontend Integration - PayFast in integrations marketplace, detail page with masked credentials, test endpoint ✅
- **Plan 3A-03**: Public Invoice Pay Now Button - Payment availability API, payment initiation endpoint, Pay Now button, success/cancel pages ✅
- **Plan 3A-04**: Webhook Processing & Testing - Complete status handling, idempotency protection, IP whitelisting, 27 integration tests ✅

### Phase 21 Execution (Complete ✅)
- **Plan 21.1**: Invoice Component Refactoring - Split InvoiceBuilder (783→410 lines) and InvoiceDetail (858→304 lines) into 12 focused components ✅
- **Plan 21.2**: Production-Grade Invoice Delivery - PDF generation (TAX INVOICE header), email delivery with customization, public viewing, overdue detection ✅
- **Plan 21.5**: Invoice UI/UX Alignment - Send dialog with dynamic fields/preview, edit/duplicate flows, recently visited tracking, company navigation ✅
- **Plan 21.6**: Invoice Status Workflow Fix - Added pending status, finalize() transitions to pending, auto-finalize on send ✅

### Phase 20 Execution (Complete ✅)
- **Plan 20.10**: Settings Remediation - Connected API Keys, Webhooks, User Preferences, Data Management to backend ✅
- **Plan 20.11**: Settings Functional Fixes - Fixed TypeScript errors, added error handling, session creation, export UI, 2FA QR codes ✅
- **Plan 20.12**: Backend TypeScript Error Fixes - Fixed all 58+ errors across 13 files, achieving zero compilation errors ✅
- **Plan 20.13**: Settings Database Tables - Created 6 missing tables (user_notification_preferences, two_factor_auth, sessions, login_history, api_keys, user_preferences), fixed Chatwoot migration, all Settings endpoints now return 200 ✅
- **Plan 20.15**: Production-Grade Data Export - GCS storage, streaming for 100K+ records, progress tracking, rate limiting, auto-cleanup ✅
- **Plan 20.16**: Supabase Storage Migration - Replaced GCS with Supabase Storage, unified infrastructure, health check endpoint, removed 33 dependencies ✅
- **Plan 20.17**: Storage Migration Bug Fixes - Fixed inbox attachment 503 and avatar upload 400 errors, two-step upload flow, renamed downloadFromGCS ✅
- **Plan 20.18**: Disable Non-Functional Profile Settings - Disabled 8 settings with "Coming Soon" labels, kept theme functional, honest UX ✅
- **Plan 20.19**: Production-Grade Notification System - Centralized dispatcher with preference enforcement, real-time WebSocket delivery, 24 notification types ✅
- **Plan 20.20**: Production-Grade File Upload Validation - MIME normalization, dangerous extension blocking, context-aware validation ✅
- **Plan 20.22**: Inbox Attachment Signed URL Generation - Batch signed URL generation for outbound attachments, preserves external URLs for inbound ✅
- **Plan 20.24**: Production-Grade Email Notification System - Queue-based email delivery for 35+ notification types, template registry, scheduled reminders ✅

### Phase 18 Execution (Complete ✅)
- **Plan 18-01**: Scheduler Critical Fixes - compact booking link, full-viewport calendar, distinct tab icons ✅
- **Plan 18-02**: Settings Reorganization - split into Defaults and Booking Page tabs ✅

### Phase 17 Execution (Complete ✅)
- **Plan 17-01**: Core Component Spacing Refinement (Wave 1) ✅
- **Plan 17-02**: Dashboard Spacing Refinement (Wave 2) ✅
- **Plan 17-03**: Stats Cards (padding, icon sizing) (Wave 3) ✅
- **Plan 17-03.1**: Stats Cards Restructuring - icon-left layout (Wave 3.1) ✅
- **Plan 17-04**: Custom Components - MeetingTypeCard, ProductCard (Wave 4) ✅
- **Plan 17-05**: Public Pages & Auth (Wave 5) ✅
- **Plan 17-06**: Table Standardization - Companies, Deals, Bookings, Products (Wave 6) ✅

### Phase 16 Execution (Complete ✅)
- **Plan 16-01**: ContactGroupDetail Table Alignment + Column Visibility + ContactDetail Fix (Wave 1) ✅

### Phase 15 Execution (Complete ✅)
- **Plan 15-01**: Schema Migration + ContactFinancialService (Wave 1) ✅
- **Plan 15-02**: InvoiceService + DealService Integration (Wave 2) ✅
- **Plan 15-03**: QuoteService + SequenceService + BookingService Integration (Wave 3) ✅
- **Plan 15-04**: Frontend Types + Contact Table Columns (Wave 4) ✅
- **Plan 15-05**: Sorting, Filtering, Backfill, Admin Tools (Wave 5) ✅

### Phase 11.4 Execution (Complete ✅)
- **Plan 11.4-01**: OpenTelemetry SDK + Prometheus Metrics (Wave 1) ✅
- **Plan 11.4-02**: Pino + OpenTelemetry Trace Correlation (Wave 2) ✅
- **Plan 11.4-03**: Health Check Endpoints Enhancement (Wave 3) ✅
- **Plan 11.4-04**: Cloud Monitoring Dashboards & SLO-Based Alerting (Wave 4) ✅

### Phase 11.3 Execution (Complete ✅)
- **Plan 11.3-01**: Compression & Security Headers (Wave 1) ✅
- **Plan 11.3-02**: API Versioning (Wave 2) ✅
- **Plan 11.3-03**: OpenAPI Documentation (Wave 3) ✅
- **Plan 11.3-04**: Pagination Standardization (Wave 4) ✅

### Phase 11.2 Execution (Complete ✅)
- **Plan 11.2-01**: Frontend Testing Infrastructure ✅
- **Plan 11.2-02**: Authentication Flow Tests ✅
- **Plan 11.2-03**: Payment & Invoice Tests ✅
- **Plan 11.2-04**: WebSocket Tests & CI Integration ✅

### Phase 11 Execution (Complete ✅)
- **Plan 11-01**: Error Tracking & Global Handlers ✅
- **Plan 11-05**: Docker Configuration ✅
- **Plan 11-02**: Redis Rate Limiting ✅
- **Plan 11-04**: SQL Injection Fix ✅
- **Plan 11-06**: Request Correlation IDs ✅
- **Plan 11-03**: WebSocket Redis Adapter ✅

### Phase 9 Execution Waves (Complete ✅)
- **Wave 1**: 09-01 (Database Migration - soft delete fields) ✅
- **Wave 2** (parallel): 09-02 (Backend Inbox Delete APIs) ✅, 09-03 (Backend Team Channel Edit API) ✅
- **Wave 3**: 09-04 (Frontend Hooks & Optimistic Updates) ✅
- **Wave 4** (parallel): 09-05 (Frontend Inbox Delete UI) ✅, 09-06 (Frontend Team Channel Edit/Delete UI) ✅
- **Wave 5**: 09-07 (Frontend Task Linking) ✅
- **Wave 6**: 09-08 (Animations & Polish) ✅
- **Wave 7**: 09-09 (Tests) ✅

### Phase 9.1 Inbox Enhancements (Complete ✅)
- **Pending Status**: Added 'pending' to ConversationStatus enum for tracking inquiries awaiting first response ✅
- **Scheduled Messages**: Full scheduled message system with ScheduledMessage model, CRUD API, Cloud Tasks job integration ✅
- **Schedule Send UI**: ScheduleSendButton with quick options (1h, 2h, Tomorrow 9AM, Tomorrow 2PM, Monday 9AM) + custom datetime picker ✅
- **Emoji Picker Removal**: Removed problematic emoji-mart packages that caused dynamic import crashes ✅

### Phase 8.1 Execution Waves (Complete ✅)
- **Wave 1**: 08.1-01 (Add Members Dialog) ✅
- **Wave 2**: 08.1-02 (Enhanced Message Composer) ✅
- **Wave 3**: 08.1-03 (Unread Message Tracking) ✅

### Phase 8 Execution Waves (Complete ✅)
*Note: Team Channels feature was implemented before plans were created. Plans document the implementation.*
- **Wave 1**: 08-01 (Schema & Migration) ✅
- **Wave 2**: 08-02 (Backend Service) ✅
- **Wave 3**: 08-03 (API Routes & WebSocket) ✅
- **Wave 4**: 08-04 (Frontend API Hooks) ✅
- **Wave 5**: 08-05 (Channel List & Sidebar) ✅
- **Wave 6**: 08-06 (Channel Detail & Messaging) ✅
- **Wave 7**: 08-07 (Channel Info Panel & Settings) ✅
- **Wave 8**: 08-08 (Notifications & @channel) ✅
- **Wave 9**: 08-09 (Tests) ✅

### Phase 7 Execution Waves (Complete ✅)
- **Wave 1**: 07-01 (Schema: userId on EmailConnection) ✅
- **Wave 2**: 07-02 (API: Connection filtering + available channels) ✅
- **Wave 3** (parallel): 07-03 (Settings UI) ✅, 07-04 (Composer From dropdown) ✅
- **Wave 4**: 07-05 (Tests) ✅

### Phase 6 Execution Waves (Complete ✅)
- **Wave 1** (parallel): 06-01 (Schema: normalized fields), 06-02 (Normalization service) ✅
- **Wave 2** (parallel): 06-03 (Normalization integration), 06-04 (Auto-link integration), 06-05 (Manual linking API) ✅
- **Wave 3** (parallel): 06-06 (Cross-channel indicator), 06-07 (Manual link/unlink UI), 06-08 (Conflict resolution UI) ✅
- **Wave 4**: 06-09 (Cross-channel intelligence tests) ✅

### Phase 5.2 Execution Waves (Complete ✅)
- **Wave 1** (parallel): 05.2-01 (Schema extension), 05.2-02 (Timeline API), 05.2-03 (Conversations API) ✅
- **Wave 2** (parallel): 05.2-04 (Compact header), 05.2-05 (Activity timeline component), 05.2-06 (Previous conversations component) ✅
- **Wave 3** (after wave 2): 05.2-07 (ContactPanel integration + cleanup) ✅
- **Wave 3.1** (hotfix): Smart folder internal chat display fix + Activity scroll fix ✅
- **Wave 4** (after wave 3.1): 05.2-08 (Tests) ✅

### Phase 5.1 Execution Waves (Complete)
- **Wave 1** (parallel): 05.1-01 (Query fix), 05.1-02 (Template config selectors)
- **Wave 2** (after wave 1): 05.1-03 (Custom filter builder replacement)

### Phase 4 Execution Waves
- **Wave 1** (parallel): 04-01 (Backend folders), 04-02 (Backend tags)
- **Wave 2** (after wave 1): 04-03 (Frontend UI with shared popover)
- **Wave 3** (after wave 2): 04-04 (Filtering integration)
- **Wave 4** (after wave 3): 04-05 (Tests)

### Phase 3 Execution Waves
- **Wave 1**: 03-01 (Backend: isPrivate field + block external send)
- **Wave 2** (parallel): 03-02 (Backend: @mention notifications), 03-03 (Frontend: mention UI)
- **Wave 3**: 03-04 (Tests)

### Phase 2 Execution Waves
- **Wave 1** (sequential): 02-01 (Backend: Notification type + assignment logic)
- **Wave 2** (after wave 1): 02-02 (Frontend: Assignment UI), 02-03 (Deep linking verification)
- **Wave 3** (after wave 2): 02-04 (Tests)

### Phase 1 Execution Waves (Complete)
- **Wave 1** (parallel): 01-01 (Infrastructure), 01-02 (Factories)
- **Wave 2** (parallel, after wave 1): 01-03 (Unit Tests), 01-04 (Isolation Tests), 01-05 (WebSocket Tests)
- **Wave 3** (after wave 2): 01-06 (CI/CD Pipeline)

## Performance Metrics

**Velocity:**
- Total plans completed: 159
- Average duration: 4.4 min
- Total execution time: ~699 min

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-foundation-testing | 6 | 31.7 min | 5.3 min |
| 02-core-assignment | 4 | 15.0 min | 3.8 min |
| 03-private-notes-mentions | 4 | 16.9 min | 4.2 min |
| 04-conversation-organization | 5 | 30.0 min | 6.0 min |
| 05-smart-organization-status | 6 | 54.0 min | 9.0 min |
| 05.1-smart-folder-fixes | 3 | 40.4 min | 13.5 min |
| 05.2-contact-panel-redesign | 8 | 54.8 min | 6.9 min |
| 06-cross-channel-intelligence | 9 | 25.0 min | 2.8 min |
| 07-email-sender-control | 5 | 19.0 min | 3.8 min |
| 08-team-channels | 9 | ~20 min | ~2.2 min |
| 08.1-team-channels-enhancements | 3 | 16.5 min | 5.5 min |
| 09-message-management | 9 | 34.5 min | 3.8 min |
| 11-critical-infrastructure | 6/6 | 21.5 min | 3.6 min |
| 11.2-testing-quality | 4/4 | 25.5 min | 6.4 min |
| 11.3-production-hardening | 4/4 | 27.5 min | 6.9 min |
| 11.4-observability | 4/4 | 18.0 min | 4.5 min |
| 15-contact-financial-metrics | 5/5 | ~25 min | ~5.0 min |
| 16-contact-group-table-alignment | 1/1 | 9.8 min | 9.8 min |
| 17-ui-refinement | 7/7 | 12.0 min | 1.7 min |
| 18-scheduler-redesign | 2/2 | 9.0 min | 4.5 min |
| 19-settings-redesign | 11/11+ | 32.9 min | 3.0 min |
| 20-settings-completion | 13/13+ | 66.0 min | 5.1 min |
| 21-invoice-improvements | 4/4+ | 50.0 min | 12.5 min |
| 3A-payfast-integration | 4/4 | 34 min | 8.5 min |

**Recent Trend:**
- Phases 1-20 all complete ✅
- Phase 10 (Polish & Bug Fixes) skipped - addressed P0 critical infrastructure first
- Phase 11 (Critical Infrastructure) complete ✅ - all 6 plans done
- Phase 8 (Team Channels) was implemented before formal planning - plans document existing work
- Phase 15 (Contact Financial Metrics) complete ✅ - all 5 plans done
- Phase 16 (Contact Group Table Alignment) complete ✅ - 1 plan done
- Phase 21 (Invoice Improvements) complete ✅ - all 4 plans done
- Phase 3A (PayFast Integration) complete ✅ - all 4 waves done (production-ready)

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- **03-01:** TradeIn follows Vehicle model field structure (vin, make, model, variant, year, specs) for consistency
- **03-01:** ConditionRating enum (EXCELLENT/GOOD/FAIR/POOR) for standardized condition assessment
- **03-01:** TradeInStatus workflow: PENDING → APPRAISED → PENDING_APPROVAL → APPROVED → COMPLETED
- **03-01:** TradeInMediaItem includes category field (exterior/interior/damage/documents) for photo organization
- **03-01:** DealTradeIn junction supports multiple trade-ins per deal with isPrimary flag
- **03-01:** Vehicle.sourceTradeIn relation uses convertedVehicleId as unique foreign key for 1:1 conversion tracking
- **03-02:** Trade-In list endpoint uses paginated() helper (API_PATTERNS.md requirement), not success()
- **03-02:** Trade-In service returns { items, pagination } structure for frontend meta → pagination transformation
- **03-02:** ensureOnePrimary helper ensures exactly one primary contact (copied from deal.service.ts)
- **03-02:** Status transition validation with valid transitions map prevents invalid state changes
- **03-02:** emptyToNull preprocessor for optional enum fields handles empty string inputs from forms
- **03-03:** Manual migration with idempotent SQL for shadow DB compatibility (following 20.13 pattern)
- **03-03:** Default approval threshold: R50,000 (configurable via Tenant.settings.automotive.tradeInApprovalThreshold)
- **03-03:** Manager identification: BranchStaff.branchRole='MANAGER' OR TenantUser.role in ['Admin', 'Sales Manager']
- **03-03:** Auto-approve trade-ins below threshold without creating approval record
- **03-03:** Notification preferences: trade_in_approval_requested → tradeInApprovals, others → tradeInUpdates
- **03-03:** ApprovalStatus enum separate from TradeInStatus for different state machines
- **03-05:** Trade-in media uses signed URL pattern (NOT multipart form uploads) following vehicle-media.service.ts exactly
- **03-05:** 4-step upload flow: get URL → upload to storage → get dimensions → confirm for reliability
- **03-05:** TradeInMediaCategory enum (exterior/interior/damage/documents) for photo organization
- **03-05:** Frontend useTradeInMedia hook follows useVehicleMedia structure with category support
- **03-06:** TradeIn frontend types extended with contacts array, condition fields (exterior/interior/mechanical/overall), valuation fields
- **03-06:** TradeInStatusBadge shows valid transitions only via VALID_TRANSITIONS map (prevents invalid state changes)
- **03-06:** Appraisal form uses Zod refinement to require damageDescription when hasDamage is true
- **03-06:** Detail page shows conditional action buttons based on status (PENDING_APPROVAL → Approve/Reject, APPROVED → Convert)
- **03-06:** List page uses URL-based filter state with searchParams for deep linking (branch, status, search filters)
- **03-06:** Trade-ins added to CRM nav group alongside Branches and Vehicles with AutomotiveRouteGuard protection
- **02.3-01:** Backend automotive list endpoints use paginated(reply, result.items, result.pagination) helper
- **02.3-01:** Frontend automotive hooks transform backend meta field to pagination field
- **02.3-01:** useContacts pattern is canonical reference for paginated list endpoints
- **02.3-02:** API_PATTERNS.md guide documents list endpoint patterns for all developers
- **02.3-02:** Template files (controller-list.ts, hook-list.ts) provide copy-paste reference implementations
- **02.3-02:** Phase 3-7 in ROADMAP explicitly require following API_PATTERNS.md for all list endpoints
- **02.3-02:** Code review checklist ensures PR reviews verify correct paginated() usage
- **15-01:** Hybrid approach: denormalized cache fields on Contact + async update hooks
- **15-01:** 6 financial metrics: totalRevenue, outstandingBalance, quoteValuePending, paidBookingsTotal, dealPipelineValue, activeSequencesCount
- **15-01:** Use Decimal(15,2) for monetary fields for precision
- **15-01:** financialMetricsUpdatedAt tracks when cache was last refreshed
- **15-02:** queueUpdate() uses 1-second debounce for rapid changes (batch invoice line items)
- **15-02:** Hooks are fire-and-forget (async) to avoid blocking transactions
- **15-03:** Multi-contact deals: count full value for primary contact only to prevent double-counting
- **15-04:** Currency format: ZAR (R X,XXX.XX) using Intl.NumberFormat
- **15-04:** Outstanding balance shows in orange when > 0 for visual priority
- **15-04:** Email consent badge: green (Yes), red (DNE), gray (No)
- **15-05:** Sorting allowed by all 6 financial metrics + existing fields
- **15-05:** Filters: minRevenue, maxRevenue, hasOutstanding, emailConsent, doNotEmail
- **15-05:** Admin debug endpoint compares cached vs computed to identify drift
- **15-05:** Backfill script processes contacts without metrics or with metrics older than 7 days
- **16-01:** Per-group column visibility using unique tableKey: contact_group_${id}
- **16-01:** Backend API must return all contact fields to support frontend column display
- **16-01:** Standardize on @/lib/currency formatCurrency (null-safe, ZAR formatting)
- **17-01:** Button default height reduced to h-8 (32px) - still accessible for touch targets
- **17-01:** Card padding reduced from p-6 to p-4 for information-dense UIs
- **17-01:** Table rows reduced to ~40px (py-2) - shows 20-25% more rows
- **17-01:** Dialog padding responsive: p-4 mobile, p-6 desktop for better mobile UX
- **17-02:** Dashboard StatCard padding reduced from p-6 to p-4 with text-xl values (not text-3xl)
- **17-02:** Dashboard list items (TaskItem, DealItem, AgentCard) use p-3 for 15-20% density increase
- **17-02:** All dashboard metrics unified to text-xl for consistent visual hierarchy
- **17-03.1:** Stats cards use icon-left layout: div with rounded-lg border bg-card p-4, flex items-center gap-3
- **17-03.1:** Stats card icons in p-2 circles with color/10 backgrounds, stacked label (text-sm) / value (text-xl)
- **17-03.1:** Consistent stats card pattern across Products, Invoices, Quotes, QuoteTemplates pages
- **18-01:** Compact banner pattern for URL display (~40px) instead of Card (~80px) - use font-mono with truncate
- **18-01:** Remove duplicate actions: single "Preview Booking Page" in header, single "Copy Link" as primary button
- **18-01:** Calendar uses calc(100vh - 320px) for viewport-based height with 500px minimum fallback
- **18-01:** Tab icon semantics: Calendar (grid), CalendarDays (events), ClipboardList (list)
- **18-01:** Calendar grid spacing: gap-1 with p-1 for modern aesthetic, headers bg-muted font-semibold
- **18-01:** Add hover states to calendar cells (hover:bg-accent/5) for interactivity feedback
- **18-02:** Split Settings tab into "Defaults" (scheduling rules) and "Booking Page" (branding + integrations)
- **18-02:** Export individual setting cards (SchedulingRulesCard, BrandingCard) for modular component usage
- **18-02:** Use Settings icon for Defaults, Palette icon for Booking Page to distinguish purpose
- **19-01:** Hub-and-spoke settings architecture: /settings landing page + /settings/* sub-pages (Stripe/Supabase pattern)
- **19-01:** All routes added with placeholders upfront to prevent 404s during incremental migration
- **19-01:** SettingsBreadcrumb always starts with "Settings" link for consistent navigation back to hub
- **19-02:** Card grid grouped into three sections: Personal Settings, Account Settings, Integrations & Automation
- **19-02:** Billing card shows as disabled for non-owners with 'Owner only' tooltip
- **19-02:** Responsive grid layout: sm:grid-cols-2 lg:grid-cols-3 for optimal card display on all devices
- **19-02:** Old Settings.tsx kept as commented import for reference during incremental migration
- **19-04:** TeamSecurityPage uses tabs to combine Team and Security sections
- **19-04:** Security section extracted from Settings.tsx as static UI (no backend yet)
- **19-04:** BillingPage static content extracted, ready for future backend integration
- **19-04:** OrganizationPage wraps existing TenantSettings with maxWidth 2xl
- **19-07:** Archived Settings.tsx rather than deleting for reference during transition
- **19-07:** Removed commented import to keep codebase clean
- **19.2:** IntegrationDetailLayout uses slot-based composition (overview, connectedSection, addSection) for flexibility
- **19.2:** ConnectionCard supports all action types: test, sync, set default, settings, delete with loading states
- **19.2:** SharedCheckbox has customizable label/description for different integration types
- **19.2:** Integration detail routes must come BEFORE /settings/integrations in App.tsx for proper matching
- **19.2:** Logo color applied via wrapper span (not style prop) for react-icons compatibility
- **19.2:** Status badge system: active (green), inactive (yellow), error (red), pending (blue with spinner)
- **19.4:** OAuth uses REDIRECT flow (not popup) for Calendar/Zoom - window.location.href = authUrl
- **19.4:** Google Calendar settings are INLINE on page (not in dialog) - rounded-lg border sections
- **19.4:** Calendar dropdown lazy loads when connected: useGoogleCalendars({ enabled: status?.connected })
- **19.4:** OAuth callback params: ?connected=google_calendar or ?connected=zoom with toast notifications
- **19.4:** Settings sync immediately on toggle/select change (no explicit Save button)
- **19.5:** All channel forms are inline (not dialogs) matching Settings redesign pattern
- **19.5:** E.164 phone validation for SMS/WhatsApp: /^\+[1-9]\d{1,14}$/
- **19.5:** Twilio Account SID validation: /^AC[a-f0-9]{32}$/i
- **19.5:** Telegram bot token validation: /^\d+:[A-Za-z0-9_-]{35,}$/
- **19.5:** Web Chat shows embed code dialog after creation AND via View Embed Code button
- **19.5:** useChannelWidget hook fetches embed script dynamically for existing widgets
- **19.5:** Channel type filter pattern: channels?.filter((c) => c.type === 'channelType') ?? []
- **20.10:** One-time key display: API keys shown only once on creation for security
- **20.10:** Masked key display: Show prefix only (zrh_test_...abc123) for existing keys
- **20.10:** HTTPS validation: Webhook URLs must use HTTPS protocol
- **20.10:** Email confirmation: GDPR deletion requires typing email twice to confirm
- **20.10:** Theme integration: User preferences connect to existing useThemeStore
- **20.10:** Settings tabs pattern: Use Tabs component for multi-function pages (Export/Import/GDPR)
- **20.11:** Route error handling: validate auth context → try/catch → detailed logging → specific error responses
- **20.11:** Session creation non-blocking: errors logged but don't fail authentication flows
- **20.11:** Export download UI: show downloadUrl in success card with button (not auto-open window)
- **20.11:** ImportResult renamed to DataImportResult in useSettings to avoid type conflict with useDataBuilder
- **20.11:** 2FA QR codes: use qrcode.react library for scannable SVG QR codes
- **20.12:** Remove explicit type annotations from Fastify handlers, let schema infer types, use type assertions for params
- **20.12:** Use Prisma.DbNull for null JSON field values instead of null
- **20.12:** Frontend schemas must include all Prisma enum values (line, api, deal_event, booking_event)
- **20.13:** Manual migration creation when prisma migrate dev fails: read schema models, write SQL, execute with db execute, mark with migrate resolve
- **20.13:** Idempotent migration pattern: CREATE TABLE IF NOT EXISTS, DO blocks with EXCEPTION WHEN duplicate_object for enums
- **20.13:** Fixed Chatwoot migration by adding CREATE TYPE ConversationChannel before ALTER TYPE statements
- **20.13:** Settings endpoints require X-Tenant-ID header in addition to Authorization Bearer token for tenantContext middleware
- **19.6:** Deleted ChatwootIntegrations.tsx after verifying it was only exported but never imported
- **19.6:** Preserved CalendarZoomIntegrations.tsx as it's actively used by Scheduler.tsx and SchedulerSettings.tsx
- **20.15:** SYNC_THRESHOLD = 1000 records (above this uses async background processing)
- **20.15:** MAX_EXPORT_RECORDS = 100000 (hard limit to prevent abuse)
- **20.15:** SIGNED_URL_EXPIRY_HOURS = 24 (GCS URLs expire after 24 hours)
- **20.15:** RATE_LIMIT = 5 exports per hour per user
- **20.15:** RETENTION_DAYS = 7 (auto-cleanup after 7 days)
- **20.15:** BATCH_SIZE = 1000 records per cursor pagination batch
- **20.15:** Polling interval = 2 seconds for frontend progress updates
- **20.15:** Cleanup runs daily at 3 AM UTC
- **20.16:** Use Supabase Storage instead of Google Cloud Storage for unified infrastructure
- **20.16:** Maintain same storage.service.ts API surface for backward compatibility (no consumer changes)
- **20.16:** Service role key bypasses RLS for server-side operations with full access control
- **20.16:** Single private bucket 'zorah-files' with tenant-based path isolation ({tenant_id}/folder/)
- **20.16:** Signed URLs: 15 min for uploads, 1 hour for downloads (configurable via STORAGE_URL_EXPIRY)
- **20.17:** Two-step avatar upload: get upload URL (no publicUrl) → upload → confirm (verify + get download URL)
- **20.17:** Backend verifies file exists via fileExists() before saving avatarUrl to user profile
- **20.17:** Frontend uses 4-step progress: 20% get URL → 60% upload → 80% confirm → 100% update profile
- **20.17:** Backward-compatible alias: export const downloadFromGCS = downloadFromStorage
- **20.17:** Use isStorageConfigured() helper instead of checking env vars directly
- **20.18:** Disabled state pattern: disabled prop + opacity-50 cursor-not-allowed classes
- **20.18:** Coming soon text pattern: text-xs text-muted-foreground with explanation of future functionality
- **20.18:** Honest UX principle: clearly communicate which features work vs coming soon
- **20.18:** Remove event handlers from disabled controls to prevent accidental API calls
- **20.19:** Centralized NotificationDispatcher singleton for all notification dispatch
- **20.19:** Check preferences BEFORE creating database notifications (prevents clutter)
- **20.19:** Dispatcher handles WebSocket emit internally (ensures all notifications get real-time delivery)
- **20.19:** Keep dealStageChanged field (existing field, removing would be breaking change)
- **20.19:** Use .catch() pattern for non-critical notifications (failures don't break operations)
- **20.20:** MIME_TYPE_ALIASES map normalizes CSV variations (application/csv, application/vnd.ms-excel for .csv → text/csv)
- **20.20:** EXTENSION_TO_MIME map handles application/octet-stream fallback by file extension
- **20.20:** Special case: application/vnd.ms-excel + .csv extension becomes text/csv (Windows CSV handling)
- **20.20:** DANGEROUS_EXTENSIONS blocks 50+ types following Microsoft Teams weaponizable file types list
- **20.20:** Internal context allows ALL file types except dangerous extensions (permissive team collaboration)
- **20.20:** External context uses strict whitelist (images, PDFs, documents, spreadsheets, text, archives)
- **20.20:** Inbox upload endpoint uses 'internal' context since team channels use this endpoint
- **20.22:** Batch signed URLs for outbound attachments using Promise.all for parallel generation
- **20.22:** Preserve external URLs for inbound attachments (forwarded emails) - already public, no re-signing needed
- **20.22:** SignedMessage type extends Message with attachments: { filename, url, contentType, size, signedUrl }
- **20.24:** Queue-based email: Use Cloud Tasks for async delivery (non-blocking, automatic retries)
- **20.24:** Template registry pattern: Single registry with default fallback supports all 35+ notification types
- **20.24:** Non-blocking dispatch: All .dispatch() calls use .catch() - email failures don't break business operations
- **20.24:** Preference enforcement: Check shouldNotify() BEFORE queueing email (reduces queue load)
- **20.24:** Scheduled jobs: Daily 9 AM runs for task-reminders and invoice-overdue-check
- **20.20:** Three-layer validation: 1) dangerous extensions (all contexts), 2) MIME normalization, 3) context-specific whitelist
- **20.22:** Batch generate signed URLs (single Supabase API call per conversation) for performance
- **20.22:** Only generate URLs for outbound messages with 'key' but no 'url'
- **20.22:** Preserve external URLs from inbound messages (Chatwoot, email providers)
- **20.22:** 1-hour TTL on signed URLs matching team channels pattern (20.21)
- **21.2:** Invoice PDF header uses "TAX INVOICE" instead of "QUOTE" for SARS compliance
- **21.2:** Invoice PDFs show payment status badges: Paid (green), Partially Paid (orange), Overdue (red)
- **21.2:** Public PDF route uses recipient tokens (per-recipient tracking) not legacy publicToken
- **21.2:** Overdue detection job updates invoice status to "overdue" when past due date
- **21.2:** Email templates support dynamic fields: {Contact Name}, {Invoice Number}, {Amount Due}, {Due Date}, {Sender Name}
- **21.5:** Invoice send dialog has dynamic field preview with styled rendering matching Quote pattern
- **21.5:** Email preview shows invoice summary box (Number, Total, Amount Due, Due Date)
- **21.5:** Edit route already existed at /invoices/:id/edit, only draft invoices can be edited
- **21.5:** Duplicate sets new due date 30 days from now, preserves dynamic pricing data
- **21.5:** Added 'invoice' to RecentItemType for recently visited tracking
- **21.5:** useAuthStore provides sender name/email for dynamic field replacement
- **21.6:** Added 'pending' status between draft and sent for proper workflow
- **21.6:** finalize() transitions invoice from draft to pending status
- **21.6:** sendInvoice() auto-finalizes draft invoices for flexible user workflow
- **21.6:** Used db execute for enum addition to avoid shadow database migration issues
- **3A-01:** PaymentProvider interface enables multi-provider architecture (PayFast, future native partner)
- **3A-01:** MD5 signatures with constant-time comparison for security (crypto.timingSafeEqual)
- **3A-01:** Webhook endpoint returns 200 OK even on errors to prevent retries
- **3A-01:** Idempotency protection using pf_payment_id as external ID
- **3A-01:** Manual migration using db execute due to shadow database limitations (following 20.13 pattern)
- **3A-01:** Store PayFast credentials in TenantBillingSettings (7 fields: enabled, merchantId, merchantKey, passphrase, sandbox, webhookSecret, nativePaymentEnabled)
- **3A-01:** Payment method enum value 'payfast' for transaction records
- **3A-01:** Notification type 'invoice_paid' for payment notifications
- **3A-01:** Invoice field naming: total, amountPaid, amountDue (not totalAmount/paidAmount)
- **3A-01:** Contact validation in payment flows (handle nullable contact, fallback to billingEmail)
- **3A-02:** Mask sensitive fields (merchant key, passphrase) showing only last 4 characters (****xxxx pattern)
- **3A-02:** Skip updating masked fields starting with **** to preserve existing values without re-entry
- **3A-02:** Test connection validates credentials exist, no actual PayFast API ping yet (can be added later)
- **3A-02:** Webhook URL constructed from API_BASE_URL environment variable
- **3A-02:** PayFast appears in new 'Payments' category in integrations marketplace
- **3A-02:** Environment toggle: Sandbox/Production switch for testing vs live payments
- **3A-02:** Form-based integration following SMS/WhatsApp pattern (not OAuth)
- **3A-03:** Payment availability checked on public invoice API (not just frontend)
- **3A-03:** Token included in payment return URLs for easy navigation back to invoice
- **3A-03:** Pay Now button shown in both header and prominent payment section
- **3A-03:** Payment provider name displayed (PayFast or native)
- **3A-03:** Both online and manual payment options presented together
- **3A-04:** Record failed/cancelled transactions with paidAt timestamp for complete audit trail
- **3A-04:** Log warning for non-whitelisted IPs but still process (PayFast may add new IPs without notice)
- **3A-04:** Clean IPv6-mapped IPv4 addresses (::ffff: prefix) for accurate IP checking
- **3A-04:** Length check before constant-time comparison prevents timing attack edge case
- **9.1-01:** ConversationStatus enum: pending (awaiting first response), open (in progress), closed, archived
- **9.1-01:** ScheduledMessage model with status workflow: pending → sent/cancelled/failed
- **9.1-01:** Cloud Tasks job 'scheduled-messages' runs every minute to check for due messages
- **9.1-01:** Individual messages queued as 'scheduled-message-send' jobs for reliable delivery
- **9.1-01:** ScheduleSendButton quick options: 1 hour, 2 hours, Tomorrow 9AM, Tomorrow 2PM, Monday 9AM
- **9.1-01:** Scheduled message creation validates scheduledFor is in the future
- **9.1-01:** Scheduled messages only available in reply mode (not private notes)
- **9.1-01:** Removed emoji-mart packages due to Vite dynamic import compatibility issues

### Pending Todos

None yet.

### Blockers/Concerns

From .planning/codebase/CONCERNS.md:
- ~~Rate limiting uses in-memory store (won't scale to multiple instances)~~ **RESOLVED** (11-02 - Redis-based distributed rate limiting)
- Background jobs (Cloud Tasks) optional but critical features depend on it
- ~~No automated testing infrastructure currently~~ **RESOLVED** (01-01, 01-02 complete)

**New concerns from 15-01:**
- Financial metrics cache may drift if hooks miss edge cases - monitor with debug endpoint
- Backfill script should be run after deployment to populate existing contacts

**New concerns from 20.13:**
- Migration history incomplete (no initial migration) - shadow database can't replay migrations from scratch
- Future schema changes may require manual migrations if Prisma shadow DB validation fails
- Consider creating baseline migration that captures current schema for fresh installations

**New concerns from 20.15:**
- Background jobs currently use setImmediate() instead of Cloud Tasks - works for dev but not production-ready
- Cleanup scheduler uses setTimeout/setInterval - needs integration with server.ts startup
- Consider monitoring export performance and adjusting batch sizes if needed

## Session Continuity

Last session: 2026-01-22
Stopped at: Completed Automotive 03-06-PLAN.md (Trade-In List and Detail Pages) - Phase 3 COMPLETE ✅
Resume file: None

**Phase 1 Status:** Complete ✅
**Phase 2 Status:** Complete ✅
**Phase 3 Status:** Complete ✅
**Phase 4 Status:** Complete ✅ (All 5 plans done - conversation organization production-ready)
**Phase 5 Status:** Complete ✅ (All 6 plans done - smart folders, filter engine, 92% test coverage)
**Phase 5.1 Status:** Complete ✅ (All 3 plans done - smart folder UI fixes, custom filter builder production-ready)
**Phase 5.2 Status:** Complete ✅ (All 8 plans done - Contact panel redesign with multi-channel identifiers, timeline, conversations, all tested)
**Phase 6 Status:** Complete ✅ (All 9 plans done - Cross-channel contact matching, auto-linking, conflict resolution, comprehensive tests)
**Phase 7 Status:** Complete ✅ (All 5 plans done - Email sender control with personal/shared connections, permission validation, settings UI, composer integration, 26 tests)
**Phase 8 Status:** Complete ✅ (All 9 plans done - Slack-style team channels on /team route, WebSocket messaging, member management)
**Phase 8.1 Status:** Complete ✅ (All 3 plans done - Add Members Dialog, Enhanced Message Composer with rich text @mentions/emoji/attachments, Unread Message Tracking)
**Phase 9 Status:** Complete ✅ (All 9 plans done - Message/conversation deletion, undo delete, team channel edit, task linking, animations, comprehensive tests)
**Phase 10 Status:** Skipped (Addressed P0 critical infrastructure first)
**Phase 11 Status:** Complete ✅ (All 6 plans done - Error tracking, Docker, Redis rate limiting, SQL injection fix, correlation IDs, and WebSocket Redis adapter complete)
**Phase 11.2 Status:** Complete ✅ (All 4 plans done - Frontend testing infrastructure, authentication flow tests, invoice/payment tests, WebSocket tests & CI)
**Phase 11.3 Status:** Complete ✅ (All 4 plans done - Compression & Security Headers, API Versioning, OpenAPI Documentation, Pagination Standardization complete)
**Phase 11.4 Status:** Complete ✅ (All 4 plans done - OpenTelemetry SDK + Prometheus Metrics ✅, Pino + Trace Correlation ✅, Health Check Endpoints ✅, Cloud Monitoring Dashboards & SLO-Based Alerting ✅)
**Phase 15 Status:** Complete ✅ (All 5 plans done - Contact financial metrics with denormalized cache, service hooks, frontend columns, sorting/filtering, backfill script, admin tools)
**Phase 16 Status:** Complete ✅ (Plan 16-01 done - ContactGroupDetail table aligned with Contacts.tsx, 15 columns with per-group column visibility, backend API extended, formatCurrency standardized)
**Phase 17 Status:** Complete ✅ (All 7 plans done - Core components refined, Dashboard spacing optimized, Stats cards restructured, MeetingTypeCard/ProductCard tightened, Auth/Public pages refined, All tables standardized to shadcn)
**Phase 18 Status:** Complete ✅ (All 2 plans done - Scheduler critical fixes, Settings reorganization)
**Phase 19 Status:** Complete ✅ (Original 7 plans + extended wave: 19.1 executed, 19.2-19.6 complete ✅ - All integration detail pages built, legacy files cleaned up)
**Phase 20 Status:** Complete ✅ (All 13 plans done - Settings fully functional with production-grade export, unified Supabase infrastructure, honest UX, centralized notification system, production-grade file upload validation, inbox attachments with signed URLs, email notifications)
**Phase 21 Status:** Complete ✅ (All 4 plans done - Invoice components refactored, PDF generation with TAX INVOICE header, email delivery with customization, public viewing, overdue detection)
**Phase 3A Status:** Complete ✅ (All 4 waves done - Production-ready PayFast integration: multi-provider architecture, webhook processing with all statuses, idempotency protection, IP whitelisting, 27 integration tests)
**Automotive Phase 01 Status:** Complete ✅ (All 5 plans done - Feature flags, Branch CRUD API, BranchStaff management, Frontend pages, Tenant provisioning, 75 tests passing ✅)
**Automotive Phase 02.3 Status:** Complete ✅ (All 2 plans done - Fixed API response patterns, established prevention standards with API_PATTERNS.md guide and templates ✅)
**Automotive Phase 03 Status:** Complete ✅ (All 5 plans done - Trade-in processing end-to-end)
**Ready for:** Automotive Phase 4 (Deal Integration with Trade-Ins)

---
*State updated: 2026-01-22 (Automotive Phase 03 Plan 05 complete - Trade-In Media Capture: Signed URL upload pattern with category field, 4-step frontend flow, 5min duration)*
