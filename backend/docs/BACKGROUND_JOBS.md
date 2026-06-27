# Background Jobs System (Google Cloud Tasks)

## Overview

Zorah CRM uses Google Cloud Tasks for background job processing, providing:

- **True Serverless**: Scales to zero when not in use
- **Pay-per-use**: ~$0.40 per million tasks
- **No Infrastructure**: No Redis/queue servers to manage
- **Native GCP Integration**: Seamless with Cloud Run deployment
- **Automatic Retries**: Configurable retry policies with exponential backoff

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│  Cloud          │     │  Cloud          │     │  Cloud Run      │
│  Scheduler      │────▶│  Tasks          │────▶│  /tasks/*       │
│  (cron triggers)│     │  (job queue)    │     │  (HTTP handlers)│
└─────────────────┘     └─────────────────┘     └─────────────────┘
        │                       ▲
        │                       │
        │                 ┌─────────────────┐
        └────────────────▶│  CRM API        │
          (every 5 min)   │  (creates tasks)│
                          └─────────────────┘
```

### Components

1. **Cloud Scheduler**: Triggers periodic jobs (email sync every 5 minutes)
2. **Cloud Tasks**: Queues, schedules, and retries HTTP requests
3. **Cloud Run**: Processes tasks via HTTP endpoints

## Queues

| Queue | Purpose | Rate Limit | Concurrency | Retries |
|-------|---------|------------|-------------|---------|
| `email-sync` | IMAP inbox synchronization | 10/sec | 5 | 3 (5s-60s backoff) |
| `sequence-steps` | Sequence email execution | 20/sec | 10 | 3 (60s-600s backoff) |
| `bulk-operations` | Import/export/bulk delete | 2/sec | 2 | 1 (no retry) |

## Task Endpoints

All task endpoints are under `/tasks/`:

| Endpoint | Purpose | Triggered By |
|----------|---------|--------------|
| `POST /tasks/email-sync` | Sync single connection or queue all | Cloud Tasks |
| `POST /tasks/sequence-step` | Execute sequence step (send email) | Cloud Tasks |
| `POST /tasks/bulk-operation` | Run bulk import/export/delete | Cloud Tasks |
| `POST /tasks/trigger-all-syncs` | Queue syncs for all connections | Cloud Scheduler |
| `GET /tasks/health` | Health check | Monitoring |

### Endpoint Security

- **Production**: Requires OIDC token from service account
- **Development**: Allows requests with `X-CloudTasks-Local` header

## Setup Guide

### 1. Prerequisites

- GCP account with billing enabled
- `gcloud` CLI installed and authenticated
- Cloud Run service deployed

### 2. Environment Variables

Add to your `.env` file:

```env
# Required for Cloud Tasks
GCP_PROJECT_ID=your-project-id
GCP_LOCATION=us-central1
CLOUD_TASKS_SERVICE_URL=https://your-crm-api.run.app
CLOUD_TASKS_SERVICE_ACCOUNT=zorah-tasks@your-project.iam.gserviceaccount.com
```

### 3. Create Cloud Tasks Queues

Run the setup script:

```bash
export GCP_PROJECT_ID=your-project-id
npm run setup:gcp-queues
```

Or manually:

```bash
# Email sync queue
gcloud tasks queues create email-sync \
  --project=YOUR_PROJECT \
  --location=us-central1 \
  --max-dispatches-per-second=10 \
  --max-concurrent-dispatches=5 \
  --max-attempts=3 \
  --min-backoff=5s \
  --max-backoff=60s

# Sequence steps queue
gcloud tasks queues create sequence-steps \
  --project=YOUR_PROJECT \
  --location=us-central1 \
  --max-dispatches-per-second=20 \
  --max-concurrent-dispatches=10 \
  --max-attempts=3 \
  --min-backoff=60s \
  --max-backoff=600s

# Bulk operations queue
gcloud tasks queues create bulk-operations \
  --project=YOUR_PROJECT \
  --location=us-central1 \
  --max-dispatches-per-second=2 \
  --max-concurrent-dispatches=2 \
  --max-attempts=1
```

### 4. Create Service Account

```bash
# Create service account
gcloud iam service-accounts create zorah-tasks \
  --display-name="Zorah CRM Tasks" \
  --project=YOUR_PROJECT

# Grant Cloud Tasks Enqueuer role
gcloud projects add-iam-policy-binding YOUR_PROJECT \
  --member="serviceAccount:zorah-tasks@YOUR_PROJECT.iam.gserviceaccount.com" \
  --role="roles/cloudtasks.enqueuer"

# Grant Cloud Run Invoker role
gcloud projects add-iam-policy-binding YOUR_PROJECT \
  --member="serviceAccount:zorah-tasks@YOUR_PROJECT.iam.gserviceaccount.com" \
  --role="roles/run.invoker"
```

### 5. Create Cloud Scheduler Job

For automatic email sync every 5 minutes:

```bash
gcloud scheduler jobs create http email-sync-trigger \
  --schedule="*/5 * * * *" \
  --uri="https://YOUR_CLOUD_RUN_URL/tasks/trigger-all-syncs" \
  --http-method=POST \
  --oidc-service-account-email=zorah-tasks@YOUR_PROJECT.iam.gserviceaccount.com \
  --location=us-central1 \
  --project=YOUR_PROJECT \
  --description="Triggers email sync for all active connections"
