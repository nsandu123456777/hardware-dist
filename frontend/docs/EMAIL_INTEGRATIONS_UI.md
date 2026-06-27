# Email Integrations UI Documentation

## Overview

The Email Integrations UI provides a production-grade interface for managing email connections within Zorah CRM. It connects to the backend email module and allows users to:

- Connect Gmail accounts via OAuth 2.0
- Connect Outlook accounts via OAuth 2.0
- Connect custom email servers via IMAP/SMTP
- Test, sync, and manage connected accounts
- Set a default email account for sending

## Architecture

```
frontend/
├── src/
│   ├── hooks/
│   │   └── api/
│   │       └── useEmailConnections.ts    # React Query hooks for email API
│   ├── components/
│   │   └── settings/
│   │       ├── EmailIntegrations.tsx     # Main integrations component
│   │       ├── ImapConnectionForm.tsx    # IMAP/SMTP connection form
│   │       └── index.ts                  # Exports
│   └── pages/
│       └── Settings.tsx                  # Settings page with integrations tab
```

## Components

### EmailIntegrations

The main component for displaying and managing email connections.

**Location:** `frontend/src/components/settings/EmailIntegrations.tsx`

**Features:**
- Displays list of connected email accounts
- Shows connection status (active/inactive)
- Shows last sync time
- Provides action buttons: Test, Sync, Set Default, Delete
- OAuth buttons for Gmail and Outlook
- IMAP/SMTP connection button
- Loading skeletons during data fetch
- Empty state when no connections

**Usage:**
```tsx
import { EmailIntegrations } from '@/components/settings'

function SettingsPage() {
  return (
    <div>
      <EmailIntegrations />
    </div>
  )
}
```

### ImapConnectionForm

A dialog form for creating IMAP/SMTP email connections.

**Location:** `frontend/src/components/settings/ImapConnectionForm.tsx`

**Features:**
- Email address input with domain detection
- Auto-fills server settings for common providers (Gmail, Outlook, Yahoo, iCloud)
- IMAP server and port configuration
- SMTP server and port configuration
- Password input with visibility toggle
- TLS/SSL encryption toggle
- Form validation using Zod
- Loading states during submission
- Error handling with toast notifications

**Usage:**
```tsx
import { ImapConnectionForm } from '@/components/settings'

function Example() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button onClick={() => setOpen(true)}>Add IMAP Account</Button>
      <ImapConnectionForm
        open={open}
        onOpenChange={setOpen}
        onSuccess={() => console.log('Connected!')}
      />
    </>
  )
}
```

## API Hook

### useEmailConnections

**Location:** `frontend/src/hooks/api/useEmailConnections.ts`

**Exports:**

| Hook | Description |
|------|-------------|
| `useEmailConnections()` | Fetch all email connections |
| `useEmailConnection(id)` | Fetch single connection |
| `useEmailProviders()` | Fetch available OAuth providers |
| `useCreateImapConnection()` | Create IMAP connection mutation |
| `useUpdateEmailConnection()` | Update connection mutation |
| `useDeleteEmailConnection()` | Delete connection mutation |
| `useTestEmailConnection()` | Test connection mutation |
| `useSetDefaultEmailConnection()` | Set default mutation |
| `useSyncEmailConnection()` | Sync emails mutation |

**Utility Functions:**

| Function | Description |
|----------|-------------|
| `useGetOAuthUrl()` | Mutation hook to get OAuth URL from backend |
| `startOAuthFlow(provider, options)` | Start OAuth flow (calls backend, opens popup) |

**Types:**

```typescript
interface EmailConnection {
  id: string
  provider: 'gmail' | 'outlook' | 'imap'
  email: string
  displayName: string | null
  isDefault: boolean
  isActive: boolean
  lastSyncAt: string | null
  createdAt: string
  updatedAt: string
}

interface CreateImapConnectionInput {
  email: string
  displayName?: string
  imapHost: string
  imapPort: number
  smtpHost: string
  smtpPort: number
  password: string
  useTls?: boolean
}

// Note: The frontend automatically maps these fields to backend expected names:
// - email -> emailAddress
// - displayName -> name (falls back to email if not provided)
// - email -> username (IMAP username is typically the email address)

// OAuth flow options
interface OAuthFlowOptions {
  name?: string           // Display name for the connection
  isDefault?: boolean     // Set as default connection
  onSuccess?: () => void  // Called when popup closes
  onError?: (error: string) => void  // Called on error
}
```

