# Campaign Queue Architecture with BullMQ

**Domain:** Email campaign execution with AWS SES
**Researched:** 2026-01-25
**Confidence:** HIGH (BullMQ docs), MEDIUM (SES integration patterns)

## Summary

Architecture for processing email campaigns using BullMQ with Redis, designed for the existing Zorah CRM Node.js/Fastify/PostgreSQL stack. Uses separate queues for different email types, hierarchical job flows for campaign-to-send relationships, and rate limiting to respect AWS SES quotas.

**Primary pattern:** Campaign parent job spawns individual send jobs via BullMQ Flows, with global rate limiting and priority-based processing.

## Queue Design

### Separate Queues by Type

Three queues with distinct characteristics:

```typescript
// src/jobs/emailQueues.ts
import { Queue } from 'bullmq';
import { redisConnection } from '../config/redis';

// Queue 1: Transactional (highest priority)
export const transactionalQueue = new Queue('email:transactional', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 1000 },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  },
});

// Queue 2: Triggered marketing (medium priority)
export const triggeredQueue = new Queue('email:triggered', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: 500,
    removeOnFail: 2000,
  },
});

// Queue 3: Bulk campaigns (lowest priority)
export const campaignQueue = new Queue('email:campaign', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: 'exponential', delay: 10000 },
    removeOnComplete: 100,
    removeOnFail: 1000,
  },
});
```

**Why separate queues:** Different priorities, retry policies, and rate limits. Transactional emails bypass campaign rate limits.

### Priority Levels Within Queues

For triggered queue, use job-level priorities (1-2,097,152, lower = higher):

```typescript
// High-value triggered email (e.g., abandoned cart)
await triggeredQueue.add('send-email', emailData, {
  priority: 1,
});

// Standard triggered email (e.g., welcome series)
await triggeredQueue.add('send-email', emailData, {
  priority: 100,
});

// Low-priority nurture
await triggeredQueue.add('send-email', emailData, {
  priority: 1000,
});
```

**Note:** Priority adds `O(log n)` complexity. Use sparingly within triggered queue only.

### Rate Limiting with BullMQ

**Global rate limiting** applies across all workers for a queue:

```typescript
// src/jobs/workers/campaignWorker.ts
import { Worker } from 'bullmq';

const campaignWorker = new Worker(
  'email:campaign',
  async (job) => {
    // Process individual send job
    await sendEmailViaSES(job.data);
  },
  {
    connection: redisConnection,
    concurrency: 10,
    limiter: {
      max: 14,        // Max 14 emails per second
      duration: 1000, // SES default rate limit
    },
  }
);
```

**AWS SES rate limits:**
- **Sandbox:** 1 email/sec, 200/day
- **Production (default):** 14 emails/sec, 50,000/day
- **Custom:** Request increases via AWS Service Quotas

**BullMQ behavior:** Jobs exceeding rate limits stay in "waiting" state, not failed. Rate limit is global—10 workers with `max: 14` still process only 14/sec total.

### Dynamic Rate Limiting for SES Throttling

Handle AWS SES `Throttling` errors (429) with manual rate limiting:

```typescript
import { Worker, WaitingChildrenError, UnrecoverableError } from 'bullmq';

const campaignWorker = new Worker(
  'email:campaign',
  async (job) => {
    try {
      await sendEmailViaSES(job.data);
    } catch (error) {
      if (error.code === 'Throttling' || error.statusCode === 429) {
        // Pause queue for 60 seconds
        await campaignWorker.rateLimit(60000);
        throw Worker.RateLimitError();
      }

      // Permanent failures (invalid email, etc.)
      if (error.code === 'InvalidParameterValue') {
        throw new UnrecoverableError(error.message);
      }

      // Transient failures - let retry logic handle
      throw error;
    }
  },
  {
    connection: redisConnection,
    limiter: { max: 14, duration: 1000 },
  }
);
```

