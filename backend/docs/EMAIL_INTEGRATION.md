# Email Integration Documentation

## Overview

The Zorah CRM Email Integration module provides a production-grade, multi-tenant email system with support for:

- **Gmail OAuth 2.0** - Full Gmail API integration
- **Microsoft Outlook OAuth 2.0** - Microsoft Graph API integration
- **Custom IMAP/SMTP** - For any email server supporting IMAP/SMTP protocols
- **System Emails** - Password resets, invitations, welcome emails with tenant branding
- **Encrypted Credential Storage** - AES-256-GCM encryption for all sensitive data

## Architecture

```
backend/
├── src/
│   ├── config/
│   │   └── oauth.ts              # OAuth configurations for Gmail/Outlook
│   ├── utils/
│   │   └── encryption.ts         # AES-256-GCM encryption utilities
│   └── modules/
│       └── email/
│           ├── index.ts          # Module exports
│           ├── email.service.ts  # Core email service
│           ├── email.routes.ts   # API endpoints
│           ├── system-email.service.ts  # System emails
│           └── providers/
│               ├── index.ts      # Provider factory
│               ├── types.ts      # Shared interfaces
│               ├── gmail.provider.ts    # Gmail implementation
│               ├── outlook.provider.ts  # Outlook implementation
│               └── imap.provider.ts     # IMAP/SMTP implementation
├── prisma/
│   └── schema.prisma             # EmailConnection, EmailLog models
└── tests/
    └── email/
        ├── encryption.test.ts    # Encryption tests
        ├── oauth.test.ts         # OAuth config tests
        ├── providers.test.ts     # Provider utility tests
        └── system-email.test.ts  # System email tests
```

## Database Schema

### EmailConnection

Stores email account connections for each tenant.

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| tenantId | UUID | Reference to tenant |
| userId | UUID | Reference to user who connected |
| provider | Enum | gmail, outlook, imap |
| email | String | Email address |
| displayName | String? | Display name |
| accessToken | String? | Encrypted OAuth access token |
| refreshToken | String? | Encrypted OAuth refresh token |
| tokenExpiresAt | DateTime? | Token expiration time |
| imapHost | String? | IMAP server host |
| imapPort | Int? | IMAP server port |
| smtpHost | String? | SMTP server host |
| smtpPort | Int? | SMTP server port |
| encryptedPassword | String? | Encrypted IMAP/SMTP password |
| isDefault | Boolean | Default email for tenant |
| isActive | Boolean | Connection active status |
| lastSyncAt | DateTime? | Last sync timestamp |

### EmailLog

Logs all email activities.

| Field | Type | Description |
|-------|------|-------------|
| id | UUID | Primary key |
| tenantId | UUID | Reference to tenant |
| connectionId | UUID? | Reference to email connection |
| direction | Enum | inbound, outbound |
| status | Enum | sending, sent, failed, delivered, bounced, opened, clicked |
| fromAddress | String | Sender address |
| toAddresses | String[] | Recipient addresses |
| ccAddresses | String[] | CC addresses |
| bccAddresses | String[] | BCC addresses |
| subject | String | Email subject |
| messageId | String? | External message ID |
| threadId | String? | External thread ID |
| provider | String? | Provider used |
| errorMessage | String? | Error message if failed |

## API Endpoints

### OAuth Flow

#### Start OAuth Authorization
```http
GET /email/oauth/:provider/authorize
```
Redirects user to OAuth provider consent screen.

#### OAuth Callback
```http
GET /email/oauth/:provider/callback
```
Handles OAuth callback and creates connection.

### Connection Management

#### List Connections
```http
GET /email/connections
```
Returns all email connections for the current tenant.

**Response Field Mapping:**

The API transforms backend field names to frontend-friendly names:

| Backend Field | API Response Field | Notes |
|---------------|-------------------|-------|
| `emailAddress` | `email` | Email address |
| `name` | `displayName` | Display name |
| `status` | `isActive` | `status === 'active'` → `true` |
| `createdAt` | `createdAt`, `updatedAt` | Used for both timestamps |

Example response:
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "email": "user@example.com",
      "displayName": "Work Email",
      "provider": "gmail",
      "isDefault": true,
      "isActive": true,
      "lastSyncAt": "2024-01-01T00:00:00Z",
      "createdAt": "2024-01-01T00:00:00Z",
      "updatedAt": "2024-01-01T00:00:00Z"
    }
  ]
}
```

#### Get Connection
```http
GET /email/connections/:id
```
Returns a specific connection.

#### Create IMAP Connection
```http
POST /email/connections
Content-Type: application/json

{
  "email": "user@example.com",
  "displayName": "Work Email",
  "imapHost": "imap.example.com",
  "imapPort": 993,
  "smtpHost": "smtp.example.com",
  "smtpPort": 587,
  "password": "secret123",
  "useTls": true
}
```

#### Update Connection
```http
PATCH /email/connections/:id
Content-Type: application/json

{
  "displayName": "Updated Name",
  "isDefault": true
}
```

#### Delete Connection
```http
DELETE /email/connections/:id
```

#### Test Connection
```http
POST /email/connections/:id/test
```

### Email Operations

#### Send Email
```http
POST /email/send
Content-Type: application/json

{
  "connectionId": "optional-specific-connection-id",
  "to": ["recipient@example.com"],
  "cc": ["cc@example.com"],
  "bcc": ["bcc@example.com"],
  "subject": "Email Subject",
  "textBody": "Plain text content",
  "htmlBody": "<p>HTML content</p>",
  "replyTo": "reply@example.com"
}
```

#### Sync Emails
```http
POST /email/connections/:id/sync
Content-Type: application/json

