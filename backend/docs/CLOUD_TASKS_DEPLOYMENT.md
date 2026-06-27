# Cloud Tasks Deployment Guide

## Discovery Summary (2024-12-31)

### Current State

| Component | Status | Notes |
|-----------|--------|-------|
| Cloud Tasks API | **NOT ENABLED** | `cloudtasks.googleapis.com` disabled in GCP |
| Cloud Scheduler API | **NOT ENABLED** | `cloudscheduler.googleapis.com` disabled in GCP |
| Cloud Tasks Queues | **NOT CREATED** | No queues exist in `us-central1` |
| Cloud Scheduler Jobs | **NOT CREATED** | No scheduler jobs exist |
| Service Account | **NOT CREATED** | No `cloud-tasks` service account found |
| Environment Variables | **NOT SET** | GCP vars empty in `.env` |
| Local Fallback | **WORKING** | Tested successfully with `curl` |

### Cloud Run Services (Deployed)

| Service | Region | URL |
|---------|--------|-----|
| chatwoot | europe-west1 | https://chatwoot-172002652372.europe-west1.run.app |
| tww-platform | europe-west1 | https://tww-platform-172002652372.europe-west1.run.app |

**Note:** Cloud Run is in `europe-west1` but Cloud Tasks code defaults to `us-central1`. Consider aligning regions.

---

## Step-by-Step Setup Instructions

### 1. Enable Required APIs

```bash
# Set project
export GCP_PROJECT_ID=zorah-tww-platform

# Enable Cloud Tasks API
gcloud services enable cloudtasks.googleapis.com --project=$GCP_PROJECT_ID

# Enable Cloud Scheduler API
gcloud services enable cloudscheduler.googleapis.com --project=$GCP_PROJECT_ID
```

### 2. Create Cloud Tasks Queues

Option A: Use the setup script:
```bash
cd /Users/joecronje/zorah_crm/backend
GCP_PROJECT_ID=zorah-tww-platform GCP_LOCATION=europe-west1 node scripts/setup-cloud-tasks.js
```

Option B: Manual creation:
```bash
export GCP_PROJECT_ID=zorah-tww-platform
export GCP_LOCATION=europe-west1

# Email Sync Queue
gcloud tasks queues create email-sync \
  --project=$GCP_PROJECT_ID \
  --location=$GCP_LOCATION \
  --max-dispatches-per-second=10 \
  --max-concurrent-dispatches=5 \
  --max-attempts=3 \
  --min-backoff=5s \
  --max-backoff=60s

# Sequence Steps Queue
gcloud tasks queues create sequence-steps \
  --project=$GCP_PROJECT_ID \
  --location=$GCP_LOCATION \
  --max-dispatches-per-second=20 \
  --max-concurrent-dispatches=10 \
  --max-attempts=3 \
  --min-backoff=60s \
  --max-backoff=600s

# Bulk Operations Queue
gcloud tasks queues create bulk-operations \
  --project=$GCP_PROJECT_ID \
  --location=$GCP_LOCATION \
  --max-dispatches-per-second=2 \
  --max-concurrent-dispatches=2 \
  --max-attempts=1
```

### 3. Create Service Account

```bash
export GCP_PROJECT_ID=zorah-tww-platform

# Create service account
gcloud iam service-accounts create zorah-tasks \
  --display-name="Zorah CRM Tasks" \
  --project=$GCP_PROJECT_ID

# Grant Cloud Tasks Enqueuer role (to create tasks)
gcloud projects add-iam-policy-binding $GCP_PROJECT_ID \
  --member="serviceAccount:zorah-tasks@$GCP_PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/cloudtasks.enqueuer"

# Grant Cloud Run Invoker role (to call task endpoints)
gcloud projects add-iam-policy-binding $GCP_PROJECT_ID \
  --member="serviceAccount:zorah-tasks@$GCP_PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/run.invoker"
```

### 4. Create Cloud Scheduler Job

```bash
export GCP_PROJECT_ID=zorah-tww-platform
export GCP_LOCATION=europe-west1
export CLOUD_RUN_URL=https://tww-platform-172002652372.europe-west1.run.app

# Create scheduler job for email sync (every 5 minutes)
gcloud scheduler jobs create http email-sync-trigger \
  --schedule="*/5 * * * *" \
  --uri="$CLOUD_RUN_URL/tasks/trigger-all-syncs" \
  --http-method=POST \
  --headers="Content-Type=application/json" \
  --message-body="{}" \
  --oidc-service-account-email=zorah-tasks@$GCP_PROJECT_ID.iam.gserviceaccount.com \
  --location=$GCP_LOCATION \
  --project=$GCP_PROJECT_ID \
  --time-zone="UTC"
```