**Usage Example:**

```typescript
import {
  useEmailConnections,
  useDeleteEmailConnection,
  startOAuthFlow
} from '@/hooks/api/useEmailConnections'

function MyComponent() {
  const { data: connections, isLoading, refetch } = useEmailConnections()
  const deleteConnection = useDeleteEmailConnection()

  const handleDelete = async (id: string) => {
    await deleteConnection.mutateAsync(id)
  }

  const handleConnectGmail = async () => {
    await startOAuthFlow('gmail', {
      name: 'My Gmail Account',
      isDefault: true,
      onSuccess: () => {
        // Refetch connections after OAuth
        refetch()
      },
      onError: (error) => {
        console.error('OAuth failed:', error)
      }
    })
  }

  if (isLoading) return <div>Loading...</div>

  return (
    <div>
      {connections?.map(conn => (
        <div key={conn.id}>
          {conn.email}
          <button onClick={() => handleDelete(conn.id)}>Delete</button>
        </div>
      ))}
      <button onClick={handleConnectGmail}>Connect Gmail</button>
    </div>
  )
}
```

## OAuth Flow

### How It Works

1. User clicks "Gmail" or "Outlook" button
2. `startOAuthFlow()` calls authenticated POST `/email/oauth/:provider/authorize`
3. Backend generates CSRF state token, stores tenant/user context, returns OAuth URL
4. Frontend opens Google/Microsoft OAuth URL in popup window
5. User authenticates with Google/Microsoft
6. OAuth provider redirects to backend callback with authorization code
7. Backend exchanges code for tokens, creates EmailConnection
8. Backend redirects popup to frontend with success/error params
9. Frontend detects callback params and shows success toast
10. Connection list is refetched

### Callback Handling

The `EmailIntegrations` component handles OAuth callbacks:

```typescript
// URL: /settings?tab=integrations&connected=gmail&success=true
useEffect(() => {
  const connected = searchParams.get('connected')
  const success = searchParams.get('success')

  if (connected && success === 'true') {
    toast.success(`${connected} connected successfully`)
    refetch()
    // Clear params from URL
  }
}, [searchParams])
```

## Styling

The components follow Zorah CRM's design system:

### Color Scheme

| Provider | Background | Icon Color |
|----------|------------|------------|
| Gmail | `bg-red-100` / `bg-red-900/30` | `text-red-600` / `text-red-400` |
| Outlook | `bg-blue-100` / `bg-blue-900/30` | `text-blue-600` / `text-blue-400` |
| IMAP | `bg-gray-100` / `bg-gray-800` | `text-gray-600` / `text-gray-400` |

### Layout Patterns

- Cards use `rounded-lg border p-4` or `p-6`
- Sections use `space-y-6` for vertical spacing
- Grid layouts use `grid gap-4 sm:grid-cols-2` or `sm:grid-cols-3`
- Empty states use `border-2 border-dashed p-8 text-center`
- Loading skeletons use `animate-pulse bg-muted`

### Typography

- Section headers: `text-lg font-semibold`
- Descriptions: `text-sm text-muted-foreground`
- Labels: `text-sm font-medium`
- Helper text: `text-xs text-muted-foreground`

## Backend API Endpoints

The frontend connects to these backend endpoints:

