# Storage Migration Gaps - Supabase Storage Audit

**Researched:** 2026-01-20
**Migration Phase:** Phase 20.16 (Completed)
**Domain:** File Storage (Avatars, Attachments, PDFs, Exports)
**Confidence:** HIGH

## Summary

The Supabase Storage migration (Phase 20.16) successfully replaced Google Cloud Storage (GCS) infrastructure, but introduced **2 critical bugs** and left **4 categories of technical debt**:

1. **CRITICAL BUG:** Avatar upload returns 400 error (calling `getFileUrl()` before file exists)
2. **CRITICAL BUG:** Inbox attachment upload returns 503 error (checking GCS env vars instead of `isStorageConfigured()`)
3. **Outdated comments:** 3 files reference "GCS" in comments despite using Supabase
4. **Legacy URL parsing:** 2 files parse GCS-style URLs that are now Supabase URLs
5. **Documentation drift:** `.env.example` still documents GCS variables (though correctly as "optional")

**Primary recommendation:** Fix the 2 critical bugs immediately. The technical debt is low-priority cleanup.

## Critical Issues

### Issue 1: Avatar Upload - getFileUrl() Before File Exists

**Location:** `backend/src/modules/auth/auth.service.ts:722`

**Pattern:**
```typescript
// Generate upload URL (file doesn't exist yet)
const result = await getUploadUrl(filename, contentType, folder);

// BUG: Try to get download URL for non-existent file
const publicUrl = await getFileUrl(result.key);  // ← 400/404 error
```

**Root cause:**
- GCS would generate signed URLs for non-existent files (URL is just a path)
- Supabase Storage returns 404/400 when calling `createSignedUrl()` for files that don't exist yet
- The avatar upload flow tries to return a `publicUrl` to the frontend before the file is uploaded

**Why this exists:**
The original GCS implementation returned a public URL immediately because GCS signed URLs are just authorization tokens appended to a path. Supabase validates file existence before creating signed URLs.

**Impact:**
- Avatar upload is completely broken
- Returns 400/404 error to frontend
- Users cannot change their avatars

**Recommended fix:**

**Option A: Don't generate publicUrl before upload (RECOMMENDED)**
```typescript
// In getAvatarUploadUrl() - Line 716-731
const result = await getUploadUrl(filename, contentType, folder);

// Don't call getFileUrl() here - file doesn't exist yet
// The frontend should call a separate endpoint AFTER upload completes
// to get the download URL, or we can construct the URL pattern

return {
  uploadUrl: result.uploadUrl,
  key: result.key,
  // Remove publicUrl from response
  expiresIn: result.expiresIn,
};
```

Update the frontend to:
1. Upload the file using `uploadUrl`
2. Make a second API call with the `key` to get the download URL
3. Or construct the URL client-side if we make bucket public

**Option B: Construct URL without API call**
```typescript
// After getting upload URL
const publicUrl = constructSupabaseUrl(result.key);

function constructSupabaseUrl(key: string): string {
  const supabaseUrl = process.env.SUPABASE_URL;
  const bucket = process.env.STORAGE_BUCKET || 'zorah-files';
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${key}`;
}
```

This only works if the bucket has public read access enabled. Check bucket policies first.

**Option C: Return placeholder and update after upload**
Return a placeholder URL, then have the frontend call a "finalize avatar" endpoint after successful upload that generates the real signed URL and updates the user record.

---

### Issue 2: Inbox Attachment - Checking GCS Environment Variables

**Location:** `backend/src/modules/inbox/inbox.controller.ts:337`

**Pattern:**
```typescript
// BUG: Checking GCS-specific env vars instead of using isStorageConfigured()
if (!process.env.GCP_PROJECT_ID && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  return reply.status(503).send({
    success: false,
    error: 'File uploads are not available',
    message: 'Storage service is not configured',
  });
}
```

**Root cause:**
- Code still checks for GCS environment variables (`GCP_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS`)
- These variables are **NOT set** in Supabase Storage setup
- The storage service exports `isStorageConfigured()` which checks `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`
- This code was never updated during migration

**Impact:**
- Inbox attachment uploads return 503 "Storage service is not configured"
- Users cannot attach files to outbound messages
- Even though Supabase Storage is properly configured

**Recommended fix:**
```typescript
// Replace lines 337-343 with:
import { isStorageConfigured } from '../../services/storage.service.js';

