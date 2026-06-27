# DeepOne Auto - Enterprise Automotive CRM

## What This Is

Enterprise automotive CRM customization built on Zorah CRM for Group1 Auto, a multi-brand dealership group with 12+ branches across South Africa. Transforms the existing multi-tenant CRM into a full automotive dealership management system.

## Core Value

**Single unified platform for the entire dealership group.** Head office sees everything, branches operate independently, customers and contacts shared across all locations - enabling cross-branch vehicle search, corporate reporting, and consistent customer experience.

## Current Milestone: v3.0 DeepOne Auto MVP

**Goal:** Deliver a working automotive CRM for Group1 Auto demo with vehicle inventory, trade-in workflow, enhanced deals, and branch-based access control.

**Target capabilities:**
- Branch entity with staff assignment and hierarchical access
- Vehicle inventory with status tracking and media gallery
- Trade-in appraisal workflow with approval process
- Enhanced Deal pipeline with vehicle and trade-in linking
- Service job tracking with parts and invoicing
- F&I product catalog and deal attachment
- Corporate dashboard with cross-branch visibility
- Feature flag isolation from non-automotive tenants

## Requirements

### Core Entities (MVP)

**Branch Management:**
- [x] Branch entity with location, brands, settings
- [ ] Staff assignment to branches (BranchStaff junction)
- [ ] Branch-scoped permissions (CORPORATE vs BRANCH roles)
- [ ] Delegated administration (branch managers invite own staff)

**Vehicle Inventory:**
- [ ] Vehicle entity (VIN, make, model, year, specs, pricing)
- [ ] Vehicle status workflow (in_stock → reserved → sold)
- [ ] Vehicle media gallery (photos, videos, 360 tours)
- [ ] Vehicle transfer between branches
- [ ] Stock number generation

**Trade-In Processing:**
- [ ] Trade-In entity with condition assessment
- [ ] Valuation workflow (market value, offered value, accepted value)
- [ ] Approval workflow for high-value or negative equity
- [ ] Conversion to inventory (TradeIn → Vehicle)
- [ ] Media capture for condition documentation

**Enhanced Deals:**
- [ ] Deal linked to Vehicle and Branch
- [ ] Deal linked to TradeIn (optional)
- [ ] Automotive pipeline stages (Lead → Test Drive → Negotiation → Financing → Delivery)
- [ ] F&I product attachment to deals
- [ ] Commission tracking per deal

**Service Management:**
- [ ] ServiceJob entity with job cards
- [ ] Technician assignment
- [ ] Parts usage tracking
- [ ] Labor and parts cost calculation
- [ ] Service history per vehicle

**F&I Products:**
- [ ] FIProduct catalog (warranties, insurance, protection)
- [ ] DealFIProduct junction with pricing snapshot
- [ ] Commission splits for F&I sales

### Integration Points

- [ ] Existing Contact system (add primaryBranchId)
- [ ] Existing Deal system (add vehicleId, branchId)
- [ ] Existing Activity system (add automotive activity types)
- [ ] Existing Quote/Invoice system (vehicle line items)
- [ ] Existing Notification system (approval workflows)
- [ ] Feature flag on Tenant (automotive.enabled)

### Future Scope (Post-MVP)

- Market Intelligence Agent (price monitoring, competitor analysis)
- DMS integration (CDK, Reynolds, Dealertrack)
- Finance house integration (Wesbank, MFC)
- Reconditioning workflow
- Parts inventory management
- Mobile app for sales floor

## Context

**Architecture Decision:** Single tenant with Branch entity (not parent/child tenants)
- Enables shared contact database
- Allows cross-branch vehicle search
- Corporate layer via role scope, not separate tenant

**Key Specifications:**
- `.planning/DEEPONE_AUTO_SPECIFICATION.md` - Full entity specs and workflows
- `.planning/ENTERPRISE_AUTH_SPECIFICATION.md` - Hierarchical auth model
- `.planning/ENTITY_RELATIONSHIPS_AND_ISOLATION.md` - Integration design
- `.planning/REUSABLE_COMPONENTS_ANALYSIS.md` - What to reuse from codebase

**Existing Patterns to Follow:**
- Service layer: Transaction management, error handling, activity logging
- API layer: Fastify routes, Zod validation, pagination
- Frontend: React Query, React Hook Form, shadcn/ui components
- Database: Prisma, compound tenant indexes, soft deletes

## Constraints

- **Tenant Isolation**: Automotive features invisible to non-automotive tenants (404 not 403)
- **No Core Entity Changes**: Use optional FKs and relationships, not new fields on core entities
- **Production Quality**: Full test coverage, proper indexing, audit trails
- **Existing Patterns**: Follow established module patterns exactly
- **Demo Ready**: Must be deployable for Group1 Auto demo

## Key Decisions

| Decision | Rationale | Date |
|----------|-----------|------|
| Single tenant + Branch | Shared contacts, cross-branch search, simpler than parent/child | 2026-01-21 |
| Feature flags for isolation | 404 response hides feature existence from non-automotive | 2026-01-21 |
| Optional FKs on core entities | Minimal schema impact, relationships via foreign keys | 2026-01-21 |
| Branch-scoped roles | CORPORATE scope for head office, BRANCH scope for locations | 2026-01-21 |

---
*Last updated: 2026-01-21 - DeepOne Auto MVP initialization*
