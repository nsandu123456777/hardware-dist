# Roadmap: v2.0 Inbox 2.0 - Unified Communications

## Overview

Transform the inbox from a basic message viewer into a production-grade team collaboration hub. This roadmap prioritizes sustainable architecture, comprehensive testing, and scalability for thousands of active users. Each phase builds on tested foundations, avoiding tech debt accumulation.

## Production Standards

Every phase must deliver:
- Unit tests for new service methods (70%+ coverage on new code)
- Integration tests for API endpoints
- WebSocket event tests for real-time features
- Database migrations with rollback verification
- Multi-tenant isolation verification
- Performance benchmarks for queries touching >1000 rows
- Error handling for all failure modes

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

- [x] **Phase 1: Foundation & Testing Infrastructure** - Establish test coverage before adding features
- [x] **Phase 2: Core Assignment & Notifications** - Assignment UI, notification click-through, assignment alerts
- [x] **Phase 3: Private Notes & @Mentions** - Internal notes with team @mention support
- [x] **Phase 4: Conversation Organization** - Folders and tags system
- [x] **Phase 5: Smart Organization & Status** - Contact group folders, status clarity
- [x] **Phase 5.1: Smart Folder Fixes** (INSERTED) - Fix query execution, template selectors, custom filter builder
- [x] **Phase 5.2: Contact Panel Redesign & Multi-Channel Identifiers** (INSERTED) - Compact sidebar, channel identifier fields
- [x] **Phase 6: Cross-Channel Intelligence** - Auto-detect same contact across channels
- [x] **Phase 7: Email Sender Control** - Sender selection, personal emails, permissions
- [x] **Phase 8: Internal Team Channels** - Slack-like team messaging
- [x] **Phase 8.1: Team Channels Enhancements** (INSERTED) - Add members dialog, rich text composer, unread tracking
- [x] **Phase 9: Message Management & Tasks** - Delete messages, create tasks from conversations
- [x] **Phase 10: Polish & Bug Fixes** - Skeleton UI, link fix, client fix, Copilot tweaks
- [x] **Phase 11: Critical Infrastructure** - Error tracking, Redis rate limiting, WebSocket clustering, Docker
- [x] **Phase 11.2: Testing & Quality** (INSERTED) - Frontend tests, auth tests, payment tests, CI coverage
- [x] **Phase 11.3: Production Hardening** (INSERTED) - Compression, security headers, API versioning, OpenAPI
- [x] **Phase 11.4: Observability** (INSERTED) - Metrics, logging, APM, monitoring dashboards
- [x] **Phase 11.5: Database Connection Fix** (INSERTED) - Supabase connection, PgBouncer, tag count fix
- [x] **Phase 15: Contact Financial Metrics** - Billing data columns with full integration across invoices, quotes, deals, bookings, sequences
- [ ] **Phase 16: Contact Group Table Alignment & Individual Contact Fix** - Align ContactGroupDetail table with main Contacts page, add per-group column selector, fix individual contact page navigation
- [ ] **Phase 12: Chatwoot Integration** (DEFERRED) - Set up Chatwoot instance, connect channels, sync configuration
- [ ] **Phase 13: OAuth Provider Setup** (DEFERRED) - Google and Outlook OAuth for email connections
- [ ] **Phase 14: Lead Capture & Website Integration** - Embeddable widgets, form builder, UTM tracking

## Phase Details

### Phase 1: Foundation & Testing Infrastructure
**Goal**: Establish comprehensive test coverage and CI/CD pipeline before adding new features
**Depends on**: Nothing (first phase)
**Requirements**: Technical foundation (no functional requirements)
**Success Criteria** (what must be TRUE):
  1. Inbox service has unit tests for listConversations, getConversation, updateConversation, sendMessage
  2. WebSocket event emission is tested (conversation updates, new messages)
  3. CI pipeline runs tests on every PR with coverage reporting
  4. Database migration rollback script exists and is tested
  5. Multi-tenant isolation has explicit test coverage
**Research**: Unlikely (Vitest patterns established in codebase)
**Plans**: TBD

