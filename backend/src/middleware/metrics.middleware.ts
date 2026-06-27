import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { trace } from '@opentelemetry/api'
import { httpRequestDuration, httpRequestTotal } from '../observability/metrics.js'

declare module 'fastify' {
  interface FastifyRequest {
    startTime?: bigint
  }
}

export async function metricsPlugin(app: FastifyInstance) {
  app.decorateRequest('startTime', null)

  // Capture start time on request
  app.addHook('onRequest', async (request: FastifyRequest) => {
    request.startTime = process.hrtime.bigint()
  })

  // Record metrics after response is sent
  app.addHook('onResponse', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.startTime) return

    const duration = Number(process.hrtime.bigint() - request.startTime) / 1e9
    const route = request.routeOptions?.url || request.url || 'unknown'
    const tenantId = request.tenantId || 'unknown'

    // Add tenant context to OpenTelemetry span
    const span = trace.getActiveSpan()
    if (span && request.tenantId) {
      span.setAttribute('tenant.id', request.tenantId)
    }

    // Record metrics with stable dimensions only
    const labels = {
      method: request.method,
      route: route,
      status_code: reply.statusCode.toString(),
      tenant_id: tenantId,
    }

    httpRequestDuration.observe(labels, duration)
    httpRequestTotal.inc(labels)
  })
}
