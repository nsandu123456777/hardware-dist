import type { FastifyInstance } from 'fastify'
import { getMetrics, getMetricsContentType } from '../observability/metrics.js'
import { env } from '../config/index.js'

// Restrict /metrics to internal traffic in production
const ALLOWED_IP_RANGES = [
  '127.0.0.1', // localhost
  '::1', // localhost IPv6
  '10.', // Cloud Run internal
  '172.16.', // Docker internal
  '192.168.', // Private network
]

function isAllowedIp(ip: string): boolean {
  if (env.NODE_ENV === 'development') return true
  return ALLOWED_IP_RANGES.some((range) => ip.startsWith(range))
}

export async function metricsRoutes(app: FastifyInstance) {
  app.get('/metrics', {
    schema: { hide: true }, // Don't show in OpenAPI docs
    handler: async (request, reply) => {
      if (!isAllowedIp(request.ip)) {
        return reply.status(403).send({
          success: false,
          error: { code: 'FORBIDDEN', message: 'Metrics endpoint restricted to internal traffic' },
        })
      }
      reply.type(getMetricsContentType())
      return getMetrics()
    },
  })
}
