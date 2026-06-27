# Chatwoot Platform Integration Setup

This document tracks the implementation of Chatwoot as invisible infrastructure for Zorah CRM multi-channel messaging.

## Overview

Chatwoot is deployed as a shared service that Zorah tenants use transparently. Users interact with SMS, WhatsApp, Facebook, Instagram, and other channels through the Zorah CRM interface - they never see or manage Chatwoot directly.

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Zorah CRM Users                                  │
│                    (Don't know Chatwoot exists)                          │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         Zorah CRM Backend                                │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │              Chatwoot Platform Service                           │    │
│  │  - Auto-provisions accounts per tenant                           │    │
│  │  - Manages channels (SMS, WhatsApp, etc.)                        │    │
│  │  - Routes messages bidirectionally                               │    │
│  └─────────────────────────────────────────────────────────────────┘    │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Platform API
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Chatwoot (Invisible Infrastructure)                   │
│                                                                          │
│  URL: https://chatwoot-172002652372.europe-west1.run.app                │
│                                                                          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐                 │
│  │ Tenant 1 │  │ Tenant 2 │  │ Tenant 3 │  │ Tenant N │                 │
│  │ Account  │  │ Account  │  │ Account  │  │ Account  │                 │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘                 │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                       External Channels                                  │
│     WhatsApp    SMS (Twilio)    Facebook    Instagram    Telegram       │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Phase 1: Platform Service & Environment Config ✅

**Status:** Complete
**Date:** 2025-12-26

### What Was Done

1. **Environment Configuration**
   - Added `CHATWOOT_BASE_URL` and `CHATWOOT_PLATFORM_API_KEY` to `.env`
   - Updated `.env.example` with placeholder values

2. **Platform Service** (`src/modules/chatwoot/chatwoot.platform.service.ts`)
   - Created service for managing Chatwoot via Platform API
   - Implements account lifecycle management
   - Supports user and inbox management

3. **Test Script** (`scripts/test-chatwoot-platform.ts`)
   - Verifies configuration and connectivity
   - Tests account CRUD operations

### Files Created/Modified

| File | Action |
|------|--------|
| `backend/.env` | Modified - Added Chatwoot credentials |
| `backend/src/modules/chatwoot/chatwoot.platform.service.ts` | Created |
| `backend/src/modules/chatwoot/index.ts` | Modified - Added export |
| `backend/scripts/test-chatwoot-platform.ts` | Created |

### Platform Service API

```typescript
import { chatwootPlatformService } from './modules/chatwoot';

// Check if configured
chatwootPlatformService.isConfigured(); // boolean

// Test connection
await chatwootPlatformService.testConnection();
// { success: boolean, error?: string }

// Account management
await chatwootPlatformService.createAccount('Tenant Name', 'support@tenant.com');
// { id: number, name: string, locale: string }

await chatwootPlatformService.getAccount(accountId);
await chatwootPlatformService.deleteAccount(accountId);

// User management
await chatwootPlatformService.createAccountUser(
  accountId,
  'user@email.com',
  'User Name',
  'administrator'
);
// { id, account_id, user_id, role, access_token }

// Inbox (channel) management
await chatwootPlatformService.createInbox(accountId, accessToken, {
  name: 'WhatsApp Support',
  channel: { type: 'whatsapp', phone_number: '+1234567890' }
});

await chatwootPlatformService.listInboxes(accountId, accessToken);
await chatwootPlatformService.deleteInbox(accountId, accessToken, inboxId);

// Webhook configuration
await chatwootPlatformService.configureWebhook(accountId, accessToken, webhookUrl);
chatwootPlatformService.getZorahWebhookUrl(accountId); // string
```

### Test Results

```
Testing Chatwoot Platform Service...

1. Checking configuration...
   Configured: true

2. Testing connection...
   Success: true

3. Creating test account...
   Account ID: 4
   Account Name: Test Tenant 1766785411636

4. Creating account user...
   User ID: 4
   Account User ID: 3

5. Webhook URL...
   URL: http://localhost:4000/webhooks/chatwoot/4

6. Cleaning up (deleting test account)...
   Deleted.

✓ All tests passed!
```

### Run Test

```bash
cd backend
npx tsx scripts/test-chatwoot-platform.ts
```

---

## Phase 2: Auto-Provisioning ✅

**Status:** Complete
**Date:** 2025-12-27

### What Was Done

1. **Tenant Provisioning Service** (`src/modules/tenants/tenant.provisioning.service.ts`)
   - Automatic Chatwoot account creation for new tenants
   - Background provisioning (non-blocking registration)
   - Retry mechanism for failed provisioning
   - Status tracking and reporting

2. **Registration Hook** (`src/modules/auth/auth.service.ts`)
   - Added async provisioning call after tenant creation
   - Provisioning failures don't block registration
   - Errors logged for later retry

3. **Provisioning Script** (`scripts/provision-existing-tenants.ts`)
   - Provisions all tenants without Chatwoot accounts
   - Supports `--dry-run` for preview
   - Supports `--tenant TENANT_ID` for single tenant

4. **API Endpoints** (`src/modules/tenants/tenant.routes.ts`)
   - `GET /tenants/current/provisioning-status` - Check provisioning status
   - `POST /tenants/current/retry-provisioning` - Retry failed provisioning (owners only)

5. **Database Model**
   - Uses existing `ChatwootConnection` model from Prisma schema
   - Stores account ID, access token, webhook URL, and status

### Files Created/Modified

| File | Action |
|------|--------|
| `backend/src/modules/tenants/tenant.provisioning.service.ts` | Created |
| `backend/src/modules/tenants/index.ts` | Created |
| `backend/src/modules/tenants/tenant.routes.ts` | Modified - Added provisioning endpoints |
| `backend/src/modules/auth/auth.service.ts` | Modified - Added provisioning hook |
| `backend/src/modules/chatwoot/chatwoot.platform.service.ts` | Modified - Fixed password generation |
| `backend/scripts/provision-existing-tenants.ts` | Created |

### Provisioning Service API

```typescript
import { tenantProvisioningService } from './modules/tenants';

// Provision a new tenant
await tenantProvisioningService.provisionTenant(
  tenantId,
  tenantName,
  ownerEmail,
  ownerName
);
// { success: boolean, chatwootAccountId?: number, error?: string }

// Deprovision a tenant (on deletion)
await tenantProvisioningService.deprovisionTenant(tenantId);
// { success: boolean, error?: string }

// Get provisioning status
await tenantProvisioningService.getProvisioningStatus(tenantId);
// { provisioned: boolean, chatwootAccountId?: number, status?: string, error?: string }

// Retry failed provisioning
await tenantProvisioningService.retryProvisioning(tenantId);
// { success: boolean, chatwootAccountId?: number, error?: string }
```

### Provisioning Results

All 13 existing tenants successfully provisioned:

```
=== Provisioning Existing Tenants ===

Total tenants: 13
Already provisioned: 13
Need provisioning: 0

All tenants are already provisioned!
```

### Run Provisioning Script

```bash
cd backend

# Preview what would be provisioned
npx tsx scripts/provision-existing-tenants.ts --dry-run

# Provision all unprovisioned tenants
npx tsx scripts/provision-existing-tenants.ts

# Provision a specific tenant
npx tsx scripts/provision-existing-tenants.ts --tenant TENANT_ID
```

### Key Design Decisions

1. **Non-blocking Registration**: Provisioning runs asynchronously after tenant creation. Users can start using the CRM immediately; multi-channel features become available when provisioning completes.

2. **Graceful Degradation**: If Chatwoot isn't configured or provisioning fails, the tenant still functions. Multi-channel features simply aren't available until provisioning succeeds.

3. **Secure Passwords**: Password generation ensures Chatwoot's requirements (uppercase, lowercase, number, special character) are met with a 24-character random password that's shuffled to avoid predictable patterns.

4. **Automatic Webhook URL**: Each tenant's webhook URL is generated automatically based on the backend URL and account ID.

---

## Phase 3: Channel Connection API & Service ✅

**Status:** Complete
**Date:** 2025-12-27

### What Was Done

1. **Channel Types & Schemas** (`src/modules/channels/`)
   - Type definitions for all channel types (SMS, WhatsApp, Chat, Facebook, Instagram, Telegram, Email)
   - Zod validation schemas for Twilio SMS, Twilio WhatsApp, and Web Chat
   - E.164 phone number validation, Twilio Account SID format validation

2. **Channel Service** (`src/modules/channels/channel.service.ts`)
   - List, get, connect, disconnect channels
   - SMS (Twilio), WhatsApp (Twilio), Web Chat support
   - Widget script generation for Web Chat
   - Sync channels from Chatwoot
   - Automatic webhook configuration

3. **REST API Endpoints** (`src/modules/channels/channel.routes.ts`)
   - Full CRUD operations for channel management
   - Authentication and tenant context required
   - Input validation with detailed error messages

4. **Database Schema Updates**
   - Added `webhookConfigured` field to `ChatwootConnection`
   - Added `isActive` field to `ChatwootConnection`
   - Added `status` and `config` fields to `ChatwootInbox`

### Files Created/Modified

| File | Action |
|------|--------|
| `src/modules/channels/channel.types.ts` | Created |
| `src/modules/channels/channel.schema.ts` | Created |
| `src/modules/channels/channel.service.ts` | Created |
| `src/modules/channels/channel.routes.ts` | Created |
| `src/modules/channels/index.ts` | Created |
| `src/app.ts` | Modified - Added channel routes |
| `prisma/schema.prisma` | Modified - Added channel fields |
| `scripts/test-channel-api.ts` | Created |

### API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/channels` | List all channels |
| GET | `/channels/:id` | Get single channel |
| POST | `/channels/sms` | Connect SMS (Twilio) |
| POST | `/channels/whatsapp` | Connect WhatsApp (Twilio) |
| POST | `/channels/chat` | Connect Web Chat |
| POST | `/channels/telegram` | Connect Telegram bot |
| POST | `/channels/facebook` | Connect Facebook Messenger |
| POST | `/channels/instagram` | Connect Instagram DM |
| GET | `/channels/:id/widget` | Get widget embed code |
| DELETE | `/channels/:id` | Disconnect channel |
| POST | `/channels/sync` | Sync from Chatwoot |

### Channel Service API

```typescript
import { channelService } from './modules/channels';

// List channels for a tenant
const channels = await channelService.listChannels(tenantId);
// [{ id, type, name, identifier, status, createdAt, config }]

// Connect SMS channel
const smsChannel = await channelService.connectTwilioSms(tenantId, {
  phoneNumber: '+12025551234',
  accountSid: 'AC...',
  authToken: '...',
});

// Connect WhatsApp channel
const whatsappChannel = await channelService.connectTwilioWhatsapp(tenantId, {
  phoneNumber: '+12025551234',
  accountSid: 'AC...',
  authToken: '...',
});

// Connect Web Chat
const chatResult = await channelService.connectWebChat(tenantId, {
  websiteUrl: 'https://example.com',
  welcomeTitle: 'Hi there!',
  welcomeTagline: 'How can we help?',
  primaryColor: '#1F93FF',
});
// Returns: { ...channel, widgetScript, widgetToken }

// Get widget script for existing chat
const script = await channelService.getWidgetScript(tenantId, channelId);

// Disconnect channel
await channelService.disconnectChannel(tenantId, channelId);

// Sync channels from Chatwoot
const synced = await channelService.syncChannels(tenantId);
```

### Validation Examples

```typescript
// SMS/WhatsApp phone validation
// Valid: +12025551234, +447700900123, +27821234567
// Invalid: 12025551234, +1-202-555-1234, 0821234567

// Twilio Account SID validation
// Valid: AC followed by 32 hex characters
// Invalid: anything else

// Web Chat URL validation
// Valid: https://example.com, http://localhost:3000
// Invalid: example.com, ftp://files.example.com
```

### Test Results

```
=== Channel API Test Results ===

1. GET /channels - Status: 200, Channels: 0
2. POST /channels/sync - Syncs from Chatwoot
3. POST /channels/chat - Creates web chat inbox
4. GET /channels/:id - Returns channel details
5. GET /channels/:id/widget - Returns embed script
6. DELETE /channels/:id - Removes channel
7. Validation - Returns field-level errors
```

### Run Tests

```bash
cd backend
npx tsx scripts/test-channel-api.ts
```

---

## Phase 4: Frontend Channel Management UI ✅

**Status:** Complete
**Date:** 2025-12-27

### What Was Done

1. **Channel Types** (`frontend/src/types/channels.ts`)
   - Type definitions for all channel types
   - Input interfaces for SMS, WhatsApp, Web Chat connections
   - Channel status and configuration types

2. **Channel API Hooks** (`frontend/src/hooks/api/useChannels.ts`)
   - `useChannels` - List all channels
   - `useChannel` - Get single channel
   - `useChannelWidget` - Get widget embed code
   - `useConnectSms` - Connect SMS via Twilio
   - `useConnectWhatsapp` - Connect WhatsApp via Twilio
   - `useConnectWebChat` - Create Web Chat widget
   - `useDisconnectChannel` - Remove a channel
   - `useSyncChannels` - Sync from provider

3. **ChannelsSettings Component** (`frontend/src/components/settings/ChannelsSettings.tsx`)
   - Lists connected channels with status indicators
   - Cards for adding new channels (SMS, WhatsApp, Web Chat)
   - Copy identifier to clipboard
   - Disconnect channels with confirmation

4. **Connect Dialogs**
   - `ConnectSmsDialog` - Twilio SMS configuration form
   - `ConnectWhatsappDialog` - Twilio WhatsApp configuration form
   - `ConnectWebChatDialog` - Web Chat with widget embed code

5. **Settings Page Integration**
   - Replaced `ChatwootIntegrations` with `ChannelsSettings`
   - Chatwoot is now completely invisible to users

### Files Created/Modified

| File | Action |
|------|--------|
| `frontend/src/types/channels.ts` | Created |
| `frontend/src/hooks/api/useChannels.ts` | Created |
| `frontend/src/hooks/api/index.ts` | Modified - Added export |
| `frontend/src/components/settings/ChannelsSettings.tsx` | Created |
| `frontend/src/components/settings/ConnectSmsDialog.tsx` | Created |
| `frontend/src/components/settings/ConnectWhatsappDialog.tsx` | Created |
| `frontend/src/components/settings/ConnectWebChatDialog.tsx` | Created |
| `frontend/src/components/settings/index.ts` | Modified - Added exports |
| `frontend/src/pages/Settings.tsx` | Modified - Use ChannelsSettings |

### Key Design Decisions

1. **Chatwoot is Invisible**: Users see "Communication Channels" with no Chatwoot branding. The underlying infrastructure is hidden.

2. **E.164 Phone Validation**: Phone numbers must be in E.164 format (+12025551234) for Twilio compatibility.

3. **Widget Embed Code**: Web Chat provides a ready-to-use embed script that users can copy and paste into their website.

4. **Real-time Sync**: Channels can be synced on-demand from the provider.

### Test Results

```
=== Channel API Tests Complete ===

1. GET /channels - Status: 200, Channels: 0
2. POST /channels/sync - Status: 200, Synced: 1
3. POST /channels/chat - Status: 200, Widget token generated
4. GET /channels/:id - Status: 200, Channel details returned
5. GET /channels/:id/widget - Status: 200, Widget script: 544 chars
6. DELETE /channels/:id - Status: 200, Success: true
7. Validation - Status: 400, Errors: 3 fields
```

---

## Phase 5: Security Audit & Fixes ✅

**Status:** Complete
**Date:** 2025-12-27

### What Was Done

A comprehensive security audit was performed on the Chatwoot integration, identifying and fixing critical, high, and medium priority vulnerabilities.

### Security Fixes Implemented

#### Critical Priority

1. **Token Encryption at Rest**
   - All API access tokens and webhook secrets are now encrypted using AES-256-GCM
   - Tokens encrypted before storage in database
   - Tokens decrypted only when needed for API calls
   - Migration script for existing tokens: `scripts/migrate-chatwoot-tokens.ts`

#### High Priority

2. **Webhook Signature Verification**
   - Uses actual raw body instead of re-serialized JSON
   - Installed `fastify-raw-body` for proper raw body capture
   - Prevents signature verification bypass from JSON reordering

3. **Replay Attack Protection**
   - Added timestamp validation (5-minute window)
   - Validates `X-Chatwoot-Timestamp` header
   - Rejects expired or future-dated webhooks

4. **Timing-Safe Comparison**
   - Webhook signature verification uses timing-safe comparison
   - Prevents timing attacks to discover valid signatures

5. **Error Message Sanitization**
   - Internal error details no longer exposed to clients
   - Generic error messages for security-sensitive endpoints
   - Detailed errors logged internally for debugging

#### Medium Priority

6. **Secure Password Generation**
   - Replaced `Math.random()` with `crypto.randomBytes()`
   - Cryptographically secure password generation
   - Meets complexity requirements (uppercase, lowercase, numbers, special chars)

7. **Health Endpoint Hardened**
   - Returns minimal information (`{success: true}`)
   - No longer exposes connection names, IDs, or timestamps
   - Prevents information disclosure

### Files Modified

| File | Changes |
|------|---------|
| `src/utils/encryption.ts` | Added 5 new utility functions: `safeEncrypt`, `safeDecrypt`, `generateSecurePassword`, `computeHmacSignature`, `timingSafeEqual` |
| `src/modules/chatwoot/chatwoot.platform.service.ts` | Uses centralized secure password generation |
| `src/modules/tenants/tenant.provisioning.service.ts` | Encrypts tokens on storage |
| `src/modules/channels/channel.service.ts` | Decrypts tokens on use |
| `src/modules/chatwoot/chatwoot.webhook.service.ts` | HMAC verification with timing-safe comparison, timestamp validation |
| `src/modules/chatwoot/chatwoot.webhook.routes.ts` | Raw body handling, replay protection, secure error responses |
| `src/modules/channels/channel.routes.ts` | Error message sanitization |
| `src/app.ts` | Raw body plugin registration |

### Files Created

| File | Purpose |
|------|---------|
| `scripts/migrate-chatwoot-tokens.ts` | Encrypts existing plaintext tokens |

### Encryption Utility Functions

```typescript
import {
  encrypt,
  decrypt,
  safeEncrypt,        // Handles null/undefined, skips already-encrypted values
  safeDecrypt,        // Handles null/undefined, returns original on failure
  isEncrypted,        // Checks if value appears to be encrypted
  generateSecureToken,      // Generates hex token (for API keys)
  generateSecurePassword,   // Generates complex password (for Chatwoot users)
  computeHmacSignature,     // HMAC-SHA256 for webhook verification
  timingSafeEqual,          // Timing-safe string comparison
} from './utils/encryption';
```

### Webhook Security

```typescript
// Signature verification with encrypted secret
verifySignature(rawBody: string, signature: string, encryptedSecret: string): boolean

// Timestamp validation for replay protection
validateTimestamp(timestamp: string | undefined, maxAgeMs?: number): boolean
```

### Migration Script

```bash
cd backend

# Preview what would be migrated (dry run)
npx tsx scripts/migrate-chatwoot-tokens.ts --dry-run

# Migrate existing tokens
npx tsx scripts/migrate-chatwoot-tokens.ts
```

### Migration Results

```
🔒 Chatwoot Token Encryption Migration
======================================
Mode: LIVE (will modify database)

✅ Encryption configuration verified

Found 13 Chatwoot connection(s) to check
...
======================================
Migration Summary
======================================
Total connections checked: 13
Already encrypted (tokens): 0
Migrated: 13
Errors: 0

✅ Migration completed successfully
```

### Security Checklist

- [x] Tokens encrypted at rest (AES-256-GCM)
- [x] Webhook signatures verified with raw body
- [x] Timing-safe signature comparison
- [x] Replay attack protection (timestamp validation)
- [x] Secure password generation (crypto.randomBytes)
- [x] Error message sanitization
- [x] Health endpoint hardened
- [x] Existing tokens migrated

---

## Phase 6: Additional Channels (Telegram, Facebook, Instagram) ✅

**Status:** Complete
**Date:** 2025-12-27

### What Was Done

Extended channel support to include Telegram, Facebook Messenger, and Instagram DM alongside the existing SMS, WhatsApp, and Web Chat channels.

### Backend Changes

1. **Validation Schemas** (`src/modules/channels/channel.schema.ts`)
   - `telegramSchema` - Bot token format validation (digits:alphanumeric)
   - `facebookSchema` - Page ID (numeric) and Page Access Token
   - `instagramSchema` - Facebook Page ID and Page Access Token (Instagram uses FB infrastructure)

2. **Type Definitions** (`src/modules/channels/channel.types.ts`)
   - `TelegramConfig` - Bot token storage
   - `FacebookConfig` - Page credentials
   - `InstagramConfig` - Page credentials (linked via Facebook)

3. **Service Methods** (`src/modules/channels/channel.service.ts`)
   - `connectTelegram(tenantId, { botToken })` - Creates Telegram bot inbox
   - `connectFacebook(tenantId, { pageId, pageAccessToken })` - Creates Facebook Page inbox
   - `connectInstagram(tenantId, { pageId, pageAccessToken })` - Creates Instagram inbox

4. **API Routes** (`src/modules/channels/channel.routes.ts`)
   - `POST /channels/telegram` - Connect Telegram bot
   - `POST /channels/facebook` - Connect Facebook Messenger
   - `POST /channels/instagram` - Connect Instagram DM

### Frontend Changes

1. **Type Definitions** (`frontend/src/types/channels.ts`)
   - Added `ConnectTelegramInput`, `ConnectFacebookInput`, `ConnectInstagramInput`

2. **API Hooks** (`frontend/src/hooks/api/useChannels.ts`)
   - `useConnectTelegram()` - Mutation for Telegram connection
   - `useConnectFacebook()` - Mutation for Facebook connection
   - `useConnectInstagram()` - Mutation for Instagram connection

3. **Dialog Components**
   - `ConnectTelegramDialog.tsx` - Bot token input with BotFather instructions
   - `ConnectFacebookDialog.tsx` - Page ID and access token with Meta setup guide
   - `ConnectInstagramDialog.tsx` - Facebook Page credentials for Instagram Business

4. **ChannelsSettings Updates**
   - Added Telegram, Facebook, Instagram to channel picker
   - Proper icons (Send for Telegram, Facebook, Instagram from lucide-react)
   - Dialog state management for new channels

### New API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | `/channels/telegram` | Connect Telegram bot |
| POST | `/channels/facebook` | Connect Facebook Messenger |
| POST | `/channels/instagram` | Connect Instagram DM |

### Service API Examples

```typescript
// Connect Telegram bot
await channelService.connectTelegram(tenantId, {
  botToken: '123456789:ABCdefGHIjklMNOpqrsTUVwxyz...',
});

// Connect Facebook Page
await channelService.connectFacebook(tenantId, {
  pageId: '123456789012345',
  pageAccessToken: 'EAABs...',
});

// Connect Instagram Business
await channelService.connectInstagram(tenantId, {
  pageId: '123456789012345',  // Facebook Page ID
  pageAccessToken: 'EAABs...',
});
```

### Validation Rules

| Channel | Field | Validation |
|---------|-------|------------|
| Telegram | botToken | Format: `digits:alphanumeric(35+)` |
| Facebook | pageId | Numeric string |
| Facebook | pageAccessToken | Non-empty string |
| Instagram | pageId | Numeric string (Facebook Page) |
| Instagram | pageAccessToken | Non-empty string (with instagram_manage_messages) |

### Files Created/Modified

| File | Action |
|------|--------|
| `src/modules/channels/channel.schema.ts` | Modified - Added schemas |
| `src/modules/channels/channel.types.ts` | Modified - Added interfaces |
| `src/modules/channels/channel.service.ts` | Modified - Added methods |
| `src/modules/channels/channel.routes.ts` | Modified - Added routes |
| `frontend/src/types/channels.ts` | Modified - Added input types |
| `frontend/src/hooks/api/useChannels.ts` | Modified - Added hooks |
| `frontend/src/components/settings/ConnectTelegramDialog.tsx` | Created |
| `frontend/src/components/settings/ConnectFacebookDialog.tsx` | Created |
| `frontend/src/components/settings/ConnectInstagramDialog.tsx` | Created |
| `frontend/src/components/settings/ChannelsSettings.tsx` | Modified |
| `frontend/src/components/settings/index.ts` | Modified - Added exports |

---

## Phase 7: Security Audit Fixes ✅

**Status:** Complete
**Date:** 2025-12-27

### What Was Done

Comprehensive security audit and code quality improvements following the Phase 5 security hardening.

### Critical Fixes

1. **XSS Vulnerability in Widget Script** (`src/modules/channels/channel.service.ts`)
   - Fixed potential XSS in `generateWidgetScript` method
   - Now uses `JSON.stringify()` for all user-provided values (widgetToken, baseUrl, primaryColor)
   - Prevents script injection attacks through widget configuration

2. **Static Salt in Key Derivation** (`src/utils/encryption.ts`)
   - Added `ENCRYPTION_SALT` environment variable for deployment-unique salt
   - In production, salt must be at least 16 characters
   - In development/test, uses a default with warning
   - Updated scrypt parameters to secure defaults (N=16384, r=8, p=1)

### High Priority Fixes

3. **Type Safety Improvements** (`src/modules/channels/channel.routes.ts`)
   - Removed all `(request as any).tenant?.id` usages
   - Now uses properly typed `request.tenant?.id` from Fastify extension
   - Consistent error typing with `error instanceof Error` checks

4. **Tenant Isolation Enhancement** (`src/modules/chatwoot/chatwoot.connection.service.ts`)
   - Added optional `tenantId` parameter to `syncConnectionInboxes`
   - Provides defense-in-depth verification of tenant ownership

5. **Logger Consistency** (`src/utils/encryption.ts`)
   - Replaced `console.error` with proper `logger.error` calls
   - Consistent logging format across all modules

### Medium Priority Fixes

6. **Constants Extraction** (`src/modules/chatwoot/chatwoot.constants.ts`)
   - Created centralized constants file
   - Extracted magic numbers: `WEBHOOK_MAX_AGE_MS`, `WEBHOOK_CLOCK_SKEW_MS`, `SUBJECT_MAX_LENGTH`
   - Documented all constant values and their purposes

7. **Schema Consolidation** (`src/modules/channels/channel.schema.ts`)
   - Extracted shared validation patterns (E.164 phone, Twilio credentials, Meta page credentials)
   - `twilioSmsSchema` and `twilioWhatsappSchema` now share `twilioCredentialsSchema`
   - `facebookSchema` and `instagramSchema` now share `metaPageCredentialsSchema`

### Files Created

| File | Purpose |
|------|---------|
| `src/modules/chatwoot/chatwoot.constants.ts` | Centralized configuration constants |

### Files Modified

| File | Changes |
|------|---------|
| `src/utils/encryption.ts` | Deployment-unique salt, logger usage |
| `src/config/env.ts` | Added ENCRYPTION_SALT variable |
| `src/modules/channels/channel.service.ts` | XSS fix in widget generation |
| `src/modules/channels/channel.routes.ts` | Type-safe request handling |
| `src/modules/channels/channel.schema.ts` | Consolidated validation schemas |
| `src/modules/chatwoot/chatwoot.connection.service.ts` | Tenant isolation |
| `src/modules/chatwoot/chatwoot.webhook.service.ts` | Use constants |
| `.env.example` | Document ENCRYPTION_SALT |

### Additional Fixes Completed

8. **Webhook Rate Limiting**
   - Installed `@fastify/rate-limit` package
   - 100 requests/minute per connection ID for webhooks
   - 10 requests/minute for health check endpoint
   - Prevents DoS attacks on webhook endpoints

9. **N+1 Query Optimization**
   - Batch message creation using `prisma.message.createMany()`
   - Uses `skipDuplicates: true` for idempotency
   - Significantly improves performance for conversations with multiple initial messages

### Files Modified (Additional)

| File | Changes |
|------|---------|
| `src/modules/chatwoot/chatwoot.webhook.routes.ts` | Rate limiting with @fastify/rate-limit |
| `src/modules/chatwoot/chatwoot.webhook.service.ts` | Batch message creation |

### Remaining Items (Future)

- API response validation with Zod schemas for Chatwoot API responses

---

## Input Validation

### Whitespace Handling

All channel credential schemas use `.trim()` to handle whitespace from copy-paste operations.
This prevents common validation failures when users copy credentials from dashboards.

**Affected fields:**
- Twilio: phoneNumber, accountSid, authToken
- Telegram: botToken
- Facebook/Instagram: pageId, pageAccessToken
- Web Chat: websiteUrl, welcomeTitle, welcomeTagline, primaryColor

**Example:**
```typescript
// Input with whitespace from copy-paste
{
  phoneNumber: '  +12025551234  ',
  accountSid: '  ACa1b2c3d4...  '
}

// After validation, values are trimmed
{
  phoneNumber: '+12025551234',
  accountSid: 'ACa1b2c3d4...'
}
```

### Validation Patterns

| Field | Pattern | Notes |
|-------|---------|-------|
| Phone Number | `^\+[1-9]\d{1,14}$` | E.164 format |
| Account SID | `^AC[a-f0-9]{32}$` | Hexadecimal (case-insensitive) |
| Auth Token | 32+ characters | Alphanumeric |
| Bot Token | `^\d+:[A-Za-z0-9_-]{35,}$` | Telegram format |
| Page ID | `^\d+$` | Numeric only |

---

## Phase 8: Message Routing (Pending)

**Status:** Not Started

### Planned Work

- Webhook handling for incoming messages
- Outbound message routing through Chatwoot
- Conversation sync between systems

---

## Configuration Reference

### Environment Variables

```bash
# Required for Chatwoot integration
CHATWOOT_BASE_URL=https://chatwoot-172002652372.europe-west1.run.app
CHATWOOT_PLATFORM_API_KEY=bMXRdk17rSxCta6hKfa9ZSt6

# Required for encryption (token storage)
ENCRYPTION_SECRET=your-32-char-minimum-secret-key
ENCRYPTION_SALT=your-unique-deployment-salt  # Generate with: openssl rand -base64 24
```

### Chatwoot Instance Details

| Property | Value |
|----------|-------|
| URL | https://chatwoot-172002652372.europe-west1.run.app |
| Region | europe-west1 |
| GCP Project | zorah-tww-platform |
| Super Admin | admin@zorahcrm.com |

### Related Documentation

- [Chatwoot Deployment Guide](./CHATWOOT_DEPLOYMENT.md) - Infrastructure setup
- [Chatwoot Integration Guide](./CHATWOOT_INTEGRATION.md) - Per-connection API usage