**Key methods:**
- `worker.rateLimit(duration)` - Manually pause processing
- `Worker.RateLimitError()` - Return job to waiting (preserves retry count)
- `UnrecoverableError` - Skip retries, move directly to failed

## Batch Sending

### Campaign Job Structure

Use **BullMQ Flows** for parent-child relationships:

```typescript
// src/jobs/campaignService.ts
import { FlowProducer } from 'bullmq';

const flowProducer = new FlowProducer({ connection: redisConnection });

export async function queueCampaign(campaignId: string, recipients: string[]) {
  const BATCH_SIZE = 1000;
  const batches = chunkArray(recipients, BATCH_SIZE);

  // Create child jobs for each batch
  const children = batches.map((batch, idx) => ({
    name: 'send-batch',
    queueName: 'email:campaign',
    data: {
      campaignId,
      recipients: batch,
      batchIndex: idx,
    },
    opts: {
      priority: 1000, // Lower priority for bulk
    },
  }));

  // Parent job waits for all children
  await flowProducer.add({
    name: 'campaign-execution',
    queueName: 'email:campaign-parent',
    data: {
      campaignId,
      totalRecipients: recipients.length,
      totalBatches: batches.length,
    },
    children,
  });
}

function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}
```

**Why 1,000 per batch:** Balances job overhead vs progress granularity. Adjust based on email size.

### Progress Tracking

Track campaign progress via parent job:

```typescript
// Parent worker aggregates results
const parentWorker = new Worker(
  'email:campaign-parent',
  async (job) => {
    // Wait for children (automatic in BullMQ Flows)
    const childResults = await job.getChildrenValues();

    const stats = {
      sent: 0,
      failed: 0,
      bounced: 0,
    };

    Object.values(childResults).forEach((result: any) => {
      stats.sent += result.sent;
      stats.failed += result.failed;
      stats.bounced += result.bounced;
    });

    // Update campaign status in DB
    await prisma.campaign.update({
      where: { id: job.data.campaignId },
      data: {
        status: 'completed',
        sentCount: stats.sent,
        failedCount: stats.failed,
        bouncedCount: stats.bounced,
        completedAt: new Date(),
      },
    });

    return stats;
  },
  { connection: redisConnection }
);
```

**BullMQ Flow behavior:**
- Parent stays in "waiting-children" state until all children complete
- `getChildrenValues()` returns map of child job IDs to results
- Removing parent cascades to all children

### Memory-Efficient Processing

Process batches one recipient at a time:

```typescript
const campaignWorker = new Worker(
  'email:campaign',
  async (job) => {
    const { campaignId, recipients, batchIndex } = job.data;

    const stats = { sent: 0, failed: 0, bounced: 0 };

    for (let i = 0; i < recipients.length; i++) {
      const recipient = recipients[i];

      try {
        await sendEmailViaSES({
          to: recipient,
          campaignId,
        });
        stats.sent++;

        // Update progress every 100 emails
        if (i % 100 === 0) {
          await job.updateProgress({
            batchIndex,
            processed: i + 1,
            total: recipients.length,
          });
        }
      } catch (error) {
        stats.failed++;
        // Log individual failures but don't fail entire batch
        logger.error({ campaignId, recipient, error }, 'Email send failed');
      }
    }

    return stats;
  },
  {
    connection: redisConnection,
    concurrency: 10,
    limiter: { max: 14, duration: 1000 },
  }
);
```

**Why not spawn 1 job per email:** 10,000 recipient campaign = 10,000 Redis operations. Batching reduces overhead.

## Retry Logic

### Exponential Backoff for Transient Failures

```typescript
export const transactionalQueue = new Queue('email:transactional', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 4, // 1 initial + 3 retries
    backoff: {
      type: 'exponential',
      delay: 2000, // 2s, 4s, 8s, 16s
    },
  },
});
```

**Formula:** `delay = 2^(attempts - 1) * 2000ms`
- Attempt 1: Immediate
- Attempt 2: 2s delay
- Attempt 3: 4s delay
- Attempt 4: 8s delay
- Attempt 5: 16s delay

