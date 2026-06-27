import type { Span } from '@opentelemetry/api';
import { trace } from '@opentelemetry/api'

export function getActiveSpan(): Span | undefined {
  return trace.getActiveSpan()
}

export function getTraceContext(): { traceId?: string; spanId?: string } {
  const span = getActiveSpan()
  if (!span) return {}

  const ctx = span.spanContext()
  return {
    traceId: ctx.traceId,
    spanId: ctx.spanId,
  }
}

export function addSpanAttributes(attributes: Record<string, string | number | boolean>): void {
  const span = getActiveSpan()
  if (span) {
    for (const [key, value] of Object.entries(attributes)) {
      span.setAttribute(key, value)
    }
  }
}
