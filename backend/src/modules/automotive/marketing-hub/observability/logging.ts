/**
 * Marketing Hub Structured Logging Utilities
 *
 * Provides consistent logging patterns for Marketing Hub:
 * - Automatic tenant context
 * - Trace ID correlation
 * - Component identification
 * - Consistent field names
 *
 * Uses the existing Pino logger with Marketing Hub-specific context.
 */

import { logger as baseLogger } from '../../../../utils/logger.js'
import type { Logger } from 'pino'
import { trace, SpanContext } from '@opentelemetry/api'

/**
 * Marketing Hub component identifiers
 */
export type MarketingHubComponent =
  | 'research-agent'
  | 'campaign-engine'
  | 'inquiry-handler'
  | 'creative-generator'
  | 'rules-engine'
  | 'queue-worker'
  | 'api'

/**
 * Tenant context for logging
 */
export interface TenantContext {
  tenantId: string
  branchId?: string
  userId?: string
}

/**
 * Trace context for correlation
 */
export interface TraceContext {
  traceId: string
  spanId?: string
  parentSpanId?: string
}

/**
 * Marketing Hub logger context
 */
export interface MarketingHubLogContext extends TenantContext {
  component: MarketingHubComponent
  traceId?: string
  spanId?: string
  [key: string]: any
}

/**
 * Create a child logger with Marketing Hub context
 *
 * @param context - Marketing Hub context (tenant, component, trace)
 * @returns Pino child logger with context
 */
export function createMarketingHubLogger(context: MarketingHubLogContext): Logger {
  // Get trace context from OpenTelemetry if available
  const activeSpan = trace.getActiveSpan()
  const spanContext = activeSpan?.spanContext()

  const logContext: Record<string, any> = {
    // Marketing Hub namespace
    service: 'marketing-hub',

    // Component identification
    component: context.component,

    // Tenant context for isolation
    tenantId: context.tenantId,
    ...(context.branchId && { branchId: context.branchId }),
    ...(context.userId && { userId: context.userId }),

    // Trace context for correlation
    ...(context.traceId && { traceId: context.traceId }),
    ...(context.spanId && { spanId: context.spanId }),

    // OpenTelemetry trace context (if available)
    ...(spanContext && {
      traceId: spanContext.traceId,
      spanId: spanContext.spanId,
    }),
  }

  return baseLogger.child(logContext)
}

/**
 * Create a logger for a research agent
 */
export function createResearchAgentLogger(tenantId: string, branchId?: string): Logger {
  return createMarketingHubLogger({
    component: 'research-agent',
    tenantId,
    branchId,
  })
}

/**
 * Create a logger for campaign operations
 */
export function createCampaignLogger(tenantId: string, campaignId: string, branchId?: string): Logger {
  return createMarketingHubLogger({
    component: 'campaign-engine',
    tenantId,
    branchId,
    campaignId,
  })
}

/**
 * Create a logger for inquiry handling
 */
export function createInquiryLogger(tenantId: string, inquiryId: string, campaignId?: string): Logger {
  return createMarketingHubLogger({
    component: 'inquiry-handler',
    tenantId,
    inquiryId,
    ...(campaignId && { campaignId }),
  })
}

/**
 * Create a logger for creative generation
 */
export function createCreativeLogger(tenantId: string, creativeType: string, branchId?: string): Logger {
  return createMarketingHubLogger({
    component: 'creative-generator',
    tenantId,
    branchId,
    creativeType,
  })
}

/**
 * Create a logger for rules engine
 */
export function createRulesEngineLogger(tenantId: string, branchId?: string): Logger {
  return createMarketingHubLogger({
    component: 'rules-engine',
    tenantId,
    branchId,
  })
}

/**
 * Create a logger for queue workers
 */
export function createQueueWorkerLogger(queueName: string, jobType: string, tenantId: string): Logger {
  return createMarketingHubLogger({
    component: 'queue-worker',
    tenantId,
    queueName,
    jobType,
  })
}

/**
 * Create a logger for API operations
 */
export function createAPILogger(tenantId: string, requestId?: string): Logger {
  return createMarketingHubLogger({
    component: 'api',
    tenantId,
    ...(requestId && { requestId }),
  })
}

