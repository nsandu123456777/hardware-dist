# Zorah CRM Backend Documentation

## Overview

Zorah CRM is a multi-tenant CRM platform built with Fastify, Prisma, and PostgreSQL. This directory contains technical documentation for the backend system.

## Available Documentation

| Document | Description |
|----------|-------------|
| [AUTH.md](./AUTH.md) | Authentication system, password reset, JWT tokens, rate limiting |
| [PRODUCT_DYNAMIC_PRICING.md](./PRODUCT_DYNAMIC_PRICING.md) | Products with variable-based dynamic pricing |
| [PRODUCT_CATALOG_MERGE.md](./PRODUCT_CATALOG_MERGE.md) | Technical spec for Products/Catalog merge (Jan 2026) |
| [DATABASE.md](./DATABASE.md) | Database connection pooling, Supabase configuration, troubleshooting |
| [DATA_BUILDER.md](./DATA_BUILDER.md) | Custom tables, fields, records, and views (no-code database) |
| [TASK_SYSTEM.md](./TASK_SYSTEM.md) | Task/Activity management and scheduling |
| [SCHEDULER_BOOKING.md](./SCHEDULER_BOOKING.md) | Public booking links and availability management |
| [EMAIL_INTEGRATION.md](./EMAIL_INTEGRATION.md) | Email connections (Gmail, Outlook, IMAP/SMTP) |
| [GCS_STORAGE.md](./GCS_STORAGE.md) | Google Cloud Storage setup for file uploads |
| [CHATWOOT_INTEGRATION.md](./CHATWOOT_INTEGRATION.md) | Multi-channel inbox and live chat |
| [CHATWOOT_PLATFORM_SETUP.md](./CHATWOOT_PLATFORM_SETUP.md) | Chatwoot self-hosted deployment |
| [CHATWOOT_DEPLOYMENT.md](./CHATWOOT_DEPLOYMENT.md) | Chatwoot infrastructure on GCP |
| [BACKGROUND_JOBS.md](./BACKGROUND_JOBS.md) | Cloud Tasks and background processing |

## Quick Reference

### API Base URL

- Development: `http://localhost:4000`
- Production: `https://api.zorahcrm.com`

### Health Checks

```bash
# Basic health check
curl http://localhost:4000/health

# Ready check (includes database)
curl http://localhost:4000/ready
```

### Common Headers

```bash
# Authentication
Authorization: Bearer <access_token>

# Tenant context
X-Tenant-ID: <tenant_uuid>
```

## Environment Setup

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

2. Configure required variables:
   ```bash
   # Database - Transaction Mode pooler (port 6543) for application queries
   # See DATABASE.md for full connection pooling documentation
   DATABASE_URL="postgresql://user:password@pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=10"

   # Direct connection for migrations (port 5432) - bypasses pooler
   DIRECT_URL="postgresql://user:password@db.supabase.co:5432/postgres"

   # JWT
   JWT_SECRET="your-secure-32-char-minimum-secret"
   JWT_EXPIRES_IN="15m"
   REFRESH_TOKEN_EXPIRES_IN="7d"

   # Frontend URL (for email links)
   FRONTEND_URL="http://localhost:5173"
   ```

3. Optional but recommended:
   ```bash
   # SMTP for password reset emails
   SMTP_HOST="smtp.sendgrid.net"
   SMTP_PORT=587
   SMTP_USER="apikey"
   SMTP_PASS="your-api-key"
   SMTP_FROM="noreply@yourdomain.com"
   ```

## Development Commands

```bash
# Install dependencies
npm install

# Run database migrations
npm run db:migrate

# Generate Prisma client
npm run db:generate

# Start development server
npm run dev

# Type checking
npm run typecheck

# Run tests
npm test

# Lint code
npm run lint
```

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                       ZORAH CRM BACKEND                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐                  │
│  │ Fastify  │───▶│  Routes  │───▶│ Services │                  │
│  │  Server  │    │          │    │          │                  │
│  └──────────┘    └──────────┘    └──────────┘                  │
│       │                               │                          │
│       ▼                               ▼                          │
│  ┌──────────┐                   ┌──────────┐                    │
│  │Middleware│                   │  Prisma  │                    │
│  │ - Auth   │                   │   ORM    │                    │
│  │ - Tenant │                   └────┬─────┘                    │
│  └──────────┘                        │                          │
│                                      ▼                          │
│                               ┌──────────┐                      │
│                               │ Supabase │                      │
│                               │ Pooler   │ (Transaction Mode)   │
│                               └────┬─────┘                      │
│                                    ▼                            │
│                               ┌──────────┐                      │
│                               │PostgreSQL│                      │
│                               └──────────┘                      │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

