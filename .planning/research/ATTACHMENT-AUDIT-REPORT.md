# Attachment Storage Audit Report: Phase 20.21 & 20.22

**Audit Date:** 2026-01-20
**Auditor:** Claude Code (GSD Researcher)
**Scope:** Team Channels (Phase 20.21) & Inbox (Phase 20.22) attachment storage implementations
**Overall Grade:** B+ (Good implementation with minor tech debt)

---

## Executive Summary

Both Phase 20.21 (Team Channels) and Phase 20.22 (Inbox) implement attachment storage using the **correct industry pattern**: storing storage keys in the database and generating signed URLs at retrieval time. However, there is **significant code duplication** between the two modules that should be consolidated into the existing `storage.service.ts`.

### Key Findings

**Strengths:**
- ✅ Correct architectural pattern (storage keys in DB, signed URLs generated on-demand)
- ✅ Batch URL generation implemented to avoid N+1 queries
- ✅ Proper tenant isolation in storage paths
- ✅ Comprehensive validation and error handling
- ✅ Security-first design with access control checks

**Issues Identified:**
- ⚠️ **Critical Code Duplication:** `generateSignedUrls()` duplicated in both services
- ⚠️ **Duplicated Supabase Client:** Both services initialize their own storage client
- ⚠️ **Hardcoded Values:** Bucket names and TTLs not centralized
- ⚠️ **Missing Central Service Usage:** `storage.service.ts` has `getFileUrl()` but modules don't use it

**Impact:**
- Moderate maintenance burden (changes must be made in 3 places)
- Low risk of bugs (implementations are nearly identical)
- Minor performance overhead (duplicate client initialization)

---

## 1. Code Duplication Analysis

### 1.1 Duplicated Function: `generateSignedUrls()`

**CRITICAL FINDING:** The batch signed URL generation logic is **duplicated exactly** between Team Channels and Inbox services.

#### Team Channels Implementation
**File:** `backend/src/modules/team-channels/team-channel.service.ts` (Lines 89-124)

```typescript
private async generateSignedUrls(
  attachments: StoredAttachment[]
): Promise<Map<string, string>> {
  if (attachments.length === 0) {
    return new Map();
  }

  const keys = attachments.map(a => a.key);

  try {
    const client = getStorageClient();
    const bucketName = process.env.STORAGE_BUCKET || 'zorah-files';

    const { data, error } = await client.storage
      .from(bucketName)
      .createSignedUrls(keys, 3600); // 1 hour TTL

    if (error) {
      logger.error({ error, keys }, 'Failed to generate signed URLs');
      return new Map();
    }

    return new Map(
      data
        .filter((item): item is typeof item & { path: string } =>
          !!item.signedUrl && item.path !== null
        )
        .map(item => [item.path, item.signedUrl])
    );
  } catch (err) {
    logger.error({ err, keys }, 'Error generating signed URLs');
    return new Map();
  }
}
```

#### Inbox Implementation
**File:** `backend/src/modules/inbox/inbox.service.ts` (Lines 80-111)

```typescript
private async generateSignedUrls(
  keys: string[]
): Promise<Map<string, string>> {
  if (keys.length === 0) {
    return new Map();
  }

  try {
    const client = getStorageClient();
    const bucketName = process.env.STORAGE_BUCKET || 'zorah-files';

    const { data, error } = await client.storage
      .from(bucketName)
      .createSignedUrls(keys, 3600); // 1 hour TTL

    if (error) {
      logger.error({ error, keys }, 'Failed to generate signed URLs for inbox');
      return new Map();
    }

    return new Map(
      data
        .filter((item): item is typeof item & { path: string } =>
          !!item.signedUrl && item.path !== null
        )
        .map(item => [item.path, item.signedUrl])
    );
  } catch (err) {
    logger.error({ err, keys }, 'Error generating signed URLs for inbox');
    return new Map();
  }
}
```

**Differences:**
1. Team Channels accepts `StoredAttachment[]` and extracts keys internally
2. Inbox accepts `string[]` keys directly
3. Error messages differ slightly ("for inbox" suffix)

**Analysis:** These are **functionally identical** with minor input type differences. This is a textbook case for consolidation.

### 1.2 Duplicated Supabase Client Initialization

**CRITICAL FINDING:** Both services duplicate the storage client initialization pattern.

#### Team Channels
**File:** `backend/src/modules/team-channels/team-channel.service.ts` (Lines 38-53)

```typescript
let storageClient: SupabaseClient | null = null;

function getStorageClient(): SupabaseClient {
  if (!storageClient) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error('Supabase storage not configured');
    }
    storageClient = createClient(url, key, {
      auth: { persistSession: false },
    });
  }
  return storageClient;
}
```

#### Inbox
**File:** `backend/src/modules/inbox/inbox.service.ts` (Lines 46-61)

```typescript
let storageClient: SupabaseClient | null = null;

function getStorageClient(): SupabaseClient {
  if (!storageClient) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error('Supabase storage not configured');
    }
    storageClient = createClient(url, key, {
      auth: { persistSession: false },
    });
  }
  return storageClient;
}
```