### Phase 2: Core Assignment & Notifications
**Goal**: Team members can assign conversations and receive notifications with full test coverage
**Depends on**: Phase 1
**Requirements**: REQ-P0-01, REQ-P0-02, REQ-P0-03
**Success Criteria** (what must be TRUE):
  1. User can assign a conversation to any team member via dropdown
  2. Clicking a notification navigates to and opens the specific conversation
  3. Assigned user receives real-time notification of assignment
  4. Assignment changes sync via WebSocket to all connected clients
  5. All new endpoints have integration tests
**Research**: Unlikely (existing WebSocket and notification patterns)
**Plans**: TBD

### Phase 3: Private Notes & @Mentions
**Goal**: Team can add internal notes and mention colleagues without external leakage
**Depends on**: Phase 2 (uses notification infrastructure)
**Requirements**: REQ-P0-04, REQ-P0-05
**Success Criteria** (what must be TRUE):
  1. User can write internal notes that are never sent to external channels
  2. Private notes have distinct amber styling and "Internal Note" label
  3. Typing @ in note mode shows team member autocomplete
  4. Mentioned users receive notification with link to conversation
  5. External channel send methods explicitly skip private notes (tested)
**Research**: Unlikely (Tiptap mention extension is established pattern)
**Plans**: TBD

### Phase 4: Conversation Organization
**Goal**: Users can organize conversations with folders and tags
**Depends on**: Phase 1
**Requirements**: REQ-P1-01, REQ-P1-02
**Success Criteria** (what must be TRUE):
  1. User can create, rename, delete folders with color customization
  2. User can add conversations to multiple folders
  3. User can create, edit, delete tags with color
  4. User can apply multiple tags to a conversation
  5. Filtering by folder or tag shows correct conversations
  6. Folder/tag operations have proper indexes for performance
**Research**: Unlikely (CRUD + UI patterns established)
**Plans**: TBD

### Phase 5: Smart Organization & Status
**Goal**: Smart folders from contact groups + clear status workflow
**Depends on**: Phase 4 (folders must exist for inheritance)
**Requirements**: REQ-P1-03, REQ-P1-05
**Success Criteria** (what must be TRUE):
  1. User can create folder that auto-populates from contact group membership
  2. Open/Close/Archive actions are clear with visual indicators
  3. Keyboard shortcuts (E/C/O) work for status changes
  4. Bulk status change works for multiple selected conversations
  5. Status changes sync to Chatwoot (existing behavior preserved)
  6. Smart folder queries are optimized (no N+1, proper joins)
**Research**: Unlikely (query optimization, UI work)
**Plans**: TBD

### Phase 5.1: Smart Folder Fixes (INSERTED)
**Goal**: Fix smart folder query execution and improve filter UI
**Depends on**: Phase 5
**Success Criteria** (what must be TRUE):
  1. Smart folders execute filter queries correctly
  2. Template configuration uses proper selectors (contact groups, channels)
  3. Custom filter builder uses intuitive shadcn components
**Research**: No
**Plans**: 3/3 complete

### Phase 5.2: Contact Panel Redesign & Multi-Channel Identifiers (INSERTED)
**Goal**: Compact Chatwoot-style contact sidebar with multi-channel identifier storage
**Depends on**: Phase 5
**Success Criteria** (what must be TRUE):
  1. Contact sidebar uses compact layout (small avatar, inline info)
  2. Contact model stores channel identifiers (whatsapp, telegram, instagram, facebook)
  3. Contact form allows editing channel identifiers
  4. Twitter/LinkedIn fields removed from contact form
  5. Sidebar shows all available channels for contact
  6. Previous conversations section shows contact history
**Research**: Unlikely (UI redesign, schema change)
**Plans**: TBD

### Phase 6: Cross-Channel Intelligence
**Goal**: Automatically detect same contact across email, WhatsApp, SMS channels
**Depends on**: Phase 1
**Requirements**: REQ-P1-04
**Success Criteria** (what must be TRUE):
  1. New conversations auto-link to existing contact by email match
  2. New conversations auto-link to existing contact by normalized phone match
  3. Conversation shows "Also on: [channels]" indicator when contact has multiple channels
  4. User can manually link/unlink contact from conversation
  5. Phone normalization handles international formats correctly
  6. Contact matching has performance < 50ms for typical queries
