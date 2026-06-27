# Zorah CRM Architecture

## Overview

Zorah CRM is a multi-tenant SaaS CRM platform built with modern technologies. This document provides an architectural overview for developers.

## Tech Stack

### Backend
- **Runtime:** Node.js 20+
- **Framework:** Fastify 4.x
- **Database:** PostgreSQL (via Supabase)
- **ORM:** Prisma
- **Authentication:** JWT with refresh token rotation
- **Validation:** Zod
- **Logging:** Pino (structured logging with sensitive field redaction)

### Frontend
- **Framework:** React 18 with TypeScript
- **Build Tool:** Vite
- **Styling:** TailwindCSS + shadcn/ui
- **State Management:** Zustand
- **Data Fetching:** TanStack Query (React Query)
- **Routing:** React Router v6
- **Drag & Drop:** @dnd-kit (for Kanban boards)
- **Forms:** React Hook Form + Zod

## Directory Structure

```
zorah_crm/
├── backend/
│   ├── prisma/
│   │   └── schema.prisma      # Database schema
│   └── src/
│       ├── config/            # Environment, database config
│       ├── middleware/        # Auth, tenant context, permissions
│       ├── modules/           # Feature modules (contacts, deals, etc.)
│       ├── types/             # TypeScript type augmentations
│       ├── utils/             # Shared utilities (errors, logger, etc.)
│       ├── app.ts             # Fastify app configuration
│       └── server.ts          # Entry point
│
├── frontend/
│   └── src/
│       ├── components/        # Reusable UI components
│       │   ├── ui/            # Base UI components (shadcn/ui)
│       │   ├── auth/          # Auth-related components
│       │   ├── scheduler/     # Scheduler feature components
│       │   ├── knowledge/     # Knowledge base components
│       │   ├── deals/         # Deals/pipeline components
│       │   ├── settings/      # Settings page components
│       │   └── activities/    # Activities feature components
│       ├── hooks/             # Custom React hooks
│       ├── lib/               # API client, utilities
│       │   ├── api.ts         # Axios instance with interceptors
│       │   └── auth-events.ts # Auth event bus (logout, session expired)
│       ├── pages/             # Page components
│       ├── store/             # Zustand stores
│       ├── types/             # TypeScript types
│       └── App.tsx            # Root component with routing
│
└── docs/                      # Documentation
```

## Frontend Component Organization

The frontend follows a **feature-based component organization** pattern:

### Pattern Structure

```
components/{feature}/
├── types.ts          # Types, interfaces, constants for the feature
├── {Component}.tsx   # Individual components
├── {Component}.tsx
└── index.ts          # Barrel exports
```

### Feature Component Directories

| Directory | Purpose | Key Components |
|-----------|---------|----------------|
| `scheduler/` | Meeting scheduling | SchedulerCalendar, BookingDetailPanel, BookingMessageDialog, MeetingTypeCard, MeetingTypeForm, BookingsTable, AvailabilityEditor |
| `knowledge/` | Knowledge base | FolderSidebar, DocumentTable, DocumentGrid, UploadDialog |
| `deals/` | Sales pipeline | DealCard, KanbanBoard, DealsTable, CreateDealDialog |
| `pipelines/` | Pipeline management | PipelineBuilderDialog |
| `companies/` | Company management | EditCompanyDialog, AddContactToCompanyDialog, AddDealToCompanyDialog |
| `settings/` | Settings pages | ProfileSettings, NotificationSettings, TenantSettings, TeamSettings |
| `activities/` | Task/activity management | ActivityList, ActivityForm, ActivityFilters |

### Component Guidelines

1. **Single Responsibility**: Each component should do one thing well
2. **Colocation**: Keep related code together (types, components, index)
3. **Barrel Exports**: Use `index.ts` for clean imports
4. **Shared Forms**: Create unified form components for create/edit operations
5. **Type Safety**: Define types in `types.ts` and export from index

### Import Pattern

```typescript
// Good: Clean barrel import
import {
  DealCard,
  KanbanBoard,
  type Deal,
  formatCurrency
} from '@/components/deals'

// Avoid: Deep imports
import { DealCard } from '@/components/deals/DealCard'
```

## Code Splitting & Bundle Optimization

The frontend uses Vite's code splitting capabilities to optimize initial load times and enable efficient caching.

### Strategy

1. **Vendor Chunking**: Large dependencies are split into separate, cacheable chunks
2. **Route-Based Splitting**: Pages are lazy-loaded using React.lazy()
3. **Suspense Boundaries**: Loading states during chunk fetching