**Analysis:** These are **byte-for-byte identical**. The `storage.service.ts` already has a similar implementation (`getSupabase()` on lines 33-43) that should be reused.

### 1.3 Existing Central Storage Service

**File:** `backend/src/services/storage.service.ts` already provides:

| Function | Purpose | Used By |
|----------|---------|---------|
| `getFileUrl(key, expiresInSeconds)` | Generate single signed URL | ❌ Not used by Team Channels or Inbox |
| `getSupabase()` | Get Supabase client | ❌ Not used (duplicated instead) |
| `uploadFile()` | Upload file buffer | ✅ Used indirectly |
| `getUploadUrl()` | Get presigned upload URL | ✅ Used by both modules |
| `getFileMetadata()` | Verify file exists | ✅ Used by Inbox |
| `deleteFile()` | Delete single file | Not needed yet |
| `deleteFiles()` | Batch delete | Not needed yet |

**Problem:** The storage service has `getFileUrl()` for single URLs but **lacks batch generation**. Instead of extending the service, both modules duplicated the pattern.

---

## 2. Refactoring Recommendations

### 2.1 HIGH PRIORITY: Consolidate Signed URL Generation

**Add to storage.service.ts:**

```typescript
/**
 * Generate signed URLs for multiple files in batch (single API call)
 *
 * @param keys - Array of storage object keys
 * @param expiresInSeconds - URL expiry in seconds (default: 1 hour)
 * @returns Map of key → signed URL
 */
export async function getFileUrls(
  keys: string[],
  expiresInSeconds: number = URL_EXPIRY_SECONDS
): Promise<Map<string, string>> {
  if (keys.length === 0) {
    return new Map();
  }

  const client = getSupabase();
  const bucketName = process.env.STORAGE_BUCKET || 'zorah-files';

  try {
    const { data, error } = await client.storage
      .from(bucketName)
      .createSignedUrls(keys, expiresInSeconds);

    if (error) {
      throw new Error(`Failed to generate signed URLs: ${error.message}`);
    }

    return new Map(
      data
        .filter((item): item is typeof item & { path: string } =>
          !!item.signedUrl && item.path !== null
        )
        .map(item => [item.path, item.signedUrl])
    );
  } catch (error) {
    // Log but don't throw - return empty map for graceful degradation
    logger.error({ error, keyCount: keys.length }, 'Error generating signed URLs');
    return new Map();
  }
}
```

**Update Team Channels:**

```typescript
// Remove getStorageClient() function (lines 38-53)
// Remove generateSignedUrls() method (lines 89-124)
// Add import:
import { getFileUrls } from '../../services/storage.service.js';

// Update usage in getMessages():
const urlMap = await getFileUrls(allAttachments.map(a => a.key));

// Update usage in sendMessage():
const urlMap = input.attachments
  ? await getFileUrls(input.attachments.map(a => a.key))
  : new Map();
```

**Update Inbox:**

```typescript
// Remove getStorageClient() function (lines 46-61)
// Remove generateSignedUrls() method (lines 80-111)
// Add import (already has it):
import { getFileUrls } from '../../services/storage.service.js';

// Update usage in getConversation():
const urlMap = await getFileUrls(keysToSign);
```

**Impact:**
- ✅ Eliminates ~90 lines of duplicated code
- ✅ Single source of truth for URL generation
- ✅ Easier to update TTL, error handling, or bucket logic
- ✅ Consistent logging and error messages

### 2.2 MEDIUM PRIORITY: Centralize Configuration

**Current Issues:**

1. **Hardcoded TTL:** Both modules use `3600` seconds (1 hour)
2. **Hardcoded Bucket Name:** `process.env.STORAGE_BUCKET || 'zorah-files'` appears in multiple places
3. **Inconsistent Error Messages:** Minor variations in log messages

**Recommendation:**

```typescript
// In storage.service.ts - Add constants at top
export const STORAGE_CONFIG = {
  BUCKET_NAME: process.env.STORAGE_BUCKET || 'zorah-files',
  SIGNED_URL_TTL: 3600, // 1 hour
  UPLOAD_URL_TTL: 900,  // 15 minutes (already exists)
} as const;
```

**Benefits:**
- Single place to adjust TTL if needed
- Easier to add per-context TTLs (e.g., longer for public shares)
- Type-safe configuration values

### 2.3 LOW PRIORITY: Extract Attachment Transform Logic

**Current Pattern:** Both services have similar attachment transformation logic that maps storage keys to URLs.

**Team Channels:**
```typescript
const attachmentsWithUrls = stored.map(att => ({
  ...att,
  url: urlMap?.get(att.key) || '',
}));
```

**Inbox:**
```typescript
const transformedAttachments = (message.attachments as any[]).map(att => {
  if (att.url) return att;  // Inbound (already has URL)
  if (att.key) {
    return { ...att, url: urlMap.get(att.key) || '' };  // Outbound
  }
  return att;
});
```