### 5. Update Environment Variables

Add to `.env`:
```bash
# Google Cloud Tasks Configuration
GCP_PROJECT_ID=zorah-tww-platform
GCP_LOCATION=europe-west1
CLOUD_TASKS_SERVICE_URL=https://tww-platform-172002652372.europe-west1.run.app
CLOUD_TASKS_SERVICE_ACCOUNT=zorah-tasks@zorah-tww-platform.iam.gserviceaccount.com
```

### 6. Redeploy Application

After updating environment variables, redeploy to Cloud Run:
```bash
# Build and deploy (adjust to your deployment process)
gcloud run deploy tww-platform \
  --source . \
  --region=europe-west1 \
  --project=zorah-tww-platform \
  --set-env-vars="GCP_PROJECT_ID=zorah-tww-platform,GCP_LOCATION=europe-west1,CLOUD_TASKS_SERVICE_URL=https://tww-platform-172002652372.europe-west1.run.app,CLOUD_TASKS_SERVICE_ACCOUNT=zorah-tasks@zorah-tww-platform.iam.gserviceaccount.com"
```

---

## Code Architecture

### Configuration (`/src/config/cloudTasks.ts`)

```typescript
export const cloudTasksConfig = {
  projectId: process.env.GCP_PROJECT_ID || '',
  location: process.env.GCP_LOCATION || 'us-central1',
  serviceUrl: process.env.CLOUD_TASKS_SERVICE_URL || '',
  serviceAccountEmail: process.env.CLOUD_TASKS_SERVICE_ACCOUNT || '',

  queues: {
    emailSync: 'email-sync',
    sequenceSteps: 'sequence-steps',
    bulkOperations: 'bulk-operations',
  }
}

// Returns false if running locally without GCP config
export function isCloudTasksConfigured(): boolean {
  const url = cloudTasksConfig.serviceUrl;
  return !!(url && !url.includes('localhost'));
}
```

### Task Service (`/src/jobs/taskService.ts`)

The service automatically falls back to local HTTP calls when Cloud Tasks is not configured:

```typescript
export async function createTask(queueName: string, endpoint: string, payload: object) {
  if (!isCloudTasksConfigured()) {
    // Local fallback - execute immediately via HTTP
    await executeLocalTask(endpoint, payload);
    return { local: true };
  }

  // Production - create Cloud Tasks job
  const client = new CloudTasksClient();
  // ... create task in GCP
}
```

### Task Endpoints (`/src/modules/tasks/tasks.routes.ts`)

| Endpoint | Purpose |
|----------|---------|
| `POST /tasks/email-sync` | Syncs emails for a single connection |
| `POST /tasks/trigger-all-syncs` | Triggers sync for ALL active connections |
| `POST /tasks/sequence-step` | Executes a sequence step for enrollment |
| `POST /tasks/bulk-operation` | Handles bulk import/export/delete |

---

## Verification Commands

After setup, verify everything is configured:

```bash
# Check APIs are enabled
gcloud services list --enabled --project=zorah-tww-platform | grep -E "cloudtasks|cloudscheduler"

# Check queues exist
gcloud tasks queues list --project=zorah-tww-platform --location=europe-west1

# Check scheduler job exists
gcloud scheduler jobs list --project=zorah-tww-platform --location=europe-west1

# Check service account exists
gcloud iam service-accounts list --project=zorah-tww-platform | grep zorah-tasks

# Test scheduler job manually
gcloud scheduler jobs run email-sync-trigger --project=zorah-tww-platform --location=europe-west1
```

---

## Troubleshooting

### "API not enabled" Error
Run: `gcloud services enable cloudtasks.googleapis.com --project=zorah-tww-platform`

### Tasks Not Being Created
Check that `CLOUD_TASKS_SERVICE_URL` doesn't contain `localhost` - this triggers local fallback mode.

### Scheduler Not Triggering
1. Verify the scheduler job exists and is not paused
2. Check that the service account has `roles/run.invoker`
3. View logs: `gcloud logging read "resource.type=cloud_scheduler_job" --project=zorah-tww-platform`

### Authentication Errors
Ensure the service account has both:
- `roles/cloudtasks.enqueuer` (to create tasks)
- `roles/run.invoker` (to invoke Cloud Run endpoints)

---

## Local Development

For local development, Cloud Tasks automatically falls back to direct HTTP calls. No GCP configuration needed.

Test the local fallback:
```bash
# Start the backend
cd /Users/joecronje/zorah_crm/backend
npm run dev

# Trigger email sync
curl -X POST http://localhost:4000/tasks/trigger-all-syncs \
  -H "Content-Type: application/json" \
  -d '{}'
```

Expected response: `{"success":true,"queued":N,"failed":0,"total":N}`