### Custom Backoff with Jitter

Prevent thundering herd when SES recovers:

```typescript
// src/jobs/workers/campaignWorker.ts
const campaignWorker = new Worker(
  'email:campaign',
  processEmail,
  {
    connection: redisConnection,
    settings: {
      backoffStrategy: (attemptsMade: number, type: string, err: Error) => {
        // Custom logic for specific errors
        if (err.message.includes('Throttling')) {
          // Longer backoff for rate limit errors
          return Math.pow(2, attemptsMade) * 10000; // 10s, 20s, 40s
        }

        if (err.message.includes('ServiceUnavailable')) {
          // Exponential with jitter
          const baseDelay = Math.pow(2, attemptsMade) * 5000;
          const jitter = Math.random() * 0.3; // 0-30% jitter
          return baseDelay * (1 + jitter);
        }

        // Default exponential
        return Math.pow(2, attemptsMade) * 1000;
      },
    },
  }
);
```

### Dead Letter Queue Pattern

Move permanently failed jobs to separate queue:

```typescript
import { Queue, Worker, UnrecoverableError } from 'bullmq';

const dlq = new Queue('email:dead-letter', {
  connection: redisConnection,
});

const campaignWorker = new Worker(
  'email:campaign',
  async (job) => {
    try {
      await sendEmailViaSES(job.data);
    } catch (error) {
      // Permanent failures
      if (
        error.code === 'InvalidParameterValue' ||
        error.code === 'MessageRejected' ||
        error.message.includes('blacklisted')
      ) {
        throw new UnrecoverableError(error.message);
      }
      throw error;
    }
  },
  { connection: redisConnection }
);

// Listen for failed events
campaignWorker.on('failed', async (job, err) => {
  if (!job) return;

  // Move to DLQ if retries exhausted or unrecoverable
  if (
    job.attemptsMade >= (job.opts.attempts || 1) ||
    err instanceof UnrecoverableError
  ) {
    await dlq.add('failed-email', {
      originalQueue: 'email:campaign',
      jobId: job.id,
      jobName: job.name,
      data: job.data,
      error: {
        message: err.message,
        stack: err.stack,
      },
      attemptsMade: job.attemptsMade,
      timestamp: new Date().toISOString(),
    });

    logger.error(
      { jobId: job.id, error: err.message },
      'Job moved to dead letter queue'
    );
  }
});
```

**Process DLQ separately:**

```typescript
const dlqWorker = new Worker(
  'email:dead-letter',
  async (job) => {
    // Store in database for investigation
    await prisma.failedEmail.create({
      data: {
        campaignId: job.data.data.campaignId,
        recipient: job.data.data.to,
        errorMessage: job.data.error.message,
        attempts: job.data.attemptsMade,
        failedAt: new Date(job.data.timestamp),
        metadata: job.data,
      },
    });

    // Optional: Alert ops team
    if (job.data.originalQueue === 'email:transactional') {
      await alertOpsTeam(job.data);
    }
  },
  {
    connection: redisConnection,
    concurrency: 5,
  }
);
```

## Concurrency Settings

### Worker Configuration

```typescript
// High-priority, low-volume
const transactionalWorker = new Worker(
  'email:transactional',
  processEmail,
  {
    connection: redisConnection,
    concurrency: 20, // Process 20 emails in parallel
    limiter: {
      max: 50,       // No rate limit (uses separate SES pool)
      duration: 1000,
    },
  }
);

// Medium-priority, medium-volume
const triggeredWorker = new Worker(
  'email:triggered',
  processEmail,
  {
    connection: redisConnection,
    concurrency: 15,
    limiter: {
      max: 20,
      duration: 1000,
    },
  }
);

// Low-priority, high-volume
const campaignWorker = new Worker(
  'email:campaign',
  processEmail,
  {
    connection: redisConnection,
    concurrency: 10,
    limiter: {
      max: 14,       // Respect SES default quota
      duration: 1000,
    },
  }
);
```

