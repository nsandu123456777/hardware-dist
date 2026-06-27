# Data Export Analysis: Download Bug Research

**Researched:** 2026-01-20
**Bug:** Export downloads showing `file:///Users/joecronje/Downloads/download.html` instead of actual file
**Confidence:** HIGH

## Executive Summary

The data export functionality has a critical bug where users click "Download File" but their browser navigates to `file:///Users/joecronje/Downloads/download.html` instead of downloading the actual export file. The root cause is identified with HIGH confidence.

**Root Cause:** The backend returns a **relative URL path** (`/v1/settings/data/exports/{id}/download`) which the frontend incorrectly treats as an `href` for an `<a>` tag with `download` attribute. When the browser tries to download this relative path, it doesn't make an HTTP request - instead it interprets the path as a local file path, resulting in the `file:///` URL.

**Primary recommendation:** Stream the export file directly from the backend download endpoint with proper `Content-Disposition` headers, OR generate signed URLs to Google Cloud Storage (GCS) where the file is uploaded.

---

## Current Implementation Analysis

### Backend Flow

**Location:** `backend/src/modules/settings/data-management.service.ts`

1. **Export Creation** (lines 43-99):
   - User initiates export via POST `/v1/settings/data/exports`
   - Creates an in-memory export synchronously
   - Stores export data in a `Map` (in-memory cache) with 24-hour expiry
   - Returns `downloadUrl: "/v1/settings/data/exports/{id}/download"` (relative path)

2. **Export Storage** (lines 85-89):
   ```typescript
   exportCache.set(id, {
     data: exportData,
     format: request.format,
     expiresAt: job.expiresAt,
   });
   ```
   - Exports stored in **memory only** (not persisted to disk or cloud storage)
   - Memory cache cleaned every hour (line 206-213)

3. **Download Endpoint** (lines 64-94 in `data-management.routes.ts`):
   - GET `/v1/settings/data/exports/:id/download`
   - Retrieves data from in-memory cache
   - Sets `Content-Type` and `Content-Disposition` headers
   - Returns data directly in response body

**Key Issue:** The `downloadUrl` is a relative path, not an absolute URL.

### Frontend Flow

**Location:** `frontend/src/pages/settings/DataManagementPage.tsx`

Lines 102-108:
```typescript
onSuccess: (job) => {
  if (job.downloadUrl) {
    setDownloadUrl(job.downloadUrl)  // Sets "/v1/settings/data/exports/{id}/download"
    toast.success('Export complete! Click the download button below.')
  }
}
```

Lines 229-230:
```tsx
<a href={downloadUrl} download target="_blank" rel="noopener noreferrer">
  Download File
</a>
```