| Endpoint | Method | Description | Hook/Function |
|----------|--------|-------------|---------------|
| `/email/connections` | GET | List all connections | `useEmailConnections` |
| `/email/connections/:id` | GET | Get single connection | `useEmailConnection` |
| `/email/connections/imap` | POST | Create IMAP connection | `useCreateImapConnection` |
| `/email/connections/:id` | PATCH | Update connection | `useUpdateEmailConnection` |
| `/email/connections/:id` | DELETE | Delete connection | `useDeleteEmailConnection` |
| `/email/connections/:id/test` | POST | Test connection | `useTestEmailConnection` |
| `/email/connections/:id/sync` | POST | Sync emails | `useSyncEmailConnection` |
| `/email/oauth/:provider/authorize` | POST | Get OAuth URL (authenticated) | `startOAuthFlow` |
| `/email/providers` | GET | Get available providers | `useEmailProviders` |

### OAuth Flow Security

The OAuth flow uses a secure pattern:

1. **POST endpoint** (`/email/oauth/:provider/authorize`) - Requires JWT authentication
   - Frontend calls this with the user's auth token
   - Backend generates a secure CSRF state token
   - Backend stores tenant/user context with the state (expires in 10 minutes)
   - Returns the Google/Microsoft OAuth URL

2. **GET callbacks** (`/email/oauth/gmail/callback`, `/email/oauth/outlook/callback`)
   - Called by Google/Microsoft after user authenticates
   - Validates the state token matches stored context
   - Creates the email connection for the correct tenant/user
   - Redirects to frontend with success/error params

This pattern ensures:
- The OAuth URL is never exposed without authentication
- Tenant/user context is preserved through the OAuth flow
- CSRF protection via state tokens
- Automatic cleanup of expired states

## Error Handling

All mutations use toast notifications for feedback:

```typescript
try {
  await mutation.mutateAsync(data)
  toast.success('Operation successful')
} catch (error) {
  toast.error('Operation failed')
}
```

The components handle:
- Network errors
- Validation errors
- Authentication errors
- Permission errors

## Testing Checklist

- [ ] Email connections list loads correctly
- [ ] Loading skeletons display while fetching
- [ ] Empty state shows when no connections
- [ ] Gmail OAuth button opens popup
- [ ] Outlook OAuth button opens popup
- [ ] OAuth callback shows success toast
- [ ] IMAP form opens correctly
- [ ] IMAP form validates inputs
- [ ] IMAP form auto-fills for known domains
- [ ] IMAP form password visibility toggle works
- [ ] Test connection shows result
- [ ] Sync connection works
- [ ] Set default connection works
- [ ] Delete confirmation dialog appears
- [ ] Delete removes connection
- [ ] Error states display correctly
- [ ] Dark mode styling is correct

## Files Changed

### Email Integrations UI (Settings)

| File | Change Type |
|------|-------------|
| `frontend/src/hooks/api/useEmailConnections.ts` | Created |
| `frontend/src/hooks/api/index.ts` | Updated (added export) |
| `frontend/src/components/settings/EmailIntegrations.tsx` | Created |
| `frontend/src/components/settings/ImapConnectionForm.tsx` | Created |
| `frontend/src/components/settings/index.ts` | Updated (added exports) |
| `frontend/src/components/settings/types.ts` | Updated (removed email integrations) |
| `frontend/src/pages/Settings.tsx` | Updated (added EmailIntegrations) |

### Inbox-Email Integration

| File | Change Type |
|------|-------------|
| `backend/src/modules/inbox/email-bridge.service.ts` | Created |
| `backend/src/modules/inbox/inbox.service.ts` | Updated (email integration) |
| `backend/src/modules/inbox/inbox.controller.ts` | Updated (added getEmailConnections) |
| `backend/src/modules/inbox/inbox.routes.ts` | Updated (added email-connections route) |
| `backend/src/modules/inbox/inbox.schema.ts` | Updated (added emailConnectionId) |
| `backend/src/modules/email/email.service.ts` | Updated (processInboundMessage creates Conversations) |
| `frontend/src/hooks/api/useInbox.ts` | Updated (added useInboxEmailConnections) |
| `frontend/src/pages/Inbox.tsx` | Updated (email connection selector) |

### IMAP Provider Implementation

| File | Change Type |
|------|-------------|
| `backend/src/modules/email/providers/imap.provider.ts` | Updated (implemented getMessages, getMessage) |
| `backend/package.json` | Updated (added mailparser dependency) |

