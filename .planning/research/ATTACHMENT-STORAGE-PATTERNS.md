# Attachment Storage Patterns - Research

**Researched:** 2026-01-20
**Domain:** File attachment storage and serving in messaging systems
**Confidence:** MEDIUM

## Summary

Major messaging platforms (Slack, Discord, Microsoft Teams) universally **store storage identifiers/keys in the database** and **generate signed/authenticated URLs at retrieval time**, not upload time. This pattern:

1. Prevents URL expiration issues (database contains permanent references)
2. Enables access control at retrieval (check permissions when generating URL)
3. Supports URL regeneration when needed
4. Separates storage concerns from access concerns

**Current Zorah CRM issue:** Frontend passes Supabase storage key (e.g., `inbox-uploads/tenant-id/2026-01-20/uuid.csv`) in `attachments[].url` field, but backend schema validates as `z.string().url()`, causing 400 error.

**Primary recommendation:** Store storage keys/paths in database, generate signed URLs on-the-fly during message retrieval, with short TTL (1 hour) and client-side caching.

## 1. How Major Platforms Handle Attachments

### Slack

**File object structure:**
- **Identifiers:** `id` (file ID), `external_id` (for remote files)
- **URLs:** `url_private`, `url_private_download`, `permalink`, `permalink_public`
- **Metadata:** `name`, `title`, `mimetype`, `filetype`, `size`, `created`, `timestamp`
- **Access control:** `file_access: "visible"`, scope-based permissions (`files:read`, `files:write`)
- **Sharing:** `shares` object tracks channel/team distribution

**Key pattern:** Slack stores file IDs and generates private URLs with access control. The `url_private` is **generated at retrieval time** with authentication checks.

