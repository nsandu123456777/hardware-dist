/**
 * Google Cloud Tasks Configuration
 *
 * Provides Cloud Tasks client and configuration for background job processing.
 * Enables serverless task execution with automatic retries and scheduling.
 *
 * Architecture:
 * - Cloud Scheduler triggers periodic tasks (email sync every 5 min)
 * - Cloud Tasks queues handle job distribution and retries
 * - Cloud Run endpoints process the actual work
 *
 * Local Development:
 * - When GCP_PROJECT_ID is not set, tasks execute synchronously via HTTP
 * - This allows testing without GCP infrastructure
 */

import { CloudTasksClient } from '@google-cloud/tasks'
import { env } from './env.js'
import { logger } from '../utils/logger.js'

// Singleton Cloud Tasks client
let client: CloudTasksClient | null = null

/**
 * Get or create the Cloud Tasks client
 * Uses application default credentials in GCP environments
 */
export function getCloudTasksClient(): CloudTasksClient {
  if (!client) {
    client = new CloudTasksClient()
    logger.info('Cloud Tasks client initialized')
  }
  return client
}

/**
 * Cloud Tasks configuration from environment
 */
export const cloudTasksConfig = {
  /** GCP project ID */
  projectId: env.GCP_PROJECT_ID,

  /** GCP region for Cloud Tasks queues */
  location: env.GCP_LOCATION,

  /** Queue names mapped by function */
  queues: {
    /** Email synchronization queue - handles IMAP sync jobs */
    emailSync: 'email-sync',
    /** Sequence steps queue - handles delayed email sending */
    sequenceSteps: 'sequence-steps',
    /** Bulk operations queue - handles import/export/delete */
    bulkOperations: 'bulk-operations',
  } as const,

  /**
   * Base URL where Cloud Tasks will send HTTP requests
   * In production: https://your-service.run.app
   * In development: Uses local execution fallback
   */
  serviceUrl: env.CLOUD_TASKS_SERVICE_URL || env.BACKEND_URL,

  /**
   * Service account email for OIDC authentication
   * Required in production for secure task endpoint access
   */
  serviceAccountEmail: env.CLOUD_TASKS_SERVICE_ACCOUNT,
} as const

/**
 * Queue configuration for rate limiting and retries
 * These values should match the queues created in GCP
 */
export const queueConfig = {
  emailSync: {
    maxDispatchesPerSecond: 10,
    maxConcurrentDispatches: 5,
    maxAttempts: 3,
    minBackoffSeconds: 5,
    maxBackoffSeconds: 60,
  },
  sequenceSteps: {
    maxDispatchesPerSecond: 20,
    maxConcurrentDispatches: 10,
    maxAttempts: 3,
    minBackoffSeconds: 60,
    maxBackoffSeconds: 600,
  },
  bulkOperations: {
    maxDispatchesPerSecond: 2,
    maxConcurrentDispatches: 2,
    maxAttempts: 1,
  },
} as const

/**
 * Build the full queue path for Cloud Tasks API
 */
export function getQueuePath(queueName: string): string {
  if (!cloudTasksConfig.projectId) {
    throw new Error('GCP_PROJECT_ID is required for Cloud Tasks')
  }
  return `projects/${cloudTasksConfig.projectId}/locations/${cloudTasksConfig.location}/queues/${queueName}`
}

/**
 * Check if Cloud Tasks is properly configured for production use
 * Returns false in local development to enable synchronous fallback
 */
export function isCloudTasksConfigured(): boolean {
  const configured = !!(
    cloudTasksConfig.projectId &&
    cloudTasksConfig.serviceUrl &&
    cloudTasksConfig.serviceUrl !== 'http://localhost:4000' &&
    !cloudTasksConfig.serviceUrl.includes('localhost')
  )

  if (!configured && env.NODE_ENV === 'production') {
    logger.warn(
      {
        hasProjectId: !!cloudTasksConfig.projectId,
        hasServiceUrl: !!cloudTasksConfig.serviceUrl,
      },
      'Cloud Tasks not fully configured in production environment'
    )
  }

  return configured
}

/**
 * Validate Cloud Tasks configuration on startup
 * Logs warnings for missing configuration
 */
export function validateCloudTasksConfig(): void {
  const issues: string[] = []

  if (!cloudTasksConfig.projectId) {
    issues.push('GCP_PROJECT_ID not set - Cloud Tasks disabled')
  }

  if (!cloudTasksConfig.serviceUrl) {
    issues.push('CLOUD_TASKS_SERVICE_URL not set')
  }

  if (env.NODE_ENV === 'production' && !cloudTasksConfig.serviceAccountEmail) {
    issues.push('CLOUD_TASKS_SERVICE_ACCOUNT not set - OIDC auth disabled')
  }

  if (issues.length > 0) {
    logger.warn({ issues }, 'Cloud Tasks configuration issues')
  } else {
    logger.info(
      {
        projectId: cloudTasksConfig.projectId,
        location: cloudTasksConfig.location,
        serviceUrl: cloudTasksConfig.serviceUrl,
      },
      'Cloud Tasks configured'
    )
  }
}