### HTML Email Rendering

| File | Change Type |
|------|-------------|
| `frontend/src/pages/Inbox.tsx` | Updated (MessageContent component for HTML rendering) |
| `frontend/package.json` | Updated (added dompurify dependency) |

## Dependencies

The implementation uses existing dependencies:
- `@tanstack/react-query` - Data fetching and caching
- `react-hook-form` - Form state management
- `zod` - Schema validation
- `sonner` - Toast notifications
- `lucide-react` - Icons
- `@radix-ui/react-dialog` - Modal dialogs
- `@radix-ui/react-alert-dialog` - Confirmation dialogs
- `@radix-ui/react-checkbox` - Checkbox input

**New dependencies added:**
- `dompurify` - HTML sanitization for secure email rendering
- `mailparser` (backend) - Email parsing for IMAP sync

## Backend Security Implementation

The backend email routes (`backend/src/modules/email/email.routes.ts`) implement production-grade security:

### Authentication Middleware

All authenticated endpoints use Fastify's `preHandler` pattern:

```typescript
fastify.get('/connections', {
  preHandler: [authenticate, requireTenant],
  handler: async (request, reply) => {
    // request.tenantId and request.userId are guaranteed to be set
    const connections = await emailService.getConnections(request.tenantId!);
    return reply.send({ success: true, data: connections });
  },
});
```

### Route Security Matrix

| Endpoint | Auth Required | Middleware |
|----------|---------------|------------|
| `GET /providers` | No | None (public info) |
| `GET /connections` | Yes | `authenticate`, `requireTenant` |
| `GET /connections/:id` | Yes | `authenticate`, `requireTenant` |
| `POST /connections/imap` | Yes | `authenticate`, `requireTenant` |
| `POST /oauth/:provider/authorize` | Yes | `authenticate`, `requireTenant` |
| `GET /oauth/gmail/callback` | No | State token validation |
| `GET /oauth/outlook/callback` | No | State token validation |
| `PATCH /connections/:id` | Yes | `authenticate`, `requireTenant` |
| `DELETE /connections/:id` | Yes | `authenticate`, `requireTenant` |
| `POST /connections/:id/test` | Yes | `authenticate`, `requireTenant` |
| `POST /connections/:id/sync` | Yes | `authenticate`, `requireTenant` |
| `POST /send` | Yes | `authenticate`, `requireTenant` |
| `GET /logs` | Yes | `authenticate`, `requireTenant` |
| `GET /logs/:id` | Yes | `authenticate`, `requireTenant` |

### Parameter Validation

All route parameters are validated using Zod to prevent injection attacks:

```typescript
const idParamSchema = z.object({
  id: z.string().uuid(),
});

// In handler:
const paramValidation = idParamSchema.safeParse(request.params);
if (!paramValidation.success) {
  return reply.status(400).send({ error: 'Invalid connection ID format' });
}
```

### OAuth State Management

OAuth state tokens are stored with tenant/user context and automatic expiration:

```typescript
// State storage with TTL
oauthStates.set(state, {
  tenantId: request.tenantId!,
  userId: request.userId!,
  name: name || 'Gmail Account',
  isDefault: isDefault === true,
  expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
});

// Automatic cleanup every minute
setInterval(() => {
  const now = new Date();
  for (const [state, data] of oauthStates.entries()) {
    if (data.expiresAt < now) {
      oauthStates.delete(state);
    }
  }
}, 60000);
```

### Response Format

All endpoints return consistent response format:

```typescript
// Success response
{ success: true, data: <result> }

// Error response
{ error: 'Error message' }
// or with validation details
{ error: 'Validation failed', details: [...] }
```

## Inbox-Email Integration

The Email Integration module is connected to the Inbox module to provide a unified communication experience.

### How It Works

1. **Sending Emails from Inbox**
   - When a user sends a message in an email conversation, the Inbox module calls the Email Bridge Service
   - The Email Bridge determines which email connection to use (specified, default, or any active)
   - The email is sent via the Email Service and tracked in EmailLog
   - Email threading is maintained using `In-Reply-To` and `References` headers

