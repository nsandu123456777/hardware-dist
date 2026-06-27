import { Registry, Counter, Histogram, Gauge, collectDefaultMetrics } from 'prom-client'

// Create a separate registry
export const metricsRegistry = new Registry()

// Collect default Node.js metrics (event loop lag, memory, GC)
collectDefaultMetrics({
  register: metricsRegistry,
  prefix: 'zorah_crm_',
  gcDurationBuckets: [0.001, 0.01, 0.1, 1, 2, 5],
})

// HTTP request metrics - CRITICAL: Include tenant_id for multi-tenant visibility
export const httpRequestDuration = new Histogram({
  name: 'zorah_crm_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code', 'tenant_id'], // tenant_id for isolation
  buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
  registers: [metricsRegistry],
})

export const httpRequestTotal = new Counter({
  name: 'zorah_crm_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code', 'tenant_id'],
  registers: [metricsRegistry],
})

// WebSocket metrics with tenant isolation
export const wsActiveConnections = new Gauge({
  name: 'zorah_crm_websocket_connections_active',
  help: 'Number of active WebSocket connections',
  labelNames: ['tenant_id'], // Track per tenant for noisy neighbor detection
  registers: [metricsRegistry],
})

// WebSocket message queue metrics
export const wsMessagesQueued = new Counter({
  name: 'zorah_crm_websocket_messages_queued_total',
  help: 'Total messages queued for offline users',
  labelNames: ['tenant_id', 'event_type'],
  registers: [metricsRegistry],
})

export const wsMessagesDelivered = new Counter({
  name: 'zorah_crm_websocket_messages_delivered_total',
  help: 'Total queued messages delivered on reconnect',
  labelNames: ['tenant_id', 'event_type'],
  registers: [metricsRegistry],
})

export const wsPendingMessages = new Gauge({
  name: 'zorah_crm_websocket_pending_messages',
  help: 'Current pending messages in queue',
  labelNames: ['tenant_id'],
  registers: [metricsRegistry],
})

// Redis health metrics
export const redisHealthStatus = new Gauge({
  name: 'zorah_crm_redis_health_status',
  help: 'Redis health status (1=healthy, 0=degraded)',
  labelNames: ['status'],
  registers: [metricsRegistry],
})

export const redisHealthLatency = new Histogram({
  name: 'zorah_crm_redis_health_latency_seconds',
  help: 'Redis health check latency',
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 2],
  registers: [metricsRegistry],
})

// WebSocket heartbeat metrics
export const wsHeartbeatLatency = new Histogram({
  name: 'zorah_crm_websocket_heartbeat_latency_seconds',
  help: 'WebSocket heartbeat round-trip latency',
  labelNames: ['tenant_id'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5],
  registers: [metricsRegistry],
})

export const wsZombieConnectionsKilled = new Counter({
  name: 'zorah_crm_websocket_zombie_connections_killed_total',
  help: 'Zombie connections killed due to missed heartbeats',
  labelNames: ['tenant_id'],
  registers: [metricsRegistry],
})

// Database metrics
export const dbQueryDuration = new Histogram({
  name: 'zorah_crm_db_query_duration_seconds',
  help: 'Duration of database queries',
  labelNames: ['operation', 'model'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
  registers: [metricsRegistry],
})

// Health check metrics
export const healthCheckDuration = new Histogram({
  name: 'zorah_crm_health_check_duration_seconds',
  help: 'Duration of health checks',
  labelNames: ['check'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1],
  registers: [metricsRegistry],
})

export const healthStatus = new Gauge({
  name: 'zorah_crm_health_status',
  help: 'Health check status (1=ok, 0=error)',
  labelNames: ['check'],
  registers: [metricsRegistry],
})

// Export metrics
export function getMetrics(): Promise<string> {
  return metricsRegistry.metrics()
}

export function getMetricsContentType(): string {
  return metricsRegistry.contentType
}