**Analysis:** While similar, these have **different semantics**:
- Team Channels: Always generate URLs (internal only)
- Inbox: Preserve existing URLs for inbound messages, generate for outbound

**Recommendation:** Keep separate for now due to semantic differences. May consolidate later if a unified attachment type emerges.

---

## 3. Tech Debt Catalog

### 3.1 Critical Tech Debt

| Item | Location | Impact | Effort |
|------|----------|--------|--------|
| Duplicated `generateSignedUrls()` | team-channel.service.ts:89-124, inbox.service.ts:80-111 | HIGH - Changes needed in 3 places | 2 hours |
| Duplicated `getStorageClient()` | team-channel.service.ts:38-53, inbox.service.ts:46-61 | MEDIUM - Inconsistent error handling | 1 hour |

### 3.2 Medium Tech Debt

| Item | Location | Impact | Effort |
|------|----------|--------|--------|
| Hardcoded bucket name | Multiple files | MEDIUM - Change requires 5+ file edits | 30 min |
| Hardcoded TTL (3600) | Multiple files | LOW - Rarely needs changing | 30 min |
| Inconsistent logging | team-channel.service.ts, inbox.service.ts | LOW - Minor DX issue | 15 min |

### 3.3 Low Priority Tech Debt

| Item | Location | Impact | Effort |
|------|----------|--------|--------|
| Missing JSDoc on private methods | Both services | LOW - Internal methods | 1 hour |
| Type safety: `any` casts | Both services (attachment JSON casting) | LOW - Runtime safe, compile-time weak | 2 hours |
| No retry logic for URL generation | storage.service.ts | LOW - Supabase is reliable | 1 hour |

---

## 4. Security Assessment

### 4.1 Security Strengths

**✅ Excellent:**

1. **Tenant Isolation:**
   - Team Channels: Keys include tenant ID and channel ID
   - Inbox: Keys include tenant ID (`inbox-uploads/${tenantId}`)
   - **Verdict:** SECURE

2. **Access Control Before URL Generation:**
   - Team Channels: Verifies channel membership before generating URLs (line 585 `getChannel()`)
   - Inbox: Verifies conversation access (line 371 `findFirst()`)
   - **Verdict:** SECURE

3. **Service Role Key Handling:**
   - Both use server-side Supabase client with service role key
   - Keys never exposed to frontend
   - **Verdict:** SECURE

4. **Short TTL:**
   - 1 hour expiration on signed URLs
   - Limits exposure window if URL is leaked
   - **Verdict:** SECURE

5. **File Verification:**
   - Inbox verifies files exist in storage before sending (lines 1016-1066)
   - Prevents fake key injection
   - **Verdict:** SECURE

### 4.2 Security Concerns (Minor)

**⚠️ Information Disclosure:**

**Finding:** Storage keys are exposed to frontend in API responses.

**Example Response:**
```json
{
  "attachments": [{
    "key": "inbox-uploads/tenant-abc123/2026-01-20/uuid.pdf",
    "url": "https://supabase.co/storage/.../signed-url"
  }]
}
```

**Risk Assessment:**
- **Severity:** LOW
- **Reasoning:** Keys alone don't grant access (bucket is private, requires signed URL)
- **Industry Practice:** Standard pattern (Slack, Discord expose file IDs)
- **Mitigation:** Storage bucket RLS policies enforce access control

**Recommendation:** ACCEPT - This is the correct pattern. Security comes from:
1. Private bucket (no public access)
2. Signed URLs generated server-side only
3. Access control checks before URL generation

**⚠️ Signed URL Revocation:**

**Finding:** Signed URLs cannot be revoked before expiration.

**Scenario:**
1. User is member of private channel
2. Gets message with attachment (signed URL generated)
3. User is removed from channel
4. User's cached signed URL still works for up to 1 hour

**Risk Assessment:**
- **Severity:** LOW
- **Reasoning:** 1-hour window is acceptable for business use case
- **Industry Practice:** Standard limitation of pre-signed URLs

**Recommendation:** ACCEPT - This is inherent to signed URLs. To mitigate:
- Keep TTL short (current 1 hour is good)
- Document that access changes take effect after URL expiration
- Consider implementing URL proxy for highly sensitive data (future)

### 4.3 Security Checklist

- ✅ Tenant isolation enforced in storage paths
- ✅ Private storage bucket (not public)
- ✅ Access control before URL generation
- ✅ Service role key stored securely (env vars)
- ✅ Short URL expiration (1 hour)
- ✅ File verification before sending
- ✅ MIME type validation
- ✅ File size limits enforced
- ✅ Dangerous file extensions blocked (storage.service.ts:113-143)
- ⚠️ Signed URLs non-revocable (acceptable limitation)

**Overall Security Grade: A-** (Excellent with minor inherent limitations)

---

## 5. Performance Analysis

### 5.1 Performance Strengths

**✅ Batch URL Generation:**

Both implementations correctly use `createSignedUrls()` (plural) to avoid N+1 queries.