2. **Receiving Emails into Inbox**
   - When emails are synced, they are processed by `processInboundMessage()` in the Email Service
   - New contacts are automatically created if the sender email doesn't match an existing contact
   - Conversations are matched by:
     - `emailThreadId` (most reliable, used by Gmail)
     - `lastEmailId` matching `In-Reply-To` header
     - `emailMessageId` on existing messages
   - New conversations are created if no match is found
   - Messages are added to the `messages` table linked to the conversation

### Email Bridge Service

**Location:** `backend/src/modules/inbox/email-bridge.service.ts`

The Email Bridge Service acts as a bridge between the Inbox and Email modules:

```typescript
interface SendEmailFromInboxParams {
  tenantId: string;
  userId: string;
  conversationId: string;
  messageId: string;
  content: string;
  subject?: string;
}

interface SendEmailFromInboxResult {
  success: boolean;
  emailMessageId?: string;
  threadId?: string;
  error?: string;
}

class InboxEmailBridge {
  // Send an email for an inbox message
  async sendEmail(params: SendEmailFromInboxParams): Promise<SendEmailFromInboxResult>

  // Get available email connections for sending
  async getAvailableConnections(tenantId: string): Promise<InboxEmailConnection[]>

  // Get the default email connection for a tenant
  async getDefaultConnection(tenantId: string): Promise<InboxEmailConnection | null>
}
```

### Inbox API Extensions

New endpoints added to support email integration:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/inbox/email-connections` | GET | Get available email connections for inbox |

Updated endpoints:

| Endpoint | Change |
|----------|--------|
| `POST /inbox/conversations` | Now accepts `emailConnectionId` for email conversations |

### Frontend Integration

The Inbox page (`/pages/Inbox.tsx`) has been updated to:

1. Show email connection selector when composing email conversations
2. Display which email account is being used for email conversations
3. Warn users when no email account is configured
4. Link to Settings for connecting email accounts

**New Hook:** `useInboxEmailConnections()`

```typescript
import { useInboxEmailConnections } from '@/hooks/api/useInbox'