### Vendor Chunks

Configured in `vite.config.ts`:

| Chunk | Contents | Size (gzip) |
|-------|----------|-------------|
| `vendor-react` | React, React DOM, React Router | ~54 kB |
| `vendor-radix` | All @radix-ui components | ~51 kB |
| `vendor-data` | React Query, Axios, Zustand | ~27 kB |
| `vendor-forms` | React Hook Form, Zod | ~23 kB |
| `vendor-dnd` | @dnd-kit libraries | ~14 kB |
| `vendor-date` | date-fns | ~8 kB |
| `vendor-icons` | lucide-react | ~10 kB |

### Route Loading Strategy

```typescript
// Eagerly loaded (entry points)
import Login from '@/pages/auth/Login'
import Dashboard from '@/pages/Dashboard'

// Lazy loaded (on navigation)
const Contacts = lazy(() => import('@/pages/Contacts'))
const Deals = lazy(() => import('@/pages/Deals'))
```

**Eagerly Loaded:**
- Auth pages (Login, Register, ForgotPassword, ResetPassword)
- Dashboard (most common landing page after login)

**Lazy Loaded:**
- All other protected pages
- Public pages (booking, quote view)

### Suspense Fallback

```typescript
// App.tsx
<Suspense fallback={<PageLoader />}>
  <Routes>
    {/* ... */}
  </Routes>
</Suspense>
```

The `PageLoader` component (`@/components/ui/page-loader.tsx`) displays a centered spinner during chunk loading.

### Benefits

- **Faster Initial Load**: Main bundle ~155 kB instead of ~1.5 MB
- **Better Caching**: Vendor chunks rarely change, so they stay cached
- **On-Demand Loading**: Users only download code for pages they visit
- **Parallel Downloads**: Browser can download multiple chunks simultaneously

## Multi-Tenancy

Zorah CRM uses a single-database, shared-schema multi-tenancy model:

1. **Tenant Resolution:** Middleware resolves tenant from:
   - `X-Tenant-ID` or `X-Tenant-Slug` headers (authenticated requests)
   - Subdomain (e.g., `acme.zorahcrm.com`)
   - Custom domain lookup

2. **Data Isolation:** All data tables include a `tenantId` column. Queries are scoped by:
   - Tenant context middleware
   - Service-layer access filters

3. **Role-Based Access:** Users have roles per tenant with granular permissions.

## Authentication Flow

```
   Client        →   Backend       →  Database

       1. Login
                         →
                           Verify credentials
                           Generate JWT + refresh token
       2. Tokens
      ←

       3. API Request
       (Bearer token)
                         →
                           Verify JWT
                           Attach user/tenant context
       4. Response
      ←
```

### Token Refresh & Error Handling

When a 401 Unauthorized error occurs, the axios interceptor:

1. Attempts to refresh the token using the refresh token
2. Queues concurrent requests while refreshing
3. Retries the original request with the new token
4. On refresh failure, dispatches a logout event and redirects to login

### Authentication Events

The frontend uses an event-based system for auth state changes to avoid circular dependencies:

```typescript
// api.ts dispatches events
import { dispatchLogout } from './auth-events'

// On 401 error with refresh failure:
dispatchLogout('refresh_failed')

// auth.ts listens and clears state
window.addEventListener('zorah:auth:logout', () => {
  useAuthStore.setState({ isAuthenticated: false, user: null })
})
```

See [ARCHITECTURE_PATTERNS.md](./ARCHITECTURE_PATTERNS.md) for detailed documentation on this pattern.

## Module Pattern

Each backend feature module follows this structure:

```
modules/
└── contacts/
    ├── contact.routes.ts      # Route definitions
    ├── contact.controller.ts  # Request handling
    ├── contact.service.ts     # Business logic
    └── contact.schema.ts      # Zod validation schemas
```

## API Design

- RESTful endpoints under feature prefixes: `/contacts`, `/deals`, etc.
- Consistent response format:
  ```json
  {
    "success": true,
    "data": { ... }
  }
  ```
- Error responses:
  ```json
  {
    "success": false,
    "error": {
      "code": "NOT_FOUND",
      "message": "Contact not found"
    }
  }
  ```

## Logging

The backend uses Pino for structured logging with automatic sensitive field redaction:

```typescript
import { logger } from '@/utils/logger'

// Logs are automatically redacted for sensitive fields
logger.info({ userId, action: 'login' }, 'User logged in')
logger.error({ error }, 'Failed to process request')
```

Redacted fields include: `password`, `passwordHash`, `token`, `accessToken`, `refreshToken`, `resetToken`, `apiKey`, `secret`, `authorization`.

## Development Setup

1. Clone the repository
2. Copy environment files:
   ```bash
   cp backend/.env.example backend/.env
   # Edit backend/.env with your values
   ```
3. Install dependencies:
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```
4. Set up database:
   ```bash
   cd backend
   npm run db:push      # Push schema to database
   npm run db:generate  # Generate Prisma client
   ```
5. Start development servers:
   ```bash
   # Terminal 1: Backend
   cd backend && npm run dev

   # Terminal 2: Frontend
   cd frontend && npm run dev
   ```

## Environment Variables

See `backend/.env.example` for required environment variables.

## Security Considerations

- JWT tokens expire after 15 minutes (configurable)
- Refresh tokens are rotated on each use
- All sensitive fields are redacted from logs
- Password hashing uses bcrypt with 12 rounds
- Tenant isolation is enforced at the service layer

## Code Quality Standards

### Component Size Guidelines

- Page components should be < 500 lines
- Individual components should be < 200 lines
- If a component exceeds these limits, consider:
  - Extracting sub-components
  - Moving logic to custom hooks
  - Creating a feature directory

### Refactoring Triggers

Consider refactoring when:
- A file exceeds 500 lines
- Multiple similar forms exist (consolidate into shared component)
- Component has more than 3 levels of nesting
- Props drilling exceeds 2 levels

## Companies Module

The Companies feature provides full CRUD operations with related entity management.

### Company Components

| Component | Purpose | Location |
|-----------|---------|----------|
| `EditCompanyDialog` | Edit company details modal | `components/companies/` |
| `AddContactToCompanyDialog` | Create contact linked to company | `components/companies/` |
| `AddDealToCompanyDialog` | Create deal linked to company | `components/companies/` |

### Company API Hooks

| Hook | Purpose |
|------|---------|
| `useCompanies` | List companies with pagination/filtering |
| `useCompany` | Get single company by ID |
| `useCompanyContacts` | Get contacts for a company |
| `useCreateCompany` | Create new company |
| `useUpdateCompany` | Update company details |
| `useDeleteCompany` | Delete company |
| `useBulkCreateCompanies` | Bulk import companies |
| `useAddCompanyTags` | Add tags to company |
| `useRemoveCompanyTags` | Remove tags from company |

### Company Data Types

```typescript
interface Company {
  id: string
  name: string
  domain?: string           // Website domain
  description?: string
  industry?: string
  size?: string             // "1-10", "11-50", etc.
  type?: string             // "Prospect", "Customer", etc.
  phone?: string
  website?: string
  addressLine1?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
  owner: { id, firstName, lastName, email }
  tags: string[]
  customFields: Record<string, unknown>
}
```

## Settings Module

The Settings page is organized into sections with dedicated components and API hooks:

### Settings Components

| Component | Purpose | API Hook |
|-----------|---------|----------|
| `ProfileSettings` | User profile (name, avatar, password) | `useAuthStore.updateProfile`, `useAvatarUpload` |
| `AvatarCropDialog` | Avatar upload with image cropping | `useAvatarUpload` |
| `NotificationSettings` | Email and push notification preferences | - |
| `TenantSettings` | Organization details and compliance | `useTenant`, `useUpdateTenant` |
| `TeamSettings` | Team member management (invite, roles) | `useTeamMembers`, `useInviteMember`, `useUpdateMemberRole`, `useRemoveMember` |
| `EmailIntegrations` | IMAP/SMTP email connections | `useEmailConnections` |
| `ChannelsSettings` | SMS, WhatsApp, Web Chat channels | `useChannels` |

### Avatar Upload

The avatar upload system uses presigned URLs for direct client-to-GCS uploads:

```
Client              Backend             GCS
  |                    |                 |
  |-- POST /avatar/upload-url --------->|
  |<-- {uploadUrl, publicUrl} ----------|
  |                    |                 |
  |------------------ PUT blob -------->|
  |<-- 200 OK --------------------------|
  |                    |                 |
  |-- PATCH /auth/me {avatar: url} ---->|
  |<-- {user} -------------------------|
