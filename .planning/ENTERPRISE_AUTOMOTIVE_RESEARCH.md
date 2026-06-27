# Enterprise Automotive Dealership Research: Zorah CRM Platform Analysis

**Researched:** 2026-01-21
**Domain:** Multi-tenant CRM platform evaluation for enterprise automotive dealership customization
**Confidence:** HIGH (based on direct codebase analysis and planning documentation)

## Executive Summary

Zorah CRM is a **production-ready multi-tenant SaaS CRM platform** with sophisticated architecture designed for businesses of all sizes. The platform demonstrates **strong foundational capabilities** for enterprise customization, particularly around multi-tenancy, permissions, and modular extensibility.

**Key Strengths for Enterprise Use:**
- Mature multi-tenant architecture with tenant hierarchy support (parent/child relationships)
- Flexible permissions system with role-based access control
- Extensive custom fields infrastructure for domain-specific data
- Module-based architecture allowing feature enablement per tenant
- Real-time collaboration features (WebSocket, assignments, notifications)
- Established patterns for integrations and webhooks

**Primary Gaps for Automotive:**
- No industry-specific modules (vehicles, service, inventory)
- No workspace/branch-level isolation within tenants
- Limited hierarchical permission scoping (group-level vs branch-level)
- No built-in AI agents (group automations exist but basic)

**Strategic Recommendation:** Build enterprise automotive features as **tenant-scoped customizations** using existing extensibility patterns rather than forking the codebase. The platform's architecture supports this approach well.

---

## 1. Multi-Tenancy Architecture

### Current Implementation: ROW-LEVEL ISOLATION (HIGH Confidence)

**Database Strategy:** Shared PostgreSQL database with tenant_id column filtering
- **Implementation:** `backend/prisma/schema.prisma` - All core entities include `tenantId` field
- **Isolation:** Middleware-enforced (`backend/src/middleware/tenantContext.ts`)
- **Resolution Priority:**
  1. X-Tenant-ID or X-Tenant-Slug header (authenticated requests)
  2. Subdomain extraction (e.g., `acme.zorahcrm.com`)
  3. Custom domain lookup

**Tenant Hierarchy Support: YES (HIGH Confidence)**
```prisma
model Tenant {
  id             String      @id @default(uuid())
  parentTenantId String?     @map("parent_tenant_id")
  isReseller     Boolean     @default(false) @map("is_reseller")
  type           TenantType  @default(client)  // platform, partner, client

  parentTenant   Tenant?     @relation("TenantHierarchy", fields: [parentTenantId], references: [id])
  childTenants   Tenant[]    @relation("TenantHierarchy")
}
```

**What This Means for Automotive:**
- ✅ Parent "DealerGroup" tenant can have child "Branch" tenants
- ✅ Reseller flag supports MSP/white-label scenarios
- ⚠️ Parent-child relationship exists but no built-in cross-tenant reporting
- ⚠️ No workspace concept within a single tenant (all users see all data filtered by access level)

### Tenant Configuration: JSON-BASED (HIGH Confidence)

**Per-Tenant Customization:**
```prisma
model Tenant {
  settings       Json  @default("{}")        // Operational settings
  branding       Json  @default("{}")        // Logo, colors, theme
  featureFlags   Json  @default("{}")        // Module enablement
}
```

**Custom Domains:** Fully supported via `customDomain` field with DNS-based tenant resolution

**Implications:**
- ✅ Can store dealership-specific config (OEM brand, region, service types)
- ✅ Feature flags enable/disable modules per tenant
- ⚠️ No schema enforcement for settings (JSON blob, not typed fields)

---

## 2. Module Structure & Extensibility

### Existing Modules (HIGH Confidence)