function MyComponent() {
  const { data: connections, isLoading } = useInboxEmailConnections()
  // connections: InboxEmailConnection[]
}
```

### Database Fields Used

**Conversation Model:**
- `emailConnectionId` - Which email connection this conversation uses
- `emailThreadId` - Gmail/provider thread ID for grouping
- `lastEmailId` - Last email Message-ID for reply threading

**Message Model:**
- `emailMessageId` - Email Message-ID header value
- `emailHeaders` - JSON object with email headers (In-Reply-To, References, etc.)

### Email Threading

Email threading is maintained through RFC 5322 headers:

1. **Outbound (sending from Inbox):**
   - `In-Reply-To` is set to the last email ID in the conversation
   - `References` is built from previous message headers + last email ID
   - Response includes `messageId` and `threadId` which are stored

2. **Inbound (syncing emails):**
   - `In-Reply-To` and `References` headers are parsed
   - Conversation matching uses these headers to find the right thread
   - Thread ID from the provider is stored for future matching

## IMAP Provider Implementation

The IMAP provider (`backend/src/modules/email/providers/imap.provider.ts`) implements full email sync for IMAP/SMTP connections.

### Dependencies

```json
{
  "imap": "^0.8.19",
  "mailparser": "^3.x",
  "nodemailer": "^6.x"
}
```

### getMessages() Implementation

**Location:** `imap.provider.ts:242-468`

The `getMessages()` method:

1. **Connects to IMAP server** using stored credentials:
   - `imapHost`, `imapPort`, `username`, `password` (decrypted), `useTls`

2. **Opens INBOX folder** in read-only mode

3. **Searches for emails** with optional date filter:
   ```typescript
   const searchCriteria = since ? [['SINCE', since]] : ['ALL'];
   ```

4. **Fetches message bodies** for the most recent emails (limited by `maxResults`, default 50)

5. **Parses emails** using `mailparser.simpleParser()`:
   - Message ID, Thread ID
   - From, To, CC addresses
   - Subject, Text body, HTML body
   - Date
   - In-Reply-To and References headers
   - Attachments metadata (filename, contentType, size)

6. **Returns sorted messages** (newest first)

### Connection Settings

```typescript
const imap = new Imap({
  user: credentials.username,
  password: credentials.password,
  host: credentials.imapHost,
  port: credentials.imapPort,
  tls: credentials.useTls,
  tlsOptions: { rejectUnauthorized: false }, // Self-signed cert support
  authTimeout: 10000,
  connTimeout: 10000,
});
```

### Error Handling

- **Connection timeout:** 30 seconds max for entire operation
- **Auth timeout:** 10 seconds for authentication
- **Self-signed certificates:** Supported via `rejectUnauthorized: false`
- **Graceful cleanup:** IMAP connection closed on success or error
- **Logging:** Errors logged with connectionId for debugging

### Sending via SMTP

The IMAP provider uses `nodemailer` for sending emails:

```typescript
const transporter = nodemailer.createTransport({
  host: credentials.smtpHost,
  port: credentials.smtpPort,
  secure: credentials.smtpPort === 465,
  auth: {
    user: credentials.username,
    pass: credentials.password,
  },
  tls: { rejectUnauthorized: false },
});
```

### Testing IMAP Sync

1. Start backend: `npm run dev`
2. Go to Settings → Integrations
3. Click "Sync" on your IMAP connection
4. Check backend logs for:
   ```
   Fetching emails from IMAP { totalEmails: 150, fetching: 50 }
   Email sync completed { synced: 50, errors: 0 }
   ```
5. Check Inbox page for new conversations

## HTML Email Rendering

The Inbox properly renders HTML email content with a secure, tiered approach.

### Implementation

**Location:** `frontend/src/pages/Inbox.tsx`

**Dependencies:**
```json
{
  "dompurify": "^3.x",
  "@types/dompurify": "^3.x" // dev dependency
}
```

### Rendering Strategy

The `MessageContent` component uses a three-tier strategy based on content type:

1. **Full HTML Documents** (contains `<!DOCTYPE` or `<html>` tags)
   - Rendered in a sandboxed iframe for complete isolation
   - Sandbox attribute: `allow-same-origin` (no scripts, no forms)
   - Auto-resizes to content height (200px-600px)
   - Provides complete CSS isolation from the app

2. **Simple HTML Content** (contains HTML tags but not full document)
   - Sanitized using DOMPurify before rendering
   - Rendered inline with Tailwind's prose classes
   - Supports dark mode via `dark:prose-invert`

3. **Plain Text**
   - Rendered as-is with `whitespace-pre-wrap`
   - No HTML processing needed

### Security Measures

**DOMPurify Configuration:**

```typescript
// Allowed elements for safe email rendering
const ALLOWED_TAGS = [
  'p', 'br', 'b', 'i', 'u', 'strong', 'em', 'a', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'code',
  'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span', 'div', 'img',
  'hr', 'sub', 'sup', 'small', 'font', 'center',
]

// Allowed attributes
const ALLOWED_ATTR = [
  'href', 'src', 'alt', 'title', 'class', 'style', 'target', 'rel',
  'width', 'height', 'align', 'valign', 'bgcolor', 'color', 'border',
  'cellpadding', 'cellspacing', 'colspan', 'rowspan', 'face', 'size',
]

// Explicitly forbidden (XSS vectors)
const FORBID_TAGS = ['script', 'style', 'iframe', 'form', 'input', 'button', 'object', 'embed']
const FORBID_ATTR = ['onerror', 'onload', 'onclick', 'onmouseover']
```

**Link Security:**
- All links (`<a>` tags) get `target="_blank"` added automatically
- All links get `rel="noopener noreferrer"` for security
- `javascript:` URLs are stripped from href attributes

**Iframe Sandboxing:**
- Full HTML documents use sandboxed iframes
- Only `allow-same-origin` is permitted (required for height calculation)
- No script execution, form submission, or popups allowed

### Component Code

```tsx
import DOMPurify from 'dompurify'

