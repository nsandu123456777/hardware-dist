# Phase 1.2: Queue Infrastructure (BullMQ)

## Context

This phase sets up the BullMQ queue system for processing Marketing Hub background jobs. This is critical infrastructure that will be used for:
- Research agent execution (scheduled and on-demand)
- Creative generation (AI-powered)
- Campaign delivery (email batch sending)
- Inquiry processing (classification and routing)

**Reference Documents**:
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/06-TASK-EXECUTION.md` - Full queue architecture

## Existing Patterns

The codebase already uses BullMQ for some features. Check:
- `backend/src/jobs/` - Existing job processors
- Look for existing queue configurations to follow patterns

## Tasks

### Task 1: Create Marketing Hub Queue Configuration

Create the queue definitions with priority levels:
- `marketing-hub-high` - Urgent: inquiry auto-response, critical alerts
- `marketing-hub-normal` - Standard: campaign processing, creative generation
- `marketing-hub-low` - Background: research agents, analytics

### Task 2: Create Queue Service

Implement a service class that handles:
- Adding jobs to queues
- Getting queue stats
- Pausing/resuming queues
- Metrics collection

### Task 3: Create Base Processor Class

Create an abstract base processor that:
- Handles tenant context initialization
- Logs job start/completion
- Tracks metrics
- Handles errors uniformly

### Task 4: Create Job Type Definitions

Define TypeScript interfaces for all Marketing Hub job types:
- ResearchAgentJob
- InsightGenerationJob
- CreativeGenerationJob
- CampaignDeliveryJob
- InquiryProcessingJob
- etc.

### Task 5: Create Dead Letter Queue Handler

Implement DLQ handling:
- Store failed jobs with context
- Alert on repeated failures
- Allow manual retry

## File Structure

```
backend/src/modules/automotive/marketing-hub/
├── queues/
│   ├── index.ts                    # Export all queue components
│   ├── queue.config.ts             # Queue definitions and options
│   ├── queue.service.ts            # Queue management service
│   ├── queue.types.ts              # Job type definitions
│   ├── dead-letter.handler.ts      # DLQ processing
│   └── processors/
│       ├── index.ts                # Export all processors
│       └── base.processor.ts       # Abstract base processor
```

## Implementation Details

### Queue Configuration (queue.config.ts)

```typescript
import { QueueOptions, JobsOptions } from 'bullmq';

export const QUEUE_NAMES = {
  HIGH_PRIORITY: 'marketing-hub-high',
  NORMAL_PRIORITY: 'marketing-hub-normal',
  LOW_PRIORITY: 'marketing-hub-low',
  DEAD_LETTER: 'marketing-hub-dlq',
} as const;

export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 1000,
  },
  removeOnComplete: { count: 1000, age: 24 * 3600 },
  removeOnFail: false, // Keep for DLQ processing
};

export const QUEUE_OPTIONS: QueueOptions = {
  defaultJobOptions: DEFAULT_JOB_OPTIONS,
};

// Job type constants
export const JOB_TYPES = {
  // Research
  RUN_RESEARCH_AGENT: 'run_research_agent',
  GENERATE_INSIGHT: 'generate_insight',

  // Creatives
  GENERATE_CREATIVE: 'generate_creative',
  CHECK_BRAND_COMPLIANCE: 'check_brand_compliance',

  // Campaigns
  PROCESS_CAMPAIGN: 'process_campaign',
  SEND_CAMPAIGN_BATCH: 'send_campaign_batch',
  UPDATE_CAMPAIGN_METRICS: 'update_campaign_metrics',

  // Inquiries
  PROCESS_INQUIRY: 'process_inquiry',
  CLASSIFY_INQUIRY: 'classify_inquiry',
  GENERATE_AUTO_RESPONSE: 'generate_auto_response',

  // Analytics
  AGGREGATE_METRICS: 'aggregate_metrics',
  REFRESH_MATERIALIZED_VIEWS: 'refresh_materialized_views',
} as const;
```

### Queue Service (queue.service.ts)

```typescript
import { Queue, Worker, Job } from 'bullmq';
import { Redis } from 'ioredis';

export class MarketingHubQueueService {
  private queues: Map<string, Queue> = new Map();
  private workers: Map<string, Worker> = new Map();
  private redis: Redis;

  constructor() {
    this.redis = new Redis(process.env.REDIS_URL!);
    this.initializeQueues();
  }

  private initializeQueues() {
    for (const queueName of Object.values(QUEUE_NAMES)) {
      const queue = new Queue(queueName, {
        connection: this.redis,
        ...QUEUE_OPTIONS,
      });
      this.queues.set(queueName, queue);
    }
  }

  async addJob<T>(
    queueName: string,
    jobType: string,
    data: T,
    options?: JobsOptions
  ): Promise<Job<T>> {
    const queue = this.queues.get(queueName);
    if (!queue) throw new Error(`Queue ${queueName} not found`);

    return queue.add(jobType, data, {
      ...DEFAULT_JOB_OPTIONS,
      ...options,
    });
  }

  async addHighPriorityJob<T>(jobType: string, data: T, options?: JobsOptions) {
    return this.addJob(QUEUE_NAMES.HIGH_PRIORITY, jobType, data, options);
  }