**Core CRM (32 modules analyzed):**
```
/backend/src/modules/
├── contacts/              # Contact management with custom fields
├── companies/             # Company/account management
├── deals/                 # Sales pipeline with stages
├── activities/            # Tasks, calls, meetings, notes
├── quotes/                # Quote builder with PDF generation
├── invoices/              # Invoice lifecycle management
├── products/              # Product catalog with dynamic pricing
├── pipelines/             # Configurable sales pipelines
├── custom-fields/         # CRM-wide custom field definitions
├── pipeline-fields/       # Pipeline-specific custom fields
└── ...
```

**Communication & Collaboration:**
```
├── inbox/                 # Unified inbox (email, SMS, social)
├── email/                 # IMAP/SMTP/OAuth email integration
├── chatwoot/              # Multi-channel messaging (WhatsApp, etc.)
├── channels/              # Communication channel management
├── team-channels/         # Internal Slack-like team chat
├── notifications/         # Real-time notification system
└── ...
```

**Automation & Intelligence:**
```
├── sequences/             # Email automation/drip campaigns
├── group-automations/     # Contact group-based automations
├── scheduler/             # Appointment booking system
├── smart-filters/         # Dynamic filtering engine
└── ...
```

**Integration & Data:**
```
├── integrations/          # OAuth connection management
├── data-builder/          # Custom tables (Airtable-like)
├── settings/              # Tenant configuration
├── payments/              # PayFast integration (South Africa)
└── tenant-billing/        # Subscription billing
```

### Module Pattern: CONSISTENT (HIGH Confidence)

**Every module follows:**
```
modules/{domain}/
├── {domain}.routes.ts      # Fastify route definitions
├── {domain}.controller.ts  # Request/response handling
├── {domain}.service.ts     # Business logic
└── {domain}.schema.ts      # Zod validation + TypeScript types
```

**What This Means for Automotive:**
- ✅ Can add new modules following established pattern
- ✅ Modules are independently testable and deployable
- ✅ Clear separation of concerns (routes → controller → service → data)
- ⚠️ No module registry or dynamic loading (must register in app.ts)

### Custom Fields: POWERFUL (HIGH Confidence)

**Two-Tier System:**

1. **CRM Custom Fields** - Entity-scoped (Contacts, Companies, Deals)
   ```prisma
   model CrmCustomFieldDefinition {
     entityType  CrmEntityType       // contact, company, deal
     fieldKey    String               // Unique identifier
     fieldType   CrmCustomFieldType   // text, number, select, date, etc.
     options     Json?                // For select/multi-select
     isRequired  Boolean
     minValue    Float?
     maxValue    Float?
   }
   ```

2. **Pipeline Fields** - Pipeline-scoped (Deal workflow-specific)
   ```prisma
   model PipelineFieldDefinition {
     pipelineId  String
     fieldType   CrmCustomFieldType
     // Same flexibility as CRM fields
   }
   ```

**Supported Field Types:**
- text, textarea, number, email, phone, url
- select, multi_select, date, datetime, checkbox, currency
- Validation rules per field type

**Storage:** JSON column on entity (e.g., `Deal.customFields`, `Deal.pipelineFields`)

**Implications for Automotive:**
- ✅ Can add VIN, make, model, year, mileage as custom fields
- ✅ Service-specific fields can be pipeline-scoped
- ✅ No schema migrations needed for new fields (stored in JSON)
- ⚠️ JSON storage limits advanced querying (no index on custom field values)

---

## 3. User & Permission System

### Permissions: ROLE-BASED WITH ACCESS LEVELS (HIGH Confidence)

**Three-Layer Model:**

**Layer 1: Roles** (Tenant-scoped)
```prisma
model Role {
  tenantId    String?     // null = system role (Owner, Admin)
  name        String
  permissions Json        // { "contacts": ["read", "create"], "deals": ["*"] }
  isSystem    Boolean     // Owner, Admin are system roles
}
```

