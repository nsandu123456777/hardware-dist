# Directory Structure

**Analysis Date:** 2026-01-16

## Root Layout

```
zorah_crm/
├── backend/           # Fastify API server
├── frontend/          # React SPA (Vite)
├── docs/              # Project documentation
├── .planning/         # GSD planning artifacts
└── .env.example       # Environment template
```

## Backend Structure

```
backend/
├── prisma/
│   ├── schema.prisma          # Database schema (single file)
│   └── migrations/            # Prisma migrations
├── src/
│   ├── app.ts                 # Fastify app builder, plugin registration
│   ├── server.ts              # Entry point, server startup
│   ├── config/
│   │   ├── database.ts        # Prisma client singleton
│   │   ├── env.ts             # Environment validation (Zod)
│   │   └── cloudTasks.ts      # Google Cloud Tasks config
│   ├── middleware/
│   │   ├── authenticate.ts    # JWT verification
│   │   ├── tenantContext.ts   # Tenant resolution
│   │   ├── requirePermission.ts
│   │   └── requireTenant.ts
│   ├── modules/               # Domain modules (30+)
│   │   ├── auth/
│   │   ├── contacts/
│   │   ├── companies/
│   │   ├── deals/
│   │   ├── quotes/
│   │   ├── invoices/
│   │   ├── products/
│   │   ├── activities/
│   │   ├── tasks/
│   │   ├── sequences/
│   │   ├── email/
│   │   ├── inbox/
│   │   ├── chatwoot/
│   │   ├── channels/
│   │   ├── bookings/
│   │   ├── tenants/
│   │   ├── users/
│   │   ├── roles/
│   │   ├── pipelines/
│   │   ├── pipeline-stages/
│   │   ├── custom-fields/
│   │   ├── promotions/
│   │   ├── tags/
│   │   ├── notes/
│   │   ├── attachments/
│   │   ├── integrations/
│   │   ├── reports/
│   │   ├── settings/
│   │   ├── tenant-billing/
│   │   └── ...
│   ├── services/              # Shared infrastructure services
│   │   ├── storage.service.ts
│   │   ├── websocket.service.ts
│   │   ├── google-calendar.service.ts
│   │   └── zoom.service.ts
│   ├── utils/
│   │   ├── errors.ts          # Custom error classes
│   │   ├── response.ts        # Response helpers
│   │   ├── logger.ts          # Pino logger
│   │   ├── dataAccess.ts      # Tenant filtering helpers
│   │   ├── permissions.ts     # Permission checks
│   │   └── encryption.js      # Token encryption
│   ├── jobs/
│   │   ├── index.ts           # Job routes registration
│   │   └── taskService.ts     # Cloud Tasks client
│   └── types/
│       └── fastify.d.ts       # Fastify type augmentations
├── tests/
│   ├── unit/
│   └── integration/
├── docs/                      # API documentation
├── package.json
└── tsconfig.json
```

## Frontend Structure

