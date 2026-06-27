# External Integrations

**Analysis Date:** 2026-01-16

## APIs & External Services

**Google Cloud Platform:**
- Google Cloud Storage - File uploads (avatars, attachments)
  - SDK/Client: @google-cloud/storage 7.18.0
  - Auth: GCP_PROJECT_ID, GOOGLE_APPLICATION_CREDENTIALS (or default credentials in Cloud Run)
  - Bucket: GCS_BUCKET env var
  - Implementation: `backend/src/services/storage.service.ts`

- Google Cloud Tasks - Background job queue
  - SDK/Client: @google-cloud/tasks 6.2.1
  - Auth: Default application credentials
  - Config: GCP_PROJECT_ID, GCP_LOCATION, CLOUD_TASKS_SERVICE_URL, CLOUD_TASKS_SERVICE_ACCOUNT
  - Implementation: `backend/src/config/cloudTasks.ts`, `backend/src/jobs/taskService.ts`
  - Queues: email-sync, sequence-steps

**Google APIs:**
- Google Calendar API - Calendar integration for bookings
  - SDK/Client: googleapis 169.0.0
  - Auth: OAuth2 (per-user tokens stored encrypted)
  - OAuth Credentials: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
  - Implementation: `backend/src/services/google-calendar.service.ts`
  - Features: Availability checking, event creation, Google Meet links

**Zoom:**
- Zoom API - Video meeting integration
  - Auth: OAuth2 (per-user tokens)
  - OAuth Credentials: ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET
  - Implementation: `backend/src/services/zoom.service.ts`

**Chatwoot:**
- Chatwoot Platform API - Multi-channel messaging (SMS, WhatsApp, Facebook, Instagram, Telegram)
  - Base URL: CHATWOOT_BASE_URL
  - Auth: CHATWOOT_PLATFORM_API_KEY
  - Implementation: `backend/src/modules/chatwoot/chatwoot.platform.service.ts`, `backend/src/modules/chatwoot/chatwoot.api.service.ts`
  - Webhooks: `backend/src/modules/chatwoot/chatwoot.webhook.service.ts`

**PayFast:**
- PayFast Payment Gateway - South African payment processing (cards, EFT, mobile money)
  - Sandbox URL: https://sandbox.payfast.co.za/eng/process
  - Production URL: https://www.payfast.co.za/eng/process
  - Auth: Per-tenant credentials stored in TenantBillingSettings
    - Merchant ID: Numeric identifier
    - Merchant Key: Alphanumeric key
    - Passphrase: Optional security passphrase (recommended)
  - Implementation:
    - Provider: `backend/src/modules/payments/providers/payfast/payfast.provider.ts`
    - Signature: `backend/src/modules/payments/providers/payfast/payfast.signature.ts`
    - Config: `backend/src/modules/payments/providers/payfast/payfast.config.ts`
    - Gateway Service: `backend/src/modules/payments/payment-gateway.service.ts`
    - Settings API: `backend/src/modules/tenant-billing/tenant-billing.service.ts`
  - Webhooks (ITN - Instant Transaction Notification):
    - Endpoint: `POST /webhooks/payfast/itn`
    - Content-Type: `application/x-www-form-urlencoded`
    - Security: MD5 signature verification with constant-time comparison
    - Handler: `backend/src/modules/payments/payments.routes.ts`
  - Signature Generation Requirements:
    - Keys must NOT be URL-encoded
    - Values must be URL-encoded with spaces as '+' (not '%20')
    - Empty values must be excluded
    - Parameters sorted alphabetically (including passphrase)
    - MD5 hash lowercase
  - Frontend Settings: Settings → Integrations → PayFast
  - Environment: API_BASE_URL used for webhook notify_url

## Data Storage

**Databases:**
- PostgreSQL (Supabase)
  - Connection: DATABASE_URL (pooler on port 6543 with pgbouncer=true)
  - Direct connection: DIRECT_URL (port 5432, migrations only)
  - Client: Prisma ORM (@prisma/client 5.22.0)
  - Schema: `backend/prisma/schema.prisma`
  - Config: `backend/src/config/database.ts`
  - Connection pooling: Supabase Transaction Mode (connection_limit=10)

**File Storage:**
- Google Cloud Storage
  - Bucket: Configured via GCS_BUCKET env var
  - Access: Signed URLs (expiry: STORAGE_URL_EXPIRY, default 3600s)
  - Max file size: MAX_FILE_SIZE (default 52428800 bytes = 50MB)
  - Fallback: Graceful degradation in development if not configured

**Caching:**
- None detected (relies on database queries and React Query client-side caching)

## Authentication & Identity

**Auth Provider:**
- Custom JWT-based authentication
  - Implementation: Fastify JWT plugin (@fastify/jwt 7.2.4)
  - Tokens: Access token (JWT_EXPIRES_IN, default 15m) + Refresh token (REFRESH_TOKEN_EXPIRES_IN, default 7d)
  - Secret: JWT_SECRET (min 32 characters)
  - Storage: HTTP-only cookies via @fastify/cookie 9.3.1
  - Password hashing: bcrypt 5.1.1