**Layer 2: Data Access Levels** (`backend/src/utils/dataAccess.ts`)
```typescript
type DataAccessLevel = 'own' | 'team' | 'all'

// Owner/Admin → 'all'    (see all tenant data)
// Manager    → 'team'    (see team data - TODO: workspace support)
// User       → 'own'     (see only owned records)
```

**Layer 3: Permission Checks** (`backend/src/utils/permissions.ts`)
```typescript
hasPermission(permissions, resource, action)
// Supports wildcards: { "*": ["*"] } for Owner
// Granular: { "contacts": ["read", "update"], "deals": ["read"] }
```

**Tenant User Relationship:**
```prisma
model TenantUser {
  tenantId  String
  userId    String
  roleId    String
  isOwner   Boolean   // Tenant owner flag
}
```

### Current Limitations for Enterprise (MEDIUM Confidence)

**No Branch/Workspace Scoping:**
- Access levels are `all`, `team`, or `own`
- No concept of "branch" or "workspace" within tenant
- Manager role has TODO comment: "treat as 'all' until we have teams"

**No Hierarchical Permissions:**
- Cannot define "Group Manager sees all branches, Branch Manager sees one branch"
- No delegation model (regional manager → dealership manager → sales rep)

**What Exists:**
- ✅ Role-based permissions with wildcards
- ✅ Owner designation per tenant
- ✅ Access level filtering in queries (`buildAccessFilter()`)
- ⚠️ Team/workspace concept planned but not implemented

**Implications for Automotive:**
- ✅ Can create roles: DealershipOwner, ServiceManager, SalesRep, etc.
- ✅ Permission system supports granular resource access
- ❌ Need to build: Branch/location concept within tenant
- ❌ Need to build: Hierarchical permission scoping

---

## 4. AI Agent Architecture

### Current State: BASIC AUTOMATION (MEDIUM Confidence)

**Group Automations** (`backend/src/modules/group-automations/`)

**Trigger Types:**
```typescript
enum AutomationTrigger {
  on_group_enter  // Contact added to group
  on_group_leave  // Contact removed from group
}
```

**Action Types:**
```typescript
enum AutomationAction {
  start_sequence       // Enroll in email sequence
  send_notification    // Notify team member
  update_field         // Update contact field
  webhook              // Call external webhook
}
```

**How It Works:**
1. Contact joins/leaves a ContactGroup (static or smart)
2. GroupAutomation checks for active automations
3. Action executed via background job (Cloud Tasks)
4. Execution logged in `AutomationExecution` table

**What This Is NOT:**
- ❌ Not conversational AI (no LLM integration)
- ❌ Not agent-based (no autonomous decision-making)
- ❌ Not multi-step workflows (single trigger → single action)

### AI/Agent Opportunities (LOW Confidence - Hypothetical)

**Existing Infrastructure to Leverage:**
- WebSocket service for real-time updates
- Background job system (Cloud Tasks) for async processing
- Notification system for multi-channel delivery
- Inbox module with conversation context

**Pattern to Follow:**
```
/backend/src/modules/ai-agents/
├── agent.routes.ts
├── agent.controller.ts
├── agent.service.ts        # Orchestration
├── agent.schema.ts
├── providers/
│   ├── openai.provider.ts
│   └── anthropic.provider.ts
└── agents/
    ├── lead-qualifier.agent.ts
    └── service-scheduler.agent.ts
```

**Integration Points:**
- Inbox: Process inbound messages, suggest responses
- Deals: Score leads, suggest next actions
- Scheduler: Intelligently book service appointments

**What's Missing:**
- ❌ No LLM provider integrations
- ❌ No agent state management
- ❌ No prompt templates or knowledge base
- ❌ No agent-to-agent communication

---

## 5. Integration Layer

### Existing Integrations (HIGH Confidence)