```

**Components:**
- `AvatarCropDialog`: Modal with react-image-crop for selecting and cropping images
- `useAvatarUpload`: Hook handling the 3-step upload flow

**Endpoints:**
- `POST /auth/avatar/upload-url` - Get presigned upload URL
- `DELETE /auth/avatar` - Remove avatar from profile

### Theme Management

Theme state is managed via the `useTheme` hook (Zustand store):

```typescript
const { theme, setTheme } = useTheme()
// theme: 'light' | 'dark' | 'system'
```

The theme is persisted to localStorage and applied to the document root.

### Tenant Settings API

The tenant API supports organization details and compliance fields:

```typescript
interface Tenant {
  id: string
  name: string
  companyName?: string      // Legal entity name
  physicalAddress?: string  // CAN-SPAM compliance
  website?: string
  industry?: string
  companySize?: string
  privacyPolicyUrl?: string // Shown in unsubscribe pages
  customDomain?: string     // Enterprise feature
}
```

### Team Management API

Team member types match the backend response structure:

```typescript
interface TeamMember {
  id: string           // tenantUser.id (used for role updates/removal)
  user: {
    id: string
    email: string
    firstName: string | null
    lastName: string | null
    avatar: string | null
  }
  role: {
    id: string
    name: string       // e.g., 'Admin', 'Sales Rep'
    description?: string
  }
  isOwner: boolean
  createdAt: string
}

// Invite requires firstName/lastName (creates user if not exists)
interface InviteMemberInput {
  email: string
  firstName: string
  lastName: string
  roleId: string       // Role ID, not name
}
```

## Quotes Module

The Quotes feature provides professional quote generation with PDF support, email sending, and public sharing.

### Quote Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      Quote Lifecycle                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   Draft ──► [Edit] ──► Send ──► Viewed ──► Accept/Reject        │
│     │                    │                       │               │
│     │                    ├── Generate PDF        │               │
│     │                    ├── Store in GCS        └── or Expire   │
│     │                    ├── Create share link                   │
│     └── Download PDF     └── Send email                          │
│         (on-demand)           (with attachment)                  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Quote Components

| Component | Purpose | Location |
|-----------|---------|----------|
| `Quotes` | Quote list page | `pages/Quotes.tsx` |
| `QuoteDetail` | View quote with actions | `pages/QuoteDetail.tsx` |
| `QuoteBuilder` | Create/edit quotes | `pages/QuoteBuilder.tsx` |
| `PublicQuotePage` | Public quote view | `pages/public/PublicQuotePage.tsx` |

### Quote API Hooks

| Hook | Purpose |
|------|---------|
| `useQuotes` | List quotes with pagination/filtering |
| `useQuote` | Get single quote by ID |
| `useCreateQuote` | Create new quote |
| `useUpdateQuote` | Update quote details |
| `useDeleteQuote` | Delete quote |
| `useSendQuote` | Send quote via email with PDF |
| `useAcceptQuote` | Mark quote as accepted |
| `useRejectQuote` | Mark quote as rejected |
| `useDownloadQuotePDF` | Download quote as PDF |
| `useGenerateShareLink` | Create public share link |
| `useRevokeShareLink` | Revoke share link |
| `usePublicQuote` | Fetch quote by public token |
| `useDownloadPublicQuotePDF` | Download PDF via public link |

### PDF Generation

Quotes use PDFKit for server-side PDF generation:

```typescript
// Backend service
import { generateQuotePDF } from '@/services/pdf.service.js';

const result = await generateQuotePDF({
  quote: quoteData,
  tenant: tenantData,
});
// Returns: { buffer, filename, contentType, size }
```

### Public Quote Sharing

Quotes can be shared publicly via secure tokens:

1. **Token Generation**: 32-byte cryptographically secure random token
2. **URL Format**: `https://app.zorahcrm.com/q/{token}`
3. **Expiration**: Optional, defaults to 30 days
4. **Revocation**: Tokens can be revoked at any time

### Quote Expiry

A scheduled task runs daily to mark expired quotes:

```bash
# Cloud Scheduler job
POST /tasks/quote-expiry
```

This updates quotes with `validUntil < now()` and status `sent` or `viewed` to `expired`.

See `docs/QUOTES.md` for detailed API documentation.

## Notifications Module

The notifications system provides real-time alerts for users about important business events.

### Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                  Notification Flow                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  Business Event ──► Service Layer ──► NotificationsService     │
│  (deal won, quote                      ├─► Create Notification  │
│   accepted, etc.)                      └─► Store in DB          │
│                                                                 │
│  Frontend (30s poll) ◄───────────────── GET /notifications     │
│       └─► Show in Header dropdown                               │
│       └─► Badge count update                                    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Notification Types