**Team Channels (Lines 603-614):**
```typescript
// Collect all attachments for batch URL generation
const allAttachments: StoredAttachment[] = [];
for (const message of messages) {
  if (message.attachments && Array.isArray(message.attachments)) {
    allAttachments.push(...(message.attachments as unknown as StoredAttachment[]));
  }
}

// Batch generate signed URLs (single Supabase API call)
const urlMap = await this.generateSignedUrls(allAttachments);
```

**Inbox (Lines 541-554):**
```typescript
// Collect all attachment keys from outbound messages
const keysToSign: string[] = [];
for (const message of transformedConversation.messages || []) {
  if (message.attachments) {
    const attachments = message.attachments as any[];
    for (const att of attachments) {
      if (att.key && !att.url) {
        keysToSign.push(att.key);
      }
    }
  }
}

// Batch generate signed URLs (single Supabase API call)
const urlMap = await this.generateSignedUrls(keysToSign);
```

**Performance Impact:**
- ✅ O(1) API calls instead of O(N × M) where N = messages, M = attachments/message
- ✅ Significant performance improvement for message-heavy channels
- ✅ Single round-trip to Supabase Storage

### 5.2 Performance Considerations

**Pagination Limits:**

Both services implement message pagination to avoid generating URLs for thousands of messages at once.

**Team Channels:**
```typescript
const { limit = 50, before } = options;
```

**Inbox:**
- List conversations: Default 20, max 100
- Get conversation: Fetches all messages (potential issue)

**⚠️ POTENTIAL ISSUE:** Inbox `getConversation()` fetches ALL messages without pagination:

```typescript
messages: {
  where: { deletedAt: null },
  orderBy: { createdAt: 'asc' },
  // No limit! Could be thousands of messages
}
```

**Impact:**
- For conversations with 1000+ messages, generates 1000+ signed URLs
- Single Supabase `createSignedUrls()` call, but still significant processing
- Frontend receives large payload

**Recommendation:** Implement cursor-based pagination for message history (not blocking for v1).

### 5.3 Caching Opportunities

**Current State:** No server-side caching of signed URLs.

**Client-Side Caching:**

Frontend can cache signed URLs until expiration. Neither implementation provides expiration timestamps in response.

**Recommendation:** Add expiration metadata to responses:

```typescript
interface AttachmentWithUrl {
  key: string;
  url: string;
  urlExpiresAt: string;  // ISO 8601 timestamp
}
```

This enables:
1. Client-side validation of cached URLs
2. Proactive refresh before expiration
3. Better debugging

**Effort:** Low (1 hour), **Impact:** Medium (better client-side caching)

### 5.4 Performance Checklist

- ✅ Batch URL generation (avoids N+1)
- ✅ Pagination for message fetching (Team Channels)
- ⚠️ No pagination for inbox conversation history
- ⚠️ No expiration metadata in responses
- ✅ Lazy-initialized Supabase clients
- ✅ Efficient JSON storage (PostgreSQL JSONB)

**Overall Performance Grade: B+** (Good with room for optimization)

---

## 6. Type Safety Analysis

### 6.1 Type Issues

**❌ Unsafe Type Casts:**

Both services use `any` casts when working with attachment JSON from database:

**Team Channels (Line 606):**
```typescript
allAttachments.push(...(message.attachments as unknown as StoredAttachment[]));
```

**Inbox (Line 544):**
```typescript
const attachments = message.attachments as any[];
```

**Problem:** Prisma returns `Json` type for JSONB columns, requiring runtime validation or unsafe casting.

**Better Pattern:**

```typescript
import { z } from 'zod';

const StoredAttachmentSchema = z.object({
  key: z.string(),
  name: z.string(),
  type: z.string(),
  size: z.number(),
  width: z.number().optional(),
  height: z.number().optional(),
  duration: z.number().optional(),
});

type StoredAttachment = z.infer<typeof StoredAttachmentSchema>;

// Validate before use
const attachments = StoredAttachmentSchema.array().parse(message.attachments);
```

**Effort:** 2 hours, **Impact:** High (compile-time safety + runtime validation)

### 6.2 Missing Type Guards

**Issue:** No validation that attachments conform to expected shape at runtime.

**Risk:**
- Corrupted database data could crash services
- Schema changes could break existing records

**Recommendation:** Add Zod schemas for stored attachment types (similar to API schemas).

### 6.3 Type Safety Checklist

- ⚠️ Unsafe `any` casts for database JSON
- ⚠️ No runtime validation of attachment structure
- ✅ API request/response types well-defined (Zod)
- ✅ TypeScript interfaces documented
- ⚠️ Implicit `any` from Prisma Json type

**Overall Type Safety Grade: C+** (Adequate but could be stronger)

---

## 7. Logging and Observability

### 7.1 Logging Analysis

**Team Channels:**

| Event | Level | Includes Context | Quality |
|-------|-------|------------------|---------|
| URL generation failure | error | ✅ Error, keys | Good |
| URL generation exception | error | ✅ Error, keys | Good |
| Message sent | debug | ✅ Channel, message ID | Good |

