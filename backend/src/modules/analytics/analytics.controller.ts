import type { FastifyRequest, FastifyReply } from 'fastify'
import { analyticsService, type DateRange } from './analytics.service.js'
import { success } from '../../utils/response.js'

// Simple per-tenant in-memory cache for the dashboard payload (5 min TTL).
// Client also caches via TanStack Query staleTime; this saves recompute on
// rapid revisits. Cleared implicitly by TTL.
const DASHBOARD_TTL_MS = 5 * 60 * 1000
const dashboardCache = new Map<string, { at: number; payload: unknown }>()

function parseRange(query: unknown): DateRange {
  const q = (query ?? {}) as { from?: string; to?: string }
  const now = new Date()
  const to = q.to ? new Date(q.to) : now
  const from = q.from ? new Date(q.from) : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  const safe = (d: Date, fallback: Date) => (Number.isNaN(d.getTime()) ? fallback : d)
  return { from: safe(from, new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)), to: safe(to, now) }
}

class AnalyticsController {
  async dashboard(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenant!.id
    const cached = dashboardCache.get(tenantId)
    if (cached && Date.now() - cached.at < DASHBOARD_TTL_MS) {
      return success(reply, cached.payload as Record<string, unknown>)
    }
    const payload = await analyticsService.getDashboard(request)
    dashboardCache.set(tenantId, { at: Date.now(), payload })
    return success(reply, payload)
  }

  async revenue(request: FastifyRequest, reply: FastifyReply) {
    return success(reply, await analyticsService.getRevenue(request, parseRange(request.query)))
  }

  async operations(request: FastifyRequest, reply: FastifyReply) {
    return success(reply, await analyticsService.getOperations(request, parseRange(request.query)))
  }

  async people(request: FastifyRequest, reply: FastifyReply) {
    return success(reply, await analyticsService.getPeople(request, parseRange(request.query)))
  }

  async compliance(request: FastifyRequest, reply: FastifyReply) {
    return success(reply, await analyticsService.getCompliance(request, parseRange(request.query)))
  }
}

export const analyticsController = new AnalyticsController()