| Type | Trigger Source | Description |
|------|---------------|-------------|
| `task_assigned` | Task module | User assigned to a task |
| `task_due` | Task scheduler | Task deadline approaching |
| `task_completed` | Task module | Task marked complete |
| `email_received` | Email integration | New inbound email |
| `sequence_reply` | Sequence module | Contact replied to sequence |
| `contact_created` | Contact module | New contact created |
| `deal_won` | Deal service | Deal marked as won |
| `deal_lost` | Deal service | Deal marked as lost |
| `quote_viewed` | Quote public view | Quote viewed via public link |
| `quote_accepted` | Quote service | Quote accepted by recipient |
| `quote_rejected` | Quote service | Quote rejected by recipient |
| `meeting_booked` | Scheduler service | Guest booked a meeting |
| `mention` | Comments/notes | User @mentioned |
| `system` | System events | System-generated alerts |

### Notification Service Pattern

Notifications are sent asynchronously using fire-and-forget pattern:

```typescript
// In quote.service.ts - after accepting a quote
notificationsService.notifyQuoteAccepted(
  tenantId,
  quote.ownerId,
  quote.quoteNumber,
  quote.id,
  quote.company?.name
).catch(err => {
  logger.error({ quoteId: id, error: err }, 'Failed to send notification');
});
```

Key principles:
1. **Non-blocking**: Notification failures don't fail the main operation
2. **Fire-and-forget**: Use `.catch()` to handle errors silently
3. **Tenant-scoped**: All notifications include `tenantId`
4. **User-targeted**: Each notification has a specific `userId` recipient

### Frontend Integration

The frontend polls notifications every 30 seconds:

```typescript
// useNotifications hook
export function useNotifications(unreadOnly = false) {
  return useQuery({
    queryKey: notificationKeys.list(unreadOnly),
    queryFn: async () => api.get('/notifications', { params: { unreadOnly } }),
    refetchInterval: 30000,
    staleTime: 10000,
  })
}
```

### Notification Components

| Component | Location | Purpose |
|-----------|----------|---------|
| Notification dropdown | `Header.tsx` | Bell icon with unread count |
| `useNotifications` | `hooks/api/useNotifications.ts` | Fetch notifications |
| `useUnreadCount` | `hooks/api/useNotifications.ts` | Unread badge count |
| `useMarkAsRead` | `hooks/api/useNotifications.ts` | Mark single as read |
| `useMarkAllAsRead` | `hooks/api/useNotifications.ts` | Mark all as read |

## React Query Patterns

### Optimistic Updates

For instant UI feedback, mutations that modify visible data use optimistic updates. The pattern follows three phases:

```typescript
useMutation({
  mutationFn: async (data) => { /* API call */ },

  // 1. Optimistic update - runs BEFORE API call
  onMutate: async (variables) => {
    await queryClient.cancelQueries({ queryKey: [...] })  // Cancel refetches
    const previous = queryClient.getQueryData([...])       // Snapshot for rollback
    queryClient.setQueryData([...], (old) => { ... })      // Optimistically update cache
    return { previous }                                     // Context for rollback
  },

  // 2. Rollback on error
  onError: (_err, _vars, context) => {
    queryClient.setQueryData([...], context?.previous)
  },

  // 3. Refetch for consistency
  onSettled: () => {
    queryClient.invalidateQueries({ queryKey: [...] })
  },
})
```

**Hooks using optimistic updates:**

| Hook | Module | Purpose |
|------|--------|---------|
| `useMoveDealStage` | Deals | Kanban drag-and-drop |
| `useDeleteDeal` | Deals | Remove deal from kanban instantly |
| `useDeleteActivity` | Activities | Remove activity from list instantly |
| `useCompleteTask` | Activities | Mark task complete instantly |

### Query Key Structure

Query keys follow a hierarchical pattern for cache invalidation:

```typescript
export const dealKeys = {
  all: ['deals'] as const,                           // Invalidate everything
  lists: () => [...dealKeys.all, 'list'] as const,   // All list queries
  list: (params) => [...dealKeys.lists(), params],   // Specific list query
  detail: (id) => [...dealKeys.all, 'detail', id],   // Single item
  kanban: (pipelineId) => [...dealKeys.all, 'kanban', pipelineId], // Kanban view
}
```