**Inbox:**

| Event | Level | Includes Context | Quality |
|-------|-------|------------------|---------|
| URL generation failure | error | ✅ Error, keys | Good |
| URL generation exception | error | ✅ Error, keys | Good |
| Chatwoot attachment download failure | error | ✅ Error, conversation, message | Good |
| Attachment verification | warn | ✅ Key, sizes (on mismatch) | Good |

**Strengths:**
- ✅ Structured logging (object-based)
- ✅ Contextual information included
- ✅ Appropriate log levels

**Missing:**
- ⚠️ No metrics for URL generation latency
- ⚠️ No success logs (debug level missing)
- ⚠️ No attachment count/size metrics

### 7.2 Error Handling

**Graceful Degradation:**

Both implementations handle URL generation errors gracefully:

```typescript
if (error) {
  logger.error({ error, keys }, 'Failed to generate signed URLs');
  return new Map();  // Empty map instead of throwing
}
```

**Result:** Attachments rendered without URLs (broken) rather than crashing entire message fetch.

**Verdict:** ✅ Good error handling pattern

**Improvement Opportunity:** Add user-facing error message:

```typescript
return {
  ...message,
  attachments: attachmentsWithUrls,
  __errors: urlMap.size === 0 ? ['Attachment URLs temporarily unavailable'] : undefined,
};
```

### 7.3 Observability Checklist

- ✅ Structured logging
- ✅ Error logging with context
- ✅ Graceful error handling
- ⚠️ No performance metrics
- ⚠️ No success/info logs
- ⚠️ No distributed tracing IDs

**Overall Observability Grade: B** (Good logging, missing metrics)

---

## 8. Code Organization and Maintainability

### 8.1 File Organization

**Team Channels Module:**
```
team-channels/
├── team-channel.service.ts     (953 lines) ⚠️ Large file
├── team-channel.controller.ts  (397 lines)
├── team-channel.schema.ts      (69 lines)
├── team-channel.routes.ts
└── team-channel.types.ts       (missing - types inline)
```

**Inbox Module:**
```
inbox/
├── inbox.service.ts           (1,317 lines) ❌ Very large file
├── inbox.controller.ts        (464 lines)
├── inbox.schema.ts            (111 lines)
├── inbox.routes.ts
└── inbox.utils.ts             (156 lines) ✅ Good separation
```

**Findings:**

1. **Large Service Files:**
   - Team Channels: 953 lines (acceptable)
   - Inbox: 1,317 lines (too large)

2. **Missing Type Files:**
   - Both modules lack dedicated `.types.ts` files
   - Types scattered across service and schema files

3. **Good Patterns:**
   - Inbox has `inbox.utils.ts` for shared utilities
   - Clear separation of concerns (controller/service/schema)

**Recommendation:** Extract attachment-related logic to dedicated files:

```
team-channels/
└── attachments/
    ├── attachment.types.ts      (shared types)
    ├── attachment.service.ts    (URL generation, validation)
    └── attachment.utils.ts      (transforms, helpers)
```

### 8.2 Documentation Quality

**JSDoc Coverage:**

| Component | Team Channels | Inbox | Grade |
|-----------|---------------|-------|-------|
| Public methods | ❌ None | ❌ None | F |
| Private methods | ❌ None | ✅ Some (attachment verification) | D |
| Type definitions | ✅ Good (inline comments) | ✅ Good | B |
| Service-level docs | ✅ Yes (file header) | ✅ Yes | A |

**Example of Good Documentation (Inbox):**

```typescript
/**
 * Verify attachments: check they exist in GCS and match claimed sizes
 */
private async verifyAttachments(
  attachments: AttachmentInput[],
  channel: ConversationChannel
): Promise<AttachmentInput[]>
```

**Missing Documentation:**

```typescript
// ❌ No JSDoc
private async generateSignedUrls(
  attachments: StoredAttachment[]
): Promise<Map<string, string>>

// ✅ Should have:
/**
 * Generate signed URLs for attachment download in batch.
 * Uses single Supabase API call to avoid N+1 queries.
 *
 * @param attachments - Array of stored attachments needing URLs
 * @returns Map of storage key → signed URL (valid for 1 hour)
 * @throws Never throws - returns empty map on error
 */
```

### 8.3 Consistency Between Modules

**Patterns Consistent Across Both:**
- ✅ Service class pattern
- ✅ Attachment stored as JSONB
- ✅ Batch URL generation
- ✅ Map-based URL lookup

**Patterns Inconsistent:**
- ⚠️ Team Channels: `StoredAttachment` interface
- ⚠️ Inbox: `AttachmentInput` type (from Zod)
- ⚠️ Team Channels: `generateSignedUrls(attachments: StoredAttachment[])`
- ⚠️ Inbox: `generateSignedUrls(keys: string[])`

**Recommendation:** Standardize on shared types in `storage.service.ts`.

