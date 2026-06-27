# Claude Code Project Memory

This file contains project-specific context for Claude Code. It is automatically read at the start of each session.

---

## NSA Fork — Read This First

**This is `NSA-crm`, a client fork of `zorah-crm-core`.** Most of this CLAUDE.md was inherited from the parent automotive platform and is still accurate as a description of the codebase patterns. What's different:

- **Vertical**: NSA Security Consultants (SA-based security firm — exec protection, armed escorts, guarding). Not automotive.
- **Tenant**: `NSA Security Consultants` (slug `nsa-security`). Login `joseph@zorah.ai` / `Dealer2026!Access`.
- **Local DB**: `postgresql://postgres:postgres@localhost:5432/zorah` (not Supabase).
- **Upstream remote**: `upstream` → `/Users/nicholassandu/zorah-crm-core` (local file remote). Workflow recipe in `.planning/UPSTREAM_WORKFLOW.md`.
- **Demo build plan**: `.planning/NSA_DEMO_BUILD.md` — two workflows (quote automation + contractor staffing). If a feature isn't in there, don't build it for the demo.

### Where to put new code

| Type of change | Goes in… |
|---|---|
| New shared model/field/enum, generic helper in `ai-services`, bug in shared module | **`zorah-crm-core`** (upstream first, then `git fetch upstream && git merge upstream/master`) |
| Inert back-reference on a shared model (e.g. `Tenant.contractorAssignments ContractorAssignment[]`) | This repo, marked with `// Security Module (NSA fork)` |
| NSA-specific table/service/route/page | `backend/src/modules/security-*/` or `frontend/src/pages/security/` |

See `CONTRIBUTING.md` for the rule details and `.planning/UPSTREAM_WORKFLOW.md` for the literal commands.

### Security module schema

`backend/prisma/schema.prisma` has a `// ============ Security Module ============` banner at the end. Everything between the opening and closing banners is NSA-specific and removable in one sweep. Three models: `ContractorProfile` (1:1 with `Contact`, contactType=contractor), `ContractorAssignment`, `SecurityQuoteRequest`.

### What's hidden from the sidebar

`frontend/src/lib/constants.ts` — `NAVIGATION_ITEMS` and `NAV_GROUPS` only expose: Dashboard, Inbox, Quote Requests, Jobs (relabel of Deals), Calendar, Contractors, Contacts, Quotes, Invoices, Settings. Everything else is commented out with `// DEMO: hidden` markers. Re-enabling is one line per item.

`/security/quote-requests`, `/security/calendar`, `/security/contractors` resolve to a `SecurityPlaceholder` stub until Phases 2/4/5 build the real pages.

### Do NOT

- Call `/automotive/provisioning/setup` against the NSA tenant — core's provisioning service now refuses to run unless `featureFlags.automotive.enabled === true`.
- Run `prisma migrate dev` against core's database — core is a library. Generate migrations there with `migrate diff`; apply them in NSA.
- Push back to `upstream` from this repo. Make the change in core directly and pull it in.

### Patterns to know (Phase 4 surprises)

These are facts about the inherited codebase that look like bugs at first glance but aren't. Save yourself the head-scratch:

- **`messages` table has no `sender_email` column.** Sender info lives on the parent `Conversation` (`sender_email`, `sender_name`) for inbound, or via `sent_by` (User FK) for outbound. The `Message` model only carries `content`, `direction`, `channel`, `sent_by`. Don't try to write `sender_email` into a message row — Postgres will reject the column.
- **`usePipeline(id)` hook returns `{ pipeline, stages, summary }`, not just `Pipeline`.** Reach for `pipelineData?.pipeline?.name` not `pipelineData?.name`. TypeScript catches it but several places in the codebase use this hook and the wrapping shape is non-obvious.
- **`toQuoteResponse()` in `modules/quotes/quote.service.ts` doesn't include `dealId` or `contactId` in the JSON response by default**, even when set in the DB. If you need them on the wire, include the related rows in the Prisma query and read from there. The DB rows are correctly populated — it's a response-mapper omission. Don't trust the `GET /quotes/:id` response for relation IDs without verifying.

---

## Project Overview (inherited)

**Zorah Automotive Platform** - A multi-tenant dealership management platform for automotive businesses.

This platform focuses exclusively on automotive operations including trade-in management, vehicle inventory, test drives, quotes, and dealership workflows. It was recently pivoted from a general-purpose CRM to a specialized automotive solution.