**Research**: Likely (phone normalization library selection, matching algorithm)
**Research topics**: libphonenumber-js vs google-libphonenumber, fuzzy matching strategies, index optimization for phone/email lookups
**Plans**: TBD

### Phase 7: Email Sender Control
**Goal**: Users can choose which email address to send from with permission controls
**Depends on**: Phase 1
**Requirements**: REQ-P2-01, REQ-P2-02
**Success Criteria** (what must be TRUE):
  1. Email composer shows "From:" dropdown with available connections
  2. Reply defaults to same connection that received the email
  3. User can add personal email connection (OAuth or IMAP)
  4. Personal connections only usable by owner (not other users)
  5. Backend validates permission before allowing send
  6. Compose dialog shows only actually configured channels
**Research**: No
**Plans**: 5 plans created
  - Wave 1: 07-01 (Schema: userId on EmailConnection)
  - Wave 2: 07-02 (API: Connection filtering + available channels)
  - Wave 3 (parallel): 07-03 (Settings UI), 07-04 (Composer From dropdown)
  - Wave 4: 07-05 (Tests)

### Phase 8: Internal Team Channels ✅
**Goal**: Slack-like team communication channels within inbox
**Depends on**: Phase 3 (uses @mention infrastructure)
**Requirements**: REQ-P3-01
**Success Criteria** (what must be TRUE):
  1. ✅ User can create team channel with name, description, members
  2. ✅ Channel owner can add/remove members (owner/admin/member roles)
  3. ✅ Messages appear in real-time for all channel members via WebSocket
  4. ✅ Channels are visually separate from customer conversations (dedicated /team route)
  5. ✅ @user and @channel mentions work within channels
  6. ✅ Channel notification preferences are configurable per-user (all/mentions/none)
  7. ✅ Auto-create #general when first channel is created
  8. ✅ Right panel shows channel info/members (instead of Copilot/contact)
**Research**: No (patterns established in existing WebSocket/notification code)
**Plans**: 9/9 complete
  - Wave 1: 08-01 (Schema & Migration) ✅
  - Wave 2: 08-02 (Backend Service) ✅
  - Wave 3: 08-03 (API Routes & WebSocket) ✅
  - Wave 4: 08-04 (Frontend API Hooks) ✅
  - Wave 5: 08-05 (Channel List & Sidebar) ✅
  - Wave 6: 08-06 (Channel Detail & Messaging) ✅
  - Wave 7: 08-07 (Channel Info Panel & Settings) ✅
  - Wave 8: 08-08 (Notifications & @channel) ✅
  - Wave 9: 08-09 (Tests) ✅
**Limits**: 50 members/channel, 25 channels/tenant (SMB-focused)

### Phase 8.1: Team Channels Enhancements (INSERTED) ✅
**Goal**: Enhance team channels with better member management, rich text, and unread tracking
**Depends on**: Phase 8
**Success Criteria** (what must be TRUE):
  1. ✅ Add Members Dialog allows adding multiple members at once
  2. ✅ Message composer supports rich text with @mentions and emoji
  3. ✅ Unread message counts show in channel list
  4. ✅ Channels auto-mark as read when viewed
**Research**: No
**Plans**: 3/3 complete
  - Wave 1: 08.1-01 (Add Members Dialog) ✅
  - Wave 2: 08.1-02 (Enhanced Message Composer) ✅
  - Wave 3: 08.1-03 (Unread Message Tracking) ✅

