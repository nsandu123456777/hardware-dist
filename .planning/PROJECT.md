# Zorah Automotive Platform

## What This Is

A pure automotive dealership management platform built for multi-branch dealership groups. Combines vehicle inventory management, trade-in processing, deal pipeline, test drives, and unified communications across all channels.

**Note:** This platform was built on a generic CRM foundation (Zorah CRM) but has since evolved into a dedicated automotive platform. All feature flag isolation for "automotive vs CRM" has been removed as of February 2026.

## Core Value

**Single unified platform for entire dealership groups.** Head office sees everything, branches operate independently, customers and vehicles shared across all locations - enabling cross-branch vehicle search, corporate reporting, and consistent customer experience.

## Current Milestone: Trade-In Workflow Redesign (Phase 4-5)

**Goal:** Complete the trade-in workflow with auto-progression logic and South African compliance tracking, enabling dealership staff to efficiently process trade-ins from intake to approval to inventory conversion.

**Current Phase Status:**
- ✅ Phase 1: Tenant Settings (Complete)
- ✅ Phase 2: Overview Tab Redesign (Complete - 147 tests)
- ✅ Phase 2.5: Inline Photo Management (Complete)
- ✅ Phase 2.6: Tab Restructure & Document Uploads (Complete)
- ✅ Phase 3: Contact Source Handling (Complete - 27 tests)
- ✅ Phase 3.1: Deal-Trade-In Linking (Complete - 20 tests)
- 🔄 **Phase 4: Auto-Progression Logic** (Next - In Planning)
- 📋 Phase 5: SA Compliance Tracking (Planned)

**Total Test Coverage:** 256 tests passing across 20 test files

## Requirements

### Validated Features

<!-- Shipped and confirmed valuable -->

**Core Platform:**
- [x] Multi-tenant architecture with row-level isolation
- [x] Contact and company management with custom fields
- [x] Deal pipeline with Kanban view
- [x] Quote builder with PDF generation
- [x] Invoice system with lifecycle management
- [x] Unified inbox with email (IMAP/OAuth) and Chatwoot channels
- [x] Activity tracking (tasks, meetings, notes)
- [x] Booking pages with calendar integration
- [x] Email sequences for automation
- [x] Role-based permissions system
- [x] Real-time WebSocket updates
- [x] Payment processing (PayFast integration)

**Automotive Features:**
- [x] Branch entity with location, brands, business hours
- [x] Branch staff assignment with roles
- [x] Vehicle inventory with status tracking (in_stock, reserved, sold)
- [x] Vehicle media gallery with drag-drop upload
- [x] Trade-in appraisal workflow
- [x] Trade-in approval process (threshold-based)
- [x] Trade-in to inventory conversion
- [x] Deal-Vehicle linking with status automation
- [x] Deal-TradeIn linking with value calculations
- [x] Contact branch assignment
- [x] Automotive pipeline (8 stages: Lead → Won/Lost)
- [x] Test drive scheduling
- [x] Finance application processing
- [x] Marketing hub for dealership campaigns

### Active Work

<!-- Current development focus -->

**P0 - Trade-In Auto-Progression:**
- [ ] Auto-progression triggers (PENDING → APPRAISED → APPROVED)
- [ ] Backend progression check on trade-in update
- [ ] Auto-approve below threshold (configurable via tenant settings)
- [ ] Frontend progression feedback (toasts/indicators)
- [ ] Unit tests for progression logic

**P1 - SA Compliance Tracking:**
- [ ] Roadworthy certificate expiry field (60-day validity)
- [ ] NaTIS deadline tracking (21-day transfer warning)
- [ ] Compliance warnings in workflow UI
- [ ] Compliance check endpoint

**P2 - Upcoming Automotive Work:**
- [ ] Contact branch assignment UI
- [ ] Pipeline enhancements
- [ ] Service job tracking
- [ ] F&I products catalog
- [ ] Corporate dashboard

### Out of Scope

<!-- Explicit boundaries -->

- Multi-tenant "CRM vs Automotive" separation — **REMOVED** (now pure automotive platform)
- Feature flags for automotive isolation — **REMOVED** (all tenants are automotive)
- Generic CRM use cases — Not supported (automotive-specific platform)
- Mobile app — Web-first, responsive design
- DMS integration (CDK, Reynolds) — Post-MVP
- Finance house integration (Wesbank, MFC) — Post-MVP

## Context