// Hook to secure all links
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank')
    node.setAttribute('rel', 'noopener noreferrer')
  }
  if (node.hasAttribute('href')) {
    const href = node.getAttribute('href')
    if (href?.startsWith('javascript:')) {
      node.removeAttribute('href')
    }
  }
})

function MessageContent({ message, isOutbound }: MessageContentProps) {
  const content = message.content || ''
  const isEmail = message.channel === 'email'

  // Detect content type
  const isFullHtmlDocument = useMemo(() => {
    const lower = content.toLowerCase()
    return lower.includes('<!doctype') || lower.includes('<html')
  }, [content])

  const hasHtmlTags = useMemo(() => {
    return /<(?:p|div|span|br|table|a|img|...)\b/i.test(content)
  }, [content])

  // Full HTML -> iframe
  if (isEmail && isFullHtmlDocument) {
    return (
      <iframe
        srcDoc={content}
        className="w-full min-h-[300px] max-h-[600px] border-0"
        sandbox="allow-same-origin"
        title="Email content"
      />
    )
  }

  // Simple HTML -> sanitize and render
  if (isEmail && hasHtmlTags) {
    return (
      <div
        className="prose prose-sm max-w-none dark:prose-invert"
        dangerouslySetInnerHTML={{
          __html: DOMPurify.sanitize(content, { ALLOWED_TAGS, ALLOWED_ATTR, ... })
        }}
      />
    )
  }

  // Plain text
  return <p className="whitespace-pre-wrap">{content}</p>
}
```

### Styling

**Email Message Container:**
- Email messages use `max-w-[85%]` for more width (vs `max-w-[70%]` for other channels)
- This accommodates wider email layouts like tables

**Prose Styling:**
- Uses Tailwind's `prose prose-sm` for consistent typography
- Dark mode: `dark:prose-invert`
- Outbound emails: `prose-invert` with custom link styling

**Iframe Styling:**
- `colorScheme: 'light'` for consistent rendering
- Auto-resize on load (min 200px, max 600px)

### Testing Checklist

- [ ] Plain text emails display correctly
- [ ] Simple HTML emails (bold, links, lists) render properly
- [ ] Full HTML documents display in iframe
- [ ] Dark mode styling works for simple HTML
- [ ] Links open in new tab
- [ ] No XSS vectors are executable
- [ ] Outbound email styling is correct
- [ ] Iframe auto-resizes to content
- [ ] Long emails don't break layout

## Security Audit Fixes (December 2025)

A comprehensive security audit was performed on the email integration system. The following critical issues were identified and fixed:

### Critical Bugs Fixed

#### 1. OAuth State Persistence
**Problem:** OAuth states were stored in-memory using a `Map`, which meant all in-progress OAuth flows would fail on server restart.

**Solution:** Added `OAuthState` model to Prisma schema and migrated OAuth state storage to the database.

```prisma
model OAuthState {
  id        String   @id @default(uuid())
  state     String   @unique
  tenantId  String   @map("tenant_id")
  userId    String   @map("user_id")
  provider  String
  name      String?
  isDefault Boolean  @default(false) @map("is_default")
  expiresAt DateTime @map("expires_at")
  createdAt DateTime @default(now()) @map("created_at")

  @@index([state])
  @@index([expiresAt])
  @@map("oauth_states")
}
```

#### 2. Race Conditions in Default Connection Setting
**Problem:** Setting a connection as default involved two separate database operations that weren't atomic, potentially allowing multiple defaults.

**Solution:** Wrapped all default-setting operations in Prisma transactions:

```typescript
await prisma.$transaction(async (tx) => {
  if (isDefault) {
    await tx.emailConnection.updateMany({
      where: { tenantId, isDefault: true },
      data: { isDefault: false },
    });
  }
  return tx.emailConnection.create({ ... });
});
```

#### 3. IMAP Fetch Race Condition
**Problem:** The IMAP message fetching had potential race conditions where `resolve()` could be called multiple times.

**Solution:** Implemented a `safeResolve` pattern with a `resolved` flag:

```typescript
let resolved = false;
const safeResolve = (result: GetMessagesResult) => {
  if (!resolved) {
    resolved = true;
    cleanup();
    resolve(result);
  }
};
```

#### 4. Memory Leaks
**Problem:**
- OAuth state cleanup interval ran forever
- Frontend OAuth popup polling interval not properly cleaned up
- IMAP connection timeout not cleared on success

**Solution:**
- Removed memory-based OAuth state cleanup (database handles expiry)
- Added proper cleanup functions with `flowCompleted` tracking
- Centralized timeout management in IMAP provider

### Security Vulnerabilities Fixed

#### 1. Open Redirect Vulnerability
**Problem:** OAuth callbacks redirected to `FRONTEND_URL` without validation.

**Solution:** Added `isAllowedRedirectOrigin()` validation:

```typescript
const ALLOWED_REDIRECT_ORIGINS = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://localhost:5173',
].filter(Boolean);