### Phase 9: Message Management & Tasks
**Goal**: Delete messages/conversations, edit team messages, create tasks from conversations — with ultra-fast UX
**Depends on**: Phase 1, Phase 8
**Requirements**: REQ-P3-02, REQ-P3-03
**Success Criteria** (what must be TRUE):

  **Inbox - Message Deletion:**
  1. User can delete their own messages (soft delete)
  2. Admin can delete any message
  3. Deleted messages show "This message was deleted" placeholder with fade-in animation
  4. Deletion is NOT synced to external providers (critical constraint)
  5. Undo toast pattern (5s window) instead of confirmation dialog for messages

  **Inbox - Conversation Deletion:**
  6. User can delete conversation via Backspace/Delete key
  7. Confirmation dialog with auto-focused Delete button (Enter to confirm, Esc to cancel)
  8. Deleted conversations removed with slide-out animation, auto-select next
  9. Soft delete preserves data in database

  **Team Channels - Message Edit/Delete (Slack/WhatsApp style):**
  10. User can edit their own messages in team channels (15-minute time limit)
  11. Edited messages show "edited" indicator with timestamp tooltip
  12. User can delete their own messages in team channels (soft delete)
  13. Deleted team messages show "This message was deleted" placeholder
  14. Channel owner/admin can delete any message in their channels
  15. Inline edit mode with Esc to cancel, Enter to save

  **Tasks from Conversations:**
  16. User can create task from conversation with context pre-filled
  17. Task links back to originating conversation (clickable "View conversation" link)
  18. Conversation panel shows related tasks section

  **Ultra-Fast UX Patterns:**
  19. Optimistic updates for all delete/edit operations (instant UI feedback)
  20. Micro-animations: message delete (shrink+fade 150ms), conversation delete (slide-left 200ms)
  21. Keyboard shortcuts: Backspace/Delete for conversations, hover menu for messages
  22. Action menu appears on message hover (slides in from right, no delay)
  23. WebSocket real-time sync for cross-user/cross-tab instant updates
  24. Focus management: after delete conversation → focus next; after edit → return to list
  25. Toast feedback: success auto-dismiss 2s, errors 4s with manual dismiss

**Research**: Unlikely (soft delete pattern, activity linking, animation patterns established)
**Plans**: 9/9 complete
  - Wave 1: 09-01 (Database Migration - soft delete fields) ✅
  - Wave 2: 09-02 (Backend Inbox Delete APIs) ✅, 09-03 (Backend Team Channel Edit API) ✅
  - Wave 3: 09-04 (Frontend Hooks & Optimistic Updates) ✅
  - Wave 4: 09-05 (Frontend Inbox Delete UI) ✅, 09-06 (Frontend Team Channel Edit/Delete UI) ✅
  - Wave 5: 09-07 (Frontend Task Linking) ✅
  - Wave 6: 09-08 (Animations & Polish) ✅
  - Wave 7: 09-09 (Tests) ✅

### Phase 10: Polish & Bug Fixes ✅
**Goal**: UI polish, skeleton loading, and bug fixes
**Depends on**: All other phases
**Requirements**: REQ-P4-01, REQ-P4-02, REQ-P4-03, REQ-P4-04
**Success Criteria** (what must be TRUE):
  1. ✅ Skeleton loading shows during inbox and message list load (not spinners)
  2. ✅ Quick action text (Send Quote, Send Booking) appears visually in email composer
  3. ✅ Contact panel defaults to closed, data preloads for instant open
  4. ✅ Copilot redesigned: full-height gradient, floating buttons, glass effects, no branding
  5. ✅ All loading states tested and smooth transitions verified
**Research**: No (root causes identified 2026-01-18)
**Plans**: 4/4 complete
  - Wave 1: 10-01 (Skeleton Loading UI) ✅
  - Wave 2: 10-02 (Quick Action Text Fix) ✅
  - Wave 3: 10-03 (Contact Panel Default Closed) ✅
  - Wave 4: 10-04 (Copilot Redesign) ✅

### Phase 11: Critical Infrastructure (Production Audit P0)
**Goal**: Fix critical infrastructure issues blocking production deployment
**Depends on**: Phase 10
**Audit Report**: .planning/phases/11-production-audit/PHASE-11-AUDIT-REPORT.md
**Success Criteria** (what must be TRUE):
  1. Error tracking (Sentry) integrated in frontend and backend
  2. Global error handlers: process.on('uncaughtException'), process.on('unhandledRejection')
  3. Frontend global error handler: window.addEventListener('unhandledrejection')
  4. Rate limiting migrated from in-memory Map to Redis
  5. WebSocket Redis adapter for cluster support
  6. SQL injection fixed in data-builder service (replace $queryRawUnsafe)
  7. TenantId filtering added to all raw SQL queries
  8. Dockerfile created (multi-stage, non-root user, health check)
  9. docker-compose.yml for local development
  10. Request correlation IDs added to all logs