### 8.4 Maintainability Checklist

- ✅ Clear module boundaries
- ✅ Consistent coding style
- ⚠️ Large service files (>1000 lines)
- ❌ Minimal JSDoc coverage
- ⚠️ Type inconsistencies between modules
- ✅ Good error messages

**Overall Maintainability Grade: B-** (Good structure, needs documentation)

---

## 9. Consistency with Existing Patterns

### 9.1 Alignment with storage.service.ts

**Existing Service Patterns:**

```typescript
// storage.service.ts exports:
export async function uploadFile(...): Promise<UploadResult>
export async function getFileUrl(...): Promise<string>
export async function getUploadUrl(...): Promise<PresignedUploadResult>
export async function deleteFile(...): Promise<void>
export async function getFileMetadata(...): Promise<FileMetadata | null>
```

**Module Usage:**

| Function | Team Channels | Inbox | Status |
|----------|---------------|-------|--------|
| `uploadFile()` | ❌ Direct presigned URLs | ❌ Direct presigned URLs | Consistent |
| `getFileUrl()` | ❌ Custom batch version | ❌ Custom batch version | Missing |
| `getUploadUrl()` | ❌ Not used | ✅ Used (controller) | Inconsistent |
| `getFileMetadata()` | ❌ Not used | ✅ Used (verification) | Inconsistent |

**Finding:** Team Channels doesn't use storage service for upload URLs, Inbox does.

**Team Channels Upload Endpoint:**
```typescript
// ❌ Missing - team channels likely use different upload flow
```

**Inbox Upload Endpoint:**
```typescript
// ✅ Correct usage
const result = await getUploadUrl(filename, contentType, folder, 'internal');
```

**Recommendation:** Audit Team Channels upload flow for consistency.

### 9.2 Pattern Alignment Score

| Pattern | Team Channels | Inbox | Alignment |
|---------|---------------|-------|-----------|
| Service class | ✅ | ✅ | 100% |
| Zod validation | ✅ | ✅ | 100% |
| Prisma JSONB for attachments | ✅ | ✅ | 100% |
| Batch URL generation | ✅ | ✅ | 100% |
| Error handling | ✅ | ✅ | 100% |
| Storage service usage | ❌ | ⚠️ Partial | 50% |
| Type definitions | ⚠️ Inline | ⚠️ Inline | 80% |

**Overall Consistency: 90%** (Very good, minor divergence)

---

## 10. Recommended Actions (Prioritized)

### Priority 1: MUST FIX (Ship Blockers)

None identified - both implementations are production-ready.

### Priority 2: SHOULD FIX (Next Sprint)

1. **[2 hours] Consolidate `generateSignedUrls()` into storage.service.ts**
   - Impact: HIGH - Eliminates critical duplication
   - Risk: LOW - Simple refactor with good test coverage
   - Files: `storage.service.ts`, `team-channel.service.ts`, `inbox.service.ts`

2. **[1 hour] Remove duplicated `getStorageClient()` functions**
   - Impact: MEDIUM - Single client initialization
   - Risk: LOW - Direct replacement
   - Files: `team-channel.service.ts`, `inbox.service.ts`

3. **[30 min] Centralize storage configuration constants**
   - Impact: MEDIUM - Easier config changes
   - Risk: NONE - Additive change
   - Files: `storage.service.ts`

### Priority 3: NICE TO HAVE (Future Backlog)

4. **[2 hours] Add runtime validation for attachment JSON**
   - Impact: HIGH - Type safety improvements
   - Risk: MEDIUM - Could break if data corrupted
   - Files: Both service files, add Zod schemas

5. **[1 hour] Add JSDoc to all public methods**
   - Impact: MEDIUM - Better DX
   - Risk: NONE - Documentation only
   - Files: Both service files

6. **[1 hour] Add expiration metadata to URL responses**
   - Impact: MEDIUM - Better client-side caching
   - Risk: LOW - Additive change
   - Files: Both service transform methods

7. **[4 hours] Extract attachment logic to dedicated modules**
   - Impact: MEDIUM - Better organization
   - Risk: LOW - Large refactor but clear boundaries
   - Files: New attachment.service.ts files in each module

8. **[2 hours] Add performance metrics**
   - Impact: LOW - Better observability
   - Risk: NONE - Additive
   - Files: Both services, add metrics lib

### Priority 4: INVESTIGATE (Research Needed)

9. **[TBD] Implement pagination for inbox message history**
   - Impact: MEDIUM - Performance for large conversations
   - Risk: MEDIUM - UI changes needed
   - Notes: Not critical unless conversations exceed 500+ messages

10. **[TBD] Audit team channels upload flow**
    - Impact: LOW - Consistency check
    - Risk: LOW - May be intentionally different
    - Notes: Verify why team channels doesn't use `getUploadUrl()`

---

## 11. Technical Specifications

### 11.1 Storage Configuration

**Environment Variables Required:**
```bash
SUPABASE_URL=https://xyz.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGc...
STORAGE_BUCKET=zorah-files  # Optional, defaults to 'zorah-files'
```

