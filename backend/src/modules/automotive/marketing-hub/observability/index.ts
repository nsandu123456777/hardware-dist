/**
 * Marketing Hub Observability
 *
 * Centralized exports for all observability utilities:
 * - Metrics: Prometheus metric definitions and recording service
 * - Health: Health check functions for readiness/liveness probes
 * - Logging: Structured logging with tenant context and trace correlation
 * - Tracing: OpenTelemetry-compatible tracing utilities
 */

// ============================================
// METRICS
// ============================================

export {
  // Metric registries and helpers
  marketingHubRegistry,
  getMarketingHubMetrics,
  getMarketingHubMetricsContentType,
  resetMarketingHubMetrics,

  // Research agent metrics
  insightsGenerated,
  insightsAccepted,
  insightsDismissed,
  agentExecutionDuration,
  insightActionRate,

  // Campaign metrics
  campaignsLaunched,
  campaignsSent,
  campaignsDelivered,
  campaignsOpened,
  campaignsClicked,
  campaignsBounced,
  activeCampaigns,
  campaignDeliveryTime,

  // Inquiry metrics
  inquiriesReceived,
  inquiriesConverted,
  pendingInquiries,
  inquiryResponseTime,
  inquiryClassificationDuration,
  inquiryAutoResponseRate,
  inquiryConversionRate,

  // Creative metrics
  creativesGenerated,
  creativeGenerationDuration,
  creativeComplianceScore,
  creativeApprovalRate,

  // AI metrics
  aiRequestsTotal,
  aiRequestLatency,
  aiTokensUsed,
  aiCostTotal,
  aiBudgetRemaining,
  aiErrorsTotal,

  // System metrics
  queueDepth,
  queueProcessingTime,
  queueJobsCompleted,
  queueJobsFailed,
  externalApiLatency,
  externalApiErrors,
} from './metrics.js'

export { MetricsService, metricsService, type TenantContext as MetricsTenantContext } from './metrics.service.js'

// ============================================
// HEALTH CHECKS
// ============================================

export {
  // Health check functions
  checkDatabase,
  checkRedis,
  checkQueues,
  checkAnthropicAPI,
  checkGoogleAPI,
  performHealthChecks,
  performDetailedHealthChecks,
  livenessCheck,
  readinessCheck,

  // Health check types
  type HealthStatus,
  type HealthCheckResult,
  type HealthResponse,
  type DetailedHealthResponse,
} from './health.js'

// ============================================
// LOGGING
// ============================================

export {
  // Logger factories
  createMarketingHubLogger,
  createResearchAgentLogger,
  createCampaignLogger,
  createInquiryLogger,
  createCreativeLogger,
  createRulesEngineLogger,
  createQueueWorkerLogger,
  createAPILogger,

  // Trace context utilities
  getTraceContext as getLogTraceContext,
  generateTraceId as generateLogTraceId,

  // Structured logging helpers
  logEvent,
  logAIOperationStart,
  logAIOperationComplete,
  logAIOperationError,
  logCampaignDelivery,
  logInquiryReceived,
  logInquiryConversion,
  logInsightGenerated,
  logInsightAction,
  sanitizeLogData,

  // Logging types
  type MarketingHubComponent,
  type TenantContext as LoggingTenantContext,
  type TraceContext as LoggingTraceContext,
  type MarketingHubLogContext,
} from './logging.js'

// ============================================
// TRACING
// ============================================

export {
  // Tracer
  getTracer,

  // Span creation utilities
  withSpan,
  withServiceSpan,
  withExternalSpan,
  withDatabaseSpan,
  withQueueJobSpan,
  withAISpan,

  // Span manipulation
  addSpanEvent,
  setSpanAttribute,
  setSpanAttributes,

  // Context utilities
  getTraceContext,
  extractTraceContext,
  injectTraceContext,
  withContext,

  // Timing utilities
  startTimer,
  withTimedSpanAttribute,

  // ID generation
  generateTraceId,
  generateSpanId,

  // Status checks
  isTracingActive,

  // Tracing types
  type SpanAttributes,
} from './tracing.js'

// ============================================
// CONVENIENCE EXPORTS
// ============================================

/**
 * Complete observability suite for Marketing Hub
 *
 * Usage examples:
 *
 * ```typescript
 * import { observability } from '@/modules/automotive/marketing-hub/observability';
 *
 * // Metrics
 * observability.metrics.recordInsightGenerated(ctx, 'inventory-analysis', 'low-stock');
 *
 * // Logging
 * const logger = observability.logging.createResearchAgentLogger(tenantId);
 * logger.info({ insightId }, 'Generated insight');
 *
 * // Tracing
 * await observability.tracing.withServiceSpan(
 *   'research-agent',
 *   'analyze-inventory',
 *   { 'tenant.id': tenantId },
 *   async (span) => {
 *     // Do work
 *   }
 * );
 *
 * // Health
 * const health = await observability.health.performHealthChecks();
 * ```
 */
export const observability = {
  metrics: {
    service: () => import('./metrics.service.js').then((m) => m.metricsService),
    getMetrics: () => import('./metrics.js').then((m) => m.getMarketingHubMetrics()),
    getContentType: () => import('./metrics.js').then((m) => m.getMarketingHubMetricsContentType()),
  },
  logging: {
    createResearchAgentLogger: (tenantId: string, branchId?: string) =>
      import('./logging.js').then((m) => m.createResearchAgentLogger(tenantId, branchId)),
    createCampaignLogger: (tenantId: string, campaignId: string, branchId?: string) =>
      import('./logging.js').then((m) => m.createCampaignLogger(tenantId, campaignId, branchId)),
    createInquiryLogger: (tenantId: string, inquiryId: string, campaignId?: string) =>
      import('./logging.js').then((m) => m.createInquiryLogger(tenantId, inquiryId, campaignId)),
  },
  tracing: {
    withServiceSpan: async <T>(service: string, operation: string, attributes: any, fn: (span: any) => Promise<T>) => {
      const { withServiceSpan } = await import('./tracing.js')
      return withServiceSpan(service, operation, attributes, fn)
    },
    withExternalSpan: async <T>(service: string, operation: string, attributes: any, fn: (span: any) => Promise<T>) => {
      const { withExternalSpan } = await import('./tracing.js')
      return withExternalSpan(service, operation, attributes, fn)
    },
  },
  health: {
    performHealthChecks: () => import('./health.js').then((m) => m.performHealthChecks()),
    performDetailedHealthChecks: () => import('./health.js').then((m) => m.performDetailedHealthChecks()),
    livenessCheck: () => import('./health.js').then((m) => m.livenessCheck()),
    readinessCheck: () => import('./health.js').then((m) => m.readinessCheck()),
  },
}