**Research**: No (solutions documented in audit report)
**Plans**: 6 plans created
  - Wave 1: 11-01 (Error Tracking & Global Handlers)
  - Wave 2: 11-02 (Redis Rate Limiting)
  - Wave 3: 11-03 (WebSocket Redis Adapter)
  - Wave 4: 11-04 (SQL Injection Fix)
  - Wave 5: 11-05 (Docker Configuration)
  - Wave 6: 11-06 (Request Correlation IDs)

### Phase 11.2: Testing & Quality (INSERTED)
**Goal**: Establish comprehensive test coverage for production confidence
**Depends on**: Phase 11
**Audit Report**: .planning/phases/11-production-audit/PHASE-11-AUDIT-REPORT.md
**Success Criteria** (what must be TRUE):
  1. Frontend testing infrastructure: Vitest + React Testing Library configured
  2. Frontend coverage threshold: 60% minimum
  3. Authentication flow tests: register, login, password reset, token refresh
  4. Payment/invoice tests: invoice creation, payment recording, tax calculations
  5. WebSocket tests enabled (fix decorator initialization issue, unskip 14 tests)
  6. Critical path E2E tests: login → create contact → send message → close conversation
  7. Test helpers for multi-tenant isolation verification
  8. CI pipeline includes frontend tests with coverage reporting
**Research**: No (testing patterns established)
**Plans**: 4 plans created
  - Wave 1: 11.2-01 (Frontend Testing Infrastructure)
  - Wave 2: 11.2-02 (Authentication Flow Tests)
  - Wave 3: 11.2-03 (Payment & Invoice Tests)
  - Wave 4: 11.2-04 (WebSocket Tests & CI Integration)

### Phase 11.3: Production Hardening (INSERTED)
**Goal**: Production-ready security, performance, and API quality
**Depends on**: Phase 11.2
**Audit Report**: .planning/phases/11-production-audit/PHASE-11-AUDIT-REPORT.md
**Success Criteria** (what must be TRUE):
  1. Request compression enabled (@fastify/compress with gzip/brotli)
  2. Security headers: CSP, X-Frame-Options, HSTS (@fastify/helmet)
  3. API versioning: all routes prefixed with /v1/
  4. OpenAPI/Swagger documentation generated from Zod schemas
  5. Pagination standardized: cursor-based for all list endpoints
  6. Cache headers configured for static assets
  7. Response envelope format consistent across all endpoints
  8. CORS properly configured for production domains
**Research**: No (standard Fastify plugins)
**Plans**: 4/4 planned
  - Wave 1: 11.3-01 (Compression & Security Headers)
  - Wave 2: 11.3-02 (API Versioning)
  - Wave 3: 11.3-03 (OpenAPI Documentation)
  - Wave 4: 11.3-04 (Pagination Standardization)

### Phase 11.4: Observability (INSERTED)
**Goal**: Production monitoring, metrics, and alerting infrastructure
**Depends on**: Phase 11.3
**Audit Report**: .planning/phases/11-production-audit/PHASE-11-AUDIT-REPORT.md
**Success Criteria** (what must be TRUE):
  1. Prometheus metrics endpoint (/metrics) exposed
  2. Key metrics tracked: request latency, error rate, active connections
  3. Log aggregation configured (Cloud Logging or similar)
  4. Log-based alerting for error spikes
  5. Database query tracing enabled (slow query logs)
  6. Health check endpoints: /health (basic), /health/ready (dependencies)
  7. Monitoring dashboard created (Grafana or Cloud Monitoring)
  8. Alert thresholds defined: 5xx rate >1%, p99 latency >500ms