**Communication:**
| Integration | Type | Scope | Status |
|-------------|------|-------|--------|
| Gmail | OAuth2 | Per-user | Production |
| Outlook | OAuth2 | Per-user | Production |
| IMAP/SMTP | Credentials | Per-user | Production |
| Chatwoot | Platform API | Tenant-level | Production |
| WhatsApp | Via Chatwoot | Tenant-level | Production |
| SMS | Via Chatwoot | Tenant-level | Production |
| Facebook/Instagram | Via Chatwoot | Tenant-level | Production |

**Productivity:**
| Integration | Type | Scope | Status |
|-------------|------|-------|--------|
| Google Calendar | OAuth2 | Per-user | Production |
| Zoom | OAuth2 | Per-user | Production |

**Payments:**
| Integration | Type | Scope | Status |
|-------------|------|-------|--------|
| PayFast | Merchant credentials | Tenant-level | Production (2026-01-21) |

**Infrastructure:**
| Service | Purpose | Status |
|---------|---------|--------|
| Google Cloud Storage | File uploads | Production |
| Google Cloud Tasks | Background jobs | Production |
| PostgreSQL (Supabase) | Database | Production |
| Socket.IO | WebSockets | Production |

### Webhook System (HIGH Confidence)

**Inbound Webhooks:**
```
POST /webhooks/chatwoot          # Message events, conversation updates
POST /webhooks/payfast/itn       # Payment notifications
```

**Security:**
- Chatwoot: HMAC-SHA256 signature verification with timing-safe comparison
- PayFast: MD5 signature + IP whitelist
- Generic pattern for webhook signature validation

**Outbound Webhooks:**
- Group automation action type: `webhook`
- Can trigger external systems on contact group changes

**Implementation Pattern:**
```typescript
// backend/src/modules/{integration}/webhook.service.ts
export class WebhookService {
  async verifySignature(payload, signature) { }
  async processWebhook(data) { }
}
```

### API Structure (HIGH Confidence)

**REST API:**
- Fastify-based with modular route registration
- JWT authentication with refresh token rotation
- Tenant context via middleware
- Zod schema validation

**Public Endpoints:**
```
GET  /q/:token           # Public quote page
GET  /i/:token           # Public invoice page
GET  /book/:slug/:id     # Public booking page
POST /booking/cancel     # Cancel booking
```

**Webhook Endpoints:**
```
POST /webhooks/chatwoot
POST /webhooks/payfast/itn
```

**Authenticated Endpoints:**
```
/api/contacts
/api/deals
/api/quotes
/api/inbox
... (30+ modules)
```

**What This Means for Automotive:**
- ✅ Can add DMS integration module following webhook pattern
- ✅ Can expose automotive-specific public endpoints
- ✅ Webhook infrastructure supports OEM portal callbacks
- ⚠️ No GraphQL or batch operation support

---

## 6. Frontend Architecture

### Technology Stack (HIGH Confidence)

**Core:**
- React 18.3.1 with React Router 6.28.0
- Vite 5.4.10 (build tool + dev server)
- TypeScript 5.6-5.7 (strict mode)

**State Management:**
- TanStack Query 5.60.0 (server state, caching)
- Zustand 5.0.0 (local UI state)
- Socket.IO client 4.8.3 (WebSocket)

**UI Framework:**
- Tailwind CSS 3.4.14
- Radix UI primitives (17 packages)
- Lucide React icons
- shadcn/ui component library pattern

**Forms & Validation:**
- React Hook Form 7.53.0
- Zod 3.23.8 (shared with backend)

### Page Structure (HIGH Confidence)

**90 page components** with lazy loading via code splitting

**Layout:**
```
<Layout>                        # Sidebar + header
  <ProtectedRoute>             # Auth guard
    <Suspense>                 # Loading state
      <Page />                 # Lazy-loaded page
    </Suspense>
  </ProtectedRoute>
</Layout>
```

**Key Pages:**
```
/dashboard              # Analytics dashboard
/contacts              # Contact list + detail
/deals                 # Pipeline Kanban view
/inbox                 # Unified communications
/quotes                # Quote builder
/products              # Product catalog
/settings              # Multi-tab settings
```