**Platform Evolution:**
- Originally built as "Zorah CRM" with automotive as optional module
- Feb 2026: Removed all feature flag isolation, became pure automotive platform
- Deleted `requireAutomotiveFeature` middleware, feature flag utilities
- Provisioning endpoint changed from `/enable` to `/setup` (idempotent)
- ~300 lines of conditional logic removed for simplification

**Current Architecture:**
- Single tenant with Branch entity (not parent/child tenants)
- Enables shared contact database across branches
- Allows cross-branch vehicle search
- Corporate layer via role scope (CORPORATE vs BRANCH)

**Key Specifications:**
- `.planning/automotive/` - All automotive planning documents
- `.planning/automotive/ROADMAP.md` - 7-phase implementation roadmap
- `.planning/automotive/TRADE_IN_WORKFLOW_ENHANCEMENT_PLAN.md` - Current work details
- `NOTION_SETUP.md` - Complete Notion workspace setup for tracking
- `CLAUDE.md` - Project-specific coding standards and patterns

**Existing Patterns to Follow:**
- Service layer: Transaction management, error handling, activity logging
- API layer: Fastify routes, Zod validation, pagination
- Frontend: React Query, React Hook Form, shadcn/ui components
- Database: Prisma, compound tenant indexes, soft deletes

## Constraints

- **Production Quality**: Full test coverage (70%+ on new code), proper indexing, audit trails
- **Existing Patterns**: Follow established module patterns exactly
- **Test-Driven**: All new workflows require comprehensive test coverage
- **South African Context**: Compliance with SA vehicle transfer regulations
- **Multi-branch**: All features must work for single branch or 12+ branch groups

## Key Decisions

| Decision | Rationale | Date | Impact |
|----------|-----------|------|--------|
| **Pure automotive platform** | Removed all feature flag complexity, simplified codebase | 2026-02-12 | ~300 lines removed, simpler onboarding |
| Single tenant + Branch | Shared contacts, cross-branch search, simpler than parent/child | 2026-01-21 | Foundation for multi-branch |
| Branch-scoped roles | CORPORATE scope for head office, BRANCH scope for locations | 2026-01-21 | Access control model |
| Trade-in photo slots | 20 photo types, 6 required for compliance | 2026-01 | Ensures complete documentation |
| Auto-progression logic | Status transitions when requirements met | 2026-02 | Reduces manual workflow steps |
| Test-first development | Write tests before implementation | Ongoing | 256 tests, high confidence |

---

## Performance Metrics

**Recent Sprint (Trade-In Workflow):**
- Tasks Completed: 6 phases
- Tests Added: 47 new tests
- Total Tests: 256 passing
- Files Changed: ~25
- Lines Added: ~1,700

**Module Overview:**
- Backend Modules: 46
- Frontend Pages: 38
- Database Models: 160
- API Endpoints: 200+

**Tech Stack:**
| Layer | Technology |
|-------|------------|
| Frontend | React 18 + TypeScript + Vite |
| Backend | Node.js + Fastify + Prisma |
| Database | PostgreSQL (Supabase) |
| State | Zustand + React Query |
| UI | Tailwind CSS + shadcn/ui |
| Mobile | Expo SDK 55 (React Native 0.83) |
| Real-time | Socket.IO + Redis |
| Observability | Pino, Sentry, OpenTelemetry, Prometheus |

---

## Automotive Module Structure

**Backend Modules:**
- `branch` - Branch entity with CRUD
- `branch-staff` - Staff assignment to branches
- `vehicle` - Vehicle inventory management
- `vehicle-media` - Vehicle photo gallery
- `trade-in` - Trade-in appraisal workflow
- `trade-in-media` - Trade-in photo documentation
- `test-drive` - Test drive scheduling
- `test-drive-scheduler` - Test drive calendar
- `finance-application` - Finance application processing
- `fi` - F&I products catalog
- `marketing-hub` - Dealership marketing campaigns
- `part` - Parts inventory
- `part-invoice` - Parts invoicing
- `provisioning` - Tenant setup wizard
- `copilot` - AI-powered assistance

**Frontend Pages:**
- `/branches` - Branch management
- `/vehicles` - Vehicle inventory list/detail
- `/trade-ins` - Trade-in list/detail
- `/deals` - Deal pipeline with automotive extensions
- `/test-drives` - Test drive calendar
- `/settings/automotive` - Automotive-specific settings

---

*Last updated: 2026-02-12 after platform evolution to pure automotive*