```

## Local Development

In local development, Cloud Tasks functionality is simulated:

1. When `GCP_PROJECT_ID` is not set, tasks execute synchronously
2. The task service makes HTTP calls to `localhost:4000/tasks/*`
3. No GCP infrastructure required for development

```bash
# Just run the API server - tasks execute immediately
npm run dev
```

## Creating Tasks Programmatically

### Queue an Email Sync

```typescript
import { queueEmailSync } from './jobs';

// Queue sync for a specific connection
await queueEmailSync({
  connectionId: 'connection-uuid',
  tenantId: 'tenant-uuid',
});

// Queue sync for all connections
await queueEmailSync({
  connectionId: 'all',
  tenantId: 'all',
});
```

### Queue a Sequence Step

```typescript
import { queueSequenceStep } from './jobs';

// Queue a step with a 3-day delay
await queueSequenceStep(
  {
    enrollmentId: 'enrollment-uuid',
    stepId: 'step-uuid',
    contactId: 'contact-uuid',
    tenantId: 'tenant-uuid',
  },
  3 * 24 * 60 * 60 // delay in seconds
);
```

### Queue a Bulk Operation

```typescript
import { queueBulkOperation } from './jobs';

await queueBulkOperation({
  operation: 'import',
  entityType: 'contacts',
  tenantId: 'tenant-uuid',
  userId: 'user-uuid',
  data: { /* operation-specific data */ },
});
```

## Error Handling

### Return Codes

- **2xx**: Success - task completed (won't retry)
- **4xx**: Permanent failure - task failed permanently (won't retry)
- **5xx**: Transient failure - Cloud Tasks will retry based on queue config

### Task Retries

| Queue | Max Attempts | Backoff |
|-------|--------------|---------|
| email-sync | 3 | 5s → 10s → 20s → 40s → 60s |
| sequence-steps | 3 | 60s → 120s → 240s → 480s → 600s |
| bulk-operations | 1 | None |

### Error Updates

When email sync fails:
- Connection status is updated to `error`
- Error message is stored in `lastError`
- Error count is incremented

## Monitoring

### Cloud Console

View queues and task history:
```
https://console.cloud.google.com/cloudtasks?project=YOUR_PROJECT
```

### Cloud Logging

Filter task execution logs:
```
resource.type="cloud_run_revision"
jsonPayload.message=~"task"
```

Or filter by task type:
```
jsonPayload.msg=~"email sync"
jsonPayload.msg=~"sequence step"
```

### Alerting

Set up alerts for:
- High task failure rate
- Queue backlog growing
- Scheduler job failures

## Cost Estimation

Cloud Tasks pricing: ~$0.40 per million tasks

| Scenario | Tasks/Month | Estimated Cost |
|----------|-------------|----------------|
| 100 users, 5 connections each | ~4.3M | ~$1.72 |
| 1,000 users, 5 connections each | ~43M | ~$17.20 |
| 10,000 users, 5 connections each | ~430M | ~$172 |

Formula:
```
Monthly Tasks = (connections × syncs_per_day × 30) + sequence_emails + bulk_ops
Cost = Monthly Tasks × $0.0000004
```

## Troubleshooting

### Tasks Not Executing

1. **Check queue exists**:
   ```bash
   gcloud tasks queues list --project=YOUR_PROJECT --location=us-central1
   ```

2. **Check Cloud Run is accessible**:
   ```bash
   curl https://YOUR_CLOUD_RUN_URL/tasks/health
   ```

3. **Check IAM permissions**:
   ```bash
   gcloud projects get-iam-policy YOUR_PROJECT \
     --filter="bindings.members:zorah-tasks@"
   ```

4. **Check Cloud Run logs**:
   ```bash
   gcloud logging read "resource.type=cloud_run_revision" \
     --project=YOUR_PROJECT --limit=50
   ```

### Tasks Stuck in Queue

1. Check rate limits aren't exceeded
2. Verify Cloud Run has sufficient instances
3. Look for 5xx errors in logs

### Local Development Issues

1. Ensure API server is running (`npm run dev`)
2. Check console for task execution logs
3. Verify `GCP_PROJECT_ID` is NOT set (triggers local mode)

## File Structure

```
src/
├── config/
│   └── cloudTasks.ts       # Cloud Tasks client & configuration
├── jobs/
│   ├── index.ts            # Public exports
│   ├── types.ts            # Job payload types
│   └── taskService.ts      # Task creation service
└── modules/
    └── tasks/
        └── tasks.routes.ts # HTTP handlers for tasks

scripts/
└── setup-cloud-tasks.js    # GCP queue setup script
```

## Migration from BullMQ

This implementation replaces the previous BullMQ/Redis system:

| Old (BullMQ) | New (Cloud Tasks) |
|--------------|-------------------|
| `src/jobs/queues.ts` | `src/jobs/taskService.ts` |
| `src/jobs/workers.ts` | `src/modules/tasks/tasks.routes.ts` |
| `src/jobs/processors/*` | Integrated into `tasks.routes.ts` |
| `src/worker.ts` | Removed (HTTP endpoints handle tasks) |
| `src/config/redis.ts` | `src/config/cloudTasks.ts` |
| Redis server required | No infrastructure needed |
| Separate worker process | Same Cloud Run instance |

## Security Considerations

1. **OIDC Authentication**: Tasks are authenticated using service account tokens
2. **Network Isolation**: Cloud Tasks can only reach your Cloud Run URL
3. **Audit Logging**: All task executions are logged
4. **Rate Limiting**: Prevents runaway task creation

## Best Practices

1. **Idempotent Tasks**: Design tasks to be safe to retry
2. **Timeouts**: Keep tasks under 30 minutes (Cloud Tasks limit)
3. **Payload Size**: Keep payloads under 100KB
4. **Task Names**: Use unique names for deduplication
5. **Error Handling**: Return 5xx only for transient failures