### Tenant-Specific UI (MEDIUM Confidence)

**Branding Support:**
```typescript
// Stored in Tenant.branding JSON
{
  logo?: string
  primaryColor?: string
  accentColor?: string
  theme?: 'light' | 'dark'
}
```

**Implementation:**
- `AccentColorProvider` applies tenant colors
- `useTheme` hook manages theme state
- Custom domain support for white-labeling

**What's Possible:**
- ✅ Per-tenant logo, colors, favicon
- ✅ Custom domain (e.g., crm.dealership.com)
- ⚠️ Limited layout customization (no page builder)
- ⚠️ No per-tenant component overrides

**Implications for Automotive:**
- ✅ Can brand CRM with dealership identity
- ✅ OEM-specific color schemes per tenant
- ❌ Cannot customize page layouts without code changes
- ❌ No dynamic form builder for service intake

---

## 7. Data Model Analysis

### Key Entities (HIGH Confidence)

**Core CRM:**
```prisma
Contact
  - firstName, lastName, email, phone
  - customFields: Json
  - Financial denormalization: totalRevenue, outstandingBalance
  - Consent fields: emailConsent, doNotEmail

Company
  - name, domain, industry, size
  - customFields: Json
  - Same ownership model as Contact

Deal
  - Pipeline-based with stages
  - customFields + pipelineFields (two-tier)
  - Product linking with dynamic pricing
  - Multi-contact support (DealContact junction)
  - Multi-assignee support (DealAssignee junction)

Activity
  - Polymorphic: task, note, call, meeting, email
  - Event tracking: quote_event, invoice_event, deal_event
  - Linked to Contact, Company, Deal, Conversation
```

**Products & Pricing:**
```prisma
Product
  - Base pricing + tax
  - Quantity tiers (volume pricing)
  - Dynamic variables (ProductVariable)
  - Category: services, software, hardware, subscription

ProductVariable
  - Configurable inputs for dynamic pricing
  - Impact types: fixed, percentage, multiplier
  - Conditional logic support
```

**Communications:**
```prisma
Conversation
  - Multi-channel: email, sms, whatsapp, facebook, etc.
  - Assignment to user
  - Status: open, closed, archived
  - Linked to Contact

Message
  - Belongs to Conversation
  - isPrivate flag (internal notes)
  - Attachments, email headers

InboxFolder (manual, smart)
InboxTag (many-to-many with conversations)
```

**Groups & Automation:**
```prisma
ContactGroup
  - Type: static (manual) or smart (dynamic filter)
  - filterCriteria: Json (for smart groups)
  - Used by GroupAutomation and InboxFolder inheritance

GroupAutomation
  - Trigger: on_group_enter, on_group_leave
  - Action: start_sequence, send_notification, update_field, webhook
  - Execution history tracked
```

### Automotive-Relevant Patterns (MEDIUM Confidence)

**What Exists That's Useful:**

1. **Product as Vehicle Template:**
   - Could model vehicle makes/models as products
   - ProductVariable for trim, options, packages
   - Quantity tiers for volume discounts
   - ⚠️ Not designed for inventory tracking (no stock levels)

2. **Deal as Sale/Service:**
   - Pipeline per process (New Sale, Trade-In, Service)
   - Pipeline fields for deal-specific data (VIN, mileage)
   - Multi-contact for co-buyers
   - ⚠️ No concept of units/inventory items

3. **Contact Financial Denormalization:**
   - `totalRevenue`, `outstandingBalance` already computed
   - Could extend with `lifetimeServiceValue`, `lastServiceDate`
   - Pattern: Update via service, cache in Contact table

4. **Booking System:**
   - Existing scheduler supports appointments
   - Paid appointment support (deposits, full payment)
   - Calendar integration (Google Calendar, Zoom)
   - ⚠️ No recurring service schedule tracking

