# Architecture

**Analysis Date:** 2026-01-16

## Pattern Overview

**Overall:** Monorepo with Client-Server Architecture (Multi-tenant SaaS)

**Key Characteristics:**
- Backend: Fastify-based REST API with modular domain structure
- Frontend: React SPA with TanStack Query for state management
- Database: PostgreSQL with Prisma ORM
- Multi-tenant isolation at database level with row-level filtering
- Real-time features via WebSocket (Socket.io)

## Layers

**Presentation Layer:**
- Purpose: User interface and user interactions
- Location: `frontend/src`
- Contains: React components, pages, UI state management
- Depends on: API Layer (via Axios HTTP client), Local State (Zustand stores)
- Used by: End users via browser

**API Gateway Layer:**
- Purpose: HTTP request handling, routing, authentication, tenant resolution
- Location: `backend/src`
- Contains: Fastify server setup (`app.ts`, `server.ts`), middleware, route registration
- Depends on: Business Logic Layer, Infrastructure Layer
- Used by: Frontend clients, public endpoints (quotes, invoices, booking pages)

**Business Logic Layer:**
- Purpose: Domain-specific logic and orchestration
- Location: `backend/src/modules/*`
- Contains: Services (business logic), Controllers (request/response handling), Schemas (validation)
- Depends on: Data Access Layer (Prisma), Infrastructure services
- Used by: API Gateway Layer

**Data Access Layer:**
- Purpose: Database queries and data persistence
- Location: Prisma Client (generated from `backend/prisma/schema.prisma`)
- Contains: Prisma Client, database models, migrations
- Depends on: PostgreSQL database
- Used by: Business Logic Layer services

**Infrastructure Layer:**
- Purpose: Cross-cutting concerns and external integrations
- Location: `backend/src/services`, `backend/src/utils`
- Contains: WebSocket service, Storage service (Google Cloud), PDF generation, Email, Calendar/Zoom integrations, Logger, Error handlers
- Depends on: External APIs (Google Cloud, Zoom, etc.)
- Used by: Business Logic Layer

## Data Flow

**Standard CRUD Operation:**

1. User interacts with React component in frontend
2. Component calls React Query hook (e.g., `useContacts`, `useCreateContact`)
3. Hook triggers Axios request to backend API endpoint with auth token and tenant ID in headers
4. Fastify middleware chain executes: `tenantContext` → `authenticate` → `requireTenant` → `requirePermission`
5. Request reaches controller, which validates input using Zod schemas
6. Controller delegates to service for business logic execution
7. Service queries/mutates database via Prisma Client with tenant filtering
8. Service returns typed response to controller
9. Controller formats response and returns to client
10. React Query updates cache and re-renders components

**State Management:**
- Server state: TanStack Query with query keys and automatic cache invalidation
- Authentication state: Zustand store (`frontend/src/store/auth.ts`) with localStorage persistence
- UI state: Zustand stores (`sidebar.ts`, `theme.ts`) for transient UI preferences
- Real-time state: WebSocket events update React Query cache directly

## Key Abstractions

**Module Pattern (Backend):**
- Purpose: Encapsulate domain logic into cohesive units
- Examples: `backend/src/modules/contacts`, `backend/src/modules/deals`, `backend/src/modules/quotes`
- Pattern: Each module contains `{domain}.routes.ts`, `{domain}.controller.ts`, `{domain}.service.ts`, `{domain}.schema.ts`

**Multi-tenant Context:**
- Purpose: Isolate tenant data and resolve tenant from request
- Examples: `backend/src/middleware/tenantContext.ts`, `backend/src/utils/dataAccess.ts`
- Pattern: Middleware attaches `request.tenant` object; services use `buildAccessFilter()` to scope queries

**Query Hooks (Frontend):**
- Purpose: Declarative data fetching with caching and synchronization
- Examples: `frontend/src/hooks/api/useContacts.ts`, `frontend/src/hooks/api/useDeals.ts`
- Pattern: Export query keys factory, query hooks, mutation hooks; invalidate cache on mutations

**Permission-based Authorization:**
- Purpose: Role-based access control with granular permissions
- Examples: `backend/src/middleware/requirePermission.ts`, `backend/src/utils/permissions.ts`
- Pattern: Permissions stored in `Role.permissions` JSON; middleware checks `hasPermission(resource, action)` before handler executes

**Domain Schemas (Zod):**
- Purpose: Runtime type validation and TypeScript type inference
- Examples: `backend/src/modules/contacts/contact.schema.ts`
- Pattern: Define input/output schemas with Zod; export inferred types; validate in controller

## Entry Points

**Frontend Application:**
- Location: `frontend/src/main.tsx`
- Triggers: Browser loads `index.html`
- Responsibilities: Initialize React, TanStack Query, React Router; render root `<App />` component

**Backend Server:**
- Location: `backend/src/server.ts`
- Triggers: `npm run dev` or `npm start`
- Responsibilities: Connect to database, build Fastify app, start HTTP server, initialize WebSocket server, handle graceful shutdown

**API Application Builder:**
- Location: `backend/src/app.ts`
- Triggers: Called by `server.ts`
- Responsibilities: Register Fastify plugins (CORS, JWT, Cookie), register all module routes, attach global middleware, configure error handling

**Public Routes:**
- Location: Defined in `backend/src/app.ts` (lines 96-133)
- Triggers: Unauthenticated HTTP requests to `/q/:token`, `/i/:token`, `/book/*`, `/booking/cancel/:token`
- Responsibilities: Serve public quote pages, invoice pages, booking pages, unsubscribe pages without authentication

## Error Handling

**Strategy:** Centralized error handling with custom error classes and global error handler

**Patterns:**
- Backend throws typed errors (`NotFoundError`, `UnauthorizedError`, `ForbiddenError`, `ValidationError`) extending `AppError` class (`backend/src/utils/errors.ts`)
- Fastify global error handler in `app.ts` catches all errors, maps to appropriate HTTP status codes, returns structured JSON: `{ success: false, error: { code, message } }`
- Frontend Axios interceptor (`frontend/src/lib/api.ts`) enhances errors with parsed response data
- React Query `onError` callbacks handle errors per-query; toast notifications for user feedback
- Validation errors (Zod) return 400 with detailed field-level errors in `details` property

## Cross-Cutting Concerns

**Logging:** Pino logger (`backend/src/utils/logger.ts`) with structured JSON logging; pretty-printed in development

**Validation:** Zod schemas for all API inputs; validated in controllers before service execution

**Authentication:** JWT-based with access + refresh token rotation; tokens stored in localStorage; Axios interceptor auto-refreshes expired tokens; middleware (`authenticate`) verifies token and attaches `request.user` and `request.tenantUser`

**Authorization:** Permission-based system with `requirePermission(resource, action)` middleware; permissions defined in Role model; data access filtered by user's access level (ALL, TEAM, OWN) via `buildAccessFilter()`

**Tenant Isolation:** `tenantContext` middleware runs globally; resolves tenant from `X-Tenant-ID` header; all database queries filtered by `tenantId`; Prisma queries use `where: { tenantId: request.tenant.id }` pattern

---

*Architecture analysis: 2026-01-16*