**OAuth Integrations:**
- Google OAuth - For Gmail/Calendar access (per-user)
- Microsoft OAuth - For Outlook access (per-user)
- Zoom OAuth - For video meetings (per-user)

**Token Encryption:**
- Sensitive data encryption: ENCRYPTION_SECRET (min 32 characters)
- Deployment salt: ENCRYPTION_SALT (min 16 characters, immutable in production)
- Implementation: `backend/src/utils/encryption.js`

## Monitoring & Observability

**Error Tracking:**
- None detected (no Sentry, Rollbar, or similar integrations)

**Logs:**
- Pino structured logging (pino 9.0.0)
- Development: Pretty-printed via pino-pretty 13.1.3
- Production: JSON to stdout (captured by Cloud Run)
- Logger: `backend/src/utils/logger.js`

## CI/CD & Deployment

**Hosting:**
- Google Cloud Run (serverless containers)
  - Backend: Cloud Run service
  - Frontend: Likely static hosting (Vite build output)

**CI Pipeline:**
- Not detected (no .github/workflows/, .gitlab-ci.yml, or similar)

## Environment Configuration

**Required env vars:**
- DATABASE_URL - PostgreSQL connection (Supabase pooler)
- SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY - Supabase API access
- JWT_SECRET - Authentication token signing
- ENCRYPTION_SECRET - OAuth token and sensitive data encryption
- BACKEND_URL - Public backend URL (for OAuth callbacks)
- FRONTEND_URL - Frontend URL (for CORS and email links)

**Optional env vars:**
- GCP_PROJECT_ID - Enables Cloud Storage and Cloud Tasks (graceful fallback in dev)
- GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET - Google OAuth (Gmail/Calendar)
- MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET - Microsoft OAuth (Outlook)
- ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET - Zoom integration
- SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM - Fallback email sending
- CHATWOOT_BASE_URL, CHATWOOT_PLATFORM_API_KEY - Multi-channel messaging
- API_BASE_URL - Public API URL for webhooks (PayFast ITN, etc.)

**Secrets location:**
- Development: `.env` files (backend/.env, frontend/.env)
- Production: Environment variables in Cloud Run
- Validation: Zod schema in `backend/src/config/env.ts`

## Webhooks & Callbacks

**Incoming:**
- Chatwoot webhooks - Message events, conversation updates
  - Endpoint: Registered in Chatwoot Platform API
  - Handler: `backend/src/modules/chatwoot/chatwoot.webhook.service.ts`
  - Security: HMAC-SHA256 signature verification with timing-safe comparison
  - Routes: `backend/src/modules/chatwoot/index.ts` (chatwootWebhookRoutes)

- PayFast ITN webhooks - Payment status notifications
  - Endpoint: `POST /webhooks/payfast/itn`
  - Content-Type: `application/x-www-form-urlencoded` (requires @fastify/formbody)
  - Handler: `backend/src/modules/payments/payments.routes.ts`
  - Security: MD5 signature verification with constant-time comparison
  - IP Whitelist: PayFast server IPs defined in `payfast.config.ts`
  - notify_url: Passed per-transaction, constructed from API_BASE_URL env var

**Outgoing:**
- OAuth callbacks - Google, Microsoft, Zoom
  - Redirect URIs: BACKEND_URL-based endpoints
  - Google: `/api/email/oauth/google/callback`
  - Microsoft: `/api/email/oauth/microsoft/callback`
  - Zoom: `/api/integrations/zoom/callback` (inferred)

## Real-time Communication

**WebSocket Server:**
- Socket.IO 4.8.3 (backend) + socket.io-client 4.8.3 (frontend)
- Server: `backend/src/services/websocket.service.ts`
- Client hook: `frontend/src/hooks/useWebSocket.ts`
- Transport: Attached to Fastify HTTP server
- Use cases: Real-time notifications, inbox updates, conversation events

## Email Integration

**IMAP:**
- Email inbox synchronization
  - Client: imap 0.8.19
  - Provider: `backend/src/modules/email/providers/imap.provider.ts`
  - Sync: Background jobs via Cloud Tasks

**SMTP:**
- Email sending
  - Client: nodemailer 7.0.12
  - System fallback: SMTP_* env vars (SendGrid, Mailgun, AWS SES, etc.)
  - Tenant-specific: Per-tenant email connection configuration
  - Service: `backend/src/modules/email/system-email.service.ts`

**Email Parsing:**
- mailparser 3.9.1 - Parse incoming IMAP messages
- Utilities: `backend/src/modules/inbox/inbox.utils.ts`

## PDF Generation

**PDFKit:**
- pdfkit 0.17.2 - Generate quotes and invoices
- Implementation: Quote/Invoice services in backend

---

*Integration audit: 2026-01-16*
*PayFast integration added: 2026-01-21*