**Research**: Likely (cloud platform selection, metrics library)
**Research topics**: Cloud Run vs GKE, OpenTelemetry vs prom-client, Cloud Monitoring vs Grafana
**Plans**: 4 plans created
  - Wave 1: 11.4-01 (Prometheus Metrics)
  - Wave 2: 11.4-02 (Structured Logging & Log Aggregation)
  - Wave 3: 11.4-03 (Health Check Endpoints)
  - Wave 4: 11.4-04 (Monitoring Dashboard & Alerting)

### Phase 11.5: Database Connection Fix (INSERTED)
**Goal**: Diagnose and fix Supabase connection issues blocking local development
**Depends on**: Phase 11.4
**Problem**: Backend hangs on startup at `prisma.$connect()` - cannot reach Supabase pooler
**Success Criteria** (what must be TRUE):
  1. Backend connects to Supabase database successfully
  2. `npm run dev` starts and shows "Server started successfully"
  3. Root cause identified and documented
  4. Connection configuration verified and working
  5. Health check endpoint returns healthy status
**Investigation Areas**:
  - DATABASE_URL format validation
  - Supabase pooler configuration (shared vs dedicated)
  - Network connectivity (DNS, firewall, IPv4/IPv6)
  - Prisma client configuration
  - SSL/TLS certificate issues
  - Supabase project status and settings
**Research**: Yes (connection troubleshooting)
**Plans**: TBD

### Phase 15: Contact Financial Metrics
**Goal**: Add billing-focused columns to Contact with full integration across invoicing, quoting, deals, bookings, and sequences
**Depends on**: Phase 11.4 (Observability for monitoring)
**Research**: `.planning/research/CONTACT-BILLING-INTEGRATION.md` (comprehensive)
**Success Criteria** (what must be TRUE):
  1. Contact schema has 6 financial metric fields (totalRevenue, outstandingBalance, quoteValuePending, paidBookingsTotal, dealPipelineValue, activeSequencesCount)
  2. ContactFinancialService computes accurate metrics from source data
  3. InvoiceService triggers Contact metric updates on payment/status changes
  4. DealService triggers Contact metric updates on create/update/win/loss
  5. QuoteService triggers Contact metric updates on send/accept/convert
  6. SequenceService triggers Contact metric updates on enroll/pause/complete
  7. Frontend Contact type includes financial fields + missing email consent fields
  8. Contact table displays financial columns with ZAR currency formatting
  9. Columns are sortable and filterable
  10. Outstanding balance shows warning color when > 0
  11. Backfill script updates existing contacts
  12. Admin debug endpoint shows cached vs computed values
**Research**: Complete (see `.planning/research/CONTACT-BILLING-INTEGRATION.md`)
**Plans**: TBD
  - Wave 1: 15-01 (Schema Migration + ContactFinancialService)
  - Wave 2: 15-02 (InvoiceService + DealService Integration)
  - Wave 3: 15-03 (QuoteService + SequenceService Integration)
  - Wave 4: 15-04 (Frontend Types + Contact Table Columns)
  - Wave 5: 15-05 (Sorting, Filtering, Backfill, Admin Tools)

### Phase 16: Contact Group Table Alignment & Individual Contact Fix
**Goal**: Align ContactGroupDetail table with main Contacts page improvements, add per-group column persistence, fix individual contact page navigation errors
**Depends on**: Phase 15 (Contact Financial Metrics)
**Issues Identified**:
  1. ContactGroupDetail page missing new financial columns (totalRevenue, outstandingBalance, etc.)
  2. ContactGroupDetail page missing email consent columns
  3. No per-group column visibility persistence (should be independent of main Contacts page)
  4. Individual contact pages (`/contacts/:id`) failing to open (navigation error)
**Success Criteria** (what must be TRUE):
  1. ContactGroupDetail table has all columns from main Contacts page
  2. Each contact group has independent column visibility (localStorage per-group key)
  3. Column visibility menu appears on ContactGroupDetail page
  4. Individual contact page navigation works without errors
  5. Contact detail page loads and displays contact data correctly
  6. Financial columns display correctly on group pages with ZAR formatting
**Research**: Required (investigate contact page error, compare table implementations)
**Plans**: TBD

