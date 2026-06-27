# Google Cloud Storage Setup

## Overview

Zorah CRM uses Google Cloud Storage (GCS) for file uploads including:
- User avatar images
- Future: Email attachments, document storage

The system uses **presigned URLs** for direct client-to-GCS uploads, avoiding file pass-through on the server.

## Architecture

```
┌─────────────┐     1. Request upload URL      ┌─────────────┐
│   Frontend  │ ─────────────────────────────> │   Backend   │
│             │ <───────────────────────────── │             │
│             │     2. Return presigned URL    │             │
│             │                                └─────────────┘
│             │     3. Upload file directly
│             │ ─────────────────────────────> ┌─────────────┐
│             │ <───────────────────────────── │     GCS     │
│             │     4. Upload complete         │   Bucket    │
│             │                                └─────────────┘
│             │     5. Update profile with URL
│             │ ─────────────────────────────> ┌─────────────┐
│             │ <───────────────────────────── │   Backend   │
└─────────────┘     6. Confirm                 └─────────────┘
```

## Prerequisites

- Google Cloud project with billing enabled
- `gcloud` CLI installed and authenticated
- Cloud Run service deployed

## Setup Steps

### 1. Create the GCS Bucket

```bash
# Set variables
BUCKET_NAME="zorah-crm-uploads"
REGION="europe-west1"  # Match your Cloud Run region
PROJECT_ID="your-project-id"

# Create bucket
gsutil mb -p $PROJECT_ID -l $REGION gs://$BUCKET_NAME
```

### 2. Configure CORS

Create a CORS configuration file:

```bash
cat > /tmp/cors.json << 'EOF'
[
  {
    "origin": [
      "https://your-domain.com",
      "https://*.your-domain.com",
      "http://localhost:3000",
      "http://localhost:5173"
    ],
    "method": ["GET", "PUT", "POST", "DELETE", "HEAD"],
    "responseHeader": [
      "Content-Type",
      "Content-Length",
      "Content-MD5",
      "Authorization",
      "x-goog-resumable"
    ],
    "maxAgeSeconds": 3600
  }
]
EOF

# Apply CORS policy
gsutil cors set /tmp/cors.json gs://$BUCKET_NAME

# Verify
gsutil cors get gs://$BUCKET_NAME
```

### 3. Enable Uniform Bucket-Level Access

```bash
gsutil uniformbucketlevelaccess set on gs://$BUCKET_NAME
```

### 4. Grant Service Account Permissions

```bash
# Your Cloud Run service account
SERVICE_ACCOUNT="your-service@your-project.iam.gserviceaccount.com"

# Grant object admin (create, read, delete)
gsutil iam ch serviceAccount:$SERVICE_ACCOUNT:objectAdmin gs://$BUCKET_NAME

# Also grant to compute service account if used
COMPUTE_SA="PROJECT_NUMBER-compute@developer.gserviceaccount.com"
gsutil iam ch serviceAccount:$COMPUTE_SA:objectAdmin gs://$BUCKET_NAME
```

### 5. Enable Public Read Access

For avatar images to be accessible without authentication:

```bash
gsutil iam ch allUsers:objectViewer gs://$BUCKET_NAME
```

**Note:** This makes all objects in the bucket publicly readable. For sensitive files, use signed URLs for read access instead.

### 6. Update Cloud Run Environment

```bash
gcloud run services update YOUR_SERVICE_NAME \
  --region=europe-west1 \
  --update-env-vars="GCS_BUCKET=$BUCKET_NAME"
```

### 7. Update Local Environment

Add to your `.env`:

```env
GCS_BUCKET=zorah-crm-uploads
```

For local development with GCS (optional):

```env
GCP_PROJECT_ID=your-project-id
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GCS_BUCKET` | Yes | `zorah-uploads` | GCS bucket name |
| `GCP_PROJECT_ID` | No* | - | GCP project ID |
| `GOOGLE_APPLICATION_CREDENTIALS` | No* | - | Path to service account JSON |
| `MAX_FILE_SIZE` | No | `52428800` | Max file size in bytes (50MB) |
| `STORAGE_URL_EXPIRY` | No | `3600` | Signed URL expiry in seconds |

*On Cloud Run, credentials are provided automatically via the metadata server.

## Storage Service API

### Check if Storage is Configured

```typescript
import { isStorageConfigured } from '@/services/storage.service';

if (!isStorageConfigured()) {
  throw new Error('File storage is not configured');
}
```

### Generate Upload URL

