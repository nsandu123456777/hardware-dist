# Inbox Phase 2: Rich Composer & Attachments

**Status:** Ready for Implementation
**Reviewed:** 2026-01-12
**Production Readiness:** 95%

---

## Current State Summary

### What Exists

- **MessageComposer:** Plain textarea with channel-specific character limits (SMS: 160, WhatsApp: 4096)
- **Backend Email Support:** Full attachment support in email providers (Gmail, Outlook, IMAP) but NOT exposed through inbox API
- **Backend Chatwoot Support:** `chatwootApiService.sendReply()` accepts attachments (base64) but `inbox.service.ts` doesn't pass them
- **Inbound Attachments:** Chatwoot webhooks store attachments with url, thumbUrl, contentType in `Message.attachments` JSON
- **DOMPurify:** Already installed for HTML sanitization in `MessageContent.tsx`
- **File Upload Infrastructure:** Complete GCS integration with presigned URLs, drag-and-drop in other components
- **No Rich Text Editor:** Tiptap not installed, no WYSIWYG anywhere in codebase
- **No Attachment Rendering:** `MessageBubble`/`MessageContent` don't display inbound attachments

### Key Files

| File | Purpose |
|------|---------|
| `frontend/src/components/inbox/ConversationDetail/MessageComposer.tsx` | Current plain text composer |
| `frontend/src/components/inbox/ConversationDetail/MessageBubble.tsx` | Message rendering (no attachments) |
| `frontend/src/components/inbox/ConversationDetail/MessageContent.tsx` | HTML rendering with DOMPurify |
| `backend/src/modules/inbox/inbox.service.ts` | Message creation (lines 425-561) - doesn't pass attachments to Chatwoot |
| `backend/src/modules/inbox/email-bridge.service.ts` | Email sending with thread headers |
| `backend/src/modules/chatwoot/chatwoot.api.service.ts` | `sendReply()` supports attachments (lines 475-557) |
| `backend/src/modules/chatwoot/chatwoot.webhook.service.ts` | Stores inbound attachments (lines 385-392) |
| `backend/src/modules/email/providers/types.ts` | `EmailAttachment` interface (lines 30-37) |
| `backend/src/services/storage.service.ts` | GCS upload infrastructure |
| `backend/prisma/schema.prisma` | `Message.attachments Json?` field exists (line 914) |

---

## Channel Constraints (All Channels)

| Channel   | Max Length  | Rich Text  | Attachments | Max Size | Max Files | Allowed Types              |
|-----------|-------------|------------|-------------|----------|-----------|----------------------------|
| Email     | Unlimited   | Yes (HTML) | Yes         | 25MB     | 10        | Any                        |
| SMS       | 160 chars   | No         | No          | -        | -         | -                          |
| WhatsApp  | 4096 chars  | No         | Yes         | 16MB     | 1         | images, docs, audio, video |
| Chat      | 10000 chars | No         | Yes         | 10MB     | 5         | Any                        |
| Instagram | Varies      | No         | Yes         | 8MB      | 1         | images, video              |
| Facebook  | Varies      | No         | Yes         | 25MB     | 10        | Any                        |
| Telegram  | Varies      | No         | Yes         | 50MB     | 10        | Any                        |

---

## Phase 2 Scope (from INBOX_MODERNIZATION.md)

### 2.1 Rich Text Editor

- Tiptap for email channel only
- Bold, italic, underline formatting
- Bullet/numbered lists
- Links
- Character count for limited channels

### 2.2 File Attachments

- Drag-and-drop upload zone
- Channel-aware size/type validation
- Attachment preview with remove option
- Progress indicator during upload

### 2.3 Canned Responses (deferred)

- Database model for reusable templates
- Keyboard shortcut support
- Variable substitution

### 2.4 Channel-Aware Constraints

- Show character count for SMS/WhatsApp (DONE)
- Show rich text toolbar only for email
- Validate file types/sizes per channel

---

## Architecture

### MessageComposer (Refactored)

```
┌─────────────────────────────────────────────────────────────────────┐
│                    MessageComposer (Refactored)                      │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  Editor Selection (based on channel):                               │
│  ┌───────────────────┐    ┌───────────────────────────────────┐    │
│  │  RichTextEditor   │    │   PlainTextEditor                 │    │
│  │  (Tiptap)         │    │   (Textarea)                      │    │
│  │  Email ONLY       │    │   SMS/WhatsApp/Chat/Instagram/    │    │
│  └───────────────────┘    │   Facebook/Telegram               │    │
│                           └───────────────────────────────────┘    │
│                                                                      │
│  AttachmentZone (channel-aware):                                    │
│  ┌─────────────────────────────────────────────────────────────────┐│
│  │  Email: 25MB, 10 files, any type                                ││
│  │  WhatsApp: 16MB, 1 file, images/docs/audio/video               ││
│  │  Instagram: 8MB, 1 file, images/video only                     ││
│  │  Facebook: 25MB, 10 files                                      ││
│  │  Telegram: 50MB, 10 files                                      ││
│  │  Chat: 10MB, 5 files                                           ││
│  │  SMS: No attachments                                           ││
│  └─────────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────┘
```