**Concurrency principle:** "The local concurrency factor is a worker option that determines how many jobs are allowed to be processed concurrently" per worker instance.

### Scaling Strategy

**Single server (development):**
```typescript
// One worker per queue, moderate concurrency
const workers = [
  new Worker('email:transactional', processEmail, { concurrency: 10 }),
  new Worker('email:triggered', processEmail, { concurrency: 10 }),
  new Worker('email:campaign', processEmail, { concurrency: 10 }),
];
```

**Multiple servers (production):**
```typescript
// src/workers/emailWorker.ts
// Deploy 3 instances, each runs all workers
const workers = [
  new Worker('email:transactional', processEmail, { concurrency: 20 }),
  new Worker('email:triggered', processEmail, { concurrency: 15 }),
  new Worker('email:campaign', processEmail, { concurrency: 10 }),
];

// Total capacity: 60 transactional, 45 triggered, 30 campaign
// Rate limits still enforced globally via Redis
```

**Best practice:** Multiple worker instances provide both concurrency AND high availability. If one instance crashes, others continue processing.

### Memory Considerations

```typescript
const campaignWorker = new Worker(
  'email:campaign',
  async (job) => {
    // BAD: Loads entire campaign into memory
    // const campaign = await prisma.campaign.findUnique({
    //   where: { id: job.data.campaignId },
    //   include: { recipients: true } // Could be 100,000 records
    // });

    // GOOD: Process batch only, fetch template once
    const template = await prisma.emailTemplate.findUnique({
      where: { id: job.data.templateId },
    });

    for (const recipient of job.data.recipients) {
      const html = renderTemplate(template.html, recipient);
      await sendEmailViaSES({ to: recipient.email, html });
    }
  },
  {
    connection: redisConnection,
    concurrency: 10,
  }
);
```

**Memory limit calculation:**
- Average email size: 50KB (HTML + attachments)
- Concurrency: 10
- Memory per worker: ~500KB + Node.js overhead
- Safe for Node.js default heap (2GB)

## Integration with Existing Cloud Tasks

Zorah CRM currently uses Google Cloud Tasks. Migration path:

### Option 1: Replace Cloud Tasks with BullMQ

**Pros:**
- Unified queue system
- Better retry control
- Local development easier (Redis only)

**Cons:**
- Requires Redis infrastructure
- Different deployment model

### Option 2: Hybrid Approach

Use BullMQ for email campaigns, keep Cloud Tasks for other jobs:

```typescript
// Cloud Tasks for existing workflows
await queueEmailSync({ connectionId });
await queueSequenceStep({ enrollmentId });

// BullMQ for campaign execution
await campaignQueue.add('campaign', { campaignId });
```

**Recommendation:** Start with hybrid. BullMQ excels at high-volume batch processing; Cloud Tasks works well for scheduled/triggered jobs.

## Sources

**HIGH confidence:**
- [BullMQ Rate Limiting](https://docs.bullmq.io/guide/rate-limiting) - Rate limiting configuration
- [BullMQ Prioritized Jobs](https://docs.bullmq.io/guide/jobs/prioritized) - Priority configuration
- [BullMQ Retrying Failing Jobs](https://docs.bullmq.io/guide/retrying-failing-jobs) - Retry strategies
- [AWS SES Service Quotas](https://docs.aws.amazon.com/ses/latest/dg/quotas.html) - SES rate limits
- [AWS SES Throttling Errors](https://docs.aws.amazon.com/ses/latest/dg/manage-sending-quotas-errors.html) - Error handling

**MEDIUM confidence:**
- [BullMQ Demystified: DLQs](https://towardsdev.com/bullmq-demystified-queue-names-job-names-and-dead-letter-queues-dlqs-explained-a2bf3f723af0) - Dead letter queue pattern
- [OneUpTime BullMQ Guide](https://oneuptime.com/blog/post/2026-01-06-nodejs-job-queue-bullmq-redis/view) - Job queue patterns