{
  "since": "2024-01-01T00:00:00Z",
  "maxResults": 100
}
```

### Email Logs

#### List Logs
```http
GET /email/logs?page=1&pageSize=50&status=sent&direction=outbound
```

#### Get Log
```http
GET /email/logs/:id
```

## Environment Variables

### Required

```env
# Encryption
ENCRYPTION_SECRET=your-32-character-or-longer-secret-key

# Frontend URL (for email links)
FRONTEND_URL=https://your-frontend.com

# Backend URL (for OAuth callbacks)
BACKEND_URL=https://your-backend.com

# System SMTP (fallback for tenant emails)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=noreply@example.com
SMTP_PASS=your-smtp-password
SMTP_FROM=noreply@example.com
SMTP_SECURE=false
```

### Optional (for OAuth)

```env
# Gmail OAuth
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Microsoft/Outlook OAuth
MICROSOFT_CLIENT_ID=your-microsoft-client-id
MICROSOFT_CLIENT_SECRET=your-microsoft-client-secret
```

## Security

### Credential Encryption

All sensitive data is encrypted using AES-256-GCM:

- OAuth access tokens
- OAuth refresh tokens
- IMAP/SMTP passwords

The encryption uses:
- **scrypt** key derivation with a unique salt
- **Random IV** for each encryption operation
- **Authentication tag** for integrity verification

```typescript
import { encrypt, decrypt } from '@/utils/encryption';

// Encrypt sensitive data
const encrypted = encrypt('my-secret-token');

// Decrypt when needed
const decrypted = decrypt(encrypted);
```

### Multi-Tenant Isolation

- All queries are scoped to the current tenant
- Connection IDs are validated against tenant ownership
- Logs are isolated per tenant

### XSS Prevention

System email templates automatically escape HTML characters:
- `<` → `&lt;`
- `>` → `&gt;`
- `&` → `&amp;`
- `"` → `&quot;`
- `'` → `&#x27;`

## System Emails

The system email service handles transactional emails:

### Password Reset
```typescript
await systemEmailService.sendPasswordReset({
  to: 'user@example.com',
  tenantId: 'optional-tenant-id',
  userName: 'John',
  resetToken: 'reset-token-here',
  expirationHours: 1,
});
```

### User Invitation
```typescript
await systemEmailService.sendUserInvitation({
  to: 'invited@example.com',
  tenantId: 'tenant-id',
  inviterName: 'Admin User',
  organizationName: 'Acme Corp',
  inviteToken: 'invite-token',
  roleName: 'Member',
  expirationDays: 7,
});
```

### Welcome Email
```typescript
await systemEmailService.sendWelcome({
  to: 'newuser@example.com',
  tenantId: 'tenant-id',
  userName: 'John',
  organizationName: 'Acme Corp',
});
```

### Email Verification
```typescript
await systemEmailService.sendEmailVerification({
  to: 'user@example.com',
  userName: 'John',
  verificationToken: 'verify-token',
  expirationHours: 48,
});
```

## Provider Implementation Details

### Gmail Provider

Uses the Gmail API for:
- Sending emails via `messages.send`
- Fetching messages via `messages.list` and `messages.get`
- Thread retrieval via `threads.get`

Automatic token refresh when tokens expire.

### Outlook Provider

Uses Microsoft Graph API for:
- Sending emails via `/me/sendMail`
- Fetching messages via `/me/messages`
- Thread/conversation support via `conversationId`

### IMAP Provider

Uses standard IMAP/SMTP protocols:
- **nodemailer** for SMTP sending
- **imap** library for IMAP message retrieval
- Supports TLS/SSL connections

## Testing

Run the test suite:

```bash
npm test
```

Run with coverage:

```bash
npm run test:coverage
```

Test files:
- `tests/email/encryption.test.ts` - 32 tests for encryption utilities
- `tests/email/oauth.test.ts` - 16 tests for OAuth configuration
- `tests/email/providers.test.ts` - 20 tests for provider utilities
- `tests/email/system-email.test.ts` - 11 tests for system emails

Total: **79 tests** covering all core functionality.

## Usage Examples

### Setting Up Gmail Integration

1. Configure OAuth credentials in environment:
```env
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
```

2. User initiates OAuth flow:
```http
GET /email/oauth/gmail/authorize
```

3. User completes consent, redirected to callback
4. Connection is automatically created

### Sending an Email

```typescript
import { emailService } from '@/modules/email';

// Using default connection
const result = await emailService.sendEmail({
  tenantId: 'tenant-123',
  userId: 'user-456',
  options: {
    to: ['recipient@example.com'],
    subject: 'Hello!',
    htmlBody: '<p>Email content here</p>',
  },
});

// Using specific connection
const result = await emailService.sendEmail({
  tenantId: 'tenant-123',
  userId: 'user-456',
  connectionId: 'connection-789',
  options: {
    to: ['recipient@example.com'],
    subject: 'Hello!',
    textBody: 'Plain text email',
  },
});
```

### Token Refresh

Tokens are automatically refreshed when:
- Making API calls and token is expired
- Running the scheduled token refresh job

```typescript
import { refreshExpiringTokens } from '@/modules/email/providers';

// Refresh tokens expiring within 5 minutes
await refreshExpiringTokens(5);
```

## Error Handling

All operations return structured results:

```typescript
interface SendSystemEmailResult {
  success: boolean;
  messageId?: string;
  provider: 'tenant' | 'system';
  error?: string;
}
```

Errors are logged to the EmailLog table with:
- `status: 'failed'`
- `errorMessage: 'Detailed error description'`

## Future Enhancements

- [ ] Email template editor UI
- [ ] Webhook delivery tracking
- [ ] Email scheduling
- [ ] Bulk email support
- [ ] Email analytics dashboard
- [ ] Attachment storage integration
- [ ] DKIM/SPF validation
