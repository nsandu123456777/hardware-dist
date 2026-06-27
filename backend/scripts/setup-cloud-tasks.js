#!/usr/bin/env node

/**
 * Google Cloud Tasks Queue Setup Script
 *
 * Creates and configures Cloud Tasks queues in GCP for background job processing.
 *
 * Prerequisites:
 * - gcloud CLI installed and authenticated
 * - GCP_PROJECT_ID environment variable set
 * - Appropriate IAM permissions (Cloud Tasks Admin)
 *
 * Usage:
 *   export GCP_PROJECT_ID=your-project-id
 *   node scripts/setup-cloud-tasks.js
 *
 * Or use npm script:
 *   npm run setup:gcp-queues
 */

import { execSync } from 'child_process';

// Configuration
const PROJECT_ID = process.env.GCP_PROJECT_ID;
const LOCATION = process.env.GCP_LOCATION || 'us-central1';

// Validate environment
if (!PROJECT_ID) {
  console.error('\x1b[31mError: GCP_PROJECT_ID environment variable is required\x1b[0m');
  console.log('\nUsage:');
  console.log('  export GCP_PROJECT_ID=your-project-id');
  console.log('  node scripts/setup-cloud-tasks.js');
  process.exit(1);
}

/**
 * Queue definitions with rate limits and retry configuration
 * These should match the configuration in src/config/cloudTasks.ts
 */
const queues = [
  {
    name: 'email-sync',
    description: 'Email synchronization from connected IMAP accounts',
    rateLimits: {
      maxDispatchesPerSecond: 10,
      maxConcurrentDispatches: 5,
    },
    retryConfig: {
      maxAttempts: 3,
      minBackoff: '5s',
      maxBackoff: '60s',
    },
  },
  {
    name: 'sequence-steps',
    description: 'Sequence email step execution',
    rateLimits: {
      maxDispatchesPerSecond: 20,
      maxConcurrentDispatches: 10,
    },
    retryConfig: {
      maxAttempts: 3,
      minBackoff: '60s',
      maxBackoff: '600s',
    },
  },
  {
    name: 'bulk-operations',
    description: 'Bulk import/export/delete operations',
    rateLimits: {
      maxDispatchesPerSecond: 2,
      maxConcurrentDispatches: 2,
    },
    retryConfig: {
      maxAttempts: 1,
    },
  },
];

/**
 * Execute a gcloud command and return the output
 */
function execGcloud(command, options = {}) {
  try {
    return execSync(command, {
      encoding: 'utf-8',
      stdio: options.silent ? 'pipe' : 'inherit',
      ...options,
    });
  } catch (error) {
    if (options.ignoreError) {
      return null;
    }
    throw error;
  }
}

/**
 * Check if a queue exists
 */