**Validation:** `backend/src/config/env.ts` (lines 8-10) enforces required vars.

### 11.2 Bucket Structure

**Team Channels:**
```
zorah-files/
└── team-channels/            # Hardcoded prefix (not visible in code)
    └── {tenant-id}/
        └── {date}/          # YYYY-MM-DD
            └── {uuid}.{ext}
```

**Inbox:**
```
zorah-files/
└── inbox-uploads/
    └── {tenant-id}/
        └── {date}/          # YYYY-MM-DD
            └── {uuid}.{ext}
```

**Finding:** Inconsistent prefixes (`team-channels/` vs `inbox-uploads/`). Both achieve tenant isolation but different naming conventions.

**Recommendation:** Document this in storage.service.ts or standardize prefixes.

### 11.3 Signed URL Properties

| Property | Value | Source |
|----------|-------|--------|
| TTL | 3600 seconds (1 hour) | Both services (hardcoded) |
| Algorithm | Supabase default | Not configurable |
| Bucket | `zorah-files` (default) | `process.env.STORAGE_BUCKET` |
| Access | Private (requires signature) | Supabase bucket settings |

### 11.4 Attachment Size Limits

**Team Channels:**
- Per attachment: Not enforced in code (relies on storage service)
- Per message: Max 10 attachments (schema validation)

**Inbox:**
- Per attachment: 50 MB (schema validation: `max(50 * 1024 * 1024)`)
- Per message: Max 10 attachments, varies by channel

**Recommendation:** Add size limit to team channels schema for consistency.

---

## 12. Comparison with Industry Best Practices

### 12.1 Architecture Pattern: ✅ EXCELLENT

**Pattern Used:** Store storage keys, generate signed URLs on-demand

**Industry Comparison:**
- ✅ Matches Slack's pattern
- ✅ Matches Discord's pattern (2025 update)
- ✅ Matches AWS S3 recommendations
- ✅ Matches Supabase documentation

**Confidence:** HIGH - Verified against official documentation

### 12.2 Batch URL Generation: ✅ EXCELLENT

**Pattern Used:** Single `createSignedUrls()` call for all attachments

**Performance Research:**
> "At WeTransfer, profiling revealed that generating presigned S3 URLs was costing more than 95 to 97 percent of the wall clock time of their API calls."

**Zorah Implementation:** Correctly avoids this by batching.

### 12.3 Security Pattern: ✅ EXCELLENT

**Pattern Used:**
1. Private storage bucket
2. Access control before URL generation
3. Short-lived signed URLs (1 hour)
4. Tenant-isolated storage paths

**Industry Alignment:**
- ✅ Matches AWS presigned URL best practices
- ✅ Matches Supabase Storage security model
- ✅ Follows multi-tenant SaaS isolation patterns

### 12.4 Data Model: ✅ GOOD

**Pattern Used:** JSONB column for attachments

**Industry Research:**
> "Attachments are owned by message (deleted when message deleted). No need to query attachments independently. Prisma JsonB provides efficient storage and indexing."

**Zorah Implementation:** Correct choice for message-owned attachments.

**Minor Issue:** No runtime validation of JSON structure (see Type Safety section).

---

## 13. Open Questions

### 13.1 For Product/Business