### Phase 12: Channel Connections (Chatwoot as Invisible Infrastructure)
**Goal**: Enable tenants to connect their communication channels through Zorah CRM UI, with Chatwoot as hidden backend infrastructure
**Depends on**: Phase 11
**Architecture**:
  - Chatwoot is invisible to users - they only see "Connect WhatsApp/SMS/etc" in Zorah
  - Single Chatwoot instance, one Chatwoot Account per Zorah tenant (auto-provisioned)
  - Tenants bring their own channel provider credentials (Twilio, Meta, etc.)
  - Zorah API abstracts all Chatwoot operations

**Phase 12A: Infrastructure**
**Success Criteria**:
  1. Chatwoot deployed on Cloud Run (Docker, scales to zero)
  2. Auto-provision Chatwoot account on Zorah tenant creation
  3. Webhook routing infrastructure (account_id → tenant)
  4. Connection health monitoring and error handling
**Plans**: TBD

**Phase 12B: Channel Connection UI**
**Success Criteria**:
  1. Settings → Channels page showing all available channels
  2. SMS connection flow (user enters Twilio SID/Auth Token)
  3. Live Chat widget generation (embed code for user's website)
  4. Instagram/Facebook OAuth connection flows
  5. Channel status indicators (connected/disconnected/error)
  6. Disconnect/reconnect channel functionality
**Plans**: TBD

**Phase 12C: WhatsApp Integration**
**Success Criteria**:
  1. WhatsApp Business API connection flow
  2. Phone number verification (QR code or SMS)
  3. WhatsApp message templates management
  4. WhatsApp-specific features (media, location, etc.)
**Prerequisites**: Meta Business verification, production domain with SSL
**Plans**: TBD

**Research**: Likely (Chatwoot Cloud Run deployment, auto-provisioning API)
**Plans**: TBD

### Phase 13: OAuth Provider Setup
**Goal**: Configure Google and Microsoft OAuth for email integration
**Depends on**: Phase 11
**Success Criteria** (what must be TRUE):
  1. Google Cloud Console project configured with OAuth credentials
  2. Google OAuth consent screen approved (or test mode configured)
  3. Gmail API enabled and scopes configured (send, read)
  4. Microsoft Azure AD app registration complete
  5. Microsoft OAuth configured with Mail.ReadWrite, Mail.Send scopes
  6. OAuth callback URLs configured for production domain
  7. Token refresh flow working correctly
  8. Users can connect Gmail accounts via Settings
  9. Users can connect Outlook accounts via Settings
  10. Connected accounts can send/receive email through inbox
**Research**: Likely (Google verification process, Microsoft tenant configuration)
**Plans**: TBD

### Phase 14: Lead Capture & Website Integration
**Goal**: Enable lead capture and website integration through embeddable widgets, forms, and tracking
**Depends on**: Phase 11 (production infrastructure)
**Architecture**:
  - Embeddable widgets (booking, chat) that work on any website
  - Form builder for lead capture without external tools
  - UTM/attribution tracking for marketing ROI
  - Webhook system for third-party integrations

**Phase 14A: Embeddable Booking Widget**
**Success Criteria**:
  1. Settings → Scheduler → Embed Code page with code generator
  2. iFrame embed with configurable dimensions
  3. JavaScript popup widget (button triggers modal booking flow)
  4. URL pre-fill parameters (?name=&email=&phone=)
  5. Webhook configuration for booking events (created, cancelled, rescheduled)
  6. Style customization (primary color, theme inheritance)
  7. Mobile-responsive embedded experience
  8. Cross-origin security properly configured (CSP, CORS)
**Plans**: TBD

**Phase 14B: Embeddable Chat Widget**
**Success Criteria**:
  1. Settings → Channels → Live Chat → Embed Code generator
  2. Lightweight JavaScript snippet (<50kb gzipped)
  3. Widget position options (bottom-right, bottom-left, custom)
  4. Pre-chat form configuration (collect name/email before chat)
  5. Business hours / offline message configuration
  6. Auto-create Contact on chat initiation
  7. Styling customization (colors, avatar, welcome message)
  8. Integration with existing Chatwoot backend
**Plans**: TBD

**Phase 14C: Form Builder**
**Success Criteria**:
  1. Drag-drop form builder UI with field palette
  2. Field types: text, email, phone, number, dropdown, checkbox, textarea, date, file upload
  3. Field validation rules (required, pattern, min/max)
  4. Conditional logic (show/hide fields based on other field values)
  5. Auto-create Contact on submission with field mapping
  6. Embed code generator (iFrame + JavaScript inline)
  7. Thank you page / redirect configuration
  8. Webhook on submission with full payload
  9. Form analytics (views, submissions, conversion rate, drop-off)
  10. Spam protection (honeypot, rate limiting, optional reCAPTCHA)
  11. Multi-step form support
  12. Form templates library
**Plans**: TBD

**Phase 14D: UTM & Attribution Tracking**
**Success Criteria**:
  1. Auto-capture UTM params from booking/form/chat URLs
  2. Store on Contact (utm_source, utm_medium, utm_campaign, utm_content, utm_term)
  3. First touch vs. last touch attribution
  4. Source field auto-populated from UTM or referrer
  5. Attribution visible in Contact detail view
  6. Source/campaign report (leads by source, conversion by campaign)
  7. JavaScript tracking pixel for website visitor tracking (optional)
  8. Cookie consent compliance (GDPR-aware)
**Plans**: TBD

**Phase 14E: Scheduler Fixes & Enhancements**
**Success Criteria**:
  1. Brand color properly applied to all public booking page elements
  2. Mobile optimization pass (touch targets, responsive forms)
  3. Customer address input for in-person meeting types
  4. Meeting link auto-generation for video meetings
  5. Timezone edge cases handled correctly
**Plans**: TBD

**Research**: Required (embed security, form builder architecture, attribution models, competitor analysis)
**Plans**: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → ... → 10
Decimal phases (if inserted) execute between integers: 2 → 2.1 → 2.2 → 3

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation & Testing | 6/6 | ✓ Complete | 2026-01-16 |
| 2. Core Assignment | 4/4 | ✓ Complete | 2026-01-16 |
| 3. Private Notes | 4/4 | ✓ Complete | 2026-01-17 |
| 4. Conversation Org | 5/5 | ✓ Complete | 2026-01-17 |
| 5. Smart Org & Status | 7/7 | ✓ Complete | 2026-01-17 |
| 5.1 Smart Folder Fixes | 3/3 | ✓ Complete | 2026-01-17 |
| 5.2 Contact Panel Redesign | 8/8 | ✓ Complete | 2026-01-18 |
| 6. Cross-Channel | 9/9 | ✓ Complete | 2026-01-18 |
| 7. Email Sender | 5/5 | ✓ Complete | 2026-01-18 |
| 8. Team Channels | 9/9 | ✓ Complete | 2026-01-18 |
| 8.1 Team Channels Enhancements | 3/3 | ✓ Complete | 2026-01-18 |
| 9. Message & Tasks | 9/9 | ✓ Complete | 2026-01-18 |
| 10. Polish & Fixes | 4/4 | ✓ Complete | 2026-01-18 |
| 11. Critical Infrastructure | 6/6 | ✓ Complete | 2026-01-19 |
| 11.2 Testing & Quality | 4/4 | ✓ Complete | 2026-01-19 |
| 11.3 Production Hardening | 4/4 | ✓ Complete | 2026-01-19 |
| 11.4 Observability | 4/4 | ✓ Complete | 2026-01-19 |
| 11.5 Database Connection Fix | 1/1 | ✓ Complete | 2026-01-19 |
| 15. Contact Financial Metrics | 5/5 | ✓ Complete | 2026-01-19 |
| 16. Contact Group Table & Fix | TBD | Not Started | - |
| 12. Chatwoot Integration | TBD | Deferred | - |
| 13. OAuth Provider Setup | TBD | Deferred | - |
| 14. Lead Capture & Website Integration | TBD | Not Started | - |

---

*Roadmap created: 2026-01-16*
*Production standards: Testing required, multi-tenant verified, performance benchmarked*