| Layer | Technology | Location |
|-------|------------|----------|
| Frontend | React 18 + TypeScript + Vite | `/frontend` |
| Backend | Node.js + Express + Prisma | `/backend` |
| Database | PostgreSQL | Supabase hosted |
| State | Zustand + React Query | Frontend |
| UI | Tailwind CSS + shadcn/ui | Frontend |

---

## Code Quality Commands

### Pre-Commit Hooks (Automatic)

Pre-commit hooks are configured via Husky + lint-staged. When you commit, the following runs automatically on staged files:

1. **Prettier** - Formats code
2. **ESLint** - Fixes lint issues

If either fails, the commit is blocked. This prevents CI failures.

```bash
# To bypass hooks in emergencies (not recommended):
git commit --no-verify -m "message"
```

### Root Commands (run from project root)

```bash
# Run checks across both frontend and backend
npm run lint          # Lint both
npm run format        # Format both
npm run format:check  # Check formatting (CI use)
npm run typecheck     # Type check both
npm run test          # Test both
```

### Frontend Commands (run from `/frontend`)

```bash
# Formatting
npm run format        # Format all files with Prettier
npm run format:check  # Check formatting (CI use)

# Linting
npm run lint          # Check for ESLint issues
npm run lint:fix      # Auto-fix what's fixable

# Type Checking
npm run typecheck     # Run TypeScript compiler check

# Build
npm run build         # Production build (includes type check)
npm run dev           # Development server (port 5173)
```

### Backend Commands (run from `/backend`)

```bash
# Formatting
npm run format        # Format all files with Prettier
npm run format:check  # Check formatting (CI use)

# Linting
npm run lint          # Check for ESLint issues
npm run lint:fix      # Auto-fix what's fixable

# Type Checking
npm run typecheck     # Run TypeScript compiler check

# Build & Run
npm run build         # Compile TypeScript
npm run dev           # Development server (port 4000)
```

### Manual Pre-Commit (if hooks fail)

If you need to manually check before committing:
```bash
# From project root
npm run format:check && npm run lint && npm run typecheck
```

---

## Code Style Rules

### Prettier Configuration (`.prettierrc`)

| Setting | Value | Meaning |
|---------|-------|---------|
| `semi` | `false` | No semicolons |
| `singleQuote` | `true` | Use 'single quotes' |
| `trailingComma` | `es5` | Trailing commas in objects/arrays |
| `tabWidth` | `2` | 2-space indentation |
| `printWidth` | `120` | Wrap lines at 120 chars |
| `jsxSingleQuote` | `false` | Double quotes in JSX attributes |

### ESLint Rules (`frontend/eslint.config.js` and `backend/eslint.config.js`)

| Rule | Enforcement |
|------|-------------|
| `consistent-type-imports` | Use `import type` for type-only imports |
| `eqeqeq` | Use `===` not `==` (strict equality) |
| `no-console` | Warn on `console.log` (allow `warn`/`error`) |
| `react-hooks/rules-of-hooks` | Hooks must be called unconditionally |
| `react-hooks/exhaustive-deps` | All hook dependencies must be listed |
| `no-unused-vars` | Warn on unused variables (prefix with `_` to ignore) |

### Null Checking Pattern

```typescript
// CORRECT - strict equality
if (value === null || value === undefined) { }

// WRONG - loose equality (ESLint error)
if (value == null) { }
```

---

## React Patterns

### Hooks Rules (Critical)

All hooks must be called before any early returns:

```typescript
// WRONG - hook after early return
function Component({ id }) {
  if (!id) return null  // Early return
  const data = useQuery(...)  // ERROR: Hook after return
}

// CORRECT - hooks first, then early returns
function Component({ id }) {
  const data = useQuery(..., { enabled: !!id })  // Hook with enabled flag
  if (!id) return null  // Early return after hooks
}
```

### Conditional Data Fetching

Use the `enabled` option instead of conditional hook calls:

```typescript
// CORRECT
const { data } = useQuery({
  queryKey: ['item', id],
  queryFn: () => fetchItem(id),
  enabled: !!id  // Only fetch when id exists
})

// WRONG - conditional hook call
if (id) {
  const { data } = useQuery(...)  // ERROR
}
```

### Component Structure

```typescript
// Standard page component structure
export default function SomePage() {
  // 1. Hooks (useState, useQuery, etc.)
  const [state, setState] = useState()
  const { data, isLoading } = useQuery(...)

  // 2. Derived values (useMemo)
  const computed = useMemo(() => ..., [deps])

  // 3. Handlers (useCallback)
  const handleClick = useCallback(() => ..., [deps])

  // 4. Early returns (loading, error, empty states)
  if (isLoading) return <PageLoader />
  if (!data) return <EmptyState />

  // 5. Main render
  return (
    <PageContainer>
      <PageTitle title="..." />
      {/* content */}
    </PageContainer>
  )
}
```