```
frontend/
├── public/                    # Static assets
├── src/
│   ├── main.tsx               # Entry point
│   ├── App.tsx                # Root component, router setup
│   ├── components/
│   │   ├── ui/                # shadcn/ui primitives (40+ components)
│   │   │   ├── button.tsx
│   │   │   ├── input.tsx
│   │   │   ├── dialog.tsx
│   │   │   ├── dropdown-menu.tsx
│   │   │   └── ...
│   │   ├── auth/              # Auth-related components
│   │   ├── contacts/          # Contact domain components
│   │   ├── deals/             # Deal domain components
│   │   ├── quotes/            # Quote builder components
│   │   ├── inbox/             # Email inbox components
│   │   ├── bookings/          # Booking page components
│   │   ├── settings/          # Settings components
│   │   └── layout/            # Layout components (sidebar, header)
│   ├── pages/                 # Route page components (64+)
│   │   ├── auth/
│   │   │   ├── Login.tsx
│   │   │   ├── Register.tsx
│   │   │   └── ForgotPassword.tsx
│   │   ├── Contacts.tsx
│   │   ├── Companies.tsx
│   │   ├── Deals.tsx
│   │   ├── Activities.tsx
│   │   ├── Tasks.tsx
│   │   ├── Inbox.tsx
│   │   ├── Quotes.tsx
│   │   ├── Invoices.tsx
│   │   ├── Products.tsx
│   │   ├── Settings.tsx
│   │   ├── Sequences.tsx
│   │   ├── Bookings.tsx
│   │   ├── Reports.tsx
│   │   └── ...
│   ├── hooks/
│   │   ├── api/               # React Query hooks per domain
│   │   │   ├── useContacts.ts
│   │   │   ├── useDeals.ts
│   │   │   ├── useQuotes.ts
│   │   │   └── ...
│   │   ├── useWebSocket.ts
│   │   ├── useColumnVisibility.ts
│   │   └── ...
│   ├── lib/
│   │   ├── api.ts             # Axios instance setup
│   │   ├── api-errors.ts      # Error handling utilities
│   │   └── queryClient.ts     # React Query client
│   ├── store/                 # Zustand stores
│   │   ├── auth.ts
│   │   ├── sidebar.ts
│   │   └── theme.ts
│   ├── types/                 # TypeScript type definitions
│   ├── utils/
│   │   ├── cn.ts              # Class name utility
│   │   └── format.ts          # Formatting utilities
│   └── providers/             # React context providers
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── tailwind.config.js
```

## Module Pattern (Backend)

Each backend module follows a consistent structure:

```
modules/{domain}/
├── {domain}.routes.ts         # Route definitions, middleware
├── {domain}.controller.ts     # Request handlers
├── {domain}.service.ts        # Business logic
├── {domain}.schema.ts         # Zod schemas + TypeScript types
└── index.ts                   # Barrel exports (optional)
```

**Example - Contacts Module:**
```
modules/contacts/
├── contact.routes.ts          # GET /contacts, POST /contacts, etc.
├── contact.controller.ts      # listContacts(), createContact(), etc.
├── contact.service.ts         # ContactService class with CRUD methods
└── contact.schema.ts          # createContactSchema, ContactResponse, etc.
```

## Key Locations

**Add new API endpoint:** `backend/src/modules/{domain}/{domain}.routes.ts`

**Add new React page:** `frontend/src/pages/{PageName}.tsx` + register in `App.tsx`

**Add new UI component:** `frontend/src/components/ui/{component}.tsx` (shadcn) or `frontend/src/components/{domain}/{Component}.tsx`

**Add new database table:** `backend/prisma/schema.prisma` + `npx prisma migrate dev`

**Add new API hook:** `frontend/src/hooks/api/use{Domain}.ts`

**Add new middleware:** `backend/src/middleware/{middleware}.ts` + register in `app.ts`

**Add environment variable:**
- Backend: Add to `backend/src/config/env.ts` schema + `backend/.env.example`
- Frontend: Add to `frontend/.env.example` with `VITE_` prefix

## Naming Conventions

**Files:**
- Backend: `kebab-case.ts` (e.g., `contact.service.ts`, `tenant-context.ts`)
- Frontend Components: `PascalCase.tsx` (e.g., `ContactList.tsx`, `DealForm.tsx`)
- Frontend UI: `kebab-case.tsx` for shadcn (e.g., `button.tsx`, `dropdown-menu.tsx`)

**Directories:**
- Plural for collections: `modules/`, `components/`, `hooks/`, `pages/`
- Singular for domain: `contacts/`, `deals/`, `auth/`

**Exports:**
- Backend: Named exports (classes, functions, types)
- Frontend Components: Default export for component, named exports for utilities
- Types: PascalCase with descriptive suffixes (`CreateContactInput`, `ContactResponse`)

---

*Structure analysis: 2026-01-16*
