/**
 * Marketing Hub Tracing Utilities
 *
 * OpenTelemetry-ready tracing infrastructure for Marketing Hub.
 * Provides utilities for:
 * - Creating and managing spans
 * - Context propagation
 * - Timing operations
 * - Recording events and attributes
 *
 * Compatible with OpenTelemetry SDK (installed via Phase 11.4).
 */

import type { Span, Context} from '@opentelemetry/api';
import { trace, context, SpanKind, SpanStatusCode, propagation } from '@opentelemetry/api'
import { logger } from '../../../../utils/logger.js'

/**
 * Marketing Hub tracer name
 */
const TRACER_NAME = 'marketing-hub'

/**
 * Get the Marketing Hub tracer instance
 */
export function getTracer() {
  return trace.getTracer(TRACER_NAME, process.env.APP_VERSION || '1.0.0')
}

/**
 * Span attributes interface for type safety
 */
export interface SpanAttributes {
  'tenant.id': string
  'branch.id'?: string
  'user.id'?: string
  [key: string]: string | number | boolean | undefined
}

/**
 * Create and execute a traced operation
 *
 * @param name - Span name (use dot notation: "service.operation")
 * @param attributes - Span attributes (tenant, branch, etc.)
 * @param fn - Async function to execute within span
 * @param spanKind - Span kind (INTERNAL, CLIENT, SERVER, etc.)
 * @returns Result of the function
 */
export async function withSpan<T>(
  name: string,
  attributes: SpanAttributes,
  fn: (span: Span) => Promise<T>,
  spanKind: SpanKind = SpanKind.INTERNAL
): Promise<T> {
  const tracer = getTracer()

  return tracer.startActiveSpan(name, { kind: spanKind }, async (span: Span) => {
    try {
      // Set attributes
      for (const [key, value] of Object.entries(attributes)) {
        if (value !== undefined) {
          span.setAttribute(key, value)
        }
      }

      // Execute function
      const result = await fn(span)

      // Mark span as successful
      span.setStatus({ code: SpanStatusCode.OK })

      return result
    } catch (error) {
      // Record error
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error instanceof Error ? error.message : 'Unknown error',
      })

      // Record exception event
      if (error instanceof Error) {
        span.recordException(error)
      }

      // Re-throw error
      throw error
    } finally {
      // Always end span
      span.end()
    }
  })
}

/**
 * Create a span for a service operation
 *
 * @param service - Service name (e.g., "research-agent", "campaign-engine")
 * @param operation - Operation name (e.g., "generate-insights", "send-campaign")
 * @param attributes - Additional attributes
 * @param fn - Function to execute
 */
export async function withServiceSpan<T>(
  service: string,
  operation: string,
  attributes: SpanAttributes,
  fn: (span: Span) => Promise<T>
): Promise<T> {
  return withSpan(
    `${service}.${operation}`,
    {
      ...attributes,
      'service.name': service,
      'operation.name': operation,
    },
    fn,
    SpanKind.INTERNAL
  )
}

/**
 * Create a span for an external API call
 *
 * @param service - External service name (e.g., "anthropic", "facebook")
 * @param operation - Operation name (e.g., "generate-text", "create-campaign")
 * @param attributes - Additional attributes
 * @param fn - Function to execute
 */
export async function withExternalSpan<T>(
  service: string,
  operation: string,
  attributes: SpanAttributes,
  fn: (span: Span) => Promise<T>
): Promise<T> {
  return withSpan(
    `external.${service}.${operation}`,
    {
      ...attributes,
      'external.service': service,
      'operation.name': operation,
    },
    fn,
    SpanKind.CLIENT
  )
}

/**
 * Create a span for a database operation
 *
 * @param operation - Database operation (e.g., "findMany", "create", "update")
 * @param model - Prisma model name (e.g., "Campaign", "Inquiry")
 * @param attributes - Additional attributes
 * @param fn - Function to execute
 */
export async function withDatabaseSpan<T>(
  operation: string,
  model: string,
  attributes: SpanAttributes,
  fn: (span: Span) => Promise<T>
): Promise<T> {
  return withSpan(
    `db.${model}.${operation}`,
    {
      ...attributes,
      'db.operation': operation,
      'db.model': model,
    },
    fn,
    SpanKind.CLIENT
  )
}

/**
 * Create a span for a queue job
 *
 * @param queueName - Queue name
 * @param jobType - Job type
 * @param attributes - Additional attributes
 * @param fn - Function to execute
 */
export async function withQueueJobSpan<T>(
  queueName: string,
  jobType: string,
  attributes: SpanAttributes,
  fn: (span: Span) => Promise<T>
): Promise<T> {
  return withSpan(
    `queue.${queueName}.${jobType}`,
    {
      ...attributes,
      'queue.name': queueName,
      'job.type': jobType,
    },
    fn,
    SpanKind.CONSUMER
  )
}

/**
 * Add an event to the current active span
 *
 * @param name - Event name
 * @param attributes - Event attributes
 */