### Common Components

| Component | Usage |
|-----------|-------|
| `PageContainer` | Wrap all page content |
| `PageTitle` | Page header with title, description, actions |
| `PageLoader` | Full-page loading spinner |
| `EmptyState` | Empty list/search results |
| `DataList` / `DataListItem` | Key-value display lists |
| `SearchInput` | Debounced search input |
| `Badge` | Status/category labels |
| `UnderlineTabs` | Tab navigation with URL state (see Trade-ins, Billing) |

---

## Route Structure

### Main Application Routes

| Route | Page | Description |
|-------|------|-------------|
| `/dashboard` | Dashboard | Main overview page |
| `/contacts` | Contacts | Customer management |
| `/deals` | Pipeline | Deal kanban board |
| `/vehicles` | Vehicles | Vehicle inventory |
| `/trade-ins` | Trade-ins | Trade-in workflow with tabs |
| `/test-drives` | Test Drives | Test drive scheduling |
| `/billing` | Billing | Unified quotes/invoices/templates |
| `/inbox` | Inbox | Messaging center |
| `/settings/*` | Settings | Configuration pages |

### Billing Routes (Consolidated)

The Billing page consolidates quotes, invoices, and templates into a single page with tabs:

| Route | Tab/Page | Description |
|-------|----------|-------------|
| `/billing` | Overview tab | Billing summary (default) |
| `/billing?tab=quotes` | Quotes tab | Quote list |
| `/billing?tab=invoices` | Invoices tab | Invoice list |
| `/billing?tab=templates` | Templates tab | Quote templates |
| `/billing/quotes/new` | Quote Builder | Create new quote |
| `/billing/quotes/:id` | Quote Detail | View quote |
| `/billing/quotes/:id/edit` | Quote Builder | Edit quote |
| `/billing/invoices/new` | Invoice Builder | Create new invoice |
| `/billing/invoices/:id` | Invoice Detail | View invoice |
| `/billing/invoices/:id/edit` | Invoice Builder | Edit invoice |
| `/billing/templates/new` | Template Builder | Create template |
| `/billing/templates/:id` | Template Builder | Edit template |

**Legacy Route Redirects**: Old routes (`/quotes/*`, `/invoices/*`) automatically redirect to their `/billing/*` equivalents for backward compatibility.

---

## File Structure

```
frontend/
├── src/
│   ├── components/       # Reusable UI components
│   │   ├── ui/           # Base components (shadcn)
│   │   ├── layout/       # Layout components
│   │   └── [feature]/    # Feature-specific components
│   ├── hooks/
│   │   ├── api/          # React Query hooks (useXxx.ts)
│   │   └── use*.ts       # Other custom hooks
│   ├── pages/            # Route page components
│   │   └── public/       # Public (non-auth) pages
│   ├── types/            # TypeScript type definitions
│   ├── lib/              # Utilities (api.ts, cn.ts)
│   └── store/            # Zustand stores
├── eslint.config.js
└── package.json

backend/
├── src/
│   ├── modules/          # Feature modules (routes, services, schemas)
│   │   ├── contacts/     # Contact management
│   │   ├── deals/        # Deal pipeline
│   │   ├── activities/   # Tasks, calls, meetings
│   │   ├── inbox/        # Messaging & conversations
│   │   ├── automotive/   # Core: Trade-ins, vehicles, test drives, quotes
│   │   └── [feature]/    # Other feature modules
│   ├── config/           # Configuration (database, env)
│   ├── middleware/       # Fastify middleware
│   ├── lib/              # Shared libraries (sentry, cache)
│   ├── observability/    # OpenTelemetry, Prometheus metrics
│   └── utils/            # Utilities (logger, errors)
├── prisma/
│   └── schema.prisma     # Database schema
└── docs/                 # API documentation
```

---

## API Hooks Pattern

### Creating a New API Hook

```typescript
// frontend/src/hooks/api/useThings.ts

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { Thing } from '@/types/api'

// 1. Query keys for cache management
export const thingKeys = {
  all: ['things'] as const,
  lists: () => [...thingKeys.all, 'list'] as const,
  list: (params: ThingParams) => [...thingKeys.lists(), params] as const,
  details: () => [...thingKeys.all, 'detail'] as const,
  detail: (id: string) => [...thingKeys.details(), id] as const,
}

// 2. List hook
export function useThings(params?: ThingParams) {
  return useQuery({
    queryKey: thingKeys.list(params || {}),
    queryFn: async () => {
      const response = await api.get<ThingsResponse>('/things', { params })
      return response.data.data
    },
  })
}

// 3. Detail hook
export function useThing(id: string) {
  return useQuery({
    queryKey: thingKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ThingResponse>(`/things/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

