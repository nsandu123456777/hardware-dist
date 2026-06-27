# Supabase Storage Migration Research

**Researched:** 2026-01-20
**Domain:** File Storage & Multi-Tenant SaaS
**Confidence:** HIGH

## Executive Summary

This research analyzes the complete migration from Google Cloud Storage (GCS) to Supabase Storage for the Zorah CRM backend. The current implementation uses GCS but is not configured locally, creating developer friction. Supabase Storage provides a more cost-effective, simpler alternative that integrates seamlessly with the existing Supabase infrastructure (database is already on Supabase).

**Key Findings:**
- Current codebase has 5 distinct file storage use cases across 7 modules
- GCS is configured but not working locally (requires service account credentials)
- Supabase Storage provides equivalent functionality with simpler setup
- Migration can be accomplished with minimal code changes via abstraction layer
- Multi-tenant isolation is achievable through path-based organization + RLS

**Primary Recommendation:** Migrate to Supabase Storage using a unified storage service abstraction that maintains the existing API surface while switching the underlying implementation.

---

## 1. Current State Audit

### Storage Usage Inventory

The codebase currently has **5 distinct file storage use cases**:

| Use Case | Location | Current Implementation | Frequency | Size Range |
|----------|----------|----------------------|-----------|------------|
| **User Avatars** | `auth.service.ts` | GCS presigned upload URLs | Low (per user) | < 5MB |
| **Data Exports** | `data-management.service.ts` | Server-side upload | Medium (on-demand) | 1MB - 50MB |
| **Email Attachments** | `inbox.utils.ts` | Download from email → GCS | Medium (per email) | < 50MB |
| **Quote PDFs** | `quote.service.ts` | Generated PDF → GCS | High (per quote) | < 5MB |
| **Invoice PDFs** | `invoice.service.ts` | Generated PDF → GCS | High (per invoice) | < 5MB |

### Current GCS Implementation Analysis

**File:** `/Users/joecronje/zorah_crm/backend/src/services/storage.service.ts`

**Architecture:**
- Abstraction layer using functions (not class-based)
- Lazy initialization pattern (storage client created on first use)
- Configuration check: `isStorageConfigured()`
- Environment variables: `GCP_PROJECT_ID`, `GCS_BUCKET`, `GOOGLE_APPLICATION_CREDENTIALS`

**API Surface:**
```typescript
// Core operations
uploadFile(buffer, filename, contentType, folder): Promise<UploadResult>
getFileUrl(key, expiresInSeconds): Promise<string>
deleteFile(key): Promise<void>
fileExists(key): Promise<boolean>
getFileMetadata(key): Promise<FileMetadata | null>

// Presigned URLs (for direct client upload)
getUploadUrl(filename, contentType, folder): Promise<PresignedUploadResult>

// Batch operations
deleteFiles(keys[]): Promise<number>
listFiles(folder, options): Promise<{files, nextPageToken}>
copyFile(sourceKey, destKey): Promise<void>
moveFile(sourceKey, destKey): Promise<void>
```

**Folder Organization Pattern:**
```
{folder}/{YYYY-MM-DD}/{uuid}.{ext}
```

Examples:
- Avatars: `avatars/{userId}/{date}/{uuid}.jpg`
- Exports: `exports/{tenantId}/{date}/{uuid}.csv`
- Attachments: `attachments/{conversationId}/{date}/{uuid}.pdf`

**File Type Validation:**
- Organized by category: images, documents, text, archives
- MIME type whitelist (58 allowed types)
- Server-side validation before upload

**Size Limits:**
- Default: 50MB (`MAX_FILE_SIZE=52428800`)
- Configurable via environment variable

**Signed URL Expiry:**
- Download URLs: 1 hour (configurable via `STORAGE_URL_EXPIRY`)
- Upload URLs: 15 minutes (hardcoded)

### Problems with Current GCS Setup

1. **Local Development Friction**
   - Requires service account JSON file
   - `GOOGLE_APPLICATION_CREDENTIALS` path must be set
   - Not configured by default → features fail silently or error

2. **Cost Complexity**
   - GCS pricing is usage-based (egress, operations, storage)
   - Requires GCP project setup
   - Billing must be enabled

3. **Operational Overhead**
   - Separate service to manage (GCS != Supabase)
   - Additional credentials to rotate
   - Two cloud providers instead of one

### Detailed Usage Analysis by Module

#### 1. User Avatars (`src/modules/auth/auth.service.ts`)

**Pattern:** Client-side direct upload with presigned URL

```typescript
// Lines 693-736
async getAvatarUploadUrl(userId, filename, contentType) {
  const folder = `avatars/${userId}`;
  const result = await getUploadUrl(filename, contentType, folder);
  const publicUrl = await getFileUrl(result.key);
  return { uploadUrl, key, publicUrl, expiresIn };
}

async deleteAvatar(userId) {
  // Extract key from signed URL, delete from GCS
  await deleteFile(key);
}
```

**Requirements:**
- Public read access (avatar displayed in UI)
- User-specific isolation (`avatars/{userId}/`)
- Presigned upload URLs (client uploads directly)
- Old avatar cleanup on new upload

#### 2. Data Exports (`src/modules/settings/data-management.service.ts`)

**Pattern:** Server-side generation and upload

```typescript
// Lines 148-158
const buffer = Buffer.from(content, 'utf-8');
const filename = `export-${job.entities.join('-')}-${jobId}.${job.format}`;
const folder = `exports/${job.tenantId}/${new Date().toISOString().slice(0, 10)}`;
const contentType = job.format === 'csv' ? 'text/csv' : 'application/json';

const uploadResult = await storageService.uploadFile(
  buffer, filename, contentType, folder
);
```

**Requirements:**
- Server-side upload (data generated on backend)
- Tenant isolation (`exports/{tenantId}/`)
- Signed URLs with 24-hour expiry
- Automatic cleanup after 24 hours (via `expiresAt` field in DB)