**What's Missing for Automotive:**

- ❌ No Vehicle entity (would need custom table or extend Product)
- ❌ No Inventory management (stock levels, location)
- ❌ No Service history (repair orders, parts used)
- ❌ No Trade-in appraisal workflow
- ❌ No F&I products (warranty, protection plans)
- ❌ No DMS integration module

---

## 8. Deployment & Infrastructure

### Current Deployment (HIGH Confidence)

**Platform:** Google Cloud Run (serverless containers)
- Backend: Fastify server in container
- Frontend: Static build (Vite output) - likely Cloud Storage + CDN
- Database: Supabase PostgreSQL with connection pooler

**Required Services:**
```
DATABASE_URL          # Supabase pooler (port 6543, pgbouncer=true)
DIRECT_URL            # Direct connection for migrations (port 5432)
SUPABASE_URL          # Supabase API
GCP_PROJECT_ID        # Google Cloud project
GCS_BUCKET            # File storage bucket
```

**Optional Services (with graceful degradation):**
```
GOOGLE_CLIENT_ID      # Gmail/Calendar OAuth
MICROSOFT_CLIENT_ID   # Outlook OAuth
ZOOM_CLIENT_ID        # Zoom integration
CHATWOOT_BASE_URL     # Multi-channel messaging
SMTP_HOST             # Fallback email sending
```

### Scaling Considerations (MEDIUM Confidence)

**Current Limits:**
- ✅ Horizontal scaling: Stateless Fastify servers
- ✅ Database pooling: PgBouncer via Supabase
- ❌ Rate limiting: In-memory (not distributed)
- ❌ WebSocket: Single server (needs Redis adapter for multi-instance)
- ❌ Background jobs: Cloud Tasks (Google-specific)

**Known Issues (from CONCERNS.md):**
- Rate limiting won't work across multiple instances (needs Redis)
- Background jobs optional but critical features depend on them
- No database connection pooling tuning documented
- No APM or query performance monitoring

**What This Means for Enterprise:**
- ✅ Can scale horizontally with Cloud Run
- ⚠️ Need Redis for distributed rate limiting + WebSocket
- ⚠️ Need APM before scaling (no performance baseline)
- ⚠️ Dependency on Google Cloud (GCS, Cloud Tasks)

### Environment Configuration (HIGH Confidence)

**Development:**
```bash
# Backend: backend/.env (validated with Zod schema)
# Frontend: frontend/.env (VITE_ prefixed variables)
```

**Production:**
- Environment variables in Cloud Run
- Secrets management via Google Secret Manager (inferred)
- Feature flags per tenant in `Tenant.featureFlags` JSON

**Multi-Environment Support:**
- ✅ Development mode with hot reload (tsx + Vite)
- ✅ Production optimizations (compiled TypeScript, minified frontend)
- ⚠️ No staging/QA environment configuration documented

---

## Strategic Assessment: Enterprise Automotive Feasibility

### What Works Out-of-the-Box

**✅ Strong Foundation:**
1. **Multi-Tenancy:** Parent/child tenant hierarchy supports dealer group structure
2. **Permissions:** Role-based system can model dealership roles
3. **Custom Fields:** Can extend entities with automotive-specific data without schema changes
4. **Communication:** Unified inbox handles customer interactions across channels
5. **Workflow:** Pipeline system supports sales and service processes
6. **Integration:** Webhook infrastructure ready for DMS/OEM portals

**✅ Proven Patterns:**
- Module-based architecture with clear separation of concerns
- Service layer for business logic reuse
- Real-time updates via WebSocket
- Background job processing for async operations
- Public endpoints for customer-facing pages

### What Needs to Be Built

**🔨 Critical for Automotive:**

1. **Vehicle Entity & Inventory:**
   - New module: `/modules/vehicles/`
   - Schema: `model Vehicle` with VIN, make, model, year, stock number
   - Inventory tracking (new, used, service loaner)
   - Vehicle-to-Deal relationship