async getUploadUrl(
  request: FastifyRequest<{ Body: UploadUrlInput }>,
  reply: FastifyReply
) {
  // Check if storage is configured before attempting upload
  if (!isStorageConfigured()) {
    return reply.status(503).send({
      success: false,
      error: 'File uploads are not available',
      message: 'Storage service is not configured',
    });
  }

  // ... rest of function
}
```

**Verification:**
- `auth.service.ts` correctly uses `isStorageConfigured()` (line 704)
- `quotes/quote.service.ts` correctly uses `isStorageConfigured()` (lines 1064, 1660, 1724)
- `data-management.routes.ts` correctly uses `storageService.isStorageConfigured()` (line 49)
- Only `inbox.controller.ts` still checks GCS env vars

---

## Technical Debt (Non-Critical)

### Category 1: Outdated Comments Referencing GCS

**Files with GCS references in comments:**

1. **`backend/src/modules/auth/auth.service.ts:752-753`**
   ```typescript
   // Extract key from URL if it's a GCS URL
   // GCS signed URLs contain the key after /o/ and before ?
   ```

   **Context:** This comment describes GCS URL format, but the code now handles Supabase URLs.

   **Fix:** Update comment to reflect Supabase URL format or remove GCS-specific details.

2. **`backend/src/modules/settings/export-cleanup.service.ts:7, 27, 49, 54-55`**
   ```typescript
   // Line 7
   * Clean up expired export jobs and their GCS files

   // Line 27
   // Delete from GCS if file exists

   // Line 49-55
   /**
    * Extract GCS file path from signed URL
    */
   function extractFilenameFromUrl(url: string): string | null {
     // GCS signed URLs have the path after the bucket name
     // Format: https://storage.googleapis.com/{bucket}/{path}?{query}
   ```

   **Context:** Export cleanup service mentions "GCS files" but actually works with Supabase Storage.

   **Fix:** Replace "GCS" with "storage" or "Supabase Storage" in comments.

3. **`backend/src/modules/inbox/inbox.utils.ts:41`**
   ```typescript
   export async function downloadFromGCS(
   ```

   **Context:** Function is named `downloadFromGCS()` but downloads from Supabase Storage.

   **Fix:** Rename to `downloadFromStorage()` (requires updating 3 import sites).

**Impact:** None (comments don't affect functionality). Purely documentation debt.

**Recommended fix:** Search-and-replace "GCS" with "Storage" in comments and rename `downloadFromGCS`.

---

### Category 2: GCS URL Parsing Logic (Now Supabase URLs)

**Files that parse URLs assuming GCS format:**

1. **`backend/src/modules/auth/auth.service.ts:755-759`**
   ```typescript
   const url = new URL(user.avatar);
   const pathMatch = url.pathname.match(/\/o\/(.+)/);  // GCS pattern
   if (pathMatch) {
     const key = decodeURIComponent(pathMatch[1]);
     await deleteFile(key);
   }
   ```

   **Context:** Deletes avatar by extracting key from URL. The regex `/\/o\/(.+)/` is GCS-specific.

   **Supabase URL format:** `https://{project}.supabase.co/storage/v1/object/sign/{bucket}/{key}?token=...`

   **Impact:** This code may fail to extract keys from Supabase signed URLs.

   **Recommended fix:**
   - Store the `key` in the database instead of extracting from URL
   - Add a `avatarKey` column to `User` table
   - Or: Update regex to handle Supabase URL format

2. **`backend/src/modules/settings/export-cleanup.service.ts:51-64`**
   ```typescript
   function extractFilenameFromUrl(url: string): string | null {
     try {
       const urlObj = new URL(url);
       // GCS signed URLs have the path after the bucket name
       // Format: https://storage.googleapis.com/{bucket}/{path}?{query}
       const pathParts = urlObj.pathname.split('/');
       pathParts.shift(); // Remove ''
       pathParts.shift(); // Remove bucket name
       return pathParts.join('/');
     } catch (error) {
       console.error('Failed to extract filename from URL:', url, error);
       return null;
     }
   }
   ```

   **Context:** Extracts file path from signed URL for deletion. Assumes GCS URL structure.

   **Supabase URL format:** Different path structure.

   **Impact:** May fail to extract correct paths from Supabase signed URLs, causing orphaned files.

   **Recommended fix:**
   - Store the `key` in the database (`ExportJob.fileKey` column)
   - Don't rely on URL parsing for deletion
   - Or: Update logic to handle Supabase URL format

**Overall recommendation:** Store file keys in database columns instead of parsing URLs. This is more robust.

---

### Category 3: Environment Variable Documentation

**File:** `backend/.env.example`

**Current state (lines 147-167):**
```bash
# -----------------------------------------------------------------------------
# Google Cloud Platform Configuration (Production - Optional)
# -----------------------------------------------------------------------------
# GCP is used for Cloud Tasks (background jobs)
# In development, background jobs use fallback behavior
#
# Required for production deployment on GCP Cloud Run
# Get project ID from: https://console.cloud.google.com/
#
GCP_PROJECT_ID=""

# GCP region for Cloud Tasks queues (default: us-central1)
GCP_LOCATION="us-central1"

# Public URL of your Cloud Run service (where tasks will be sent)
# Example: https://zorah-crm-api-abc123.run.app
CLOUD_TASKS_SERVICE_URL=""

# Service account email for OIDC authentication
# Create at: https://console.cloud.google.com/iam-admin/serviceaccounts
# Needs roles: Cloud Tasks Enqueuer, Cloud Run Invoker
CLOUD_TASKS_SERVICE_ACCOUNT=""
```

**Issue:** Documentation correctly describes GCP usage (Cloud Tasks only, not storage), but could be clearer.

**Recommendation:** Add explicit note that GCP is **NOT** used for storage:
```bash
# -----------------------------------------------------------------------------
# Google Cloud Platform Configuration (Production - Optional)
# -----------------------------------------------------------------------------
# NOTE: GCP is ONLY used for Cloud Tasks (background jobs), NOT for file storage.
# File storage uses Supabase Storage (configured in "Storage Configuration" section above).
#
# GCP is used for Cloud Tasks (background jobs)
# In development, background jobs use fallback behavior
```

**Impact:** Low. Current documentation is correct, just could be more explicit.

---

### Category 4: Legacy GCS References in Planning/Docs

**Files with GCS references (outside of code):**

These are documentation/planning files that reference the old GCS implementation:

- `.planning/phases/20-settings-completion/20.15-SUMMARY.md` (historical record)
- `.planning/phases/20-settings-completion/20.16-PLAN.md` (migration plan)
- `.planning/phases/20-settings-completion/20.16-SUMMARY.md` (migration summary)
- `.planning/research/SUPABASE-STORAGE-ANALYSIS.md` (migration research)
- `.planning/research/DATA-EXPORT-ANALYSIS.md` (references old GCS)
- `.planning/codebase/INTEGRATIONS.md` (needs update)
- `.planning/codebase/STACK.md` (needs update)
- `docs/GCS_STORAGE.md` (entire file is legacy)
- `docs/QUOTES.md` (references GCS for PDF storage)
- `docs/ARCHITECTURE.md` (references "GCS" in diagrams)
- `docs/INBOX_PHASE2_PLAN.md` (references GCS)

**Recommendation:**
1. **Keep historical docs** (20.15/20.16 phase summaries) - they're accurate historical records
2. **Archive `docs/GCS_STORAGE.md`** → Move to `docs/archive/GCS_STORAGE.md`
3. **Update current docs:**
   - `docs/QUOTES.md` - Change "GCS" to "Supabase Storage"
   - `docs/ARCHITECTURE.md` - Update diagrams to say "Storage" not "GCS"
   - `.planning/codebase/INTEGRATIONS.md` - Remove GCS section, document Supabase Storage
   - `.planning/codebase/STACK.md` - Remove `@google-cloud/storage`, document `@supabase/supabase-js`

**Impact:** Documentation drift. Confuses future developers.

---

## Remaining GCS Environment Variable References

**Where GCS env vars are still mentioned:**

### Code Files (Production)

**CRITICAL:**
- `backend/src/modules/inbox/inbox.controller.ts:337` - **BUG** (Issue #2 above)

**Optional/Non-Storage:**
- `backend/.env.example:155` - `GCP_PROJECT_ID` for Cloud Tasks (correct usage)
- `backend/src/config/env.ts:58` - Validates `GCP_PROJECT_ID` (correct - for Cloud Tasks)
- `backend/src/config/cloudTasks.ts:13,41,101,139` - Uses `GCP_PROJECT_ID` for Cloud Tasks (correct)
- `scripts/setup-cloud-tasks.js` - Cloud Tasks setup script (correct)

**Verdict:** Only `inbox.controller.ts` incorrectly checks GCS env vars for storage. All other uses are for Cloud Tasks (background jobs), which legitimately uses GCP.

### Documentation Files

**Current docs (need updates):**
- `docs/GCS_STORAGE.md` - Entire file is legacy
- `docs/QUOTES.md:566-567` - Lists `GCS_BUCKET`, `GCS_PROJECT_ID` as required
- `docs/ARCHITECTURE.md` - References "GCS" in upload flow diagrams
- `docs/INBOX_PHASE2_PLAN.md` - Multiple GCS references
- `docs/CHATWOOT_SETUP.md:263-267` - Shows GCS config for Chatwoot (may be separate)
- `.planning/codebase/INTEGRATIONS.md` - Documents GCS integration
- `.planning/codebase/STACK.md` - Lists `@google-cloud/storage 7.18.0`

**Historical docs (keep as-is):**
- All files in `.planning/phases/20-settings-completion/` (historical record)
- `.planning/research/SUPABASE-STORAGE-ANALYSIS.md` (migration research)

---

## Storage Service API Audit

**File:** `backend/src/services/storage.service.ts`

**Exports:**
- `isStorageConfigured()` - Checks if Supabase credentials are set ✅
- `uploadFile()` - Direct buffer upload ✅
- `getFileUrl()` - Get signed download URL ⚠️ **ISSUE:** Returns 404 for non-existent files
- `getUploadUrl()` - Generate presigned upload URL ✅
- `deleteFile()` - Delete file by key ✅
- `fileExists()` - Check if file exists ✅
- `getFileMetadata()` - Get file size/type without downloading ✅
- `deleteFiles()` - Batch delete ✅
- `listFiles()` - List files in folder ✅
- `copyFile()` - Copy within storage ✅
- `moveFile()` - Move within storage ✅

**Configuration:**
- `SUPABASE_URL` (required)
- `SUPABASE_SERVICE_ROLE_KEY` (required)
- `STORAGE_BUCKET` (default: 'zorah-files')
- `MAX_FILE_SIZE` (default: 50MB)
- `STORAGE_URL_EXPIRY` (default: 1 hour)

**Anti-pattern detected:**
- `getFileUrl(key)` throws error if file doesn't exist
- Code calls `getFileUrl()` before file is uploaded (avatar flow)
- This pattern worked in GCS (signed URLs don't require file existence)
- Breaks in Supabase (validates file exists before signing)

---

## All Storage Consumers

**Files that import from `storage.service.ts`:**

| File | Functions Used | Status |
|------|----------------|--------|
| `auth.service.ts` | `getUploadUrl`, `getFileUrl`, `deleteFile`, `isStorageConfigured` | ⚠️ **BUG:** Calls `getFileUrl()` before upload |
| `inbox.controller.ts` | `getUploadUrl` | ⚠️ **BUG:** Checks GCS env vars instead of `isStorageConfigured()` |
| `inbox.service.ts` | `getFileMetadata` | ✅ Correct |
| `inbox.utils.ts` | (Direct Supabase client) | ✅ Correct (but naming `downloadFromGCS` is legacy) |
| `inbox/email-bridge.service.ts` | `downloadFromGCS` | ✅ Correct (but function name is legacy) |
| `quotes/quote.service.ts` | `uploadFile`, `getFileUrl`, `deleteFile`, `isStorageConfigured` | ✅ Correct |
| `data-builder/data-builder.service.ts` | `uploadFile`, `getFileUrl`, `getUploadUrl`, `isStorageConfigured` | ✅ Correct |
| `settings/data-management.service.ts` | `uploadFile`, `deleteFile` (via `*`) | ✅ Correct |
| `settings/data-management.routes.ts` | `isStorageConfigured` | ✅ Correct |
| `settings/export-cleanup.service.ts` | `deleteFile` (via `*`) | ⚠️ **DEBT:** Parses GCS-style URLs |

**Invoices module:** Has `pdfKey` and `pdfGeneratedAt` fields but **no PDF generation implementation yet**. No storage service usage.

---

## Verification of Migration Completeness

**Phase 20.16 claimed to remove GCS. Did it?**

✅ **Package removed:** `@google-cloud/storage` no longer in `package.json`
✅ **Storage service replaced:** `storage.service.ts` now uses `@supabase/supabase-js`
✅ **All uploads migrated:** Avatars, attachments, exports, quote PDFs all use Supabase
❌ **Two bugs introduced:** Avatar upload and inbox attachment broken
⚠️ **Documentation drift:** Docs still reference GCS
⚠️ **Legacy naming:** `downloadFromGCS()` function name
⚠️ **URL parsing:** Code assumes GCS URL format

**Overall grade:** Implementation 95% complete, but 2 critical bugs prevent usage.

---

## Recommended Fixes (Priority Order)

### Priority 1: Critical Bugs (Blocking Production)

**Fix 1: Avatar Upload - Remove getFileUrl() Before Upload**

**File:** `backend/src/modules/auth/auth.service.ts`
**Lines:** 716-736

**Change:**
```typescript
// Before (BROKEN):
const result = await getUploadUrl(filename, contentType, folder);
const publicUrl = await getFileUrl(result.key);  // ❌ File doesn't exist yet
return { uploadUrl: result.uploadUrl, key: result.key, publicUrl, expiresIn: result.expiresIn };

// After (FIXED):
const result = await getUploadUrl(filename, contentType, folder);
// Don't call getFileUrl() - file doesn't exist yet
// Frontend will get download URL after successful upload
return { uploadUrl: result.uploadUrl, key: result.key, expiresIn: result.expiresIn };
```

**Frontend changes required:**
1. Remove `publicUrl` from response type
2. After upload completes, call new endpoint `GET /auth/avatar/url?key={key}` to get download URL
3. Or: Store key in user record and construct public URL client-side

**Alternative:** Store avatar key in database, add endpoint to get download URL by key.

---

**Fix 2: Inbox Attachment - Use isStorageConfigured()**

**File:** `backend/src/modules/inbox/inbox.controller.ts`
**Lines:** 337-343

**Change:**
```typescript
// Before (BROKEN):
if (!process.env.GCP_PROJECT_ID && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  return reply.status(503).send({ ... });
}

// After (FIXED):
if (!isStorageConfigured()) {
  return reply.status(503).send({ ... });
}
```

**Import required:**
```typescript
import { isStorageConfigured } from '../../services/storage.service.js';
```

---

### Priority 2: Technical Debt (Non-Blocking)

**Fix 3: Rename downloadFromGCS() to downloadFromStorage()**

**Files affected:**
- `backend/src/modules/inbox/inbox.utils.ts` (definition)
- `backend/src/modules/inbox/inbox.service.ts` (import)
- `backend/src/modules/inbox/email-bridge.service.ts` (import)

**Change:**
```typescript
// inbox.utils.ts
export async function downloadFromStorage(key: string, timeoutMs?: number): Promise<Buffer>

// inbox.service.ts + email-bridge.service.ts
import { downloadFromStorage } from './inbox.utils.js';
```

---

**Fix 4: Update Comments to Remove GCS References**

**Files:**
- `backend/src/modules/auth/auth.service.ts:752-753`
- `backend/src/modules/settings/export-cleanup.service.ts:7,27,49,54-55`

**Change:** Replace "GCS" with "Storage" or "Supabase Storage"

---

**Fix 5: Store File Keys in Database (Don't Parse URLs)**

**Add database columns:**
```sql
ALTER TABLE "User" ADD COLUMN "avatarKey" TEXT;
ALTER TABLE "ExportJob" ADD COLUMN "fileKey" TEXT;
```

**Update code:**
- When storing avatar: Save both `avatar` (URL) and `avatarKey` (storage key)
- When deleting avatar: Use `avatarKey` directly, don't parse URL
- When cleaning exports: Use `fileKey` directly, don't parse URL

This eliminates all URL parsing logic and makes code resilient to URL format changes.

---

**Fix 6: Archive GCS Documentation**

**Move:**
- `docs/GCS_STORAGE.md` → `docs/archive/GCS_STORAGE.md`

**Update:**
- `docs/QUOTES.md` - Change GCS references to Supabase Storage
- `docs/ARCHITECTURE.md` - Update diagrams (GCS → Storage)
- `.planning/codebase/INTEGRATIONS.md` - Remove GCS, document Supabase Storage
- `.planning/codebase/STACK.md` - Update dependencies

---

## Testing Checklist

After applying fixes, verify:

- [ ] **Avatar upload** - Upload avatar via `/auth/avatar/upload-url`, verify file uploads successfully
- [ ] **Avatar delete** - Delete avatar, verify file is removed from storage
- [ ] **Inbox attachment** - Upload attachment via `/inbox/upload-url`, verify no 503 error
- [ ] **Inbox send** - Send message with attachment, verify file is downloaded and sent
- [ ] **Quote PDF** - Generate quote PDF, verify file stored in Supabase
- [ ] **Data export** - Create export, verify file uploaded and URL returned
- [ ] **Export cleanup** - Run cleanup, verify expired files are deleted
- [ ] **Storage not configured** - Unset `SUPABASE_URL`, verify graceful error messages

---

## Open Questions

1. **Avatar public URL strategy:**
   - Should we make the `avatars/` folder public (no signed URLs needed)?
   - Or keep private and require signed URL endpoint?
   - Trade-off: Public = simpler, Private = more secure

2. **Existing avatar URLs in database:**
   - Are there any users with GCS-style avatar URLs?
   - Do we need a migration script to update existing URLs?
   - Or can we rely on graceful fallback (URL parsing fails → delete old avatar)?

3. **Export fileUrl format:**
   - Are there any existing exports with GCS URLs in the database?
   - Will `extractFilenameFromUrl()` work with Supabase URLs?
   - Should we migrate existing exports or let them expire naturally (7-day TTL)?

---

## Sources

### PRIMARY (HIGH Confidence)
- Codebase analysis: `backend/src/services/storage.service.ts` - Current implementation
- Codebase analysis: `backend/src/modules/auth/auth.service.ts:716-736` - Avatar upload bug
- Codebase analysis: `backend/src/modules/inbox/inbox.controller.ts:337` - Inbox attachment bug
- Grep results: All GCS environment variable references across codebase

### SECONDARY (MEDIUM Confidence)
- Phase 20.16 summary: `.planning/phases/20-settings-completion/20.16-SUMMARY.md` - Migration completion claims
- Migration plan: `.planning/phases/20-settings-completion/20.16-PLAN.md` - Original migration scope

### TERTIARY (LOW Confidence)
- None (all findings based on direct code inspection)

---

## Metadata

**Confidence breakdown:**
- Critical bugs identified: HIGH (verified by code inspection)
- Storage service API: HIGH (verified by reading implementation)
- GCS references: HIGH (exhaustive grep search)
- Impact assessment: MEDIUM (based on code analysis, not runtime testing)

**Research date:** 2026-01-20
**Valid until:** 2026-02-20 (30 days - stable API)
**Last migration phase:** 20.16 (completed)
**Migration status:** 95% complete, 2 critical bugs blocking production use