function isAllowedRedirectOrigin(url: string): boolean {
  // Validates origin against whitelist
}
```

#### 2. Sensitive Error Leakage
**Problem:** Raw error messages were exposed to users in OAuth error redirects.

**Solution:** Added `getSafeOAuthErrorMessage()` function that maps internal errors to user-friendly messages:

```typescript
const OAUTH_ERROR_MESSAGES = {
  'invalid_grant': 'Authorization expired. Please try again.',
  'access_denied': 'Access was denied. Please try again.',
  // ...
};
```

#### 3. Iframe Sandbox Too Permissive
**Problem:** `sandbox="allow-same-origin"` allowed potential script access.

**Solution:** Changed to more restrictive sandbox:
```tsx
sandbox="allow-popups allow-popups-to-escape-sandbox"
```

#### 4. CSS Exfiltration Risk
**Problem:** `style` attribute in DOMPurify config could allow CSS-based data exfiltration.

**Solution:** Removed `style` from `ALLOWED_ATTR` list in DOMPurify configuration.

### Constants Centralization

Created `backend/src/modules/email/constants.ts` with all magic numbers:

```typescript
export const EMAIL_CONSTANTS = {
  // Timeouts
  IMAP_CONNECTION_TIMEOUT_MS: 30000,
  IMAP_AUTH_TIMEOUT_MS: 10000,
  SMTP_CONNECTION_TIMEOUT_MS: 30000,
  OAUTH_STATE_EXPIRY_MS: 10 * 60 * 1000,

  // Defaults
  DEFAULT_SYNC_DAYS: 7,
  DEFAULT_EMAIL_PAGE_SIZE: 50,

  // Ports
  DEFAULT_IMAP_PORT: 993,
  DEFAULT_SMTP_PORT: 587,
  DEFAULT_SMTP_PORT_SSL: 465,
  // ...
};
```

### Files Modified

| File | Changes |
|------|---------|
| `backend/prisma/schema.prisma` | Added OAuthState model |
| `backend/src/modules/email/constants.ts` | Created with all constants |
| `backend/src/modules/email/email.routes.ts` | Database OAuth state, redirect validation, safe errors |
| `backend/src/modules/email/email.service.ts` | Transactions for default setting |
| `backend/src/modules/email/providers/imap.provider.ts` | Race condition fix, proper cleanup |
| `frontend/src/pages/Inbox.tsx` | Safe array access, restricted sandbox, removed style attr |
| `frontend/src/hooks/api/useEmailConnections.ts` | Memory leak fix in OAuth polling |

### Testing After Security Fixes

- [ ] OAuth flow works (start → callback → connection created)
- [ ] Server restart doesn't break in-progress OAuth
- [ ] Setting default connection is atomic
- [ ] IMAP sync doesn't hang or resolve twice
- [ ] No memory leaks in long-running server
- [ ] HTML emails render safely
- [ ] Error messages don't expose internal details
- [ ] Redirects only go to allowed origins