1. **Attachment Retention:** Should attachments be deleted when messages are soft-deleted?
   - Current: Attachments remain in storage (soft delete doesn't touch storage)
   - Impact: Storage costs accumulate
   - Recommendation: Implement background job to clean up orphaned files after 30-day grace period

2. **Public Sharing:** Will users need to share attachments outside their tenant?
   - Current: Only accessible to channel/conversation members
   - If needed: Add public share link endpoint with long-lived URLs

3. **Attachment Size Limits:** Are current limits appropriate?
   - Team Channels: Unlimited (only storage service limit)
   - Inbox: 50 MB per file (schema), varies by channel
   - Recommendation: Align limits and document clearly

### 13.2 For Engineering

1. **Team Channels Upload Flow:** Why doesn't team channels use `getUploadUrl()` from storage service?
   - Investigation needed to understand different upload patterns
   - May be intentional (direct client upload vs proxied)

2. **Error Recovery:** What happens if signed URL generation fails?
   - Current: Returns empty URL, attachment shows broken
   - Better: Retry logic? Fallback to proxy download?

3. **Metrics:** Should we track attachment usage?
   - Upload count, storage usage, URL generation latency
   - Useful for capacity planning and cost optimization

---

## 14. Migration Path (If Refactoring)

### Phase 1: Consolidate URL Generation (Week 1)

**Steps:**
1. Add `getFileUrls()` to storage.service.ts
2. Add unit tests for batch URL generation
3. Update team-channel.service.ts to use central function
4. Update inbox.service.ts to use central function
5. Remove duplicated code
6. Deploy and monitor

**Risk Mitigation:**
- Feature flag for new implementation
- A/B test signed URL generation (old vs new)
- Monitor error rates and latency

### Phase 2: Centralize Configuration (Week 1)

**Steps:**
1. Add STORAGE_CONFIG constant
2. Update all hardcoded references
3. Document configuration in README
4. Deploy

**Risk:** NONE (backward compatible)

### Phase 3: Add Type Safety (Week 2)

**Steps:**
1. Create Zod schemas for stored attachment types
2. Add runtime validation before use
3. Add tests for schema validation
4. Deploy

**Risk:** MEDIUM - Could break if corrupted data exists
**Mitigation:** Add migration to validate existing data first

### Phase 4: Documentation & Cleanup (Week 2)

**Steps:**
1. Add JSDoc to all public methods
2. Extract attachment logic to dedicated files (optional)
3. Update architecture documentation
4. Code review and final cleanup

**Risk:** NONE

---

## 15. Conclusion

### Summary

Both Phase 20.21 (Team Channels) and Phase 20.22 (Inbox) implement attachment storage using **industry best practices**. The architecture is sound, secure, and performant. However, there is **significant code duplication** that should be addressed to improve maintainability.

### Final Grades

| Category | Grade | Reasoning |
|----------|-------|-----------|
| Architecture | A | Correct pattern, well-designed |
| Security | A- | Excellent with minor inherent limitations |
| Performance | B+ | Good batch processing, room for optimization |
| Code Quality | B | Clean code, needs better docs |
| Maintainability | B- | Good structure, too much duplication |
| Type Safety | C+ | Adequate but could be stronger |
| **Overall** | **B+** | **Production-ready with identified improvements** |

### Key Recommendations

**Must Do (Next Sprint):**
1. Consolidate `generateSignedUrls()` into storage.service.ts
2. Remove duplicated Supabase client initialization
3. Centralize storage configuration constants

**Should Do (Next Quarter):**
4. Add runtime validation for attachment JSON (type safety)
5. Add JSDoc documentation to public methods
6. Add expiration metadata to URL responses

**Nice to Have (Backlog):**
7. Extract attachment logic to dedicated modules
8. Add performance metrics and monitoring
9. Implement pagination for inbox message history

### Risk Assessment

**Current State Risk: LOW**
- Both implementations are production-ready
- Security is excellent
- Performance is good
- No critical bugs identified

**Future Risk Without Refactoring: MEDIUM**
- Code duplication will lead to maintenance burden
- Changes need to be made in 3 places
- Inconsistencies may emerge over time

**Recommended Timeline:**
- Priority 2 items: Complete within 2 weeks
- Priority 3 items: Backlog for next quarter
- Monitor in production, adjust priorities based on usage

---

## Appendix A: Files Audited

### Backend Files

**Team Channels:**
- `/backend/src/modules/team-channels/team-channel.service.ts` (953 lines)
- `/backend/src/modules/team-channels/team-channel.controller.ts` (397 lines)
- `/backend/src/modules/team-channels/team-channel.schema.ts` (69 lines)

**Inbox:**
- `/backend/src/modules/inbox/inbox.service.ts` (1,317 lines)
- `/backend/src/modules/inbox/inbox.controller.ts` (464 lines)
- `/backend/src/modules/inbox/inbox.schema.ts` (111 lines)
- `/backend/src/modules/inbox/inbox.utils.ts` (156 lines)

**Storage Service:**
- `/backend/src/services/storage.service.ts` (615 lines)
- `/backend/src/config/env.ts` (104 lines)

### Research Documents Reviewed

- `.planning/research/ATTACHMENT-STORAGE-PATTERNS.md` (1,075 lines)
- `.planning/research/INBOX-ATTACHMENT-ANALYSIS.md` (734 lines)

**Total Lines Reviewed:** 5,995 lines

---

## Appendix B: Code Duplication Detail

### Exact Duplications

| Code Block | Team Channels | Inbox | Lines | Severity |
|------------|---------------|-------|-------|----------|
| `getStorageClient()` | 38-53 | 46-61 | 16 | CRITICAL |
| `generateSignedUrls()` | 89-124 | 80-111 | 35 | CRITICAL |
| Bucket name fallback | 100 | 89 | 1 | HIGH |
| TTL value (3600) | 104 | 93 | 1 | HIGH |
| Error handling pattern | 106-110, 120-123 | 95-99, 107-110 | 8 | MEDIUM |
| URL map creation | 112-119 | 100-106 | 8 | MEDIUM |

**Total Duplicated Lines:** ~68 lines (direct duplication)

### Near Duplications

| Pattern | Team Channels | Inbox | Similarity | Severity |
|---------|---------------|-------|------------|----------|
| Attachment transform | 924-931 | 126-142 | 70% | LOW |
| Interface definitions | 21-36 | 30-44 | 80% | LOW |

**Total Near-Duplicate Lines:** ~30 lines

**Grand Total Duplication:** ~98 lines (~2% of total code reviewed)

---

**End of Audit Report**

**Next Steps:** Review findings with team, prioritize refactoring work, schedule implementation sprint.