  async addNormalPriorityJob<T>(jobType: string, data: T, options?: JobsOptions) {
    return this.addJob(QUEUE_NAMES.NORMAL_PRIORITY, jobType, data, options);
  }

  async addLowPriorityJob<T>(jobType: string, data: T, options?: JobsOptions) {
    return this.addJob(QUEUE_NAMES.LOW_PRIORITY, jobType, data, options);
  }

  async getQueueStats(queueName: string) {
    const queue = this.queues.get(queueName);
    if (!queue) return null;

    return {
      waiting: await queue.getWaitingCount(),
      active: await queue.getActiveCount(),
      completed: await queue.getCompletedCount(),
      failed: await queue.getFailedCount(),
      delayed: await queue.getDelayedCount(),
    };
  }

  async pauseQueue(queueName: string) {
    const queue = this.queues.get(queueName);
    if (queue) await queue.pause();
  }

  async resumeQueue(queueName: string) {
    const queue = this.queues.get(queueName);
    if (queue) await queue.resume();
  }
}
```

### Base Processor (processors/base.processor.ts)

```typescript
import { Job, Worker } from 'bullmq';
import { PrismaClient } from '@prisma/client';

export interface TenantJobData {
  tenantId: string;
  branchId?: string;
  userId?: string;
}

export abstract class BaseProcessor<T extends TenantJobData> {
  protected prisma: PrismaClient;
  protected worker: Worker;

  constructor(
    protected queueName: string,
    protected jobType: string,
    protected concurrency: number = 5
  ) {
    this.prisma = new PrismaClient();
    this.initWorker();
  }

  private initWorker() {
    this.worker = new Worker(
      this.queueName,
      async (job: Job<T>) => {
        if (job.name !== this.jobType) return;
        return this.processJob(job);
      },
      {
        concurrency: this.concurrency,
        connection: new Redis(process.env.REDIS_URL!),
      }
    );

    this.worker.on('completed', (job) => this.onCompleted(job));
    this.worker.on('failed', (job, err) => this.onFailed(job!, err));
  }

  protected abstract process(data: T): Promise<any>;

  private async processJob(job: Job<T>) {
    const startTime = Date.now();
    const { tenantId, branchId } = job.data;

    logger.info({
      jobId: job.id,
      jobType: this.jobType,
      tenantId,
      branchId,
    }, 'Starting job');

    try {
      const result = await this.process(job.data);

      // Log success
      await this.logJobCompletion(job, startTime, true);

      return result;
    } catch (error) {
      await this.logJobCompletion(job, startTime, false, error as Error);
      throw error;
    }
  }

  private async logJobCompletion(
    job: Job<T>,
    startTime: number,
    success: boolean,
    error?: Error
  ) {
    const duration = Date.now() - startTime;

    await this.prisma.marketingHubAuditLog.create({
      data: {
        tenantId: job.data.tenantId,
        branchId: job.data.branchId,
        entityType: 'job',
        entityId: job.id!,
        action: success ? 'job_completed' : 'job_failed',
        details: {
          jobType: this.jobType,
          duration,
          error: error?.message,
        },
      },
    });

    // Update metrics
    jobDurationHistogram.observe(
      { job_type: this.jobType, status: success ? 'success' : 'failure' },
      duration / 1000
    );
  }

  protected onCompleted(job: Job<T>) {
    logger.info({ jobId: job.id, jobType: this.jobType }, 'Job completed');
  }

  protected onFailed(job: Job<T>, error: Error) {
    logger.error({ jobId: job.id, jobType: this.jobType, error }, 'Job failed');
  }
}
```

### Job Types (queue.types.ts)

```typescript
import { TenantJobData } from './processors/base.processor';

// Research Jobs
export interface RunResearchAgentJob extends TenantJobData {
  agentId: string;
  runId: string;
  params?: Record<string, unknown>;
}

// Creative Jobs
export interface GenerateCreativeJob extends TenantJobData {
  promotionalOfferId: string;
  channel: 'email' | 'sms' | 'whatsapp' | 'social';
  format: string;
  brandIdentityId?: string;
}

// Campaign Jobs
export interface ProcessCampaignJob extends TenantJobData {
  campaignId: string;
}

export interface SendCampaignBatchJob extends TenantJobData {
  campaignId: string;
  batchNumber: number;
  recipientIds: string[];
}

// Inquiry Jobs
export interface ProcessInquiryJob extends TenantJobData {
  inquiryId: string;
}

export interface ClassifyInquiryJob extends TenantJobData {
  inquiryId: string;
  content: string;
  source: string;
}

export interface GenerateAutoResponseJob extends TenantJobData {
  inquiryId: string;
}

// Analytics Jobs
export interface AggregateMetricsJob extends TenantJobData {
  metricType: string;
  dateRange: { start: Date; end: Date };
}
```

## Validation Checklist

- [ ] Queue service can add jobs to all priority levels
- [ ] Base processor handles tenant context correctly
- [ ] Job completion is logged to audit table
- [ ] Failed jobs are properly tracked
- [ ] Queue stats are accessible
- [ ] TypeScript types are exported correctly