**Source:** [Slack File API Documentation](https://docs.slack.dev/messaging/working-with-files)

### Discord

**CDN URL structure:**
```
https://cdn.discordapp.com/attachments/{channel_id}/{attachment_id}/{filename}
```

**2025 Security update:** Discord added temporary signed URLs to prevent malware hosting abuse:
- **URL parameters:** `ex` (expiration timestamp), `is`, `hm` (signature)
- **Behavior:** URLs remain valid until expiration timestamp
- **API handling:** "API automatically returns valid, non-expired URLs when you access resources that contain an attachment CDN URL"

**Key pattern:** Discord stores permanent attachment IDs in database, but **API regenerates fresh URLs with new signatures** when retrieving messages.

**Sources:**
- [Discord CDN Attachment Structure](https://deepwiki.com/discord-userdoccers/discord-userdoccers/7.2-attachments-and-media)
- [Discord Temporary File Links Security](https://www.bleepingcomputer.com/news/security/discord-will-switch-to-temporary-file-links-to-block-malware-delivery/)

### Microsoft Teams

**Storage pattern:**
- Files shared in channels → SharePoint document library
- **Structure:** `Documents > {ChannelName}` or `Documents > Apps > Microsoft Teams Mailhook > {ChannelName}`
- **Access:** SharePoint permissions sync with Teams channel membership
- **Reference:** Teams stores SharePoint file IDs/paths, not direct URLs

**Key pattern:** Storage location (SharePoint path) is permanent, access URLs are generated with SharePoint authentication at retrieval time.

**Sources:**
- [Teams File Storage in SharePoint](https://support.microsoft.com/en-us/office/file-storage-in-microsoft-teams-df5cc0a5-d1bb-414c-8870-46c6eb76686a)
- [Teams SharePoint Integration](https://learn.microsoft.com/en-us/sharepoint/teams-connected-sites)

### Universal Pattern

All three platforms follow the same architecture:

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│  Database   │      │   API Layer  │      │   Storage   │
│             │      │              │      │             │
│ Stores:     │      │ Generates:   │      │ Holds:      │
│ - File ID   │─────>│ - Signed URL │─────>│ - File blob │
│ - Metadata  │      │ - At retrieval│      │             │
│ - Storage   │      │ - With auth  │      │             │
│   path/key  │      │   checks     │      │             │
└─────────────┘      └──────────────┘      └─────────────┘
```

**Confidence:** HIGH - Verified through official documentation and recent security announcements

## 2. Signed URL Patterns for Private Files

### When to Generate Signed URLs

**CRITICAL DECISION:** Generate at **retrieval time**, not upload time.

| Timing | Pros | Cons | Verdict |
|--------|------|------|---------|
| **Upload time** | Simple, URL stored in DB | URLs expire in DB, no access control updates, URLs become invalid | ❌ Anti-pattern |
| **Retrieval time** | Fresh URLs, access control enforced, URLs never stale | Slight latency, N+1 risk | ✅ Industry standard |

**Pattern:** Store permanent storage key → Generate signed URL when client requests message → Return URL with message payload

### Signed URL TTL (Time to Live)

**Official recommendations:**

| Platform | TTL | Reasoning |
|----------|-----|-----------|
| **Supabase docs** | 1 hour (3600s) | Example implementation |
| **AWS S3 best practice** | 15 min - 1 hour | Short durations for sensitive operations |
| **Cached signed URLs** | 10 min - 1 hour | Balance between cache hits and security |

**Recommendation for Zorah CRM:** **1 hour (3600 seconds)**

Rationale:
- Long enough for user session (viewing attachments in conversation)
- Short enough to enforce access control changes (user removed from channel)
- Matches Supabase documentation example
- Enables client-side caching without security concerns

**Source:** [Supabase Signed URL Documentation](https://supabase.com/docs/guides/storage/serving/downloads)

### URL Expiration Handling

**Client-side pattern:**
1. **Cache signed URLs** in memory with expiration timestamp
2. **Before using cached URL:** Check if `Date.now() < expirationTime - buffer` (e.g., 5 min buffer)
3. **If expired:** Request fresh message data from API (includes new signed URLs)

**Server-side pattern:**
1. **Never store signed URLs** in database
2. **Generate fresh URLs** on every GET /messages request
3. **Batch generation** to avoid N+1 problem (see Performance section)

**Alternative (cache-friendly signed URLs):**
- Round signing time to nearest 10-minute mark (e.g., 11:05 → 11:00)
- Creates same URL for requests within 10-minute window
- Enables CDN/proxy caching
- Effective TTL fluctuates between 5-15 minutes (if using 15-min expiration)

**Source:** [Cacheable S3 Signed URLs](https://advancedweb.hu/cacheable-s3-signed-urls/)

**Confidence:** HIGH - Based on official AWS and Supabase documentation

### Caching Strategies

**Browser Cache API pattern:**

Challenge: Query parameters (`Signature`, `Expires`) change each time, cache misses on same image.

Solution: Content-based caching
```javascript
// Use S3 object's ETag (content hash) + path as cache key
const cacheKey = `${objectPath}?etag=${eTag}`;
// ETag only changes when content changes
```

**Recommendation for Zorah CRM:**
- **Server-side:** Batch generate signed URLs on message retrieval
- **Client-side:** Cache signed URLs in memory with expiration metadata
- **No complex cache systems needed** - 1-hour TTL sufficient for typical sessions

**Sources:**
- [Caching S3 Signed URL Images](https://dev.to/adarshmadrecha/caching-s3-signed-url-images-in-the-browser-using-the-cache-api-4fip)
- [Cacheable S3 Signed URLs](https://kitemetric.com/blogs/caching-s3-signed-url-images-in-the-browser)

## 3. Attachment Data Model Best Practices

### Database Schema: Separate Table vs Embedded JSON

**Analysis:**

| Approach | Use Case | Zorah CRM Fit |
|----------|----------|---------------|
| **Separate `attachments` table** | Each attachment has identity, can be referenced by multiple entities, rich querying needed | ❌ Overkill for messages |
| **Embedded JSON in message** | Attachments belong to single message, simple structure, queried as unit | ✅ Perfect fit |

**Rationale for JSON:**
- Attachments are **owned by message** (deleted when message deleted)
- No need to query attachments independently
- **Prisma JsonB** provides efficient storage and indexing
- Simplifies data model (no additional table/joins)

**Modern SQL support:**
- PostgreSQL: `jsonb` with binary format, efficient queries/updates
- SQL Server 2025: Native `json` type with parsed binary format
- Both support partial updates without re-parsing entire document

**Sources:**
- [PostgreSQL JSON Types](https://www.postgresql.org/docs/current/datatype-json.html)
- [When to Use JSON Columns](https://shekhargulati.com/2022/01/08/when-to-use-json-data-type-in-database-schema-design/)

**Confidence:** HIGH - Industry standard for message attachments

### Recommended Attachment Schema

**Current Zorah CRM schema (Prisma):**
```prisma
model TeamChannelMessage {
  id          String    @id @default(uuid())
  channelId   String    @map("channel_id")
  senderId    String    @map("sender_id")
  content     String    @db.Text
  attachments Json?     @db.JsonB  // ✅ Correct approach
  // ...
}
```

**JSON structure for each attachment:**
```typescript
interface MessageAttachment {
  // Storage reference (REQUIRED)
  key: string;              // e.g., "inbox-uploads/tenant-123/2026-01-20/abc.pdf"

  // Metadata (REQUIRED)
  name: string;             // Original filename: "Q4 Report.pdf"
  type: string;             // MIME type: "application/pdf"
  size: number;             // Bytes: 1048576

  // Optional metadata
  width?: number;           // For images/videos
  height?: number;          // For images/videos
  duration?: number;        // For audio/video (seconds)

  // Computed fields (NOT stored, generated at retrieval)
  // url: string;           // ❌ Don't store signed URLs
}
```

**Zod validation schema (UPDATED):**
```typescript
// For sending messages (frontend → backend)
export const sendMessageSchema = z.object({
  content: z.string().min(1).max(10000),
  attachments: z.array(z.object({
    key: z.string(),         // ✅ Storage key, not URL
    name: z.string(),
    type: z.string(),
    size: z.number().int().positive(),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    duration: z.number().positive().optional(),
  })).optional(),
});

// For message responses (backend → frontend)
interface MessageAttachmentResponse {
  key: string;
  name: string;
  type: string;
  size: number;
  url: string;            // ✅ Signed URL generated at retrieval
  width?: number;
  height?: number;
  duration?: number;
}
```

**Migration from current state:**

Current issue: `z.string().url()` validation rejects storage keys.

Fix:
1. Change schema validation: `url` → `key`, remove `.url()` constraint
2. Update frontend: Send `key` instead of `url` in upload payload
3. Update backend service: Generate signed URLs when returning messages

**Confidence:** HIGH - Based on current codebase analysis and industry patterns

### Essential Metadata Fields

Based on industry research and platform analysis:

| Field | Type | Required | Purpose | Source |
|-------|------|----------|---------|--------|
| `key` | string | ✅ | Permanent storage reference | Universal |
| `name` | string | ✅ | Original filename (display, download) | MIME RFC |
| `type` | string | ✅ | MIME type (browser rendering, icons) | MIME RFC |
| `size` | number | ✅ | Bytes (display, validation, quotas) | Universal |
| `width` | number | ⬜ | Image/video dimensions | Discord, Slack |
| `height` | number | ⬜ | Image/video dimensions | Discord, Slack |
| `duration` | number | ⬜ | Audio/video length (seconds) | Slack |
| `preview` | string | ⬜ | Text preview for documents | Slack |
| `thumbnail` | string | ⬜ | Thumbnail image key | Google Drive |

**MIME type importance:**
> "By defining a valid MIME type (such as application/xml or text/csv), archivists and future software systems can reliably interpret the attachment. Without this information, the archival value of the embedded file is significantly reduced."

**Source:** [Why MIME Types for Attachments Are Essential](https://www.textcontrol.com/blog/2025/12/10/why-defining-mime-types-for-pdfa-attachments-is-essential/)

**Filename storage:**
> "Many mail user agents send messages with the file name in the name parameter of the content-type header instead of the filename parameter of the Content-Disposition header. This practice is discouraged, as the file name should be specified either with the parameter filename, or with both the parameters filename and name."

**Source:** [MIME Wikipedia](https://en.wikipedia.org/wiki/MIME)

**Confidence:** HIGH - Standards-based with verification from multiple sources

## 4. Security Considerations

### Should Storage Keys Be Exposed to Frontend?

**Analysis:**

| Approach | Security | Practicality | Verdict |
|----------|----------|--------------|---------|
| **Expose storage keys** | Keys alone don't grant access (need signed URL) | Simple, enables client-side URL generation | ✅ Acceptable if storage is private |
| **Hide storage keys** | Obscurity, not security | Complex, requires backend proxy for all access | ❌ Unnecessary |

**Industry pattern:** Storage keys are **reference identifiers**, not secrets. Security comes from:
1. **Private storage buckets** (Supabase Storage RLS)
2. **Signed URL generation** (server-side with secret key)
3. **Access control checks** before generating URLs

**Recommendation:** Expose storage keys in API responses. They are **necessary** for:
- Client-side retry logic
- Debugging
- URL regeneration requests

**Analogy:** Like database IDs - exposing `user_id: "abc-123"` doesn't grant access to user data.

**Confidence:** MEDIUM - Industry practice verified, but security-sensitive organizations may differ

### Tenant Isolation for Attachments

**Critical pattern:** Storage keys MUST include tenant ID for isolation.

**Supabase Storage folder structure:**
```
bucket-name/
  └── {tenant-id}/              # ✅ Tenant isolation
      └── {channel-id}/         # Optional: channel-level organization
          └── {date}/           # Optional: date-based partitioning
              └── {uuid}.{ext}  # Unique filename
```

**Access control layers:**

1. **Storage-level (Supabase RLS):**
```sql
-- Example RLS policy
CREATE POLICY "Users can only access their tenant's files"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'team-attachments' AND
  (storage.foldername(name))[1] = auth.jwt() -> 'tenant_id'
);
```

2. **API-level (before generating signed URLs):**
```typescript
async generateAttachmentUrl(tenantId: string, storageKey: string) {
  // Verify storage key belongs to tenant
  if (!storageKey.startsWith(`${tenantId}/`)) {
    throw new Error('Access denied');
  }

  // Verify user has access to channel/message
  await this.verifyChannelAccess(userId, channelId);

  // Generate signed URL
  return supabase.storage.from('bucket').createSignedUrl(storageKey, 3600);
}
```

**Multi-tenant security requirements:**
> "For file storage, create unique, randomized bucket prefixes or folders for each tenant within a shared storage service, and enforce strict access policies (e.g., AWS S3 bucket policies or Azure Blob Storage ACLs) that grant access only to the tenant's application instance or user."

**Source:** [Multi-Tenant SaaS Data Isolation](https://www.tenupsoft.com/blog/strategies-for-tenant-data-isolation-in-multi-tenant-based-saas-applications.html)

**Cryptographic isolation (advanced):**
> "Per-tenant cryptographic isolation is a powerful and demonstrable control for meeting compliance requirements. It provides auditors with clear evidence that tenant data is not only logically but also cryptographically separated."

For highly sensitive applications, consider per-tenant encryption keys (BYOK/CMK).

**Source:** [Architecting Secure Multi-Tenant Data Isolation](https://medium.com/@justhamade/architecting-secure-multi-tenant-data-isolation-d8f36cb0d25e)

**Confidence:** HIGH - Well-established multi-tenant security patterns

### Access Control Patterns

**Authorization check timing:** Before generating signed URL (not at upload)

**Pattern:**
```typescript
async getMessages(tenantId: string, userId: string, channelId: string) {
  // 1. Verify user is channel member
  await this.verifyChannelMembership(userId, channelId);

  // 2. Fetch messages with attachment metadata (storage keys)
  const messages = await prisma.teamChannelMessage.findMany({
    where: { channelId, deletedAt: null },
  });

  // 3. Generate signed URLs for all attachments
  const messagesWithUrls = await this.attachSignedUrls(messages);

  return messagesWithUrls;
}
```

**Access control changes:**
- User removed from channel → next message fetch returns 403 (no signed URLs generated)
- Channel deleted → messages inaccessible (even if signed URLs cached)
- Private → Public channel → new members get access immediately

**Signed URL security:**
> "Treat presigned URLs as bearer tokens. Anyone with the URL can perform the specified operation until it expires. Share presigned URLs only with intended recipients and consider using short expiration times for sensitive operations."

**Source:** [AWS S3 Presigned URL Security](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html)

**Important security consideration:**
> "If you provide a signed URL anyone who has it can use it. They don't have to be a user of the app. [...] RLS protections only apply when you ask for the signedURL not once you start using it."

**Implication:**
- Signed URLs are **unrevocable** until expiration
- Short TTL (1 hour) limits exposure window
- Don't share signed URLs between users/sessions

**Source:** [Supabase Storage Security Discussion](https://github.com/orgs/supabase/discussions/6458)

**Confidence:** HIGH - Official security documentation and best practices

## 5. Performance Considerations

### N+1 Problem with Signed URLs

**The problem:**
```typescript
// ❌ Anti-pattern: N+1 queries
for (const message of messages) {
  for (const attachment of message.attachments) {
    attachment.url = await supabase.storage
      .from('bucket')
      .createSignedUrl(attachment.key, 3600);
  }
}
```

**Performance impact:**
> "Services that generate payloads with a significant number of presigned URLs experience heavy performance degradation. On Heroku standard 1x machines, the performance is a factor of 20 lower, with profiling showing approximately 75% of CPU time going into presign-related work."

**Source:** [AWS SDK Presign Performance Issue](https://github.com/aws/aws-sdk-go/issues/1734)

> "At WeTransfer, profiling revealed that generating presigned S3 URLs was costing more than 95 to 97 percent of the wall clock time of their API calls."

**Source:** [Speeding up S3 URL Generation](https://bibwild.wordpress.com/2020/08/26/speeding-up-s3-url-generation-in-ruby/)

**Confidence:** HIGH - Real-world production data from major platforms

### Batch URL Generation

**Supabase solution:** `createSignedUrls` (plural) method

```typescript
const { data, error } = await supabase.storage
  .from('bucket')
  .createSignedUrls(
    ['folder/image1.png', 'folder/image2.png'],  // Array of paths
    3600  // Expiration in seconds
  );
```

**Optimized pattern for Zorah CRM:**
```typescript
async getMessages(tenantId: string, userId: string, channelId: string) {
  const messages = await prisma.teamChannelMessage.findMany({
    where: { channelId, deletedAt: null },
  });

  // Collect all attachment keys
  const allKeys: string[] = [];
  for (const message of messages) {
    if (message.attachments) {
      const attachments = message.attachments as MessageAttachment[];
      allKeys.push(...attachments.map(a => a.key));
    }
  }

  // ✅ Batch generate signed URLs (single API call)
  const { data: signedUrls, error } = await supabase.storage
    .from('team-attachments')
    .createSignedUrls(allKeys, 3600);

  if (error) throw error;

  // Create key → URL mapping
  const urlMap = new Map(
    signedUrls.map(item => [item.path, item.signedUrl])
  );

  // Attach URLs to messages
  return messages.map(message => ({
    ...message,
    attachments: message.attachments
      ? (message.attachments as MessageAttachment[]).map(att => ({
          ...att,
          url: urlMap.get(att.key) || '',
        }))
      : null,
  }));
}
```

**Performance improvement:** O(N) single batch call vs O(N*M) individual calls

**Source:** [Supabase Bulk Signed URLs](https://github.com/orgs/supabase/discussions/27994)

**Confidence:** HIGH - Official Supabase API documentation

### Optimization Techniques

**From production research:**

1. **Reuse signer objects:**
> "The `for_s3_bucket` method is meant to be used once to produce a `Signer` object which is then reused for all URLs in a batch, ensuring the datestamp doesn't go out of tolerance and credentials stay valid."

2. **Avoid redundant URI parsing:**
> "There's no need to use URI.parse in public_url generation - URIs can just be treated as strings and concatenated."

3. **Order of magnitude improvements:**
> "The AWS SDK is very slow at generating S3 URLs, both public and presigned, and you can generate around an order of magnitude faster."

**Source:** [Super Fast S3 Signing](https://blog.julik.nl/2020/10/super-fast-s3-signing)

**2025 Update - ECDSA for CloudFront:**
> "On September 9, 2025, Amazon CloudFront added support for ECDSA (Elliptic Curve Digital Signature Algorithm) keys in signed URLs. Performance testing shows 91% faster generation and 55% shorter URLs compared to RSA."

**Note:** Supabase Storage uses S3-compatible API. If using CloudFront CDN in front of Supabase, ECDSA keys would provide significant performance gains.

**Source:** [CloudFront ECDSA Signed URLs](https://dev.to/aws-builders/cloudfront-ecdsa-signed-urls-91-faster-generation-53-shorter-urls-54nf)

**Confidence:** MEDIUM - Supabase-specific performance optimization not fully documented

### Lazy Loading Attachments

**Pattern:** Only generate signed URLs for visible messages

```typescript
// Initial load: First 50 messages with attachments
GET /channels/:id/messages?limit=50

// Scroll pagination: Next 50 messages
GET /channels/:id/messages?before=2026-01-20T10:00:00Z&limit=50

// Each request generates signed URLs only for returned messages
```

**Benefits:**
- Reduce initial load time
- Avoid generating unused URLs (user may not scroll)
- Spread URL generation cost across multiple requests

**Recommendation:** Zorah CRM already implements this (limit=50 default in `getMessages`).

**Confidence:** HIGH - Standard pagination pattern

## 6. Recommended Approach for Zorah CRM

### Summary of Changes

| Component | Current | Recommended | Reason |
|-----------|---------|-------------|--------|
| **Frontend upload** | Sends `url: storageKey` | Send `key: storageKey` | Semantic clarity |
| **Backend validation** | `z.string().url()` | `z.string()` (no URL validation) | Storage keys aren't URLs |
| **Database storage** | `attachments: Json?` | ✅ Keep as-is | Correct pattern |
| **Backend retrieval** | Returns raw attachments | Generate signed URLs on-the-fly | Security & freshness |
| **API response** | N/A | Include `url` field with signed URL | Client consumption |

### Attachment Data Model

**Database schema (Prisma) - NO CHANGES NEEDED:**
```prisma
model TeamChannelMessage {
  id          String    @id @default(uuid())
  channelId   String    @map("channel_id")
  senderId    String    @map("sender_id")
  content     String    @db.Text
  attachments Json?     @db.JsonB  // ✅ Already correct
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")
  deletedAt   DateTime? @map("deleted_at")
  editedAt    DateTime? @map("edited_at")
  // ...
}
```

**JSON structure in database:**
```json
[
  {
    "key": "abc-tenant-id/def-channel-id/2026-01-20/uuid-123.pdf",
    "name": "Q4 Report.pdf",
    "type": "application/pdf",
    "size": 1048576
  },
  {
    "key": "abc-tenant-id/def-channel-id/2026-01-20/uuid-456.jpg",
    "name": "Screenshot.jpg",
    "type": "image/jpeg",
    "size": 524288,
    "width": 1920,
    "height": 1080
  }
]
```

### Zod Schema Updates

**File: `backend/src/modules/team-channels/team-channel.schema.ts`**

```typescript
export const sendMessageSchema = z.object({
  content: z.string().min(1).max(10000),
  attachments: z.array(z.object({
    key: z.string(),                              // ✅ Changed from 'url'
    name: z.string().min(1).max(255),            // ✅ Added length validation
    type: z.string().regex(/^[\w-]+\/[\w-+.]+$/), // ✅ MIME type validation
    size: z.number().int().positive().max(100 * 1024 * 1024), // ✅ Max 100MB
    // Optional metadata
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    duration: z.number().positive().optional(),
  })).max(10).optional(), // ✅ Max 10 attachments per message
});
```

**TypeScript interfaces:**
```typescript
// Stored in database
interface MessageAttachment {
  key: string;
  name: string;
  type: string;
  size: number;
  width?: number;
  height?: number;
  duration?: number;
}

// Returned in API responses
interface MessageAttachmentWithUrl extends MessageAttachment {
  url: string;  // Signed URL (generated at retrieval)
}
```

### When to Generate Signed URLs

**CRITICAL: Generate at retrieval time, not upload time**

**Upload flow:**
```
1. Frontend uploads file → Supabase Storage
   └─> Receives storage key: "tenant-123/channel-456/2026-01-20/uuid.pdf"

2. Frontend sends message with attachment
   POST /channels/456/messages
   {
     "content": "Here's the report",
     "attachments": [{
       "key": "tenant-123/channel-456/2026-01-20/uuid.pdf",
       "name": "Q4 Report.pdf",
       "type": "application/pdf",
       "size": 1048576
     }]
   }

3. Backend stores message with attachment metadata (storage key)
   └─> Database: attachments = [{ key, name, type, size }]
```

**Retrieval flow:**
```
1. Frontend requests messages
   GET /channels/456/messages

2. Backend:
   a. Verify user is channel member ✅
   b. Fetch messages from database
   c. Extract all attachment keys from all messages
   d. Batch generate signed URLs (single Supabase call)
   e. Map URLs back to attachments

3. Backend returns messages with signed URLs
   {
     "messages": [{
       "id": "msg-123",
       "content": "Here's the report",
       "attachments": [{
         "key": "tenant-123/channel-456/2026-01-20/uuid.pdf",
         "name": "Q4 Report.pdf",
         "type": "application/pdf",
         "size": 1048576,
         "url": "https://supabase.co/storage/v1/object/sign/bucket/path?token=..."
       }]
     }]
   }

4. Frontend caches URLs in memory with expiration
   └─> Cache entry: { url, expiresAt: Date.now() + 3600000 }
```

### Service Implementation

**File: `backend/src/modules/team-channels/team-channel.service.ts`**

**Add helper method for batch URL generation:**
```typescript
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! // Service role for server-side operations
);

private async generateSignedUrls(
  attachments: MessageAttachment[]
): Promise<Map<string, string>> {
  if (attachments.length === 0) {
    return new Map();
  }

  const keys = attachments.map(a => a.key);

  const { data, error } = await supabase.storage
    .from('team-attachments') // Your bucket name
    .createSignedUrls(keys, 3600); // 1 hour TTL

  if (error) {
    logger.error({ error }, 'Failed to generate signed URLs');
    throw new Error('Failed to generate attachment URLs');
  }

  // Create key → URL mapping
  return new Map(
    data.map(item => [item.path, item.signedUrl])
  );
}
```

**Update `getMessages` method:**
```typescript
async getMessages(
  tenantId: string,
  userId: string,
  channelId: string,
  options: { limit?: number; before?: string } = {}
) {
  // Verify access
  await this.getChannel(tenantId, userId, channelId);

  const { limit = 50, before } = options;

  const messages = await prisma.teamChannelMessage.findMany({
    where: {
      channelId,
      deletedAt: null,
      ...(before && { createdAt: { lt: new Date(before) } }),
    },
    include: {
      sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  // ✅ NEW: Batch generate signed URLs for all attachments
  const allAttachments: MessageAttachment[] = [];
  for (const message of messages) {
    if (message.attachments) {
      allAttachments.push(...(message.attachments as MessageAttachment[]));
    }
  }

  const urlMap = await this.generateSignedUrls(allAttachments);

  // Return oldest first, with signed URLs attached
  return messages.reverse().map(m => this.transformMessage(m, userId, urlMap));
}
```

**Update `transformMessage` helper:**
```typescript
private transformMessage(
  message: any,
  currentUserId?: string,
  urlMap?: Map<string, string>
) {
  const canEdit = currentUserId
    ? this.canEditMessage(message, currentUserId)
    : false;

  // ✅ NEW: Attach signed URLs to attachments
  const attachmentsWithUrls = message.attachments
    ? (message.attachments as MessageAttachment[]).map(att => ({
        ...att,
        url: urlMap?.get(att.key) || '', // Add signed URL
      }))
    : null;

  return {
    id: message.id,
    channelId: message.channelId,
    senderId: message.senderId,
    content: message.content,
    attachments: attachmentsWithUrls, // ✅ Now includes 'url' field
    createdAt: message.createdAt.toISOString(),
    updatedAt: message.updatedAt.toISOString(),
    editedAt: message.editedAt?.toISOString() || null,
    deletedAt: message.deletedAt?.toISOString() || null,
    canEdit,
    sender: message.sender
      ? {
          id: message.sender.id,
          name: `${message.sender.firstName} ${message.sender.lastName}`.trim(),
          avatarUrl: message.sender.avatar,
        }
      : undefined,
  };
}
```

**Update `sendMessage` method (real-time WebSocket):**
```typescript
async sendMessage(tenantId: string, userId: string, channelId: string, input: SendMessageInput) {
  // ... existing verification code ...

  const message = await prisma.teamChannelMessage.create({
    data: {
      channelId,
      senderId: userId,
      content: input.content,
      attachments: input.attachments || Prisma.DbNull, // ✅ Store keys, not URLs
    },
    include: {
      sender: { select: { id: true, firstName: true, lastName: true, avatar: true } },
    },
  });

  // ✅ NEW: Generate signed URLs for real-time broadcast
  const urlMap = input.attachments
    ? await this.generateSignedUrls(input.attachments as MessageAttachment[])
    : new Map();

  const result = this.transformMessage(message as any, userId, urlMap);

  // Emit to channel with signed URLs
  emitToChannel(channelId, 'channel_message', {
    channelId,
    message: result, // ✅ Includes attachment URLs
  });

  // ... rest of method ...
}
```

### API Response Structure

**GET /channels/:channelId/messages response:**
```json
{
  "messages": [
    {
      "id": "msg-123",
      "channelId": "channel-456",
      "senderId": "user-789",
      "content": "Check out this document",
      "attachments": [
        {
          "key": "tenant-abc/channel-456/2026-01-20/uuid-123.pdf",
          "name": "Contract.pdf",
          "type": "application/pdf",
          "size": 1048576,
          "url": "https://xyz.supabase.co/storage/v1/object/sign/team-attachments/tenant-abc/channel-456/2026-01-20/uuid-123.pdf?token=eyJhbGc...&exp=1737388800"
        }
      ],
      "createdAt": "2026-01-20T10:30:00Z",
      "sender": {
        "id": "user-789",
        "name": "John Doe",
        "avatarUrl": "https://..."
      }
    }
  ]
}
```

**Key points:**
- ✅ `key` field: Permanent storage reference
- ✅ `url` field: Temporary signed URL (expires in 1 hour)
- ✅ Metadata fields: Client can display file info before download
- ✅ Single batch API call generated all URLs

### Frontend Changes

**File: `frontend/src/hooks/api/useTeamChannels.ts` (or upload component)**

**Change upload payload:**
```typescript
// ❌ OLD: Send URL
const attachment = {
  url: storageKey,  // Wrong: this is a storage key, not URL
  name: file.name,
  type: file.type,
  size: file.size,
};

// ✅ NEW: Send key
const attachment = {
  key: storageKey,  // Correct: semantic field name
  name: file.name,
  type: file.type,
  size: file.size,
};

await sendMessage({
  content: messageContent,
  attachments: [attachment],
});
```

**Client-side URL caching (optional optimization):**
```typescript
interface CachedUrl {
  url: string;
  expiresAt: number;
}

const urlCache = new Map<string, CachedUrl>();

function getAttachmentUrl(attachment: MessageAttachmentWithUrl): string {
  const cached = urlCache.get(attachment.key);

  // Use cached URL if still valid (5 min buffer before expiration)
  if (cached && Date.now() < cached.expiresAt - 5 * 60 * 1000) {
    return cached.url;
  }

  // Cache new URL (expires in 1 hour)
  urlCache.set(attachment.key, {
    url: attachment.url,
    expiresAt: Date.now() + 3600 * 1000,
  });

  return attachment.url;
}
```

### Configuration & Environment

**Required environment variables:**
```bash
# Backend .env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGc...  # Service role key (server-side only)

# Bucket configuration (Supabase Dashboard)
# - Bucket name: team-attachments
# - Public: NO (private bucket)
# - File size limit: 100MB
# - Allowed MIME types: * (or restrict as needed)
```

**Supabase Storage RLS policies:**
```sql
-- Allow authenticated users to upload to their tenant folder
CREATE POLICY "Users can upload to tenant folder"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'team-attachments' AND
  (storage.foldername(name))[1] = (auth.jwt() -> 'tenant_id')::text
);

-- Server generates signed URLs (using service role key)
-- No additional SELECT policy needed (private bucket)
```

### Security Checklist

- ✅ **Tenant isolation:** Storage keys include tenant ID prefix
- ✅ **Private bucket:** Supabase Storage bucket is private (not public)
- ✅ **Access control:** Verify channel membership before generating URLs
- ✅ **Short TTL:** Signed URLs expire in 1 hour
- ✅ **Service role key:** Stored securely in backend environment (never exposed to frontend)
- ✅ **RLS policies:** Supabase Storage policies enforce tenant boundaries
- ✅ **No URL storage:** Database stores permanent keys, not expiring URLs
- ✅ **MIME validation:** Zod schema validates file types
- ✅ **Size limits:** Max 100MB per file, max 10 files per message

### Performance Checklist

- ✅ **Batch URL generation:** Single `createSignedUrls` call for all attachments
- ✅ **Pagination:** Limit 50 messages per request
- ✅ **Lazy loading:** Only generate URLs for requested messages
- ✅ **Client caching:** Frontend can cache URLs until expiration
- ✅ **Database indexing:** `@@index([channelId, createdAt])` on messages table
- ✅ **JSONB storage:** Efficient binary JSON format in PostgreSQL

## Migration Checklist

**Immediate fixes (to resolve 400 validation error):**

1. ✅ Update Zod schema: `url` → `key`, remove `.url()` validation
2. ✅ Update frontend upload: Send `key` field instead of `url`
3. ✅ Test: Upload file, send message, verify no validation error

**Phase 2 (add signed URL generation):**

4. ✅ Add Supabase client to backend service
5. ✅ Implement `generateSignedUrls` helper method
6. ✅ Update `getMessages` to batch-generate URLs
7. ✅ Update `sendMessage` to generate URLs for WebSocket broadcast
8. ✅ Update `transformMessage` to include `url` field
9. ✅ Test: Fetch messages, verify `attachments[].url` is valid signed URL

**Phase 3 (optional optimizations):**

10. ⬜ Add client-side URL caching with expiration
11. ⬜ Add URL regeneration endpoint for expired URLs
12. ⬜ Monitor signed URL generation performance
13. ⬜ Consider CDN caching for public attachments (if needed)

## Open Questions

1. **Attachment size limits:** Current 100MB limit acceptable, or need larger files?
   - Recommendation: 100MB sufficient for most business documents
   - For larger files, consider chunked upload or external storage links

2. **Attachment retention:** Should attachments be deleted when message deleted?
   - Current: Soft delete message, attachments remain in storage
   - Recommendation: Implement background job to clean up orphaned files

3. **Public sharing:** Will attachments need public sharing links (outside channel)?
   - Current: Only channel members can access
   - If needed: Add separate endpoint to generate long-lived public URLs

4. **Virus scanning:** Should uploaded files be scanned for malware?
   - Recommendation: Integrate Supabase Functions with ClamAV for production
   - Reference: [Supabase File Scanning](https://supabase.com/blog/storage-security-scanning)

## Sources

### Primary (HIGH confidence)
- [Supabase Signed URL Documentation](https://supabase.com/docs/guides/storage/serving/downloads)
- [Supabase createSignedUrls API](https://supabase.com/docs/reference/javascript/storage-from-createsignedurls)
- [Slack File API](https://docs.slack.dev/messaging/working-with-files)
- [AWS S3 Presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html)
- [PostgreSQL JSON Types](https://www.postgresql.org/docs/current/datatype-json.html)

### Secondary (MEDIUM confidence)
- [Discord CDN Attachment Structure](https://deepwiki.com/discord-userdoccers/discord-userdoccers/7.2-attachments-and-media)
- [Discord Temporary File Links](https://www.bleepingcomputer.com/news/security/discord-will-switch-to-temporary-file-links-to-block-malware-delivery/)
- [Microsoft Teams SharePoint Storage](https://support.microsoft.com/en-us/office/file-storage-in-microsoft-teams-df5cc0a5-d1bb-414c-8870-46c6eb76686a)
- [Caching S3 Signed URLs](https://dev.to/adarshmadrecha/caching-s3-signed-url-images-in-the-browser-using-the-cache-api-4fip)
- [Cacheable S3 Signed URLs](https://advancedweb.hu/cacheable-s3-signed-urls/)

### Tertiary (LOW confidence - community/blog sources)
- [Multi-Tenant Data Isolation](https://www.tenupsoft.com/blog/strategies-for-tenant-data-isolation-in-multi-tenant-based-saas-applications.html)
- [Speeding up S3 URL Generation](https://bibwild.wordpress.com/2020/08/26/speeding-up-s3-url-generation-in-ruby/)
- [When to Use JSON Columns](https://shekhargulati.com/2022/01/08/when-to-use-json-data-type-in-database-schema-design/)
- [CloudFront ECDSA Signed URLs](https://dev.to/aws-builders/cloudfront-ecdsa-signed-urls-91-faster-generation-53-shorter-urls-54nf)

## Metadata

**Confidence breakdown:**
- Platform patterns (Slack/Discord/Teams): HIGH - Verified with official docs
- Signed URL generation timing: HIGH - Industry standard, multiple authoritative sources
- Database schema (JSON vs table): HIGH - PostgreSQL docs + industry patterns
- Security patterns: HIGH - Official AWS + Supabase documentation
- Performance optimization: MEDIUM - Mix of official docs and production blog posts
- Supabase-specific batch generation: HIGH - Official API documentation

**Research date:** 2026-01-20
**Valid until:** ~2026-03-20 (60 days - storage patterns are stable)
**Fast-moving areas:** Supabase API features, signed URL performance optimizations

**Recommended validation:**
- Test batch signed URL generation with real Supabase project
- Monitor performance of `createSignedUrls` with 50+ attachments
- Verify RLS policies work correctly with signed URLs