/**
 * Extract trace context from OpenTelemetry
 */
export function getTraceContext(): TraceContext | null {
  const activeSpan = trace.getActiveSpan()
  if (!activeSpan) {
    return null
  }

  const spanContext = activeSpan.spanContext()
  return {
    traceId: spanContext.traceId,
    spanId: spanContext.spanId,
  }
}

/**
 * Generate a simple trace ID (if OpenTelemetry is not available)
 * Format: timestamp-random
 */
export function generateTraceId(): string {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).substring(2, 15)
  return `${timestamp}-${random}`
}

/**
 * Log a structured event
 *
 * @param logger - Logger instance
 * @param level - Log level
 * @param eventName - Event name (use kebab-case)
 * @param data - Event data
 */
export function logEvent(
  logger: Logger,
  level: 'info' | 'warn' | 'error',
  eventName: string,
  data?: Record<string, any>
): void {
  logger[level](
    {
      event: eventName,
      ...data,
    },
    eventName.replace(/-/g, ' ')
  )
}

/**
 * Log AI operation start
 */
export function logAIOperationStart(
  logger: Logger,
  provider: string,
  model: string,
  operation: string,
  inputTokens?: number
): void {
  logEvent(logger, 'info', 'ai-operation-start', {
    provider,
    model,
    operation,
    inputTokens,
  })
}

/**
 * Log AI operation complete
 */
export function logAIOperationComplete(
  logger: Logger,
  provider: string,
  model: string,
  operation: string,
  durationMs: number,
  outputTokens?: number,
  costCents?: number
): void {
  logEvent(logger, 'info', 'ai-operation-complete', {
    provider,
    model,
    operation,
    durationMs,
    outputTokens,
    costCents,
  })
}

/**
 * Log AI operation error
 */
export function logAIOperationError(
  logger: Logger,
  provider: string,
  model: string,
  operation: string,
  error: Error,
  durationMs: number
): void {
  logEvent(logger, 'error', 'ai-operation-error', {
    provider,
    model,
    operation,
    durationMs,
    error: error.message,
    errorType: error.name,
  })
}

/**
 * Log campaign delivery event
 */
export function logCampaignDelivery(logger: Logger, campaignId: string, channel: string, recipientCount: number): void {
  logEvent(logger, 'info', 'campaign-delivery', {
    campaignId,
    channel,
    recipientCount,
  })
}

/**
 * Log inquiry received event
 */
export function logInquiryReceived(logger: Logger, inquiryId: string, source: string, campaignId?: string): void {
  logEvent(logger, 'info', 'inquiry-received', {
    inquiryId,
    source,
    ...(campaignId && { campaignId }),
  })
}

/**
 * Log inquiry conversion event
 */
export function logInquiryConversion(
  logger: Logger,
  inquiryId: string,
  conversionType: 'deal' | 'test_drive',
  targetId: string
): void {
  logEvent(logger, 'info', 'inquiry-conversion', {
    inquiryId,
    conversionType,
    targetId,
  })
}

/**
 * Log insight generated event
 */
export function logInsightGenerated(logger: Logger, agentType: string, insightType: string, confidence: number): void {
  logEvent(logger, 'info', 'insight-generated', {
    agentType,
    insightType,
    confidence,
  })
}

/**
 * Log insight action event
 */
export function logInsightAction(
  logger: Logger,
  insightId: string,
  action: 'accepted' | 'dismissed',
  reason?: string
): void {
  logEvent(logger, 'info', 'insight-action', {
    insightId,
    action,
    ...(reason && { reason }),
  })
}

/**
 * Sanitize sensitive data from logs
 * Redacts common sensitive fields
 */
export function sanitizeLogData(data: Record<string, any>): Record<string, any> {
  const sensitiveFields = ['password', 'token', 'apiKey', 'secret', 'authorization', 'creditCard', 'ssn']

  const sanitized = { ...data }

  for (const field of sensitiveFields) {
    if (field in sanitized) {
      sanitized[field] = '[REDACTED]'
    }
  }

  // Recursively sanitize nested objects
  for (const [key, value] of Object.entries(sanitized)) {
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      sanitized[key] = sanitizeLogData(value as Record<string, any>)
    }
  }

  return sanitized
}