// 4. Mutation hook
export function useCreateThing() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateThingData) => {
      const response = await api.post<ThingResponse>('/things', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: thingKeys.lists() })
    },
  })
}
```

### Export from Index

```typescript
// frontend/src/hooks/api/index.ts
export * from './useThings'
```

---

## Known Exceptions

### ESLint Warnings to Ignore

These patterns are intentional:

1. **Empty interfaces** (`no-empty-object-type`) in `/types/*.ts`
   - Used for semantic type aliases
   - Example: `interface CreateBranchData extends Omit<Branch, 'id'> {}`

2. **Unused variables prefixed with `_`**
   - Intentionally unused (e.g., `_error` in catch blocks)

### Files Excluded from Linting

- `dist/` - Build output
- `node_modules/` - Dependencies
- `coverage/` - Test coverage reports
- `*.config.js` - Config files

---

## Git Workflow

### Commit Message Format

```
<type>: <description>

[optional body]

🤖 Generated with Claude Code
Co-Authored-By: Claude <noreply@anthropic.com>
```

Types: `feat`, `fix`, `refactor`, `docs`, `style`, `test`, `chore`

### Branch Strategy

- `main` - Production-ready code
- Feature branches for new work

---

## Environment

### Required Environment Variables

```bash
# Frontend (.env)
VITE_API_URL=http://localhost:3000/api

# Backend (.env)
DATABASE_URL=postgresql://...
JWT_SECRET=...
```

### Development Ports

| Service | Port |
|---------|------|
| Frontend (Vite) | 5173 |
| Backend (Fastify) | 4000 |
| PostgreSQL | 5432 |
| Redis | 6379 |

---

## Development Standards (SOPs)

These patterns must be followed during development to maintain code quality and prevent technical debt.

### Backend Patterns

#### Error Handling
```typescript
// Use AppError for business logic errors
import { AppError } from '@/utils/errors'
throw new AppError('Contact not found', 404, 'CONTACT_NOT_FOUND')

// Always include context in logs
logger.error({ correlationId, err, userId }, 'Operation failed')
```

#### Database Queries
```typescript
// Use Prisma singleton (prevents connection leaks)
import { prisma } from '@/config/database'

// Select only needed fields (performance)
const user = await prisma.user.findUnique({
  where: { id },
  select: { id: true, email: true, firstName: true }
})

// Always paginate list queries
const contacts = await prisma.contact.findMany({
  take: limit,
  skip: (page - 1) * limit,
  where: { tenantId }
})

// Add indexes for tenant-scoped queries
// @@index([tenantId, email]) in schema.prisma
```

#### Input Validation
```typescript
// Validate ALL inputs with Zod
const createContactSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1).max(100),
  phone: z.string().optional()
})
```

### Frontend Patterns

#### Code Splitting
```typescript
// Lazy load all route pages (except Login, Dashboard)
const Settings = lazy(() => import('@/pages/Settings'))

// Wrap with Suspense
<Suspense fallback={<PageLoader />}>
  <Settings />
</Suspense>
```

#### State Management
```typescript
// React Query = server state (API data, caching)
// Zustand = client state (UI state, preferences)
// Keep them separate - never mix
```

#### Imports
```typescript
// Avoid barrel imports for large libraries
// BAD:  import { Button, Input } from '@/components/ui'
// GOOD: import { Button } from '@/components/ui/button'
```

### Security Checklist (Every New Feature)

- [ ] Input validation with Zod schema
- [ ] Tenant isolation in database queries (`where: { tenantId }`)
- [ ] Sensitive data excluded from API responses
- [ ] RBAC permissions checked
- [ ] No raw SQL queries (use Prisma)

---

## Launch Documentation

| Document | Purpose |
|----------|---------|
| `/docs/AUTOMOTIVE_LAUNCH_CHECKLIST.md` | Client launch preparation |
| `/docs/PRODUCTION_BEST_PRACTICES.md` | Full production hardening (future) |
| `/docs/IMPLEMENTATION_ROADMAP.md` | Phased improvement plan (future) |

### Health Check Endpoints

```
GET /health         → Liveness probe (200 OK)
GET /ready          → Readiness probe (checks DB + Redis)
GET /health/startup → Startup probe
```

### Observability (Already Configured)

| Tool | Purpose |
|------|---------|
| Pino | Structured JSON logging |
| Sentry | Error tracking |
| OpenTelemetry | Distributed tracing (10% sample) |
| Prometheus | Metrics at `/metrics` |

---

## Mobile App (Expo React Native)

### Technology Stack

| Layer | Technology |
|-------|------------|
| Framework | Expo SDK 55 (React Native 0.83) |
| Navigation | Expo Router |
| State | Zustand + React Query |
| UI | NativeWind (Tailwind for RN) |

### Development Commands

```bash
cd mobile

# Start development server
npx expo start

# Run on iOS simulator
npx expo run:ios

# Run on Android emulator
npx expo run:android

# Build for production (EAS)
eas build --platform all
```

### Mobile-Specific Patterns

```typescript
// Use platform-specific components when needed
import { Platform } from 'react-native'

// Handle safe areas
import { SafeAreaView } from 'react-native-safe-area-context'

// Use native date pickers (not web pickers)
import DateTimePicker from '@react-native-community/datetimepicker'
```

---

## WebSocket Real-Time System

### Architecture Overview

The WebSocket system uses **Socket.IO v4.8.3** with Redis adapter for horizontal scaling.

| Component | Technology |
|-----------|------------|
| Transport | Socket.IO (WebSocket + polling fallback) |
| Scaling | Redis Adapter for multi-instance |
| Auth | JWT token in handshake |
| Offline Queue | PostgreSQL-backed message queue |

### Message Types

| Type | Room Format | Use Case |
|------|-------------|----------|
| Direct Message | `{tenantId}:user:{userId}` | 1:1 and group chats |
| Channel | `{tenantId}:channel:{channelId}` | Team channels (public/private/branch) |
| Dynamic Group | `{tenantId}:dynamic_group:{groupId}` | Auto-populated filter-based groups |
| Inbox | `{tenantId}:conversation:{conversationId}` | External channels (email/SMS/WhatsApp) |

### Key Features

| Feature | Description |
|---------|-------------|
| Offline Queue | Messages queued for 7 days when user offline |
| Token Refresh | Re-auth without disconnect via `authenticate` event |
| Heartbeat | 30s ping/pong, 90s timeout for zombie detection |
| Reconnection | Exponential backoff (1s-30s) with jitter |
| Typing Indicators | Auto-cleanup on disconnect (5s fallback) |
| Tenant Isolation | All rooms prefixed with `{tenantId}:` |

### Client Hooks

```typescript
// Frontend & Mobile
import { useWebSocket, useTypingIndicator, useTypingUsersForRoom } from '@/hooks/useWebSocket'

const {
  isConnected,           // Connection status
  reconnectState,        // { isReconnecting, attempt, nextRetryIn }
  typingUsers,           // Map<roomId, Set<userId>>
  joinConversation,      // Join inbox conversation room
  leaveConversation,     // Leave inbox conversation room
  emitTypingStart,       // Emit typing indicator
  emitTypingStop,        // Stop typing indicator
} = useWebSocket({
  onNewMessage: (data) => { /* handle */ },
  onTypingStart: (data) => { /* handle */ },
  onTypingStop: (data) => { /* handle */ },
})
```

### Backend Emit Functions

```typescript
import { websocketService } from '@/services/websocket.service'