**The Bug:**
- `downloadUrl` is set to `/v1/settings/data/exports/{id}/download` (relative path)
- The `<a>` tag with `download` attribute expects a **full URL** (http://) or a **blob URL**
- Browser interprets the relative path as a local file path
- Results in navigation to `file:///Users/joecronje/Downloads/download.html`

### API Configuration

**Location:** `frontend/src/lib/api.ts`

```typescript
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'

export const api = axios.create({
  baseURL: `${API_URL}/v1`,
  // ...
});
```

- API requests use axios with `baseURL` set to `http://localhost:4000/v1`
- Relative paths work for axios API calls
- But don't work for direct browser `<a href>` links

---

## Root Cause Analysis

### Why `file:///` URL Appears

1. **Backend returns relative path:** `/v1/settings/data/exports/{id}/download`
2. **Frontend uses it in `<a href>`:** `<a href="/v1/settings/data/exports/{id}/download" download>`
3. **Browser behavior with `download` attribute:**
   - If `href` is absolute HTTP URL → Makes HTTP request and triggers download
   - If `href` is relative path → Treats as **local file path** on user's machine
   - Browser constructs: `file:///Users/joecronje/Downloads/download.html`

### Why It's Not Working

The `download` attribute on `<a>` tags requires:
- **Same-origin URLs** (full HTTP URLs from the same domain), OR
- **Blob URLs** (`blob:http://...`), OR
- **Data URLs** (`data:text/csv;base64,...`)

It does NOT work with:
- Relative API paths like `/v1/settings/data/exports/{id}/download`

### Current Storage Configuration

**Environment variables checked:**
- `GCS_BUCKET=zorah-crm-uploads` (configured)
- `GCP_PROJECT_ID` (not set in .env, may use default credentials)
- Google Cloud Storage service exists at `backend/src/services/storage.service.ts`
- **But exports are NOT using GCS** - they're stored in memory only

---

## Best Practices for Production Data Export

Based on research of production systems handling large data exports:

### 1. File Storage Strategy

**Current approach (in-memory cache):**
- ❌ Not scalable - limited by server RAM
- ❌ Lost on server restart
- ❌ Can't handle large datasets (10k+ records)
- ❌ Multiple server instances don't share cache

**Production approaches:**

**Option A: Cloud Storage (Recommended)**
- ✅ Upload export file to GCS/S3
- ✅ Generate signed URL (expires in 24 hours)
- ✅ Return full HTTP URL to frontend
- ✅ Scales to any file size
- ✅ Survives server restarts
- ✅ Works across multiple server instances

**Option B: Direct Streaming**
- ✅ Stream file directly from backend to browser
- ✅ No intermediate storage needed
- ✅ Works for small-medium datasets
- ❌ Requires user to stay on page during generation
- ❌ Doesn't support async background jobs

**Option C: Hybrid**
- Small exports (< 1000 records): Stream directly
- Large exports (> 1000 records): Background job → GCS → signed URL

### 2. Async vs Sync Export

**Current:** Synchronous (processes during HTTP request)
- ✅ Simple implementation
- ❌ HTTP timeout risk for large datasets
- ❌ User must wait for export to complete
- ❌ Server resources blocked during export

**Recommended:** Async for production
- ✅ Better user experience (user can navigate away)
- ✅ No HTTP timeout issues
- ✅ Can show progress indicator
- ✅ Supports large datasets
- ✅ Better resource utilization

**Implementation notes:**
- Already have Google Cloud Tasks configured (`@google-cloud/tasks` in package.json)
- Could use Cloud Tasks for background export jobs
- Poll for job completion or use WebSocket for real-time updates

### 3. Download Delivery Methods

**Method 1: Signed URLs (Best for cloud storage)**
```typescript
// Backend returns
{
  downloadUrl: "https://storage.googleapis.com/bucket/file.csv?signature=..."
}

// Frontend
<a href={downloadUrl}>Download</a>  // Works directly
```

**Method 2: API Endpoint Streaming (Best for small files)**
```typescript
// Frontend makes API call
const response = await api.get(`/exports/${id}/download`, { responseType: 'blob' })
const blob = new Blob([response.data], { type: 'text/csv' })
const url = URL.createObjectURL(blob)
const a = document.createElement('a')
a.href = url
a.download = 'export.csv'
a.click()
URL.revokeObjectURL(url)
```

**Method 3: Direct Download Endpoint (Simplest)**
```typescript
// Backend sets headers, frontend triggers download
window.location.href = `${API_URL}/v1/exports/${id}/download`
// OR
const a = document.createElement('a')
a.href = `${API_URL}/v1/exports/${id}/download`  // Full URL, not relative
a.click()
```

### 4. File Retention and Cleanup

**Current:** 24-hour expiry with hourly cleanup
- ✅ Reasonable expiry time
- ❌ Manual Map-based cleanup is fragile

**Recommended:**
- Set TTL on GCS objects (automatic cleanup)
- Store expiry in database for tracking
- Add cleanup job for orphaned files

### 5. Security Considerations

**Current:**
- ✅ Export requires authentication (handled by API)
- ✅ Tenant isolation (tenantId checked)
- ❌ No rate limiting on exports
- ❌ No file size limits

**Recommended:**
- ✅ Rate limit exports per user (e.g., 5 per hour)
- ✅ Set max records per export (e.g., 50k rows)
- ✅ Use signed URLs with short expiry (1-24 hours)
- ✅ Log export activity for audit trail

---

## Recommended Fix Approach

### Phase 1: Quick Fix (Minimal Changes)

**Goal:** Make downloads work immediately

**Option 1A: Use Full URL (Simplest)**
```typescript
// Backend (data-management.service.ts line 91)
const backendUrl = process.env.BACKEND_URL || 'http://localhost:4000'
job.downloadUrl = `${backendUrl}/v1/settings/data/exports/${id}/download`
```

**Option 1B: Frontend Blob Download**
```typescript
// Frontend - replace <a> tag with API call
const handleDownload = async () => {
  const response = await api.get(downloadUrl, { responseType: 'blob' })
  const blob = new Blob([response.data], { type: format === 'csv' ? 'text/csv' : 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `export-${Date.now()}.${format}`
  a.click()
  URL.revokeObjectURL(url)
}
```

**Recommendation:** Use Option 1B (frontend blob download) because:
- No backend changes needed
- Works immediately
- Handles CORS correctly
- Better UX (can show download progress)

### Phase 2: Production-Ready (Use Cloud Storage)

**Goal:** Scale to large exports, handle background jobs

**Implementation:**

1. **Upload to GCS** (backend)
   ```typescript
   import * as storageService from '../../services/storage.service.js'

   // Generate export file
   const csvContent = convertToCsv(exportData.data)
   const buffer = Buffer.from(csvContent)

   // Upload to GCS
   const uploadResult = await storageService.uploadFile(
     buffer,
     `export-${id}.${format}`,
     format === 'csv' ? 'text/csv' : 'application/json',
     `exports/${tenantId}`
   )

   // uploadResult.url is a signed URL that expires in 1 hour
   job.downloadUrl = uploadResult.url
   ```

2. **Update expiry logic**
   - GCS signed URLs expire automatically
   - No need for in-memory cache cleanup
   - Can extend URL expiry up to 7 days

3. **Optional: Background jobs for large exports**
   - Check record count before export
   - If > 1000 records, queue Cloud Task
   - Return job status immediately
   - Poll for completion or use WebSocket

### Phase 3: Advanced Features (Optional)

- Progress indicators for large exports
- Export history page (show past exports)
- Email notification when export is ready
- Chunked/paginated exports for very large datasets
- Export templates (save filter configurations)

---

## Phase 2-3: Production Implementation Research

**Researched:** 2026-01-20
**Focus:** Patterns for exporting 10k-100k+ records with streaming, background jobs, and cloud storage
**Confidence:** HIGH

### 1. Streaming Large Datasets

#### Why Streaming is Critical

When dealing with large CSV/JSON exports (10k-100k+ records), loading the entire dataset into memory causes "JavaScript heap out of memory" errors. Node.js V8 engine has default heap limits of 1.7GB on 64-bit systems, making in-memory processing unsuitable for production exports.

**The streaming approach:**
- Process data in chunks rather than loading everything at once
- Memory usage remains constant regardless of dataset size
- Built-in backpressure handling prevents overwhelming downstream consumers
- Typical memory footprint: 40-60MB even for millions of records

#### CSV Streaming with Fastify

**Recommended Library: @autotelic/fastify-stream-to-csv**

This plugin integrates fast-csv with Fastify's reply system for seamless streaming:

```typescript
import { fastifyStreamToCsv } from '@autotelic/fastify-stream-to-csv'
import { Readable } from 'stream'

// Register plugin
fastify.register(fastifyStreamToCsv)

// Export endpoint with streaming
fastify.get('/exports/:id/download', async (req, reply) => {
  const { id } = req.params
  const { tenantId } = req.user

  // Create readable stream from database cursor
  const stream = createDatabaseStream(id, tenantId)

  // Row formatter - transforms each record to CSV row
  const rowFormatter = (record) => [
    record.id,
    record.name,
    record.email,
    record.createdAt.toISOString()
  ]

  const csvOptions = {
    headers: ['ID', 'Name', 'Email', 'Created At'],
    delimiter: ',',
    writeBOM: true  // Add BOM for Excel compatibility
  }

  await reply
    .header('Content-Type', 'text/csv; charset=utf-8')
    .header('Content-Disposition', `attachment; filename="export-${id}.csv"`)
    .streamToCsv(stream, rowFormatter, { csvOptions })

  return reply
})
```

**Alternative: fast-csv directly**

For more control over the streaming pipeline:

```typescript
import { format } from 'fast-csv'

fastify.get('/exports/:id/download', async (req, reply) => {
  const dataStream = createDatabaseStream(req.params.id, req.user.tenantId)

  const csvStream = format({
    headers: true,
    delimiter: ',',
    writeBOM: true
  })

  reply
    .type('text/csv')
    .header('Content-Disposition', `attachment; filename="export.csv"`)

  // Pipe database stream through CSV formatter to response
  dataStream
    .pipe(csvStream)
    .pipe(reply.raw)
})
```

**Key benefits:**
- Memory usage stays constant (40-60MB for millions of rows)
- No HTTP timeouts - streaming starts immediately
- Automatic backpressure handling
- CPU usage typically 15-30% max

#### JSON Streaming with NDJSON

For JSON exports, use **Newline Delimited JSON (NDJSON)** instead of standard JSON arrays. NDJSON streams one JSON object per line, avoiding the need to build massive arrays in memory.

**Why NDJSON:**
- Can append data without parsing entire file
- Simple parsing - just buffer until newline
- Perfect for streaming and piping
- Works well with command-line tools

**Implementation:**

```typescript
import { stringify } from 'ndjson'

fastify.get('/exports/:id/download-json', async (req, reply) => {
  const dataStream = createDatabaseStream(req.params.id, req.user.tenantId)

  reply
    .type('application/x-ndjson')
    .header('Content-Disposition', `attachment; filename="export.ndjson"`)

  dataStream
    .pipe(stringify())  // Converts objects to NDJSON
    .pipe(reply.raw)
})
```

**For standard JSON arrays (smaller datasets):**

Use `stream-json` for memory-efficient JSON array streaming:

```typescript
import { Readable } from 'stream'

fastify.get('/exports/:id/download-json', async (req, reply) => {
  const dataStream = createDatabaseStream(req.params.id, req.user.tenantId)

  reply
    .type('application/json')
    .header('Content-Disposition', `attachment; filename="export.json"`)

  // Manually construct JSON array via streaming
  reply.raw.write('[')

  let first = true
  for await (const record of dataStream) {
    if (!first) reply.raw.write(',')
    reply.raw.write(JSON.stringify(record))
    first = false
  }

  reply.raw.write(']')
  reply.raw.end()
})
```

#### Backpressure Management

**Critical concept:** The readable stream must respect downstream consumer speed. Without backpressure handling, the stream reads faster than the network can transmit, causing memory buildup and eventual crashes.

**Solution:** Use `.pipe()` - it automatically handles backpressure:

```typescript
// GOOD - pipe handles backpressure automatically
dataStream.pipe(csvStream).pipe(reply.raw)

// BAD - no backpressure, reads as fast as possible
dataStream.on('data', chunk => {
  reply.raw.write(chunk)  // Can overwhelm network buffer
})
```

**For async iterators with manual processing:**

```typescript
import { pipeline } from 'stream/promises'

// Use pipeline for proper error handling and backpressure
await pipeline(
  dataStream,
  csvFormatter,
  reply.raw
)
```

### 2. Database Cursor Pagination for Exports

#### Prisma Cursor-Based Pagination

**Why cursor pagination for exports:**
- No OFFSET in SQL - doesn't traverse millions of rows
- Consistent performance regardless of page depth
- Handles data modifications gracefully
- Perfect for batch processing entire datasets

**Basic cursor pagination pattern:**

```typescript
async function* createDatabaseStream(exportId: string, tenantId: string) {
  const BATCH_SIZE = 1000
  let cursor: string | undefined = undefined
  let hasMore = true

  while (hasMore) {
    const batch = await prisma.contact.findMany({
      take: BATCH_SIZE,
      skip: cursor ? 1 : 0,  // Skip cursor itself
      cursor: cursor ? { id: cursor } : undefined,
      where: { tenantId },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        createdAt: true,
        // Only select needed fields for performance
      }
    })

    if (batch.length === 0) {
      hasMore = false
      break
    }

    // Yield each record
    for (const record of batch) {
      yield record
    }

    // Update cursor to last record
    cursor = batch[batch.length - 1].id

    // Check if we got fewer than requested (end of data)
    if (batch.length < BATCH_SIZE) {
      hasMore = false
    }
  }
}
```

**Convert to readable stream:**

```typescript
import { Readable } from 'stream'

function createDatabaseStream(exportId: string, tenantId: string) {
  return Readable.from(fetchDataInBatches(exportId, tenantId))
}
```

**Performance optimization - use `select` instead of `include`:**

```typescript
// GOOD - only fetch needed columns
const batch = await prisma.contact.findMany({
  select: {
    id: true,
    name: true,
    email: true
  }
})

// BAD - fetches all columns and relations
const batch = await prisma.contact.findMany({
  include: {
    activities: true,  // Loads ALL related activities
    deals: true
  }
})
```

**Benefits:**
- Reduces data transfer from database
- Lower memory footprint
- Faster serialization
- Can handle 10x more records

#### Optimal Batch Sizes

**Recommendation based on research:**

| Dataset Size | Batch Size | Reasoning |
|--------------|------------|-----------|
| < 1k records | 500-1000 | Single query often sufficient |
| 1k-10k records | 1000-2000 | Balance between network latency and memory |
| 10k-100k records | 1000-2000 | Optimal for most databases |
| 100k+ records | 500-1000 | Smaller batches for very large exports |

**Key factors:**
- Network latency vs. memory tradeoff
- Database query overhead
- Number of columns per record
- Average row size

**Dynamic batch sizing (advanced):**

```typescript
const BASE_BATCH_SIZE = 1000
const MAX_MEMORY_MB = 100

function calculateBatchSize(avgRecordSize: number): number {
  const recordsPerMB = (1024 * 1024) / avgRecordSize
  const maxRecords = recordsPerMB * MAX_MEMORY_MB
  return Math.min(BASE_BATCH_SIZE, Math.floor(maxRecords))
}
```

#### Database Query Optimization

**1. Add indexes for cursor columns:**

```prisma
model Contact {
  id        String   @id @default(cuid())
  tenantId  String
  createdAt DateTime @default(now())

  @@index([tenantId, id])  // Composite index for filtered exports
  @@index([tenantId, createdAt])  // For time-based exports
}
```

**2. Use streaming query for Prisma (advanced):**

For very large datasets, consider raw SQL with database-level cursor:

```typescript
import { Prisma } from '@prisma/client'

async function* streamContactsRaw(tenantId: string) {
  const BATCH_SIZE = 1000
  let offset = 0

  while (true) {
    const batch = await prisma.$queryRaw<Contact[]>`
      SELECT id, name, email, phone, created_at
      FROM contacts
      WHERE tenant_id = ${tenantId}
      ORDER BY id ASC
      LIMIT ${BATCH_SIZE}
      OFFSET ${offset}
    `

    if (batch.length === 0) break

    for (const record of batch) {
      yield record
    }

    offset += BATCH_SIZE

    if (batch.length < BATCH_SIZE) break
  }
}
```

**Note:** For Postgres, consider using server-side cursors for very large exports (100k+ rows).

### 3. Background Job Architecture with Cloud Tasks

#### When to Use Background Jobs

**Use async background jobs when:**
- Export will take > 5 seconds
- Dataset > 5000 records
- User should be able to navigate away
- Need to support multiple concurrent exports
- Want to rate limit export generation

**Keep synchronous when:**
- Dataset < 1000 records
- User expects immediate download
- Simplicity is more important than scalability

#### Cloud Tasks Architecture

**High-level flow:**

```
1. User initiates export
   ↓
2. Backend creates export job record in database
   ↓
3. Backend enqueues Cloud Task
   ↓
4. Returns job ID immediately (HTTP 202 Accepted)
   ↓
5. Frontend polls for job status
   ↓
6. Cloud Tasks invokes worker endpoint
   ↓
7. Worker generates export, uploads to GCS
   ↓
8. Worker updates job status with download URL
   ↓
9. Frontend detects completion, shows download link
```

#### Implementation

**1. Export Job Schema (Prisma):**

```prisma
model ExportJob {
  id          String   @id @default(cuid())
  tenantId    String
  userId      String
  type        String   // 'contacts', 'deals', 'invoices', 'activities'
  format      String   // 'csv', 'json', 'ndjson'
  status      String   // 'pending', 'processing', 'completed', 'failed'
  filters     Json?    // Export filters
  totalRecords Int?
  processedRecords Int?
  downloadUrl String?
  errorMessage String?
  expiresAt   DateTime
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@index([tenantId, userId, createdAt])
  @@index([status, createdAt])
}
```

**2. Create Export Endpoint (Enqueue Task):**

```typescript
import { CloudTasksClient } from '@google-cloud/tasks'

const tasksClient = new CloudTasksClient()
const queuePath = tasksClient.queuePath(
  process.env.GCP_PROJECT_ID!,
  process.env.GCP_REGION || 'us-central1',
  'data-exports'
)

fastify.post('/exports', async (req, reply) => {
  const { type, format, filters } = req.body
  const { tenantId, userId } = req.user

  // Create job record
  const job = await prisma.exportJob.create({
    data: {
      tenantId,
      userId,
      type,
      format,
      filters,
      status: 'pending',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)  // 24 hours
    }
  })

  // Enqueue Cloud Task
  const task = {
    httpRequest: {
      httpMethod: 'POST',
      url: `${process.env.BACKEND_URL}/v1/exports/${job.id}/process`,
      headers: {
        'Content-Type': 'application/json',
      },
      body: Buffer.from(JSON.stringify({
        jobId: job.id,
        tenantId,
        userId
      })).toString('base64'),
      oidcToken: {
        serviceAccountEmail: process.env.GCP_SERVICE_ACCOUNT_EMAIL
      }
    },
    scheduleTime: {
      seconds: Date.now() / 1000
    }
  }

  await tasksClient.createTask({
    parent: queuePath,
    task
  })

  return reply.code(202).send({
    jobId: job.id,
    status: 'pending',
    message: 'Export job queued'
  })
})
```

**3. Worker Endpoint (Process Export):**

```typescript
fastify.post('/exports/:id/process', async (req, reply) => {
  const { id } = req.params
  const { jobId, tenantId, userId } = req.body

  try {
    // Update status to processing
    await prisma.exportJob.update({
      where: { id: jobId },
      data: { status: 'processing' }
    })

    // Fetch data with streaming
    const dataStream = createDatabaseStream(jobId, tenantId)

    // Generate filename
    const job = await prisma.exportJob.findUnique({ where: { id: jobId } })
    const filename = `${job.type}-export-${Date.now()}.${job.format}`

    // Stream to buffer (or use temp file for very large exports)
    const chunks: Buffer[] = []

    const csvStream = format({ headers: true })

    for await (const record of dataStream) {
      csvStream.write(record)
    }
    csvStream.end()

    // Collect chunks
    for await (const chunk of csvStream) {
      chunks.push(Buffer.from(chunk))
    }

    const buffer = Buffer.concat(chunks)

    // Upload to GCS
    const uploadResult = await storageService.uploadFile(
      buffer,
      filename,
      job.format === 'csv' ? 'text/csv' : 'application/json',
      `exports/${tenantId}`
    )

    // Update job with download URL
    await prisma.exportJob.update({
      where: { id: jobId },
      data: {
        status: 'completed',
        downloadUrl: uploadResult.url,
        totalRecords: recordCount
      }
    })

    return reply.send({ success: true })

  } catch (error) {
    // Update job with error
    await prisma.exportJob.update({
      where: { id: jobId },
      data: {
        status: 'failed',
        errorMessage: error.message
      }
    })

    throw error
  }
})
```

**4. Frontend Polling:**

```typescript
// React hook for polling job status
function useExportJob(jobId: string | null) {
  const [job, setJob] = useState(null)
  const [isPolling, setIsPolling] = useState(false)

  useEffect(() => {
    if (!jobId) return

    const pollInterval = setInterval(async () => {
      const response = await api.get(`/exports/${jobId}`)
      setJob(response.data)

      if (response.data.status === 'completed' || response.data.status === 'failed') {
        setIsPolling(false)
        clearInterval(pollInterval)
      }
    }, 2000)  // Poll every 2 seconds

    setIsPolling(true)

    return () => clearInterval(pollInterval)
  }, [jobId])

  return { job, isPolling }
}
```

#### Cloud Tasks Configuration

**Queue creation:**

```bash
gcloud tasks queues create data-exports \
  --max-dispatches-per-second=10 \
  --max-concurrent-dispatches=5 \
  --max-attempts=3 \
  --min-backoff=30s \
  --max-backoff=300s
```

**Key settings:**
- `max-dispatches-per-second`: Rate limit to prevent overwhelming database (10/sec recommended)
- `max-concurrent-dispatches`: Limit concurrent exports (5 recommended)
- `max-attempts`: Retry failed tasks up to 3 times
- Backoff: Exponential backoff between retries (30s → 300s)

**Retry behavior:**
- Automatic retry on 5xx errors or exceptions
- Exponential backoff between retries
- Dead letter queue after max attempts exceeded

### 4. Google Cloud Storage Integration

#### File Organization Strategy

**Recommended folder structure:**

```
exports/
├── {tenantId}/
│   ├── 2026-01-20/
│   │   ├── {uuid}-contacts.csv
│   │   ├── {uuid}-deals.csv
│   ├── 2026-01-21/
│   │   ├── {uuid}-invoices.csv
```

**Naming convention:**

```typescript
function generateExportKey(
  tenantId: string,
  type: string,
  format: string
): string {
  const uuid = randomUUID()
  const date = new Date().toISOString().split('T')[0]  // YYYY-MM-DD

  // Use hash prefix for performance (avoids sequential naming)
  const hashPrefix = uuid.substring(0, 8)

  return `exports/${tenantId}/${date}/${hashPrefix}-${type}.${format}`
}
```

**Why this structure:**
- Tenant isolation (security)
- Date-based organization (easy cleanup of old exports)
- UUID prefix prevents sequential naming issues (better GCS performance)
- Type in filename (easier to identify)

#### Signed URL Generation

**Current storage service already supports signed URLs:**

```typescript
// From backend/src/services/storage.service.ts
export async function getFileUrl(
  key: string,
  expiresInSeconds: number = 3600  // Default 1 hour
): Promise<string> {
  const bucket = getBucket()
  const file = bucket.file(key)

  const [url] = await file.getSignedUrl({
    action: 'read',
    expires: Date.now() + expiresInSeconds * 1000,
  })

  return url
}
```

**Maximum expiry: 7 days (604,800 seconds)**

**Recommended expiry times:**
- Quick exports (immediate download): 1 hour (3600s)
- Background exports: 24 hours (86400s)
- Export history: 7 days (604800s)

**Security best practices:**
- Always transmit signed URLs over HTTPS
- Set minimum necessary expiry time
- Use impersonated credentials (no private keys stored)
- Limit signed URL generation rate (prevent abuse)

#### Upload Optimization for Large Files

**For very large exports (> 100MB), use streaming upload:**

```typescript
import { Storage } from '@google-cloud/storage'
import { pipeline } from 'stream/promises'

async function streamToGCS(
  dataStream: Readable,
  filename: string,
  contentType: string,
  folder: string
): Promise<{ key: string; url: string }> {
  const storage = new Storage()
  const bucket = storage.bucket(process.env.GCS_BUCKET!)

  const key = `${folder}/${filename}`
  const file = bucket.file(key)

  const writeStream = file.createWriteStream({
    metadata: {
      contentType,
      metadata: {
        uploadDate: new Date().toISOString()
      }
    },
    resumable: true  // Enable resumable uploads for large files
  })

  // Pipe data stream directly to GCS
  await pipeline(dataStream, writeStream)

  // Generate signed URL
  const [url] = await file.getSignedUrl({
    action: 'read',
    expires: Date.now() + 24 * 60 * 60 * 1000
  })

  return { key, url }
}
```

**Benefits of streaming upload:**
- Never loads full file into memory
- Supports files larger than available RAM
- Automatic retry on network errors
- Progress monitoring possible

#### Automatic Cleanup with Lifecycle Policies

**Set GCS object lifecycle rules for automatic cleanup:**

```typescript
// Script to configure bucket lifecycle
import { Storage } from '@google-cloud/storage'

async function configureBucketLifecycle() {
  const storage = new Storage()
  const bucket = storage.bucket(process.env.GCS_BUCKET!)

  await bucket.setMetadata({
    lifecycle: {
      rule: [
        {
          action: { type: 'Delete' },
          condition: {
            age: 7,  // Delete files older than 7 days
            matchesPrefix: ['exports/']  // Only affect exports folder
          }
        }
      ]
    }
  })
}
```

**Alternative: Manual cleanup job:**

```typescript
// Scheduled cleanup job (run daily via Cloud Scheduler)
async function cleanupOldExports() {
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

  // Find expired export jobs
  const expiredJobs = await prisma.exportJob.findMany({
    where: {
      createdAt: { lt: sevenDaysAgo },
      downloadUrl: { not: null }
    }
  })

  // Delete from GCS
  const keys = expiredJobs
    .map(job => extractKeyFromUrl(job.downloadUrl))
    .filter(Boolean)

  await storageService.deleteFiles(keys)

  // Update database
  await prisma.exportJob.updateMany({
    where: {
      id: { in: expiredJobs.map(j => j.id) }
    },
    data: {
      downloadUrl: null,
      status: 'expired'
    }
  })
}
```

### 5. Error Handling and Resilience

#### Retry Logic for Failed Exports

**Exponential backoff pattern:**

```typescript
interface RetryConfig {
  maxAttempts: number
  baseDelay: number  // milliseconds
  maxDelay: number
  factor: number  // exponential factor
}

async function withRetry<T>(
  fn: () => Promise<T>,
  config: RetryConfig = {
    maxAttempts: 3,
    baseDelay: 1000,
    maxDelay: 30000,
    factor: 2
  }
): Promise<T> {
  let lastError: Error

  for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error

      // Don't retry on non-retryable errors
      if (isNonRetryableError(error)) {
        throw error
      }

      if (attempt === config.maxAttempts) {
        throw error
      }

      // Calculate delay with exponential backoff + jitter
      const exponentialDelay = Math.min(
        config.baseDelay * Math.pow(config.factor, attempt - 1),
        config.maxDelay
      )
      const jitter = Math.random() * 1000  // Add 0-1s random jitter
      const delay = exponentialDelay + jitter

      console.warn(`Retry attempt ${attempt}/${config.maxAttempts} after ${delay}ms`, {
        error: error.message
      })

      await sleep(delay)
    }
  }

  throw lastError!
}

function isNonRetryableError(error: any): boolean {
  // Don't retry on client errors (4xx)
  if (error.statusCode >= 400 && error.statusCode < 500) {
    return true
  }

  // Don't retry on validation errors
  if (error.name === 'ValidationError') {
    return true
  }

  return false
}
```

**Usage in export worker:**

```typescript
// Wrap database queries with retry
const batch = await withRetry(() =>
  prisma.contact.findMany({
    take: BATCH_SIZE,
    skip: cursor ? 1 : 0,
    cursor: cursor ? { id: cursor } : undefined,
    where: { tenantId }
  })
)

// Wrap GCS uploads with retry
const uploadResult = await withRetry(() =>
  storageService.uploadFile(buffer, filename, contentType, folder)
)
```

#### Partial Export Recovery

**Strategy: Checkpoint progress during export**

```typescript
interface ExportCheckpoint {
  jobId: string
  lastProcessedId: string
  processedCount: number
  timestamp: Date
}

// Save checkpoint every 1000 records
async function processExportWithCheckpoints(jobId: string) {
  let cursor: string | undefined
  let processedCount = 0
  const CHECKPOINT_INTERVAL = 1000

  try {
    while (true) {
      const batch = await prisma.contact.findMany({
        take: BATCH_SIZE,
        skip: cursor ? 1 : 0,
        cursor: cursor ? { id: cursor } : undefined,
        where: { tenantId }
      })

      if (batch.length === 0) break

      // Process batch...
      for (const record of batch) {
        yield record
        processedCount++

        // Save checkpoint
        if (processedCount % CHECKPOINT_INTERVAL === 0) {
          await saveCheckpoint({
            jobId,
            lastProcessedId: record.id,
            processedCount,
            timestamp: new Date()
          })
        }
      }

      cursor = batch[batch.length - 1].id
      if (batch.length < BATCH_SIZE) break
    }

  } catch (error) {
    // On failure, checkpoint allows resume
    console.error('Export failed, checkpoint saved for resume', {
      jobId,
      processedCount
    })
    throw error
  }
}

// Resume from checkpoint
async function resumeExport(jobId: string) {
  const checkpoint = await loadCheckpoint(jobId)

  if (checkpoint) {
    console.log(`Resuming export from record ${checkpoint.lastProcessedId}`)
    // Continue from last processed ID
    return processExportWithCheckpoints(jobId, checkpoint.lastProcessedId)
  }

  return processExportWithCheckpoints(jobId)
}
```

**Cloud Tasks automatic retry:**

Cloud Tasks provides built-in retry with exponential backoff. Configure in queue:

```typescript
// Queue configuration handles retries automatically
{
  maxAttempts: 3,
  minBackoff: '30s',
  maxBackoff: '300s',
  maxDoublings: 3
}
```

**Retry behavior:**
- 1st retry: 30s delay
- 2nd retry: 60s delay (doubled)
- 3rd retry: 120s delay (doubled)
- After 3 failures: task moves to dead letter queue

#### User Notification Strategies

**1. Real-time status updates (polling):**

Already covered in Background Jobs section - poll every 2-3 seconds.

**2. Email notification on completion:**

```typescript
import { sendEmail } from '../services/email.service'

// After export completes
async function notifyExportComplete(jobId: string) {
  const job = await prisma.exportJob.findUnique({
    where: { id: jobId },
    include: { user: true }
  })

  if (job.status === 'completed') {
    await sendEmail({
      to: job.user.email,
      subject: 'Your export is ready',
      template: 'export-complete',
      data: {
        downloadUrl: job.downloadUrl,
        expiresAt: job.expiresAt,
        recordCount: job.totalRecords
      }
    })
  }
}
```

**3. WebSocket for real-time updates (advanced):**

```typescript
// Server-side: Emit status updates via Socket.IO
io.to(`user:${userId}`).emit('export:progress', {
  jobId,
  status: 'processing',
  processedRecords: 5000,
  totalRecords: 10000,
  progress: 50
})

io.to(`user:${userId}`).emit('export:complete', {
  jobId,
  downloadUrl,
  recordCount: 10000
})

// Client-side: Listen for updates
socket.on('export:progress', (data) => {
  updateProgressBar(data.progress)
})

socket.on('export:complete', (data) => {
  showDownloadButton(data.downloadUrl)
})
```

#### Error Handling Patterns

**1. Graceful degradation:**

```typescript
try {
  // Try background job
  const job = await createBackgroundExport(type, filters)
  return { jobId: job.id, status: 'pending' }
} catch (error) {
  // Fall back to synchronous export for small datasets
  if (estimatedRecords < 1000) {
    console.warn('Background job failed, falling back to sync export')
    return await generateSyncExport(type, filters)
  }
  throw error
}
```

**2. Circuit breaker for database:**

```typescript
import CircuitBreaker from 'opossum'

const dbCircuitBreaker = new CircuitBreaker(
  async (query) => prisma.$queryRaw(query),
  {
    timeout: 30000,  // 30s timeout
    errorThresholdPercentage: 50,
    resetTimeout: 30000
  }
)

dbCircuitBreaker.fallback(() => {
  throw new Error('Database temporarily unavailable')
})

// Use in export
const batch = await dbCircuitBreaker.fire(query)
```

**3. Structured error responses:**

```typescript
class ExportError extends Error {
  constructor(
    message: string,
    public code: string,
    public retryable: boolean,
    public details?: any
  ) {
    super(message)
  }
}

// Usage
if (recordCount > MAX_EXPORT_SIZE) {
  throw new ExportError(
    'Export too large',
    'EXPORT_TOO_LARGE',
    false,
    { recordCount, maxSize: MAX_EXPORT_SIZE }
  )
}

// Error handler
fastify.setErrorHandler((error, req, reply) => {
  if (error instanceof ExportError) {
    return reply.code(400).send({
      error: error.code,
      message: error.message,
      retryable: error.retryable,
      details: error.details
    })
  }

  // Unknown error
  return reply.code(500).send({ error: 'INTERNAL_ERROR' })
})
```

### Recommended Implementation Roadmap

#### Phase 2A: Quick Win (1-2 days)

**Goal:** Fix current download bug, support up to 5k records

1. Fix frontend blob download (already covered in Phase 1)
2. Replace in-memory cache with GCS uploads
3. Keep synchronous flow (no background jobs yet)

**Changes:**
- Modify export service to upload to GCS
- Return signed URL instead of relative path
- Add basic error handling

**Supports:** Up to 5k records, ~1MB file size

#### Phase 2B: Streaming Support (2-3 days)

**Goal:** Support 10k-50k records efficiently

1. Implement Prisma cursor pagination
2. Add CSV/JSON streaming with fast-csv
3. Stream directly to GCS (no buffering)

**Changes:**
- Create database stream generator
- Integrate @autotelic/fastify-stream-to-csv or fast-csv
- Stream upload to GCS

**Supports:** Up to 50k records, ~10MB file size

#### Phase 3: Background Jobs (3-5 days)

**Goal:** Support 100k+ records with async processing

1. Add ExportJob database model
2. Integrate Cloud Tasks queue
3. Implement worker endpoint
4. Add frontend polling

**Changes:**
- Create export job schema
- Set up Cloud Tasks queue
- Build worker with streaming + GCS upload
- Add polling UI component

**Supports:** 100k+ records, any file size, concurrent exports

#### Phase 4: Production Hardening (2-3 days)

**Goal:** Resilience, monitoring, cleanup

1. Add retry logic with exponential backoff
2. Implement checkpoint-based recovery
3. Set up GCS lifecycle policy
4. Add monitoring and alerts

**Changes:**
- Wrap operations with retry logic
- Add checkpoint system
- Configure GCS auto-cleanup
- Set up error tracking (Sentry)

**Result:** Production-ready export system

### Recommended Configuration Values

Based on research and best practices:

```typescript
// Export configuration
const EXPORT_CONFIG = {
  // Batch processing
  BATCH_SIZE: 1000,  // Records per database query

  // File size limits
  MAX_SYNC_RECORDS: 1000,  // Above this, use background job
  MAX_EXPORT_RECORDS: 100000,  // Hard limit per export
  MAX_FILE_SIZE_MB: 500,  // Maximum export file size

  // Timeouts
  SYNC_EXPORT_TIMEOUT_MS: 30000,  // 30s for sync exports
  WORKER_TIMEOUT_MS: 600000,  // 10min for background workers

  // GCS
  SIGNED_URL_EXPIRY_SECONDS: 86400,  // 24 hours
  EXPORT_RETENTION_DAYS: 7,

  // Rate limiting
  MAX_EXPORTS_PER_USER_PER_HOUR: 5,
  MAX_CONCURRENT_EXPORTS_PER_TENANT: 3,

  // Cloud Tasks
  QUEUE_MAX_DISPATCHES_PER_SECOND: 10,
  QUEUE_MAX_CONCURRENT_DISPATCHES: 5,
  QUEUE_MAX_RETRY_ATTEMPTS: 3,

  // Retry logic
  RETRY_BASE_DELAY_MS: 1000,
  RETRY_MAX_DELAY_MS: 30000,
  RETRY_MAX_ATTEMPTS: 3,

  // Polling
  FRONTEND_POLL_INTERVAL_MS: 2000,  // 2 seconds

  // Memory management
  NODE_MAX_OLD_SPACE_SIZE_MB: 2048,  // For export workers
  CHECKPOINT_INTERVAL_RECORDS: 1000
}
```

---

## Configuration Issues Found

### Missing Environment Variables

**Required for GCS exports:**
- `GCP_PROJECT_ID` - Not set in backend/.env
- `GOOGLE_APPLICATION_CREDENTIALS` - May be using default credentials

**Check:**
```bash
# Backend already has
GCS_BUCKET=zorah-crm-uploads

# May need to add
GCP_PROJECT_ID=your-project-id
```

**Note:** When running on Google Cloud Run, default credentials are used automatically. For local development, may need to set `GOOGLE_APPLICATION_CREDENTIALS` to service account JSON path.

### Current Storage Service Status

- ✅ `@google-cloud/storage` package installed (v7.18.0)
- ✅ Storage service implemented (`backend/src/services/storage.service.ts`)
- ✅ Supports file upload, signed URLs, deletion
- ✅ GCS bucket configured (`zorah-crm-uploads`)
- ❌ **NOT USED** for data exports currently

**Storage service is ready to use** - just needs integration into export flow.

---

## Sources

### Code Analysis
- Backend export service: `backend/src/modules/settings/data-management.service.ts`
- Backend export routes: `backend/src/modules/settings/data-management.routes.ts`
- Frontend export UI: `frontend/src/pages/settings/DataManagementPage.tsx`
- Frontend API config: `frontend/src/lib/api.ts`
- Storage service: `backend/src/services/storage.service.ts`
- Backend package.json: `backend/package.json`

### Streaming & CSV
- [@autotelic/fastify-stream-to-csv](https://www.npmjs.com/package/@autotelic/fastify-stream-to-csv) - Fastify CSV streaming plugin
- [GitHub - ShivamJoker/NodeJS-CSV-Stream](https://github.com/ShivamJoker/NodeJS-CSV-Stream) - PSQL streaming benchmarks
- [How to Stream Large Files with Node.js Streams in NestJS](https://www.telerik.com/blogs/how-stream-large-files-handle-data-efficiently-nodejs-streams-nestjs)
- [Processing 1 Million SQL Rows to CSV using Node.js Streams](https://dev.to/danielevilela/processing-1-million-sql-rows-to-csv-using-nodejs-streams-3in2)
- [Processing millions of records to CSV using Node.js Streams](https://dev.to/timiadesoji/streaming-millions-of-records-from-mysql-in-nodejs-1d4i)
- [How to process large CSV files with node.js without going out of memory](https://pkvpraveen.medium.com/how-to-process-large-csv-files-with-node-js-without-going-out-of-memory-e646202d3ecf)
- [Fast-CSV Documentation](https://c2fo.github.io/fast-csv/)
- [Top 5 fast-csv Code Examples | Snyk](https://snyk.io/advisor/npm-package/fast-csv/example)

### JSON Streaming
- [Process streaming JSON with Node.js](https://medium.com/@Jekrb/process-streaming-json-with-node-js-d6530cde72e9)
- [stream-json npm package](https://www.npmjs.com/package/stream-json)
- [Parsing And Serializing Large Datasets Using Newline-Delimited JSON](https://www.bennadel.com/blog/3233-parsing-and-serializing-large-datasets-using-newline-delimited-json-in-node-js.htm)
- [GitHub - max-mapper/ndjson](https://github.com/max-mapper/ndjson) - NDJSON streaming library

### Prisma Pagination
- [Pagination (Reference) | Prisma Documentation](https://www.prisma.io/docs/orm/prisma-client/queries/pagination) - Official Prisma cursor pagination docs
- [Efficient Pagination With Prisma | Mark Skelton](https://mskelton.dev/blog/efficient-prisma-pagination)
- [Query optimization using Prisma Optimize](https://www.prisma.io/docs/orm/prisma-client/queries/query-optimization-performance)
- [Boosting Query Performance in Prisma ORM: The Impact of Indexing](https://medium.com/@manojbicte/boosting-query-performance-in-prisma-orm-the-impact-of-indexing-on-large-datasets-a55b1972ca72)

### Google Cloud Tasks
- [Understand Cloud Tasks | Google Cloud Documentation](https://docs.cloud.google.com/tasks/docs/dual-overview) - Official Cloud Tasks overview
- [Executing asynchronous tasks | Cloud Run](https://docs.cloud.google.com/run/docs/triggering/using-tasks)
- [Enqueue functions with Cloud Tasks - Firebase](https://firebase.google.com/docs/functions/task-functions)
- [Google Cloud Tasks: Efficient Management of Async and Distributed Tasks](https://junifia.ca/en/blog/google-cloud-tasks-efficient-management-of-async-and-distributed-tasks/)

### Google Cloud Storage
- [Signed URLs | Cloud Storage | Google Cloud Documentation](https://docs.cloud.google.com/storage/docs/access-control/signed-urls) - Official signed URL docs
- [Best practices for Cloud Storage](https://docs.cloud.google.com/storage/docs/best-practices)
- [About Cloud Storage objects](https://docs.cloud.google.com/storage/docs/objects)
- [Google Cloud Storage best practices](https://hadoopjournal.wordpress.com/2020/09/04/google-cloud-storage-best-practices/)

### Error Handling & Retry Logic
- [Node.js Advanced Patterns: Implementing Robust Retry Logic](https://v-checha.medium.com/advanced-node-js-patterns-implementing-robust-retry-logic-656cf70f8ee9)
- [Building Resilient Systems with API Retry Mechanisms in Node.js](https://medium.com/@devharshgupta.com/building-resilient-systems-with-api-retry-mechanisms-in-node-js-a-guide-to-handling-failure-d6d9021b172a)
- [Building Resilient Node.js Services with Exponential Backoff](https://medium.com/@mnnasik7/building-resilient-node-js-services-with-exponential-backoff-5334fa5a3f7e)
- [5 Tips for Effective Retry Logic in Node.js APIs](https://article.arunangshudas.com/5-tips-for-effective-retry-logic-in-node-js-apis-cfb5cfb8dfab)

### Memory Management & Performance
- [Node.js — Understanding and Tuning Memory](https://nodejs.org/en/learn/diagnostics/memory/understanding-and-tuning-memory) - Official Node.js docs
- [Node.js 20+ memory management in containers](https://developers.redhat.com/articles/2025/10/10/nodejs-20-memory-management-containers)
- [Data batching in NodeJS](https://medium.com/@rusieshvili.joni/data-batching-in-nodejs-a38e92aee910)
- [Optimizing Memory Management in Node.js Production Applications](https://medium.com/@ansujain/optimizing-memory-management-in-node-js-production-applications-a-comprehensive-guide-74a0df620768)

### Background Jobs & Polling
- [Building a Job Queue System with Node.js, Bull, and Neon Postgres](https://neon.com/guides/nodejs-queue-system)
- [GitHub - actionhero/node-resque](https://github.com/actionhero/node-resque) - Node.js background jobs with Redis
- [Creating a non-blocking Polling system in Node.js](https://medium.com/@xaviergeerinck/creating-a-non-blocking-polling-system-in-node-js-with-settimeout-and-eventemitter-4aaa098d25cb)

---

## Metadata

**Confidence breakdown:**
- Root cause identification: HIGH - Code analysis clearly shows relative path issue
- Quick fix approach: HIGH - Frontend blob download is standard pattern
- Cloud storage approach: HIGH - Storage service already exists and configured
- Streaming patterns: HIGH - Official Prisma docs, verified fast-csv usage
- Cloud Tasks architecture: HIGH - Official Google Cloud documentation
- Best practices: MEDIUM - Based on web research and industry patterns
- Performance recommendations: MEDIUM - Based on community experiences, not benchmarked for this specific app

**Research date:** 2026-01-20
**Valid until:** ~60 days (architecture patterns are stable, specific library versions may change)

**Next steps:**
1. Implement Phase 1 quick fix (frontend blob download)
2. Test with various export sizes
3. Implement Phase 2A (GCS integration)
4. Implement Phase 2B (streaming for 10k+ records)
5. Plan Phase 3 (background jobs) based on actual usage patterns
6. Monitor and tune batch sizes, timeouts based on production metrics