### MessageBubble (Updated)

```
┌─────────────────────────────────────────────────────────────────────┐
│  ┌────────────────────────────────────────┐                        │
│  │  MessageContent (text/HTML)            │                        │
│  └────────────────────────────────────────┘                        │
│  ┌────────────────────────────────────────┐                        │
│  │  MessageAttachments (NEW)               │                        │
│  │  - Image thumbnails (clickable)        │                        │
│  │  - File download links                 │                        │
│  │  - Video previews                      │                        │
│  └────────────────────────────────────────┘                        │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Dependencies to Install

**Frontend:**
```bash
npm install @tiptap/react @tiptap/pm @tiptap/starter-kit @tiptap/extension-link @tiptap/extension-underline @tiptap/extension-placeholder
```

**Backend:**
```bash
npm install sanitize-html @types/sanitize-html
```

---

## Files to Create

| File | Purpose |
|------|---------|
| `frontend/src/components/inbox/Composer/RichTextEditor.tsx` | Tiptap editor wrapper for email |
| `frontend/src/components/inbox/Composer/EditorToolbar.tsx` | Formatting toolbar (Bold, Italic, Lists, Link) |
| `frontend/src/components/inbox/Composer/LinkPopover.tsx` | Popover for inserting/editing links |
| `frontend/src/components/inbox/Composer/AttachmentZone.tsx` | Drag-and-drop attachment area |
| `frontend/src/components/inbox/Composer/AttachmentPreview.tsx` | Single attachment with progress/remove |
| `frontend/src/components/inbox/Composer/useAttachments.ts` | Custom hook for attachment state & uploads |
| `frontend/src/components/inbox/Composer/channelConfig.ts` | Channel-specific constraints (all channels) |
| `frontend/src/components/inbox/Composer/types.ts` | TypeScript interfaces |
| `frontend/src/components/inbox/Composer/index.ts` | Barrel export |
| `frontend/src/components/inbox/ConversationDetail/MessageAttachments.tsx` | Display inbound attachments in message bubbles |
| `backend/src/modules/inbox/inbox.utils.ts` | GCS download/base64 conversion utility |

---

## Files to Modify

| File | Changes |
|------|---------|
| `frontend/src/components/inbox/ConversationDetail/MessageComposer.tsx` | Conditional Tiptap/Textarea, integrate attachments |
| `frontend/src/components/inbox/ConversationDetail/MessageBubble.tsx` | Render MessageAttachments component |
| `frontend/src/hooks/api/useInbox.ts` | Add `useGetInboxUploadUrl`, update `CreateMessageData`, add attachments to Message type |
| `backend/src/modules/inbox/inbox.schema.ts` | Add attachments, htmlContent fields |
| `backend/src/modules/inbox/inbox.routes.ts` | Add `POST /inbox/upload-url` route |
| `backend/src/modules/inbox/inbox.controller.ts` | Add `getInboxUploadUrl` handler |
| `backend/src/modules/inbox/inbox.service.ts` | Pass attachments to BOTH email bridge AND Chatwoot |
| `backend/src/modules/inbox/email-bridge.service.ts` | Fetch attachments from GCS, pass to email provider |

---

## Channel Configuration

```typescript
const CHANNEL_CONFIGS = {
  email: {
    supportsAttachments: true,
    supportsRichText: true,
    maxSize: 25 * 1024 * 1024,  // 25MB
    maxFiles: 10,
    allowedTypes: ['*/*'],
  },
  sms: {
    supportsAttachments: false,
    supportsRichText: false,
    maxSize: 0,
    maxFiles: 0,
    allowedTypes: [],
  },
  whatsapp: {
    supportsAttachments: true,
    supportsRichText: false,
    maxSize: 16 * 1024 * 1024,  // 16MB
    maxFiles: 1,  // WhatsApp only allows 1 attachment per message
    allowedTypes: [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'video/mp4', 'video/3gpp',
      'audio/aac', 'audio/mp4', 'audio/mpeg', 'audio/amr', 'audio/ogg',
      'application/pdf',
      'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ],
  },
  chat: {
    supportsAttachments: true,
    supportsRichText: false,
    maxSize: 10 * 1024 * 1024,  // 10MB
    maxFiles: 5,
    allowedTypes: ['*/*'],
  },
  instagram: {
    supportsAttachments: true,
    supportsRichText: false,
    maxSize: 8 * 1024 * 1024,  // 8MB
    maxFiles: 1,
    allowedTypes: ['image/jpeg', 'image/png', 'video/mp4'],
  },
  facebook: {
    supportsAttachments: true,
    supportsRichText: false,
    maxSize: 25 * 1024 * 1024,  // 25MB
    maxFiles: 10,
    allowedTypes: ['*/*'],
  },
  telegram: {
    supportsAttachments: true,
    supportsRichText: false,  // Telegram uses markdown, not HTML
    maxSize: 50 * 1024 * 1024,  // 50MB
    maxFiles: 10,
    allowedTypes: ['*/*'],
  },
}
```

---

## API Schema Changes

### Backend `createMessageSchema`

```typescript
export const createMessageSchema = z.object({
  content: z.string().min(1),
  channel: z.enum(conversationChannels).optional(),
  htmlContent: z.string().max(100000).optional(),  // Rich text for email (max 100KB)
  attachments: z.array(z.object({
    key: z.string(),
    filename: z.string().max(255),
    contentType: z.string(),
    size: z.number().max(50 * 1024 * 1024),  // Max 50MB (Telegram limit)
  })).max(10).optional(),  // Max 10 attachments
})
```

### Frontend `CreateMessageData`

```typescript
export interface CreateMessageData {
  content: string
  channel?: ConversationChannel
  htmlContent?: string
  attachments?: Array<{
    key: string
    filename: string
    contentType: string
    size: number
  }>
}
```

### Frontend Types (`types.ts`)

```typescript
export interface AttachmentUploadState {
  id: string           // Unique ID for React keys
  file: File
  key?: string         // GCS key after upload
  progress: number     // 0-100
  status: 'pending' | 'uploading' | 'complete' | 'error'
  error?: string
}

export interface MessageAttachment {
  name: string
  size: number
  contentType: string
  url: string          // For inbound (from Chatwoot)
  thumbUrl?: string    // Thumbnail for images/videos
  key?: string         // For outbound (GCS key)
}
```

---

## Security Measures

### 1. Server-side HTML Sanitization (`inbox.service.ts`)

```typescript
import sanitizeHtml from 'sanitize-html'

const ALLOWED_TAGS = ['p', 'br', 'b', 'i', 'u', 'strong', 'em', 'a', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'blockquote', 'pre', 'code']
const ALLOWED_ATTR = ['href', 'target', 'rel']

function sanitizeHtmlContent(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: { a: ALLOWED_ATTR },
    disallowedTagsMode: 'discard',
  })
}
```

### 2. Attachment Size Verification (`inbox.service.ts`)

```typescript
// Before sending, verify actual file size from GCS
const gcsMetadata = await storageService.getFileMetadata(attachment.key)
if (gcsMetadata.size !== attachment.size) {
  throw new Error(`Attachment size mismatch: claimed ${attachment.size}, actual ${gcsMetadata.size}`)
}
if (gcsMetadata.size > channelConfig.maxSize) {
  throw new Error(`Attachment too large for ${channel}: ${gcsMetadata.size} > ${channelConfig.maxSize}`)
}
```

### 3. Rate Limiting (`inbox.routes.ts`)

```typescript
// Add to POST /inbox/upload-url route
// 10 requests per minute per user
// Follows existing pattern from scheduler.routes.ts
rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator: (req) => `inbox:upload:${req.user.id}`
})
```

---

## Implementation Order

### Step 1: Inbound Attachment Rendering (Quick Win)

1. Add `attachments` field to frontend `Message` type in `useInbox.ts`
2. Create `MessageAttachments.tsx` to render images, files, and links
3. Update `MessageBubble.tsx` to render attachments
4. **Result:** Users can immediately see attachments from Chatwoot channels

### Step 2: Attachment Infrastructure (Backend)

1. Create `channelConfig.ts` with all channel constraints
2. Create `inbox.utils.ts` with:
   - `downloadFromGCS(key: string, timeoutMs = 30000): Promise<Buffer>` (with timeout)
   - `toBase64(buffer: Buffer): string`
3. Add backend route `POST /inbox/upload-url` for presigned upload URLs
4. Add rate limiting to upload endpoint (10 req/min/user)
5. Update `inbox.schema.ts` to accept attachments array with max limits
6. Update `inbox.service.ts` to:
   - Verify attachment sizes from GCS metadata (don't trust client)
   - Store attachments in message record
   - Pass attachments to email bridge (for email channel)
   - Pass attachments to Chatwoot (download from GCS -> convert to base64 -> send)

### Step 3: Attachment UI (Frontend)

1. Create `useAttachments.ts` hook with explicit error handling:
   - `onUploadError` callback
   - `onValidationError` callback (size/type violations)
   - Network error recovery with retry
2. Create `AttachmentZone.tsx` with drag-and-drop and image preview before upload
3. Create `AttachmentPreview.tsx` with progress indicator
4. Integrate into `MessageComposer.tsx` with channel-aware validation
5. Show "1 file max" warning for WhatsApp/Instagram

### Step 4: Tiptap Rich Text (Email Only)

1. Install Tiptap dependencies
2. Configure Tiptap as lazy-loaded vendor chunk in `vite.config.ts`:
   ```typescript
   manualChunks: {
     'vendor-tiptap': ['@tiptap/react', '@tiptap/pm', '@tiptap/starter-kit', '@tiptap/extension-link', '@tiptap/extension-underline'],
   }
   ```
3. Create `RichTextEditor.tsx` with StarterKit, Link, Underline extensions (lazy loaded)
4. Create `EditorToolbar.tsx` with format buttons and ARIA labels for accessibility
5. Create `LinkPopover.tsx` for URL input
6. Update `MessageComposer.tsx` to conditionally render Tiptap for email
7. Update `inbox.schema.ts` to accept `htmlContent` with max length
8. Add server-side HTML sanitization using `sanitize-html` in `inbox.service.ts`
9. Update `email-bridge.service.ts` to use sanitized `htmlContent` when available

### Step 5: Email Attachment Delivery

1. Update `email-bridge.service.ts` to fetch attachment content from GCS
2. Pass `EmailAttachment[]` to email providers
3. Test with Gmail, Outlook, IMAP providers

### Step 6: Cleanup & Polish

1. Add GCS lifecycle policy for `inbox-uploads/` folder (7-day TTL for orphaned files)
2. Remove any console.log statements (no console logs in production)
3. Mobile testing - ensure toolbar works on touch devices
4. Video attachments: Show file icon (not thumbnail) to avoid complexity
5. Mobile toolbar: Use `position: sticky` to keep visible above virtual keyboard

---

## Backend Flow for Attachments

```
┌─────────────────────────────────────────────────────────────────────┐
│  inbox.service.ts sendMessage()                                     │
│                                                                      │
│  1. Store message with attachments JSON                             │
│                                                                      │
│  if (channel === 'email') {                                         │
│    -> Download from GCS -> Buffer                                   │
│    -> Pass to email-bridge.sendEmail()                              │
│    -> email-bridge sends via provider                               │
│  }                                                                   │
│                                                                      │
│  if (externalProvider === 'chatwoot') {                             │
│    -> Download from GCS                                             │
│    -> Convert to base64                                             │
│    -> Pass to chatwootApiService.sendReply(content, attachments)    │
│  }                                                                   │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Backward Compatibility