This allows targeted invalidation:
- `invalidateQueries({ queryKey: dealKeys.all })` - Everything
- `invalidateQueries({ queryKey: dealKeys.lists() })` - All list views
- `invalidateQueries({ queryKey: dealKeys.kanban(pipelineId) })` - Specific kanban

## Messaging Integration (Chatwoot)

The CRM integrates with Chatwoot as a white-label messaging hub. Users interact with messaging features without seeing the Chatwoot branding.

### Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Messaging Flow                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  External Channels                    Zorah CRM                  │
│  ┌──────────────┐                    ┌──────────────┐           │
│  │   WhatsApp   │──┐                 │    Inbox     │           │
│  │     SMS      │──┼── Chatwoot ──── │   (UI)       │           │
│  │   Telegram   │──┤   (hidden)      ├──────────────┤           │
│  │  Instagram   │──┘                 │   Contacts   │           │
│  └──────────────┘      Webhook       │    (CRM)     │           │
│                           │          └──────────────┘           │
│                           ▼                                      │
│                    ┌──────────────┐                              │
│                    │   Webhook    │                              │
│                    │   Handler    │                              │
│                    └──────────────┘                              │
└─────────────────────────────────────────────────────────────────┘
```

### Module Structure

```
backend/src/modules/chatwoot/
├── chatwoot.constants.ts      # Retry settings, message types
├── chatwoot.types.ts          # Webhook payload types, API types
├── chatwoot.schema.ts         # Zod validation schemas
├── chatwoot.api.service.ts    # Outbound API calls with retry logic
├── chatwoot.webhook.service.ts # Inbound webhook processing
├── chatwoot.service.ts        # Business logic (connections, inboxes)
├── chatwoot.controller.ts     # Route handlers
└── chatwoot.routes.ts         # Route definitions
```

### Key Features

#### 1. Webhook Security
- **HMAC-SHA256 signature verification** with timing-safe comparison
- **Replay attack protection** via timestamp validation (5-minute window)
- **Encrypted webhook secrets** stored with AES-256-GCM

#### 2. Retry Logic (API Service)
API calls to Chatwoot use exponential backoff retry:
- **Retryable errors**: Network failures, 5xx server errors
- **Non-retryable errors**: 4xx client errors (bad request, auth failures)
- **Max attempts**: 3
- **Backoff**: 1s, 2s, 4s (exponential)

```typescript
// Retry constants
CHATWOOT_RETRY_ATTEMPTS = 3
CHATWOOT_RETRY_DELAY_MS = 1000  // Base delay, doubles each retry
```

#### 3. Contact Event Processing
When Chatwoot sends `contact_created` or `contact_updated` events:
1. Find matching local contact by email or phone
2. Find orphan conversations (Chatwoot-sourced, no linked contact)
3. Auto-link orphan conversations to matching contact

This enables retroactive contact linking when customer data is updated.

#### 4. Channel Type Mapping

| Chatwoot Channel | Internal Channel |
|------------------|------------------|
| `Channel::Whatsapp` | `whatsapp` |
| `Channel::Sms` | `sms` |
| `Channel::Email` | `email` |
| `Channel::TelegramChannel` | `telegram` |
| `Channel::InstagramDirect` | `instagram` |
| `Channel::WebWidget` | `chat` |

#### 5. Conversation Status Mapping

| Chatwoot Status | CRM Status |
|-----------------|------------|
| `open`, `pending`, `snoozed` | `open` |
| `resolved` | `closed` |

### Webhook Events Handled

| Event | Handler | Action |
|-------|---------|--------|
| `message_created` | `handleMessageCreated` | Create message, update conversation |
| `conversation_created` | `handleConversationCreated` | Create conversation with messages |
| `conversation_status_changed` | `handleConversationStatusChanged` | Update conversation status |
| `contact_created` | `handleContactEvent` | Link orphan conversations |
| `contact_updated` | `handleContactEvent` | Link orphan conversations |

### Test Coverage

Integration tests in `tests/integration/chatwoot-api.test.ts` cover:
- Retry logic configuration
- Error classification (retryable vs non-retryable)
- Channel type mapping
- Contact matching logic
- Orphan conversation detection

## Future Considerations

- [ ] WebSocket support for real-time updates
- [ ] Redis caching layer
- [ ] Rate limiting
- [ ] OpenAPI/Swagger documentation
- [ ] Testing infrastructure (Vitest, React Testing Library)