#### 3. Email Attachments (`src/modules/inbox/inbox.utils.ts`)

**Pattern:** Download from email provider → Upload to GCS

```typescript
// Lines 50-140
async function downloadAndStoreAttachment(
  attachment: EmailAttachment,
  conversationId: string
): Promise<StoredAttachment | null> {
  // Download from email provider
  const response = await axios.get(attachment.url, { responseType: 'arraybuffer' });
  const buffer = Buffer.from(response.data);

  // Upload to GCS
  const folder = `attachments/${conversationId}`;
  const result = await uploadFile(buffer, filename, contentType, folder);

  return { key: result.key, url: result.url, ... };
}
```

**Requirements:**
- Server-side upload (proxying external attachments)
- Conversation-scoped isolation
- Signed URLs for secure download
- Support for various MIME types

#### 4. Quote PDFs (`src/modules/quotes/quote.service.ts`)

**Pattern:** Generate PDF → Upload to GCS

```typescript
// Quote service generates PDF, then uploads
const pdfResult = await generateQuotePDF({ quote, tenant, template });
const uploadResult = await uploadFile(
  pdfResult.buffer,
  pdfResult.filename,
  pdfResult.contentType,
  `quotes/${tenantId}`
);
```

**Requirements:**
- Server-side PDF generation (using pdfkit)
- Tenant isolation
- Signed URLs for client download
- Regeneration on quote updates

#### 5. Invoice PDFs (`src/modules/invoices/invoice.service.ts`)

**Pattern:** Similar to quotes (generate → upload)

**Requirements:**
- Server-side PDF generation
- Tenant isolation
- Long-term storage (invoices are legal documents)
- Signed URLs for secure access

### Current Environment Variables

**From `.env.example`:**
```bash
# Google Cloud Storage Configuration (Optional)
GCS_BUCKET="zorah-uploads"
GOOGLE_APPLICATION_CREDENTIALS="/path/to/service-account.json"
MAX_FILE_SIZE=52428800
STORAGE_URL_EXPIRY=3600
GCP_PROJECT_ID=""
```

**Already Available (Supabase):**
```bash
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_ANON_KEY="your-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
```

---

## 2. Supabase Storage Architecture & Best Practices

### Core Concepts

Supabase Storage is built on top of PostgreSQL and integrates directly with Row Level Security (RLS). It provides:

1. **Files Buckets** - Traditional file storage (our use case)
2. **Analytics Buckets** - Apache Iceberg for data analysis (not needed)
3. **Vector Buckets** - AI/ML embeddings (not needed)