2. **Branch/Location Concept:**
   - Extend `Tenant` or create `Branch` entity
   - Update `buildAccessFilter()` for branch-scoped data access
   - UI selector for branch context switching

3. **Service Module:**
   - Repair order (RO) entity
   - Parts catalog and usage tracking
   - Service history linked to Vehicle and Contact
   - Recurring service reminders

4. **DMS Integration:**
   - New module: `/modules/dms-integration/`
   - Webhook handlers for DMS events
   - API client for DMS sync (vehicles, customers, ROs)

5. **F&I Products:**
   - Extend Product model or create separate entity
   - Warranty, protection plan, aftermarket products
   - Compliance tracking (Truth in Lending, etc.)

**🔨 Nice-to-Have for Enterprise:**

1. **AI Agents:**
   - Lead qualification agent
   - Service appointment scheduling agent
   - Follow-up automation beyond basic sequences

2. **Advanced Reporting:**
   - Cross-branch analytics
   - OEM reporting requirements
   - Executive dashboards

3. **Hierarchical Permissions:**
   - Group-level vs branch-level access
   - Regional manager → dealership manager → rep hierarchy

### Recommended Approach: TENANT-SCOPED CUSTOMIZATION

**Strategy:** Build automotive features as **modules within the existing platform**, enabled via feature flags per tenant.

**Why This Works:**
1. ✅ Leverages existing multi-tenant infrastructure
2. ✅ Uses proven module pattern for maintainability
3. ✅ Can share core CRM features (contacts, deals, inbox)
4. ✅ Feature flags control which tenants see automotive features
5. ✅ Avoids forking codebase (easier to maintain)

**Implementation Plan:**

**Phase 1: Core Automotive Data Model**
```
/backend/src/modules/
├── vehicles/               # Vehicle entity, inventory management
├── branches/               # Branch/location within tenant
└── service-history/        # Repair orders, service tracking
```

Update `Tenant.featureFlags`:
```json
{
  "automotive": true,
  "modules": {
    "vehicles": true,
    "service": true,
    "branches": true
  }
}
```

**Phase 2: DMS Integration**
```
/backend/src/modules/
└── dms-integration/
    ├── providers/
    │   ├── dealertrack.provider.ts
    │   ├── cdk.provider.ts
    │   └── reynolds.provider.ts
    └── webhook.service.ts
```

**Phase 3: Automotive-Specific Workflows**
- Sales pipeline templates (new/used/lease)
- Service scheduling automation
- Trade-in appraisal workflow
- F&I product quoting

**Phase 4: AI Enhancements**
- Lead scoring for automotive context
- Service recommendation engine
- Intelligent appointment booking

**Frontend Customization:**
```
/frontend/src/pages/
├── Vehicles.tsx            # Vehicle inventory page
├── VehicleDetail.tsx       # Vehicle detail + history
├── ServiceSchedule.tsx     # Service calendar
└── BranchSettings.tsx      # Branch configuration
```

Conditional rendering based on feature flags:
```typescript
const { featureFlags } = useTenant();
if (featureFlags.automotive) {
  // Show automotive-specific UI
}
```

### Risk Assessment

**🟢 Low Risk:**
- Multi-tenant isolation (proven, tested pattern)
- Module extensibility (follows established conventions)
- Custom fields (already used throughout platform)

**🟡 Medium Risk:**
- Branch-scoped permissions (requires dataAccess.ts modification)
- WebSocket scaling (needs Redis for multi-instance)
- DMS integration reliability (depends on vendor APIs)

**🔴 High Risk:**
- Performance at scale (no APM, untested with enterprise load)
- Background job dependency (Cloud Tasks required, no fallback)
- Test coverage gaps (core modules untested per CONCERNS.md)