- `content: string` field still works (required)
- `htmlContent` is optional - falls back to `content` for plain text
- `attachments` is optional - works without any
- No database migrations needed (`attachments Json?` field already exists)
- Existing messages unaffected

---

## Pre-Implementation Checklist

| Item | Status |
|------|--------|
| Backend: `sanitize-html` dependency | To install |
| Backend: Rate limiting for upload endpoint | To implement |
| Backend: GCS metadata verification | To implement |
| Frontend: Tiptap vendor chunk config | To configure |
| Frontend: `AttachmentUploadState` types | To create |
| GCS: Lifecycle policy for orphaned files | To configure |

---

## Production Readiness Summary

| Area | Coverage |
|------|----------|
| Security (XSS) | Server-side HTML sanitization with `sanitize-html` |
| Security (DoS) | Rate limiting on uploads, size verification from GCS |
| Error Handling | Explicit `onError` callbacks in `useAttachments` hook |
| Performance | Tiptap lazy-loaded, vendor chunked |
| Accessibility | ARIA labels on toolbar buttons |
| All Channels | Email, SMS, WhatsApp, Chat, Instagram, Facebook, Telegram |
| Backward Compat | No breaking changes, all fields optional |

---

## Related Documentation

- [INBOX_MODERNIZATION.md](./INBOX_MODERNIZATION.md) - Overall inbox redesign plan
- [PRODUCTION_AUDIT.md](./PRODUCTION_AUDIT.md) - Production readiness audit findings
- [GCS_STORAGE.md](../backend/docs/GCS_STORAGE.md) - File upload infrastructure
- [CHATWOOT_SETUP.md](./CHATWOOT_SETUP.md) - Multi-channel messaging setup