function queueExists(queueName) {
  try {
    execGcloud(
      `gcloud tasks queues describe ${queueName} --project=${PROJECT_ID} --location=${LOCATION}`,
      { silent: true }
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Create or update a queue
 */
function setupQueue(queue) {
  const exists = queueExists(queue.name);
  const action = exists ? 'update' : 'create';

  console.log(`\n${exists ? 'Updating' : 'Creating'} queue: ${queue.name}`);
  console.log(`  Description: ${queue.description}`);
  console.log(`  Rate: ${queue.rateLimits.maxDispatchesPerSecond}/sec, ${queue.rateLimits.maxConcurrentDispatches} concurrent`);
  console.log(`  Retries: ${queue.retryConfig.maxAttempts} attempts`);

  const command = [
    `gcloud tasks queues ${action} ${queue.name}`,
    `--project=${PROJECT_ID}`,
    `--location=${LOCATION}`,
    `--max-dispatches-per-second=${queue.rateLimits.maxDispatchesPerSecond}`,
    `--max-concurrent-dispatches=${queue.rateLimits.maxConcurrentDispatches}`,
    `--max-attempts=${queue.retryConfig.maxAttempts}`,
  ];

  if (queue.retryConfig.minBackoff) {
    command.push(`--min-backoff=${queue.retryConfig.minBackoff}`);
  }
  if (queue.retryConfig.maxBackoff) {
    command.push(`--max-backoff=${queue.retryConfig.maxBackoff}`);
  }

  try {
    execGcloud(command.join(' '));
    console.log(`  \x1b[32m✓ Queue ${queue.name} ${action}d successfully\x1b[0m`);
    return true;
  } catch (error) {
    console.error(`  \x1b[31m✗ Failed to ${action} queue ${queue.name}\x1b[0m`);
    console.error(`    ${error.message}`);
    return false;
  }
}

/**
 * Main setup function
 */
async function main() {
  console.log('\x1b[36m╔════════════════════════════════════════════════════════════╗\x1b[0m');
  console.log('\x1b[36m║         Zorah CRM - Cloud Tasks Queue Setup                ║\x1b[0m');
  console.log('\x1b[36m╚════════════════════════════════════════════════════════════╝\x1b[0m');
  console.log(`\nProject: ${PROJECT_ID}`);
  console.log(`Location: ${LOCATION}`);

  // Verify gcloud is authenticated
  console.log('\nVerifying gcloud authentication...');
  try {
    const account = execGcloud('gcloud config get-value account', { silent: true });
    console.log(`  Authenticated as: ${account.trim()}`);
  } catch {
    console.error('\x1b[31mError: gcloud not authenticated. Run: gcloud auth login\x1b[0m');
    process.exit(1);
  }

  // Verify project access
  console.log('\nVerifying project access...');
  try {
    execGcloud(`gcloud projects describe ${PROJECT_ID}`, { silent: true });
    console.log(`  Project ${PROJECT_ID} accessible`);
  } catch {
    console.error(`\x1b[31mError: Cannot access project ${PROJECT_ID}\x1b[0m`);
    console.error('Make sure you have the correct permissions.');
    process.exit(1);
  }

  // Enable Cloud Tasks API if needed
  console.log('\nEnsuring Cloud Tasks API is enabled...');
  try {
    execGcloud(
      `gcloud services enable cloudtasks.googleapis.com --project=${PROJECT_ID}`,
      { silent: true }
    );
    console.log('  Cloud Tasks API enabled');
  } catch (error) {
    console.warn('  Warning: Could not verify API status');
  }

  // Create/update queues
  console.log('\n\x1b[33mSetting up Cloud Tasks queues...\x1b[0m');

  let success = 0;
  let failed = 0;

  for (const queue of queues) {
    if (setupQueue(queue)) {
      success++;
    } else {
      failed++;
    }
  }

  // Summary
  console.log('\n\x1b[36m════════════════════════════════════════════════════════════\x1b[0m');
  console.log(`\nQueue setup complete: ${success} succeeded, ${failed} failed`);

  if (failed > 0) {
    console.log('\n\x1b[31mSome queues failed to create. Check the errors above.\x1b[0m');
    process.exit(1);
  }

  // Next steps
  console.log('\n\x1b[32m✓ All queues created successfully!\x1b[0m');
  console.log('\n\x1b[33mNext steps:\x1b[0m');
  console.log('\n1. Create a service account for task execution:');
  console.log(`   gcloud iam service-accounts create zorah-tasks \\
     --display-name="Zorah CRM Tasks" \\
     --project=${PROJECT_ID}`);

  console.log('\n2. Grant the service account required permissions:');
  console.log(`   # Cloud Tasks Enqueuer - to create tasks
   gcloud projects add-iam-policy-binding ${PROJECT_ID} \\
     --member="serviceAccount:zorah-tasks@${PROJECT_ID}.iam.gserviceaccount.com" \\
     --role="roles/cloudtasks.enqueuer"

   # Cloud Run Invoker - to call task endpoints
   gcloud projects add-iam-policy-binding ${PROJECT_ID} \\
     --member="serviceAccount:zorah-tasks@${PROJECT_ID}.iam.gserviceaccount.com" \\
     --role="roles/run.invoker"`);

  console.log('\n3. Create Cloud Scheduler job for email sync (every 5 minutes):');
  console.log(`   gcloud scheduler jobs create http email-sync-trigger \\
     --schedule="*/5 * * * *" \\
     --uri="https://YOUR_CLOUD_RUN_URL/tasks/trigger-all-syncs" \\
     --http-method=POST \\
     --oidc-service-account-email=zorah-tasks@${PROJECT_ID}.iam.gserviceaccount.com \\
     --location=${LOCATION} \\
     --project=${PROJECT_ID}`);

  console.log('\n4. Update your environment variables:');
  console.log(`   GCP_PROJECT_ID=${PROJECT_ID}
   GCP_LOCATION=${LOCATION}
   CLOUD_TASKS_SERVICE_URL=https://your-cloud-run-url.run.app
   CLOUD_TASKS_SERVICE_ACCOUNT=zorah-tasks@${PROJECT_ID}.iam.gserviceaccount.com`);

  console.log('\n\x1b[36m════════════════════════════════════════════════════════════\x1b[0m');
}

// Run
main().catch((error) => {
  console.error('\x1b[31mUnexpected error:\x1b[0m', error.message);
  process.exit(1);
});