**Source:** [Supabase Storage Overview](https://supabase.com/docs/guides/storage)

### JavaScript SDK Patterns

**Installation:**
```bash
npm install @supabase/supabase-js
# Already installed for database
```

**Client Initialization (Server-Side):**
```typescript
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!, // Use service key for server
  {
    auth: { persistSession: false }
  }
);
```

**Core Upload Patterns:**

1. **Server-Side Upload (Direct)**
```typescript
const { data, error } = await supabase
  .storage
  .from('bucket-name')
  .upload('folder/filename.png', fileBody, {
    contentType: 'image/png',
    cacheControl: '3600',
    upsert: false
  });

// data = { path: 'folder/filename.png' }
```

2. **Signed Upload URL (Client Upload)**
```typescript
// Generate signed URL (server-side)
const { data, error } = await supabase
  .storage
  .from('bucket-name')
  .createSignedUploadUrl('folder/filename.png');

// data = { signedUrl: 'https://...', token: '...', path: '...' }
// Token expires in 2 hours (fixed)

// Client uploads to signedUrl directly
```

3. **Signed Download URL**
```typescript
const { data, error } = await supabase
  .storage
  .from('bucket-name')
  .createSignedUrl('folder/filename.png', 3600); // 1 hour

// data = { signedUrl: 'https://...' }
```

4. **Public URL (Public Buckets Only)**
```typescript
const { data } = supabase
  .storage
  .from('public-bucket')
  .getPublicUrl('folder/filename.png');

// data = { publicUrl: 'https://...' }
// No expiration, CDN-cached
```

**Source:** [JavaScript Upload API](https://supabase.com/docs/reference/javascript/storage-from-upload)

### Bucket Types: Public vs Private

**Public Buckets:**
- Files accessible via direct URL without authentication
- Better CDN cache hit rate (no user-specific policies)
- Use for: public assets, user avatars (if acceptable)
- Security: Rely on hard-to-guess paths (UUID-based)

**Private Buckets:**
- All access controlled via RLS policies
- Requires signed URLs or authenticated requests
- Use for: sensitive documents, user-uploaded content
- Security: Row-level security based on user/tenant

**Recommendation for Zorah CRM:**
- **Private bucket** for all files (invoices, exports, attachments)
- **Public bucket** optional for user avatars (simpler, better caching)

**Source:** [Storage Buckets Fundamentals](https://supabase.com/docs/guides/storage/buckets/fundamentals)

### Row Level Security (RLS) for Storage

Supabase Storage uses RLS policies on the `storage.objects` table to control access.

**Default Behavior:**
> "By default Storage does not allow any uploads to buckets without RLS policies."

**Required Permissions:**
- `INSERT` - Required for uploads
- `SELECT` - Required for downloads and upsert operations
- `UPDATE` - Required for upsert (overwrite existing files)
- `DELETE` - Required for file deletion

**Multi-Tenant Isolation Pattern:**

```sql
-- Allow users to upload files to their tenant's folder
CREATE POLICY "Tenant users can upload to tenant folder"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'zorah-files' AND
  (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
);

-- Allow users to read files from their tenant's folder
CREATE POLICY "Tenant users can read tenant files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'zorah-files' AND
  (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
);
```

**Server-Side Bypass (Service Key):**
> "Service keys bypass all RLS policies entirely, providing unrestricted Storage API access. Use these only for trusted server-side operations."

For Zorah CRM: **Use service key on backend** (all uploads are server-side), RLS is a safety net.

**Source:** [Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control)

### File Size Limits & Quotas

**Global Limits (Configurable per Project):**
- Free tier: 50 MB max file size, 1 GB total storage
- Pro tier: 500 GB max file size (configurable), 100 GB total storage
- Standard uploads: Max 5 GB per file
- Resumable uploads (TUS): 6 MB+ recommended for better reliability

**Recommendation:**
- Set global limit to 50 MB (matches current GCS config)
- Use standard uploads (our files are < 50 MB)
- Future: Consider TUS for large data exports if needed

**Source:** [File Limits](https://supabase.com/docs/guides/storage/uploads/file-limits)

### CDN & Caching Strategy

**Smart CDN (Automatic Cache Invalidation):**
> "When Smart CDN is enabled, the asset is cached on the CDN for as long as possible. When a file is updated or deleted, the CDN cache is automatically invalidated."

- Cache invalidation propagates globally within 60 seconds
- Works with signed URLs
- Better cache hit rate for public buckets vs private buckets

**Avatar Caching Best Practice:**
> "For instance, you can use a URL like `/storage/v1/object/sign/profile-pictures/cat.jpg?version=1` with a long browser cache (e.g., 1 year). To update the picture, increment the version query parameter."

**Recommendation:**
- Enable Smart CDN on all buckets
- For avatars: Store `avatar_updated_at` timestamp in users table
- Append `?v={timestamp}` to avatar URLs for cache busting
- Set long cache-control on upload: `cacheControl: '31536000'` (1 year)

**Source:** [Storage CDN](https://supabase.com/docs/guides/storage/cdn/fundamentals)

---

## 3. Recommended Bucket Architecture

### Bucket Strategy

**Option A: Single Private Bucket (Recommended)**
- Bucket name: `zorah-files`
- Type: Private (RLS-controlled)
- Organization: Path-based tenant isolation

**Advantages:**
- Simpler RLS policies (one bucket to secure)
- Easier backup/restore (single bucket)
- Better for compliance (all files subject to same security)

**Option B: Multiple Buckets by Use Case**
- `zorah-avatars` (public)
- `zorah-documents` (private, for PDFs)
- `zorah-exports` (private, with lifecycle policy)
- `zorah-attachments` (private)

**Advantages:**
- Fine-grained access control per bucket
- Different CDN strategies per use case
- Easier to implement lifecycle policies (e.g., auto-delete exports after 7 days)

**Decision:** **Option A (Single Private Bucket)** for simplicity and security.

### Path Organization (Tenant Isolation)

**Structure:**
```
{tenant_id}/{category}/{subcategory}/{date}/{uuid}.{ext}
```

**Examples:**
```
# Avatars
d5e3f8a1-4b2c-4d3e-8f1a-2b3c4d5e6f7a/avatars/users/2026-01-20/550e8400-e29b-41d4-a716-446655440000.jpg

# Data Exports
d5e3f8a1-4b2c-4d3e-8f1a-2b3c4d5e6f7a/exports/contacts/2026-01-20/660e8400-e29b-41d4-a716-446655440001.csv

# Email Attachments
d5e3f8a1-4b2c-4d3e-8f1a-2b3c4d5e6f7a/attachments/inbox/2026-01-20/770e8400-e29b-41d4-a716-446655440002.pdf

# Quote PDFs
d5e3f8a1-4b2c-4d3e-8f1a-2b3c4d5e6f7a/documents/quotes/2026-01-20/880e8400-e29b-41d4-a716-446655440003.pdf

# Invoice PDFs
d5e3f8a1-4b2c-4d3e-8f1a-2b3c4d5e6f7a/documents/invoices/2026-01-20/990e8400-e29b-41d4-a716-446655440004.pdf
```

**Rationale:**
- **Tenant ID first** → Easy to implement RLS (check first path segment)
- **Category/subcategory** → Logical organization, easier to browse
- **Date** → Chronological organization, easier cleanup
- **UUID** → Prevents naming conflicts, hard to guess

### RLS Policies for Production

**Policy 1: Backend Service Full Access (Service Key)**
```sql
-- No policy needed - service key bypasses RLS
-- Backend uses SUPABASE_SERVICE_ROLE_KEY
```

**Policy 2: Authenticated Users Read Their Tenant's Files**
```sql
CREATE POLICY "Users can read own tenant files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'zorah-files' AND
  (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
);
```

**Policy 3: Public Avatar Access (Optional - if using public bucket)**
```sql
-- For public bucket only
CREATE POLICY "Anyone can view avatars"
ON storage.objects
FOR SELECT
TO public
USING (bucket_id = 'zorah-avatars');
```

**Note:** Since Zorah backend uses service keys for all uploads, RLS policies are primarily **defense in depth** - they prevent accidental cross-tenant access if a client somehow gets a file path.

---

## 4. Security Model

### Signed URL Expiration Strategy

**Current GCS:**
- Download URLs: 1 hour (configurable)
- Upload URLs: 15 minutes (hardcoded)

**Supabase Storage:**
- Download URLs: Configurable (1 second to many years)
- Upload URLs: **Fixed 2 hours** (not configurable)

**Recommended Expiration Times:**

| Use Case | Direction | Expiration | Rationale |
|----------|-----------|------------|-----------|
| Avatar upload | Upload | 2 hours (fixed) | User profile page session |
| Avatar display | Download | 1 year + cache bust | Long-lived, cached by CDN |
| Data export | Download | 24 hours | Time to download export file |
| Email attachment | Download | 7 days | Reasonable access window |
| Quote PDF | Download | 30 days | Quote validity period |
| Invoice PDF | Download | 1 year | Long-term access needed |

**Implementation:**
```typescript
async function getSignedDownloadUrl(
  path: string,
  expiresInSeconds: number = 3600
): Promise<string> {
  const { data, error } = await supabase
    .storage
    .from('zorah-files')
    .createSignedUrl(path, expiresInSeconds);

  if (error) throw error;
  return data.signedUrl;
}
```

### Public vs Authenticated Access

**Decision Matrix:**

| File Type | Access Level | Reasoning |
|-----------|--------------|-----------|
| User avatars | Public OR Signed | Public = better caching; Signed = better security |
| Data exports | Signed | Sensitive business data |
| Email attachments | Signed | May contain PII |
| Quote PDFs | Signed | Business documents |
| Invoice PDFs | Signed | Legal/financial documents |

**Recommendation:** Start with all signed URLs (private bucket), evaluate public avatars later for performance.

### Tenant Isolation in Paths

**Path-Based Isolation:**
```typescript
function generateFilePath(
  tenantId: string,
  category: string,
  filename: string
): string {
  const ext = path.extname(filename).toLowerCase();
  const uuid = randomUUID();
  const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

  return `${tenantId}/${category}/${date}/${uuid}${ext}`;
}

// Usage
const avatarPath = generateFilePath(
  'tenant-123',
  'avatars/users',
  'profile.jpg'
);
// → tenant-123/avatars/users/2026-01-20/550e8400-....jpg
```

**RLS Enforcement:**
```sql
-- Ensure tenant_id in JWT matches path prefix
CREATE POLICY "Enforce tenant isolation"
ON storage.objects
FOR ALL
TO authenticated
USING (
  bucket_id = 'zorah-files' AND
  (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
);
```

**Note:** Backend bypasses RLS with service key, but policy prevents accidental client access.

### File Type Validation

**Current GCS Validation:**
- 58 allowed MIME types across 4 categories
- Server-side validation before upload
- Whitelist approach (deny by default)

**Supabase Bucket Configuration:**
```typescript
// Set allowed MIME types at bucket level
await supabase
  .storage
  .updateBucket('zorah-files', {
    allowedMimeTypes: [
      // Images
      'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
      // Documents
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      // ... (full list from storage.service.ts)
    ],
    fileSizeLimit: 52428800 // 50 MB
  });
```

**Recommendation:** Keep server-side validation in addition to bucket config (defense in depth).

### Size Limits & Rate Limiting

**Bucket-Level Limits:**
```typescript
await supabase
  .storage
  .updateBucket('zorah-files', {
    fileSizeLimit: 52428800, // 50 MB (matches current GCS)
    public: false
  });
```

**Application-Level Rate Limiting:**
- Maintain existing export rate limit (5 per hour per user)
- Add upload rate limit for avatars (e.g., 10 per day per user)
- Monitor storage quota usage per tenant

---

## 5. Implementation Strategy

### Unified Storage Service Abstraction

**Goal:** Maintain existing API surface, swap GCS implementation for Supabase.

**File:** `/Users/joecronje/zorah_crm/backend/src/services/storage.service.ts`

**Strategy:**

1. **Keep existing function signatures** (minimize breaking changes)
2. **Replace GCS client with Supabase client**
3. **Add feature flag for gradual rollout** (optional)

**Implementation Plan:**

```typescript
// NEW: storage.service.ts (Supabase-based)

import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import path from 'path';

// Configuration
const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const BUCKET_NAME = process.env.STORAGE_BUCKET || 'zorah-files';
const URL_EXPIRY_SECONDS = parseInt(process.env.STORAGE_URL_EXPIRY || '3600', 10);
const UPLOAD_URL_EXPIRY_SECONDS = 7200; // Supabase fixed: 2 hours
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '52428800', 10);

// Initialize Supabase client (lazy)
let supabase: ReturnType<typeof createClient> | null = null;

function getSupabase() {
  if (!supabase) {
    supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
      auth: { persistSession: false }
    });
  }
  return supabase;
}

export function isStorageConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_SERVICE_KEY);
}

// Keep existing ALLOWED_FILE_TYPES, getAllowedContentTypes(), etc.
// ... (unchanged)

// REPLACE: uploadFile implementation
export async function uploadFile(
  buffer: Buffer,
  filename: string,
  contentType: string,
  folder: string = 'uploads'
): Promise<UploadResult> {
  if (!isAllowedContentType(contentType)) {
    throw new Error(`File type not allowed: ${contentType}`);
  }

  if (buffer.length > MAX_FILE_SIZE) {
    throw new Error(`File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB`);
  }

  const key = generateFileKey(filename, folder);
  const client = getSupabase();

  const { data, error } = await client
    .storage
    .from(BUCKET_NAME)
    .upload(key, buffer, {
      contentType,
      cacheControl: '3600',
      upsert: false
    });

  if (error) throw new Error(`Upload failed: ${error.message}`);

  // Generate signed URL for response
  const url = await getFileUrl(key);

  return {
    key,
    url,
    filename,
    size: buffer.length,
    contentType
  };
}

// REPLACE: getFileUrl implementation
export async function getFileUrl(
  key: string,
  expiresInSeconds: number = URL_EXPIRY_SECONDS
): Promise<string> {
  const client = getSupabase();

  const { data, error } = await client
    .storage
    .from(BUCKET_NAME)
    .createSignedUrl(key, expiresInSeconds);

  if (error) throw new Error(`Get URL failed: ${error.message}`);
  return data.signedUrl;
}

// REPLACE: getUploadUrl implementation
export async function getUploadUrl(
  filename: string,
  contentType: string,
  folder: string = 'uploads'
): Promise<PresignedUploadResult> {
  if (!isAllowedContentType(contentType)) {
    throw new Error(`File type not allowed: ${contentType}`);
  }

  const key = generateFileKey(filename, folder);
  const client = getSupabase();

  const { data, error } = await client
    .storage
    .from(BUCKET_NAME)
    .createSignedUploadUrl(key);

  if (error) throw new Error(`Create upload URL failed: ${error.message}`);

  const expiresAt = new Date(Date.now() + UPLOAD_URL_EXPIRY_SECONDS * 1000);

  return {
    uploadUrl: data.signedUrl,
    key,
    expiresIn: UPLOAD_URL_EXPIRY_SECONDS,
    expiresAt
  };
}

// REPLACE: deleteFile implementation
export async function deleteFile(key: string): Promise<void> {
  const client = getSupabase();

  const { error } = await client
    .storage
    .from(BUCKET_NAME)
    .remove([key]);

  if (error) throw new Error(`Delete failed: ${error.message}`);
}

// REPLACE: fileExists implementation
export async function fileExists(key: string): Promise<boolean> {
  const client = getSupabase();

  const { data, error } = await client
    .storage
    .from(BUCKET_NAME)
    .list(path.dirname(key), {
      search: path.basename(key)
    });

  if (error) return false;
  return data.length > 0;
}

// REPLACE: getFileMetadata implementation
export async function getFileMetadata(key: string): Promise<FileMetadata | null> {
  const client = getSupabase();

  // Supabase doesn't have direct metadata API, use list with search
  const { data, error } = await client
    .storage
    .from(BUCKET_NAME)
    .list(path.dirname(key), {
      search: path.basename(key)
    });

  if (error || data.length === 0) return null;

  const file = data[0];
  return {
    key,
    filename: file.name,
    contentType: file.metadata?.mimetype || 'application/octet-stream',
    size: file.metadata?.size || 0,
    created: new Date(file.created_at),
    updated: new Date(file.updated_at)
  };
}

// REPLACE: deleteFiles (batch delete)
export async function deleteFiles(keys: string[]): Promise<number> {
  const client = getSupabase();

  const { data, error } = await client
    .storage
    .from(BUCKET_NAME)
    .remove(keys);

  if (error) return 0;
  return data.length;
}

// REPLACE: listFiles implementation
export async function listFiles(
  folder: string,
  options: { limit?: number; pageToken?: string } = {}
): Promise<{ files: string[]; nextPageToken?: string }> {
  const client = getSupabase();

  const { data, error } = await client
    .storage
    .from(BUCKET_NAME)
    .list(folder, {
      limit: options.limit || 100,
      offset: options.pageToken ? parseInt(options.pageToken) : 0
    });

  if (error) throw new Error(`List failed: ${error.message}`);

  const files = data.map(file => `${folder}/${file.name}`);
  const nextPageToken = data.length === (options.limit || 100)
    ? String((options.pageToken ? parseInt(options.pageToken) : 0) + data.length)
    : undefined;

  return { files, nextPageToken };
}

// REPLACE: copyFile implementation
export async function copyFile(sourceKey: string, destinationKey: string): Promise<void> {
  const client = getSupabase();

  const { error } = await client
    .storage
    .from(BUCKET_NAME)
    .copy(sourceKey, destinationKey);

  if (error) throw new Error(`Copy failed: ${error.message}`);
}

// REPLACE: moveFile implementation
export async function moveFile(sourceKey: string, destinationKey: string): Promise<void> {
  const client = getSupabase();

  const { error } = await client
    .storage
    .from(BUCKET_NAME)
    .move(sourceKey, destinationKey);

  if (error) throw new Error(`Move failed: ${error.message}`);
}
```

### Backward Compatibility

**Existing Code Changes:** **ZERO** (if abstraction layer is maintained)

All consumer modules continue to use:
```typescript
import * as storageService from '../../services/storage.service.js';

const result = await storageService.uploadFile(...);
const url = await storageService.getFileUrl(...);
```

No changes needed in:
- `auth.service.ts`
- `data-management.service.ts`
- `inbox.utils.ts`
- `quote.service.ts`
- `invoice.service.ts`

### Environment Variable Updates

**Remove (GCS-specific):**
```bash
GCP_PROJECT_ID=""
GCS_BUCKET="zorah-uploads"
GOOGLE_APPLICATION_CREDENTIALS=""
```

**Add (Supabase-specific):**
```bash
# Supabase Storage Configuration
STORAGE_BUCKET="zorah-files"  # Bucket name in Supabase
# Note: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY already configured
```

**Keep (Common):**
```bash
MAX_FILE_SIZE=52428800
STORAGE_URL_EXPIRY=3600
```

### Bucket Creation & Configuration

**Step 1: Create Bucket (Dashboard or SQL)**

Via Supabase Dashboard:
1. Go to Storage → Buckets
2. Click "New Bucket"
3. Name: `zorah-files`
4. Public: `false`
5. File size limit: `50 MB`
6. Allowed MIME types: (paste allowed types list)

Via SQL:
```sql
-- Create private bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('zorah-files', 'zorah-files', false);

-- Update bucket settings
UPDATE storage.buckets
SET
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY[
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain', 'text/csv', 'application/json',
    'application/zip'
  ]
WHERE id = 'zorah-files';
```

**Step 2: Create RLS Policies**

```sql
-- Policy 1: Allow authenticated users to read files from their tenant
CREATE POLICY "Users can read own tenant files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'zorah-files' AND
  (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
);

-- Policy 2: Allow authenticated users to upload to their tenant folder
CREATE POLICY "Users can upload to own tenant"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'zorah-files' AND
  (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
);

-- Policy 3: Allow users to delete their tenant's files
CREATE POLICY "Users can delete own tenant files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'zorah-files' AND
  (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
);

-- Policy 4: Allow update for upsert operations
CREATE POLICY "Users can update own tenant files"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'zorah-files' AND
  (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
)
WITH CHECK (
  bucket_id = 'zorah-files' AND
  (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
);
```

**Note:** Backend using service key bypasses these policies, but they provide defense in depth.

**Step 3: Enable Smart CDN (Optional but Recommended)**

Via Dashboard:
1. Go to Storage → Settings
2. Enable "Smart CDN"

This enables automatic cache invalidation when files are updated/deleted.

---

## 6. Migration Checklist

### Pre-Migration Preparation

- [ ] **Verify Supabase credentials in `.env`**
  - `SUPABASE_URL` is set
  - `SUPABASE_SERVICE_ROLE_KEY` is set

- [ ] **Create Supabase Storage bucket**
  - Name: `zorah-files`
  - Type: Private
  - Size limit: 50 MB
  - Allowed MIME types: (copy from current `ALLOWED_FILE_TYPES`)

- [ ] **Set up RLS policies**
  - Run SQL script for tenant isolation policies
  - Test with authenticated user token

- [ ] **Update environment variables**
  - Remove: `GCP_PROJECT_ID`, `GCS_BUCKET`, `GOOGLE_APPLICATION_CREDENTIALS`
  - Add: `STORAGE_BUCKET=zorah-files`
  - Keep: `MAX_FILE_SIZE`, `STORAGE_URL_EXPIRY`

### Code Migration Steps

- [ ] **Install/verify @supabase/supabase-js**
  - Should already be installed for database
  - Check version: `npm list @supabase/supabase-js`

- [ ] **Replace storage.service.ts implementation**
  - Back up current GCS implementation: `storage.service.gcs.ts.bak`
  - Implement Supabase version (see Implementation Strategy)
  - Maintain existing function signatures

- [ ] **Update imports (if needed)**
  - Check if any modules import from `@google-cloud/storage`
  - Should only be in `storage.service.ts`

- [ ] **Remove GCS dependency**
  - `npm uninstall @google-cloud/storage`

### Testing Checklist

- [ ] **Unit tests for storage service**
  - Test `uploadFile()`
  - Test `getFileUrl()`
  - Test `getUploadUrl()`
  - Test `deleteFile()`
  - Test error handling

- [ ] **Integration tests by use case**
  - [ ] Avatar upload flow
    - Generate presigned upload URL
    - Simulate client upload
    - Verify signed download URL
  - [ ] Data export flow
    - Generate CSV export
    - Upload to storage
    - Verify 24-hour expiry URL
  - [ ] Email attachment flow
    - Download external attachment
    - Upload to storage
    - Verify signed URL
  - [ ] Quote PDF flow
    - Generate PDF
    - Upload to storage
    - Verify signed URL
  - [ ] Invoice PDF flow
    - Generate PDF
    - Upload to storage
    - Verify signed URL

- [ ] **Multi-tenant isolation test**
  - Upload files for Tenant A
  - Upload files for Tenant B
  - Verify Tenant A cannot access Tenant B files via signed URL
  - Verify path isolation: `/tenant-a/...` vs `/tenant-b/...`

- [ ] **File type validation**
  - Attempt upload of disallowed MIME type (should fail)
  - Upload each allowed category (images, docs, text, archives)

- [ ] **Size limit validation**
  - Upload file < 50 MB (should succeed)
  - Upload file > 50 MB (should fail)

### Deployment Steps

- [ ] **Development environment**
  - Update `.env` with Supabase config
  - Create test bucket: `zorah-files-dev`
  - Deploy code changes
  - Run integration tests

- [ ] **Staging environment**
  - Create production bucket: `zorah-files`
  - Set up RLS policies
  - Deploy code
  - Run smoke tests

- [ ] **Production deployment**
  - Schedule maintenance window (if needed)
  - Deploy storage service changes
  - Monitor error logs
  - Verify file uploads/downloads working

- [ ] **Post-deployment verification**
  - Test avatar upload in production
  - Test data export in production
  - Monitor Supabase Storage dashboard for errors
  - Check CDN cache hit rate

### Rollback Plan

If migration fails:

1. **Revert code changes**
   - Restore `storage.service.gcs.ts.bak` → `storage.service.ts`
   - Reinstall `@google-cloud/storage`
   - Redeploy

2. **Restore GCS environment variables**
   - Re-add `GCP_PROJECT_ID`, `GCS_BUCKET`, `GOOGLE_APPLICATION_CREDENTIALS`

3. **No data migration needed** (this is a new system, no existing files to migrate)

### Data Migration (If Existing GCS Files)

**If there are already files in GCS that need migration:**

- [ ] **Inventory existing GCS files**
  - List all files in `zorah-uploads` bucket
  - Categorize by use case (avatars, exports, etc.)

- [ ] **Migrate files to Supabase**
  - Download from GCS
  - Upload to Supabase with same path structure
  - Verify file integrity (size, content-type)

- [ ] **Update database references**
  - If file URLs are stored in database, update to Supabase URLs
  - Search for GCS URL pattern: `storage.googleapis.com`
  - Replace with Supabase pattern: `supabase.co/storage/v1/object/sign`

- [ ] **Cleanup old GCS files**
  - After verifying Supabase migration, delete from GCS
  - Cancel GCS bucket/project

**Note:** Based on codebase review, it appears GCS is not currently working locally, so there may be **zero production files** to migrate. Verify before proceeding.

---

## 7. Production Scaling Considerations

### Storage Quotas Per Tenant

**Problem:** Prevent single tenant from consuming all storage quota.

**Solution Options:**

1. **Database-tracked quotas**
   - Add `storage_used_bytes` column to `tenants` table
   - Increment on upload, decrement on delete
   - Check before upload: `if (tenant.storage_used_bytes + fileSize > TENANT_QUOTA) throw error`

2. **Supabase Storage analytics** (query total size per tenant path)
   - List all files in `{tenant_id}/*`
   - Sum file sizes
   - Cache result for performance

**Recommendation:** Option 1 (database-tracked) for real-time enforcement.

### Cleanup & Lifecycle Management

**Use Cases for Auto-Cleanup:**

1. **Data Exports** - Delete after 24 hours
2. **Temporary Files** - Delete after N days
3. **Orphaned Files** - Files with no database reference

**Implementation:**

```typescript
// Cron job or Cloud Task (run daily)
async function cleanupExpiredFiles(): Promise<void> {
  // 1. Find expired exports
  const expiredExports = await prisma.exportJob.findMany({
    where: {
      expiresAt: { lt: new Date() },
      fileKey: { not: null }
    }
  });

  // 2. Delete files from storage
  const keys = expiredExports.map(job => job.fileKey!).filter(Boolean);
  await deleteFiles(keys);

  // 3. Clear fileKey in database
  await prisma.exportJob.updateMany({
    where: { id: { in: expiredExports.map(e => e.id) } },
    data: { fileKey: null, fileUrl: null }
  });
}
```

**Supabase Storage Lifecycle Policies:**
- Not natively supported (unlike GCS Object Lifecycle Management)
- Must implement application-level cleanup

### CDN Optimization

**Avatar Caching Strategy:**

1. **Long cache-control on upload:**
```typescript
await supabase.storage.from('zorah-files').upload(path, buffer, {
  cacheControl: '31536000' // 1 year
});
```

2. **Cache-busting via query parameter:**
```typescript
// In users table
avatar_url: "https://.../avatar.jpg?v=1674123456789"
avatar_updated_at: 2026-01-20T12:34:56Z

// When user updates avatar
await prisma.user.update({
  where: { id },
  data: {
    avatar_url: `${baseUrl}?v=${Date.now()}`,
    avatar_updated_at: new Date()
  }
});
```

3. **Smart CDN enabled:** Automatic cache invalidation on file update (60s propagation)

### Rate Limiting Uploads

**Prevent abuse:**

```typescript
// In auth.service.ts (avatar uploads)
async function checkAvatarUploadRateLimit(userId: string): Promise<void> {
  const oneHourAgo = new Date(Date.now() - 3600000);

  const recentUploads = await prisma.auditLog.count({
    where: {
      userId,
      action: 'avatar_upload',
      createdAt: { gte: oneHourAgo }
    }
  });

  if (recentUploads >= 10) {
    throw new Error('Avatar upload rate limit exceeded. Try again later.');
  }
}
```

### Monitoring & Alerts

**Metrics to Track:**

1. **Storage usage** (total, per tenant)
   - Alert if approaching plan limit (80% of 100 GB)

2. **Upload success rate**
   - Alert if < 95% success rate

3. **Average file size**
   - Alert if suddenly increases (potential abuse)

4. **CDN cache hit rate**
   - Target > 80% for avatars

**Implementation:**

- Use Supabase Dashboard → Storage → Reports
- Export metrics to monitoring system (Sentry, Datadog, etc.)
- Set up alerts for quota thresholds

---

## 8. Security Considerations Summary

### Defense in Depth Layers

1. **Network Layer**
   - HTTPS only (enforced by Supabase)
   - CDN with DDoS protection

2. **Authentication Layer**
   - Service key for backend (full access)
   - User JWT for client (limited by RLS)

3. **Authorization Layer (RLS)**
   - Tenant isolation via path prefix
   - User-owned file policies
   - Defense against accidental cross-tenant access

4. **Application Layer**
   - MIME type validation (whitelist)
   - File size limits (50 MB)
   - Rate limiting (uploads per hour)

5. **Data Layer**
   - Encrypted at rest (Supabase default)
   - Encrypted in transit (HTTPS)
   - Signed URLs with expiration

### Threat Model

| Threat | Mitigation | Confidence |
|--------|------------|------------|
| **Cross-tenant data access** | Path-based isolation + RLS | HIGH |
| **Malicious file upload** | MIME type whitelist + size limit | MEDIUM |
| **URL sharing/leaking** | Signed URLs with short expiry | MEDIUM |
| **Quota exhaustion (DoS)** | Per-tenant quotas + rate limiting | MEDIUM |
| **Storage cost overrun** | Usage monitoring + alerts | MEDIUM |

### Compliance Considerations

**GDPR (Data Protection):**
- File deletion on user request: `deleteFile(key)`
- Data export includes file URLs: Already in `getContactDataForGdpr()`
- Right to be forgotten: Delete all files in `{tenant_id}/avatars/{user_id}/`

**Data Retention:**
- Implement cleanup for exports (24 hours)
- Keep invoices long-term (legal requirement)
- Document retention policy per file type

---

## 9. Cost Analysis

### Supabase Storage Pricing (2026)

**Free Tier:**
- 1 GB storage
- 2 GB egress per month
- 50 MB max file size

**Pro Plan ($25/month):**
- 100 GB storage included
- 200 GB egress included
- 500 GB max file size (configurable)
- Overage: $0.021/GB/month storage, egress pricing varies

**Source:** [Supabase Pricing](https://supabase.com/pricing)

### Estimated Usage for Zorah CRM

**Assumptions:**
- 100 active tenants
- Average 10 users per tenant
- 50 avatars (5 MB each) = 250 MB
- 100 quotes/month (2 MB each) = 200 MB/month
- 50 invoices/month (2 MB each) = 100 MB/month
- 20 exports/month (10 MB each) = 200 MB/month (deleted after 24h)

**Total Storage:**
- Avatars: 250 MB (persistent)
- Documents: ~500 MB/month (accumulated)
- Exports: ~10 MB (transient, deleted daily)
- **Estimated: 1-2 GB/month growth**

**Total Egress:**
- Quote PDF downloads: 200 MB * 3 views = 600 MB
- Invoice PDF downloads: 100 MB * 5 views = 500 MB
- Avatar views: 250 MB * 50 views = 12.5 GB (but cached by CDN)
- **Estimated: 1-2 GB/month uncached** (most served from CDN cache)

**Cost Estimate:**
- Pro Plan: $25/month (includes 100 GB storage, 200 GB egress)
- **Well within free tier for first 12 months**

### GCS vs Supabase Cost Comparison

**GCS Pricing:**
- Storage: $0.020/GB/month
- Egress: $0.12/GB (to internet)
- Operations: $0.004/10k writes, $0.004/10k reads

**100 GB storage example:**
- GCS: $2/month storage + egress + operations = ~$5-10/month
- Supabase Pro: Included in $25/month (with database, auth, etc.)

**Winner:** Supabase (especially when bundled with existing database)

---

## 10. Open Questions & Risks

### Open Questions

1. **Are there existing GCS files in production?**
   - **Answer needed:** Check GCS bucket for existing files
   - **Impact:** If files exist, need migration plan
   - **Mitigation:** Script to migrate files to Supabase

2. **Should avatars be in a public bucket?**
   - **Tradeoff:** Better caching vs. harder to revoke access
   - **Recommendation:** Start with private, evaluate public later
   - **Decision needed:** Product/security review

3. **What's the actual file upload volume in production?**
   - **Uncertainty:** No production metrics yet
   - **Impact:** Storage quota planning
   - **Mitigation:** Monitor first 30 days, adjust quotas

### Known Limitations

1. **Supabase upload URLs expire in 2 hours (fixed)**
   - Current GCS: 15 minutes
   - **Impact:** Longer window for URL abuse
   - **Mitigation:** Accept 2-hour window (industry standard)

2. **No native lifecycle management in Supabase Storage**
   - GCS has automatic deletion policies
   - **Impact:** Must implement app-level cleanup
   - **Mitigation:** Cron job for expired file cleanup

3. **Supabase Storage doesn't have direct metadata API**
   - GCS: `file.getMetadata()`
   - Supabase: Must use `list()` with search
   - **Impact:** Slower metadata lookups
   - **Mitigation:** Cache metadata in database if needed

### Risks & Mitigation

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| **Migration breaks existing features** | Medium | High | Comprehensive testing, gradual rollout |
| **Supabase storage outage** | Low | High | Monitor uptime, have rollback plan |
| **Cost overrun from abuse** | Medium | Medium | Per-tenant quotas, rate limiting |
| **Performance degradation** | Low | Medium | CDN caching, monitoring |
| **Cross-tenant data leak** | Low | Critical | RLS policies, audit logs |

---

## 11. Recommended Next Steps

### Immediate Actions (Week 1)

1. **Create Supabase Storage bucket in development**
   - Name: `zorah-files-dev`
   - Configure RLS policies
   - Test manual upload/download via Supabase Dashboard

2. **Implement new storage.service.ts**
   - Copy existing to `storage.service.gcs.ts.bak`
   - Implement Supabase version
   - Maintain API compatibility

3. **Write unit tests for storage service**
   - Test all functions against Supabase
   - Mock Supabase client for fast tests

### Short-term (Week 2-3)

4. **Integration testing in development**
   - Test avatar upload flow end-to-end
   - Test data export flow
   - Test quote/invoice PDF generation

5. **Update documentation**
   - Update `.env.example`
   - Update README with Supabase setup
   - Document bucket creation process

6. **Deploy to staging**
   - Create staging bucket
   - Run smoke tests
   - Verify CDN caching

### Production Rollout (Week 4)

7. **Production deployment**
   - Create production bucket
   - Deploy code changes
   - Monitor for errors

8. **Post-deployment monitoring**
   - Track storage usage
   - Monitor CDN hit rate
   - Check for errors in logs

9. **Cleanup**
   - Remove GCS dependencies
   - Archive GCS documentation
   - Update team knowledge base

---

## 12. Sources & References

### Primary Sources (HIGH Confidence)

- [Supabase Storage Overview](https://supabase.com/docs/guides/storage) - Official documentation
- [JavaScript Upload API](https://supabase.com/docs/reference/javascript/storage-from-upload) - API reference
- [Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control) - RLS policies
- [Storage Buckets Fundamentals](https://supabase.com/docs/guides/storage/buckets/fundamentals) - Bucket configuration
- [File Limits](https://supabase.com/docs/guides/storage/uploads/file-limits) - Size limits and quotas
- [Storage CDN](https://supabase.com/docs/guides/storage/cdn/fundamentals) - CDN caching strategy
- [Supabase Pricing](https://supabase.com/pricing) - Current pricing (2026)

### Secondary Sources (MEDIUM Confidence)

- [Supabase Multi-Tenancy](https://roughlywritten.substack.com/p/supabase-multi-tenancy-simple-and) - Multi-tenant patterns
- [Multi-Tenant RLS Guide](https://www.antstack.com/blog/multi-tenant-applications-with-rls-on-supabase-postgress/) - RLS best practices
- [Storage Best Practices](https://www.leanware.co/insights/supabase-best-practices) - Production patterns
- [Smart CDN Discussion](https://github.com/orgs/supabase/discussions/5737) - Cache busting strategies
- [Signed URL Security](https://github.com/orgs/supabase/discussions/6458) - Public vs signed URL tradeoffs

### Community Resources (LOW Confidence - Verify Before Use)

- [GCS to Supabase Migration Script](https://gist.github.com/danalloway/86f79efd5ca336ff7364554ac3104014) - Migration automation
- [Node.js Upload Examples](https://dev.to/antoine_m/upload-media-to-supabase-from-remote-url-with-nodejs-5h45) - Server-side upload patterns
- [Express + Multer Integration](https://medium.com/@ctrlaltmonique/uploading-images-to-supabase-with-express-js-multer-and-vue-99c3ddf565b2) - File upload patterns

---

## Metadata

**Research Scope:** Complete
**Confidence Breakdown:**
- Current state audit: HIGH (codebase analyzed directly)
- Supabase Storage patterns: HIGH (official documentation)
- Multi-tenant architecture: MEDIUM (community patterns + official RLS docs)
- Production scaling: MEDIUM (extrapolated from documentation)
- Cost analysis: MEDIUM (based on public pricing, actual usage unknown)

**Research Date:** 2026-01-20
**Valid Until:** 2026-04-20 (90 days - Supabase is actively developed)

**Gaps Identified:**
1. Actual production file volume unknown (no metrics available)
2. Existing GCS files (if any) not inventoried
3. User preference for avatar public vs private not determined

**Follow-up Research Needed:**
- After 30 days in production: Review actual storage usage patterns
- Before production: Inventory existing GCS files (if any)
- Before scaling to 1000+ tenants: Load testing storage operations