```typescript
import { getUploadUrl } from '@/services/storage.service';

const result = await getUploadUrl(
  'avatar.jpg',           // filename
  'image/jpeg',           // content type
  'avatars/user-123'      // folder (optional)
);

// Result:
// {
//   uploadUrl: 'https://storage.googleapis.com/...?X-Goog-Signature=...',
//   key: 'avatars/user-123/2024-01-01/abc123.jpg',
//   expiresIn: 900
// }
```

### Get Public URL

```typescript
import { getFileUrl } from '@/services/storage.service';

const url = await getFileUrl('avatars/user-123/2024-01-01/abc123.jpg');
// Returns: https://storage.googleapis.com/bucket/avatars/...
```

### Delete File

```typescript
import { deleteFile } from '@/services/storage.service';

await deleteFile('avatars/user-123/2024-01-01/abc123.jpg');
```

## File Organization

Files are organized by type and user:

```
gs://zorah-crm-uploads/
├── avatars/
│   └── {userId}/
│       └── {date}/
│           └── {uuid}.{ext}
├── attachments/
│   └── {tenantId}/
│       └── {date}/
│           └── {uuid}.{ext}
└── documents/
    └── {tenantId}/
        └── {folderId}/
            └── {uuid}.{ext}
```

## Allowed File Types

### Images
- `image/jpeg`
- `image/png`
- `image/gif`
- `image/webp`
- `image/svg+xml`

### Documents
- `application/pdf`
- `application/msword`
- `application/vnd.openxmlformats-officedocument.wordprocessingml.document`
- `application/vnd.ms-excel`
- `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- `text/plain`
- `text/csv`

## Error Handling

The storage service provides graceful degradation:

1. **Storage not configured**: Returns user-friendly error message
2. **Upload fails**: Logged with details, returns error to client
3. **Delete fails**: Logged but doesn't block profile updates

Example error response:

```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "File storage is not configured. Please contact your administrator."
  }
}
```

## Security Considerations

1. **Presigned URLs expire** - Upload URLs are valid for 15 minutes
2. **Content-Type validation** - Only allowed MIME types are accepted
3. **File size limits** - Configurable max file size (default 50MB)
4. **Tenant isolation** - Files are organized by tenant/user ID
5. **No server-side file handling** - Files go directly to GCS

## Monitoring

Check bucket usage:

```bash
# Storage size
gsutil du -s gs://$BUCKET_NAME

# List recent uploads
gsutil ls -l gs://$BUCKET_NAME/avatars/ | tail -20
```

## Troubleshooting

### "File storage is not configured"

Check that either:
- `GCP_PROJECT_ID` is set, OR
- `GOOGLE_APPLICATION_CREDENTIALS` is set, OR
- Running on Cloud Run with proper service account

### CORS Errors

Verify CORS policy:
```bash
gsutil cors get gs://$BUCKET_NAME
```

Ensure your frontend origin is in the allowed list.

### Permission Denied

Check service account has `objectAdmin` role:
```bash
gsutil iam get gs://$BUCKET_NAME
```

### Upload URL Expired

Upload URLs expire after 15 minutes. Request a new URL if the upload takes too long.

## Complete Setup Script

```bash
#!/bin/bash
# GCS Setup for Zorah CRM

BUCKET_NAME="zorah-crm-uploads"
REGION="europe-west1"
PROJECT_ID="your-project-id"
SERVICE_ACCOUNT="your-sa@your-project.iam.gserviceaccount.com"

# Create bucket
gsutil mb -p $PROJECT_ID -l $REGION gs://$BUCKET_NAME

# Configure CORS
cat > /tmp/cors.json << 'EOF'
[
  {
    "origin": ["https://your-domain.com", "http://localhost:5173"],
    "method": ["GET", "PUT", "POST", "DELETE", "HEAD"],
    "responseHeader": ["Content-Type", "Content-Length", "Content-MD5", "Authorization", "x-goog-resumable"],
    "maxAgeSeconds": 3600
  }
]
EOF
gsutil cors set /tmp/cors.json gs://$BUCKET_NAME

# Enable uniform access
gsutil uniformbucketlevelaccess set on gs://$BUCKET_NAME

# Grant permissions
gsutil iam ch serviceAccount:$SERVICE_ACCOUNT:objectAdmin gs://$BUCKET_NAME
gsutil iam ch allUsers:objectViewer gs://$BUCKET_NAME

# Update Cloud Run
gcloud run services update YOUR_SERVICE \
  --region=$REGION \
  --update-env-vars="GCS_BUCKET=$BUCKET_NAME"

echo "GCS setup complete!"
echo "Bucket: gs://$BUCKET_NAME"
echo "Public URL: https://storage.googleapis.com/$BUCKET_NAME/"
```