**Mitigation:**
- ✅ Add comprehensive tests before automotive features
- ✅ Implement APM and establish performance baselines
- ✅ Add Redis for distributed rate limiting and WebSocket
- ✅ Build staging environment mirroring production

---

## Open Questions

### Technical Clarifications Needed:

1. **Parent Tenant Access:**
   - Can parent tenant users query child tenant data?
   - Is there cross-tenant reporting capability?
   - How are parent tenant settings inherited by children?

2. **Module Enablement:**
   - How are feature flags currently used?
   - Can modules be dynamically registered based on feature flags?
   - Are there examples of tenant-specific modules?

3. **Branch/Workspace:**
   - Was workspace concept planned? (dataAccess.ts has TODO)
   - Best pattern: Separate entity or extend TenantUser?
   - Impact on existing queries if branch filter added?

4. **Performance Limits:**
   - What's the largest tenant by record count?
   - Any load testing results available?
   - Database query performance characteristics?

5. **Background Jobs:**
   - Can Cloud Tasks be replaced with BullMQ/Redis?
   - What's the job failure/retry strategy?
   - How are long-running jobs handled?

### Business/Product Clarifications:

1. **Target Automotive Customers:**
   - Single dealerships or dealer groups?
   - Independent vs franchise dealers?
   - New/used sales, service, both?

2. **DMS Integration Scope:**
   - Which DMS systems to prioritize?
   - Read-only sync or bi-directional?
   - Real-time vs batch sync?

3. **Data Migration:**
   - Import from existing CRM/DMS?
   - Historical data requirements?
   - Customer consent for contact transfer?

4. **Compliance Requirements:**
   - GDPR (contact consent tracking exists)
   - CCPA, automotive-specific regulations?
   - Data retention policies (configurable per tenant)?

---

## Sources

### Primary (HIGH confidence)
- Prisma Schema: `/backend/prisma/schema.prisma` (33,310 lines analyzed)
- Architecture Documentation: `.planning/codebase/ARCHITECTURE.md`
- Stack Documentation: `.planning/codebase/STACK.md`
- Structure Documentation: `.planning/codebase/STRUCTURE.md`
- Integration Audit: `.planning/codebase/INTEGRATIONS.md`
- Concerns Audit: `.planning/codebase/CONCERNS.md`
- Project Overview: `.planning/PROJECT.md`

### Secondary (HIGH confidence)
- Tenant Context Middleware: `backend/src/middleware/tenantContext.ts`
- Data Access Utils: `backend/src/utils/dataAccess.ts`
- Permission Utils: `backend/src/utils/permissions.ts`
- Custom Field Service: `backend/src/modules/custom-fields/custom-field.service.ts`
- Group Automation Service: `backend/src/modules/group-automations/group-automation.service.ts`
- Tenant Service: `backend/src/modules/tenants/tenant.service.ts`
- App Router: `frontend/src/App.tsx`

### Codebase Exploration (HIGH confidence)
- Backend modules: 32 modules analyzed
- Frontend pages: 90 page components identified
- Environment configuration: `.env.example` reviewed
- Database schema: 80+ models analyzed

---

## Metadata

**Confidence breakdown:**
- Multi-tenancy architecture: HIGH (direct schema + middleware analysis)
- Module structure: HIGH (filesystem + pattern analysis)
- Permissions system: HIGH (code + schema review)
- AI/automation: MEDIUM (code exists but limited scope)
- Automotive feasibility: MEDIUM (extrapolated from existing patterns)
- Performance/scaling: LOW (no production metrics available)

**Research date:** 2026-01-21
**Codebase state:** Git commit `044df254` (main branch)
**Valid until:** 30 days (stable codebase, slow-moving architecture)

**Recommended next steps:**
1. Validate parent tenant access patterns with codebase owner
2. Prototype branch/location concept (extend vs new entity)
3. Define DMS integration priority list
4. Establish performance baselines with APM
5. Create automotive feature specification document