export function addSpanEvent(name: string, attributes?: Record<string, string | number | boolean>): void {
  const span = trace.getActiveSpan()
  if (span) {
    span.addEvent(name, attributes)
  }
}

/**
 * Set an attribute on the current active span
 *
 * @param key - Attribute key
 * @param value - Attribute value
 */
export function setSpanAttribute(key: string, value: string | number | boolean): void {
  const span = trace.getActiveSpan()
  if (span) {
    span.setAttribute(key, value)
  }
}

/**
 * Set multiple attributes on the current active span
 *
 * @param attributes - Attributes to set
 */
export function setSpanAttributes(attributes: Record<string, string | number | boolean>): void {
  const span = trace.getActiveSpan()
  if (span) {
    for (const [key, value] of Object.entries(attributes)) {
      span.setAttribute(key, value)
    }
  }
}

/**
 * Get the current trace context
 *
 * @returns Trace context with traceId and spanId, or null if no active span
 */
export function getTraceContext(): {
  traceId: string
  spanId: string
} | null {
  const span = trace.getActiveSpan()
  if (!span) {
    return null
  }

  const spanContext = span.spanContext()
  return {
    traceId: spanContext.traceId,
    spanId: spanContext.spanId,
  }
}

/**
 * Extract trace context from HTTP headers (for context propagation)
 *
 * @param headers - HTTP headers object
 * @returns OpenTelemetry context
 */
export function extractTraceContext(headers: Record<string, string | string[] | undefined>): Context {
  // Convert headers to format expected by propagation API
  const carrier: Record<string, string> = {}
  for (const [key, value] of Object.entries(headers)) {
    if (typeof value === 'string') {
      carrier[key.toLowerCase()] = value
    } else if (Array.isArray(value) && value.length > 0) {
      carrier[key.toLowerCase()] = value[0]
    }
  }

  return propagation.extract(context.active(), carrier)
}

/**
 * Inject trace context into HTTP headers (for context propagation)
 *
 * @param headers - HTTP headers object to inject into
 */
export function injectTraceContext(headers: Record<string, string>): void {
  propagation.inject(context.active(), headers)
}

/**
 * Run a function within a specific trace context
 *
 * @param ctx - OpenTelemetry context
 * @param fn - Function to execute
 */
export async function withContext<T>(ctx: Context, fn: () => Promise<T>): Promise<T> {
  return context.with(ctx, fn)
}

/**
 * Create a simple timer for measuring duration
 *
 * @returns Function that returns elapsed time in milliseconds when called
 */
export function startTimer(): () => number {
  const start = process.hrtime.bigint()
  return () => {
    const end = process.hrtime.bigint()
    return Number(end - start) / 1e6 // Convert to milliseconds
  }
}

/**
 * Measure execution time and add as span attribute
 *
 * @param attributeName - Name of the duration attribute
 * @param fn - Function to measure
 */
export async function withTimedSpanAttribute<T>(attributeName: string, fn: () => Promise<T>): Promise<T> {
  const endTimer = startTimer()
  try {
    const result = await fn()
    setSpanAttribute(attributeName, endTimer())
    return result
  } catch (error) {
    setSpanAttribute(attributeName, endTimer())
    throw error
  }
}

/**
 * Span decorator for AI operations
 * Records provider, model, tokens, and cost
 */
export async function withAISpan<T>(
  provider: string,
  model: string,
  operation: string,
  attributes: SpanAttributes,
  fn: (span: Span) => Promise<{
    result: T
    inputTokens?: number
    outputTokens?: number
    totalTokens?: number
    costCents?: number
  }>
): Promise<T> {
  return withExternalSpan(
    provider,
    operation,
    {
      ...attributes,
      'ai.provider': provider,
      'ai.model': model,
      'ai.operation': operation,
    },
    async (span) => {
      const { result, inputTokens, outputTokens, totalTokens, costCents } = await fn(span)

      // Add AI-specific attributes
      if (inputTokens !== undefined) {
        span.setAttribute('ai.tokens.input', inputTokens)
      }
      if (outputTokens !== undefined) {
        span.setAttribute('ai.tokens.output', outputTokens)
      }
      if (totalTokens !== undefined) {
        span.setAttribute('ai.tokens.total', totalTokens)
      }
      if (costCents !== undefined) {
        span.setAttribute('ai.cost_cents', costCents)
      }

      return result
    }
  )
}

/**
 * Generate a simple trace ID (fallback when OpenTelemetry is not active)
 *
 * @returns Hex string trace ID (32 characters)
 */
export function generateTraceId(): string {
  const randomBytes = new Uint8Array(16)
  crypto.getRandomValues(randomBytes)
  return Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Generate a simple span ID (fallback when OpenTelemetry is not active)
 *
 * @returns Hex string span ID (16 characters)
 */
export function generateSpanId(): string {
  const randomBytes = new Uint8Array(8)
  crypto.getRandomValues(randomBytes)
  return Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Check if tracing is active
 *
 * @returns True if there's an active span context
 */
export function isTracingActive(): boolean {
  return trace.getActiveSpan() !== undefined
}