For detailed connection architecture and pooling configuration, see [DATABASE.md](./DATABASE.md).

## Module Structure

```
src/
├── app.ts              # Fastify app configuration
├── server.ts           # Server entry point
├── config/             # Environment and configuration
├── middleware/         # Auth, tenant context, etc.
├── modules/
│   ├── auth/           # Authentication (login, register, password reset)
│   ├── tenants/        # Multi-tenant management
│   ├── contacts/       # Contact management
│   ├── companies/      # Company management
│   ├── deals/          # Deal/opportunity tracking
│   ├── pipelines/      # Sales pipeline stages
│   ├── activities/     # Tasks, calls, emails, meetings
│   ├── products/       # Simple fixed-price products
│   ├── catalog/        # Dynamic pricing engine (CatalogItems)
│   ├── quotes/         # Quote generation
│   ├── scheduler/      # Booking and availability
│   ├── email/          # Email integration
│   ├── inbox/          # Unified inbox
│   ├── chatwoot/       # Live chat integration
│   ├── sequences/      # Email sequences/automation
│   └── data-builder/   # Custom tables/fields (no-code database)
├── utils/              # Shared utilities
└── types/              # TypeScript type definitions
```

## Security Features

| Feature | Implementation |
|---------|----------------|
| Authentication | JWT with refresh tokens |
| Password hashing | bcrypt (12 rounds) |
| Rate limiting | @fastify/rate-limit on auth endpoints |
| Input validation | Zod schemas |
| SQL injection | Prisma ORM (parameterized queries) |
| XSS protection | Content-Type enforcement |
| CORS | Configured for frontend origins |
| Secrets redaction | Pino logger with redact config |

## Error Handling

The global error handler in `app.ts` handles different error types:

| Error Type | Status Code | Response |
|------------|-------------|----------|
| AppError (custom) | Varies | `{ code, message, details? }` |
| ZodError (validation) | 400 | `{ code: 'VALIDATION_ERROR', message, details[] }` |
| PrismaClientKnownRequestError | 400 | `{ code: 'DATABASE_ERROR', message }` |
| Fastify validation | 400 | `{ code: 'VALIDATION_ERROR', message, details }` |
| Unknown errors | 500 | `{ code: 'INTERNAL_ERROR', message }` |

### Validation Error Details

Zod validation errors return field-level details:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      { "field": "expectedCloseDate", "message": "Invalid datetime", "code": "invalid_string" }
    ]
  }
}
```

## Schema Utilities

### Flexible Datetime

The `flexibleDatetime` utility in `src/utils/schema.ts` accepts both date-only and full ISO datetime strings:

```typescript
import { flexibleDatetime } from '@/utils/schema';

const mySchema = z.object({
  // Accepts: "2024-01-15" or "2024-01-15T00:00:00.000Z"
  // Returns: "2024-01-15T00:00:00.000Z" (normalized)
  expectedCloseDate: flexibleDatetime,
});
```

**Frontend**: When using `<input type="date">`, convert to ISO before sending:

```typescript
expectedCloseDate: formData.expectedCloseDate
  ? new Date(formData.expectedCloseDate).toISOString()
  : undefined
```

## API Response Format

All API responses follow a consistent format:

### Success Response
```json
{
  "success": true,
  "data": { ... }
}
```

### Paginated Response
```json
{
  "success": true,
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message",
    "details": { ... }  // Optional
  }
}
```

## Contributing

1. Create a feature branch from `main`
2. Make changes with appropriate tests
3. Run `npm run typecheck` and `npm run lint`
4. Submit a pull request

## Support

For issues or questions:
- Check the relevant documentation file
- Review backend logs: `npm run dev` shows colored output
- Check database: `npx prisma studio`