// Emit to specific user (queues if offline)
await websocketService.emitToUser(tenantId, userId, 'event', payload)

// Emit to channel (all members)
await websocketService.emitToChannel(tenantId, channelId, 'event', payload)

// Emit to inbox conversation
await websocketService.emitToConversation(tenantId, conversationId, 'event', payload)

// Emit to dynamic group members
await websocketService.emitToDynamicGroup(tenantId, groupId, 'event', payload)
```

### WebSocket Events Reference

See `/backend/docs/WEBSOCKET_EVENTS.md` for complete event documentation.

### Prometheus Metrics

| Metric | Description |
|--------|-------------|
| `zorah_automotive_websocket_connections` | Active connections |
| `zorah_automotive_websocket_messages_queued_total` | Messages queued for offline delivery |
| `zorah_automotive_websocket_messages_delivered_total` | Offline messages delivered |
| `zorah_automotive_websocket_pending_messages` | Current pending queue size |
| `zorah_automotive_redis_health_status` | Redis health (1=healthy) |

### Troubleshooting

| Issue | Check |
|-------|-------|
| Messages not delivering | WebSocket connected? Correct room joined? |
| Stuck typing indicators | Should auto-clear in 5s; check disconnect handling |
| High reconnection attempts | Check JWT validity, network stability |
| Redis failures | Monitor `redis_health_status` metric; system degrades gracefully |
