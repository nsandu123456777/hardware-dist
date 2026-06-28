import Fastify, { type FastifyInstance } from 'fastify'
import fastifyRawBody from 'fastify-raw-body'
import formbody from '@fastify/formbody'
import cors from '@fastify/cors'
import compress from '@fastify/compress'
import helmet from '@fastify/helmet'
import cookie from '@fastify/cookie'
import jwt from '@fastify/jwt'
import { ZodError } from 'zod'
import { env, prisma } from './config/index.js'
import { isAppError } from './utils/errors.js'
import { tenantContext } from './middleware/tenantContext.js'
import authRoutes from './modules/auth/auth.routes.js'
import tenantRoutes from './modules/tenants/tenant.routes.js'
import roleRoutes from './modules/roles/role.routes.js'
import contactRoutes from './modules/contacts/contact.routes.js'
import { contactGroupRoutes, contactGroupsForContactRoute } from './modules/contact-groups/index.js'
import { groupAutomationRoutes } from './modules/group-automations/index.js'
// Companies module removed - Automotive separation (Feb 2026)
import pipelineRoutes from './modules/pipelines/pipeline.routes.js'
import pipelineFieldRoutes from './modules/pipeline-fields/pipeline-field.routes.js'
import dealRoutes from './modules/deals/deal.routes.js'
import { dealStageDealRoutes, staffingRequirementRoutes } from './modules/deal-stage/deal-stage.routes.js'
import activityRoutes from './modules/activities/activity.routes.js'
import productRoutes from './modules/products/product.routes.js'
// Note: Catalog routes have been merged into Products (Jan 2026)
// See docs/PRODUCT_CATALOG_MERGE.md for details
import quoteRoutes, { publicQuoteRoutes } from './modules/quotes/quote.routes.js'
import quoteTemplateRoutes from './modules/quote-templates/quote-template.routes.js'
import schedulerRoutes from './modules/scheduler/scheduler.routes.js'
import inboxRoutes from './modules/inbox/inbox.routes.js'
import { inboxFolderRoutes } from './modules/inbox-folders/index.js'
import { inboxTagRoutes } from './modules/inbox-tags/index.js'
import sequencesRoutes from './modules/sequences/sequences.routes.js'
import dataBuilderRoutes from './modules/data-builder/data-builder.routes.js'
import dashboardRoutes from './modules/dashboard/dashboard.routes.js'
import customFieldRoutes from './modules/custom-fields/custom-field.routes.js'
import { emailRoutes } from './modules/email/email.routes.js'
import { taskRoutes } from './modules/tasks/tasks.routes.js'
import { chatwootRoutes, chatwootWebhookRoutes } from './modules/chatwoot/index.js'
import { channelRoutes, twilioWebhookRoutes } from './modules/channels/index.js'
import { notificationsRoutes } from './modules/notifications/index.js'
import { complianceRoutes, unsubscribeRoutes } from './modules/compliance/index.js'
import { integrationsRoutes } from './modules/integrations/integrations.routes.js'
import promotionRoutes from './modules/promotions/promotion.routes.js'
import { tenantBillingRoutes } from './modules/tenant-billing/index.js'
import { invoiceRoutes, publicInvoiceRoutes } from './modules/invoices/index.js'
import { teamChannelRoutes } from './modules/team-channels/index.js'
import { directMessageRoutes } from './modules/direct-messages/index.js'
import { dynamicGroupRoutes } from './modules/dynamic-groups/index.js'
import { paymentRoutes } from './modules/payments/index.js'
import automotiveRoutes from './modules/automotive/automotive.routes.js'
import nsaSecurityRoutes from './modules/security/security.routes.js'
import nsaRecruitmentRoutes from './modules/recruitment/recruitment.routes.js'
import { firearmRoutes } from './modules/firearms/index.js'
import { analyticsRoutes } from './modules/analytics/index.js'
import { alertRoutes } from './modules/alerts/index.js'
import demoToolsRoutes from './modules/demo-tools/demo-tools.routes.js'
import lifecycleRoutes from './modules/lifecycle/lifecycle.routes.js'
import { emailTemplateRoutes, campaignRoutes, suppressionRoutes, sesWebhookRoutes } from './modules/campaigns/index.js'
import { brandRoutes } from './modules/brand-hub/index.js'
import { aiRoutes, agentRoutes } from './modules/ai-services/index.js'
import helpdeskRoutes from './modules/helpdesk/helpdesk.routes.js'
import { abTestingRoutes } from './modules/ab-testing/index.js'
import { registerPublicRoutes as registerPublicTestDriveRoutes } from './modules/automotive/test-drive-scheduler/index.js'
import { registerPublicFIClaimRoutes } from './modules/automotive/fi/index.js'
import {
  notificationPreferencesRoutes,
  apiKeysRoutes,
  billingRoutes,
  webhooksRoutes,
  securityRoutes,
  userPreferencesRoutes,
  dataManagementRoutes,
  accountDeletionRoutes,
} from './modules/settings/index.js'
import { validateCloudTasksConfig } from './config/cloudTasks.js'
import { Sentry } from './lib/sentry.js'
import { correlationPlugin } from './middleware/correlation.js'
import { metricsPlugin } from './middleware/metrics.middleware.js'
import { metricsRoutes } from './routes/metrics.routes.js'
import { registerVersionedRoutesWithLegacy } from './utils/versioning.js'
import { registerSwagger } from './plugins/swagger.js'
import { trace } from '@opentelemetry/api'

// Import types for augmentation
import './types/index.js'

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env.NODE_ENV === 'development' ? 'debug' : 'info',
      transport:
        env.NODE_ENV === 'development'
          ? {
              target: 'pino-pretty',
              options: {
                translateTime: 'HH:MM:ss Z',
                ignore: 'pid,hostname',
              },
            }
          : undefined,
    },
  })

  // Register correlation middleware early to capture all requests
  await app.register(correlationPlugin)

  // Register metrics plugin early to capture all requests
  await app.register(metricsPlugin)

  // Register raw body plugin for webhook signature verification
  // This preserves the raw body for routes that need it (e.g., Chatwoot webhooks)
  await app.register(fastifyRawBody, {
    field: 'rawBody',
    global: false, // Only enable where needed via route config
    encoding: 'utf8',
    runFirst: true,
  })

  // Register form body parser for webhooks that send application/x-www-form-urlencoded
  // Required for PayFast ITN webhooks
  await app.register(formbody)

  // Register CORS
  const allowedOrigins: (string | RegExp)[] = [
    'https://app.zorahcrm.com',
    'https://www.zorahcrm.com',
    /^https:\/\/.*\.zorahcrm\.com$/,
    /^https:\/\/.*\.up\.railway\.app$/, // Railway deployments
  ]

  // Add FRONTEND_URL if set
  if (env.FRONTEND_URL) {
    allowedOrigins.push(env.FRONTEND_URL)
  }

  await app.register(cors, {
    origin: env.NODE_ENV === 'development' ? true : allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-ID', 'X-Request-ID'],
    exposedHeaders: ['X-Request-ID'],
    maxAge: 86400, // Cache preflight for 24 hours
  })

  // Register compression (gzip/brotli)
  await app.register(compress, {
    global: true,
    encodings: ['gzip', 'br', 'deflate'],
    threshold: 1024, // Only compress responses > 1KB
  })

  // Register helmet security headers
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"], // Needed for some frontend libs
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'", 'wss:', 'https:'],
        fontSrc: ["'self'", 'https:', 'data:'],
        objectSrc: ["'none'"],
        upgradeInsecureRequests: [],
      },
    },
    hsts: {
      maxAge: 31536000, // 1 year
      includeSubDomains: true,
      preload: true,
    },
    frameguard: { action: 'deny' }, // X-Frame-Options: DENY
    noSniff: true, // X-Content-Type-Options: nosniff
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })

  // Register cookie plugin
  await app.register(cookie, {
    secret: env.JWT_SECRET,
    hook: 'onRequest',
  })

  // Register JWT plugin
  await app.register(jwt, {
    secret: env.JWT_SECRET,
  })

  // Register OpenAPI documentation (dev only for UI)
  await registerSwagger(app)

  // Register tenant context middleware globally
  // This runs before route handlers to resolve tenant from subdomain/header
  app.addHook('preHandler', tenantContext)

  // Add cache control headers
  app.addHook('onSend', async (request, reply, payload) => {
    // Cache health endpoints for 10 seconds
    if (request.url === '/health' || request.url === '/') {
      reply.header('Cache-Control', 'public, max-age=10')
    }
    // No cache for API responses by default
    if (!reply.hasHeader('Cache-Control') && request.url.startsWith('/')) {
      reply.header('Cache-Control', 'no-store')
    }
    return payload
  })

  // Register authenticated API routes (all under /v1/ with legacy fallback)
  await registerVersionedRoutesWithLegacy(app, authRoutes, '/auth')
  await registerVersionedRoutesWithLegacy(app, tenantRoutes, '/tenants')
  await registerVersionedRoutesWithLegacy(app, roleRoutes, '/roles')
  await registerVersionedRoutesWithLegacy(app, contactRoutes, '/contacts')
  await registerVersionedRoutesWithLegacy(app, contactGroupsForContactRoute, '/contacts') // GET /contacts/:id/groups
  await registerVersionedRoutesWithLegacy(app, contactGroupRoutes, '/contact-groups')
  await registerVersionedRoutesWithLegacy(app, groupAutomationRoutes, '/group-automations')
  // Companies routes removed - Automotive separation (Feb 2026)
  await registerVersionedRoutesWithLegacy(app, pipelineRoutes, '/pipelines')
  await registerVersionedRoutesWithLegacy(app, pipelineFieldRoutes, '/pipelines')
  await registerVersionedRoutesWithLegacy(app, dealRoutes, '/deals')
  // Phase 8.1: stage-transition + staffing-requirements routes mounted alongside deals.
  await registerVersionedRoutesWithLegacy(app, dealStageDealRoutes, '/deals')
  await registerVersionedRoutesWithLegacy(app, staffingRequirementRoutes, '/security/staffing-requirements')
  await registerVersionedRoutesWithLegacy(app, activityRoutes, '/activities')
  await registerVersionedRoutesWithLegacy(app, productRoutes, '/products')
  // Catalog routes merged into /products (Jan 2026)
  await registerVersionedRoutesWithLegacy(app, quoteRoutes, '/quotes')
  await registerVersionedRoutesWithLegacy(app, quoteTemplateRoutes, '/quote-templates')
  await registerVersionedRoutesWithLegacy(app, schedulerRoutes, '/scheduler')
  await registerVersionedRoutesWithLegacy(app, inboxRoutes, '/inbox')
  await registerVersionedRoutesWithLegacy(app, inboxFolderRoutes, '/inbox/folders')
  await registerVersionedRoutesWithLegacy(app, inboxTagRoutes, '/inbox/tags')
  await registerVersionedRoutesWithLegacy(app, sequencesRoutes, '/sequences')
  await registerVersionedRoutesWithLegacy(app, dataBuilderRoutes, '/data')
  await registerVersionedRoutesWithLegacy(app, dashboardRoutes, '/dashboard')
  await registerVersionedRoutesWithLegacy(app, customFieldRoutes, '/custom-fields')
  await registerVersionedRoutesWithLegacy(app, emailRoutes, '/email')
  await registerVersionedRoutesWithLegacy(app, taskRoutes, '/tasks')
  await registerVersionedRoutesWithLegacy(app, chatwootRoutes, '/chatwoot')
  await registerVersionedRoutesWithLegacy(app, chatwootWebhookRoutes, '/webhooks/chatwoot')
  await registerVersionedRoutesWithLegacy(app, channelRoutes, '/channels')
  await registerVersionedRoutesWithLegacy(app, twilioWebhookRoutes, '/webhooks/twilio')
  await registerVersionedRoutesWithLegacy(app, notificationsRoutes, '/notifications')
  await registerVersionedRoutesWithLegacy(app, complianceRoutes, '/compliance')
  await registerVersionedRoutesWithLegacy(app, integrationsRoutes, '/integrations')
  await registerVersionedRoutesWithLegacy(app, promotionRoutes, '/promotions')
  await registerVersionedRoutesWithLegacy(app, invoiceRoutes, '/invoices')
  await registerVersionedRoutesWithLegacy(app, teamChannelRoutes, '/team-channels')
  await registerVersionedRoutesWithLegacy(app, directMessageRoutes, '/direct-messages')
  await registerVersionedRoutesWithLegacy(app, dynamicGroupRoutes, '/dynamic-groups')
  await registerVersionedRoutesWithLegacy(app, automotiveRoutes, '/automotive')
  await registerVersionedRoutesWithLegacy(app, nsaSecurityRoutes, '/security')
  await registerVersionedRoutesWithLegacy(app, nsaRecruitmentRoutes, '/recruitment')
  // R.12: NSA-only firearm registry + allocation
  await registerVersionedRoutesWithLegacy(app, firearmRoutes, '/firearms')
  // R.13: analytics & visibility (dashboard + 4-tab workspace)
  await registerVersionedRoutesWithLegacy(app, analyticsRoutes, '/analytics')
  // R.13: configurable alerts (notifications flow through the core bell)
  await registerVersionedRoutesWithLegacy(app, alertRoutes, '/alerts')
  // R.10: NSA-only Demo Tools — data-injection endpoints for the live demo.
  // Tenant slug check is enforced inside demoToolsRoutes' preHandler.
  await registerVersionedRoutesWithLegacy(app, demoToolsRoutes, '/demo-tools')

  // Hardware Distribution demo — Stage 2/3 sales-to-cash + supply lifecycle
  await registerVersionedRoutesWithLegacy(app, lifecycleRoutes, '/lifecycle')

  // Campaign routes
  await registerVersionedRoutesWithLegacy(app, emailTemplateRoutes, '/campaigns/templates')
  await registerVersionedRoutesWithLegacy(app, campaignRoutes, '/campaigns')
  await registerVersionedRoutesWithLegacy(app, suppressionRoutes, '/suppressions')
  await registerVersionedRoutesWithLegacy(app, sesWebhookRoutes, '/webhooks')

  // Brand Hub routes
  await registerVersionedRoutesWithLegacy(app, brandRoutes, '/brands')

  // AI Services routes
  await registerVersionedRoutesWithLegacy(app, aiRoutes, '/ai')

  // AI Agent routes
  await registerVersionedRoutesWithLegacy(app, agentRoutes, '/agent')

  // AI Helpdesk routes
  await registerVersionedRoutesWithLegacy(app, helpdeskRoutes, '/helpdesk')

  // A/B Testing routes
  await registerVersionedRoutesWithLegacy(app, abTestingRoutes, '/ab-tests')

  // Settings routes
  await registerVersionedRoutesWithLegacy(app, notificationPreferencesRoutes, '/settings/notification-preferences')
  await registerVersionedRoutesWithLegacy(app, apiKeysRoutes, '/settings/api-keys')
  // Billing routes: plans/subscription/usage from billing.routes + tenant billing settings/payfast from tenant-billing.routes
  await registerVersionedRoutesWithLegacy(app, billingRoutes, '/settings/billing')
  await registerVersionedRoutesWithLegacy(app, tenantBillingRoutes, '/settings/billing')
  await registerVersionedRoutesWithLegacy(app, webhooksRoutes, '/settings/webhooks')
  await registerVersionedRoutesWithLegacy(app, securityRoutes, '/settings/security')
  await registerVersionedRoutesWithLegacy(app, userPreferencesRoutes, '/settings/preferences')
  await registerVersionedRoutesWithLegacy(app, dataManagementRoutes, '/settings/data')
  await registerVersionedRoutesWithLegacy(app, accountDeletionRoutes, '/settings/account')

  // Public compliance routes (no auth required for unsubscribe)
  await app.register(unsubscribeRoutes, { prefix: '/compliance' })

  // Public quote routes (no auth required for viewing shared quotes)
  await app.register(publicQuoteRoutes, { prefix: '/public' })

  // Public invoice routes (no auth required for viewing shared invoices)
  await app.register(publicInvoiceRoutes, { prefix: '/public' })

  // Public test drive booking routes (no auth required)
  await app.register(registerPublicTestDriveRoutes, { prefix: '/test-drive/public' })

  // Public F&I claims submission routes (no auth required)
  await app.register(registerPublicFIClaimRoutes, { prefix: '/fi-claims/public' })

  // Payment webhook routes (no auth required - called by payment gateways)
  await app.register(paymentRoutes)

  // Register metrics endpoint (unversioned, like health)
  await app.register(metricsRoutes)

  // Validate Cloud Tasks configuration on startup
  validateCloudTasksConfig()

  // Global error handler
  app.setErrorHandler((error, request, reply) => {
    // Get trace context for debugging
    const span = trace.getActiveSpan()
    const traceId = span?.spanContext().traceId

    request.log.error({
      err: error,
      trace_id: traceId,
    })

    // Capture error in Sentry with request context
    Sentry.captureException(error, {
      extra: {
        url: request.url,
        method: request.method,
        tenantId: request.tenantId,
        userId: request.userId,
        traceId: traceId, // Include trace ID for correlation
      },
    })

    if (isAppError(error)) {
      const errorResponse: { code: string; message: string; details?: unknown } = {
        code: error.code,
        message: error.message,
      }
      if (error.details) {
        errorResponse.details = error.details
      }
      return reply.status(error.statusCode).send({
        success: false,
        error: errorResponse,
      })
    }

    // Handle Zod validation errors (check both instanceof and name for cross-module compatibility)
    if (error instanceof ZodError || error.name === 'ZodError') {
      const zodError = error as unknown as ZodError
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: zodError.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
            code: e.code,
          })),
        },
      })
    }

    // Handle Prisma errors
    if (error.name === 'PrismaClientKnownRequestError') {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'DATABASE_ERROR',
          message: 'A database error occurred',
        },
      })
    }

    // Handle validation errors from Fastify
    if (error.validation) {
      return reply.status(400).send({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: error.validation,
        },
      })
    }

    // Generic error response
    return reply.status(500).send({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: env.NODE_ENV === 'development' ? error.message : 'An unexpected error occurred',
      },
    })
  })

  // Health check route
  app.get('/health', async () => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    }
  })

  // Ready check route (includes database and Redis connectivity)
  app.get('/ready', async (request, reply) => {
    const { healthCheckDuration, healthStatus } = await import('./observability/metrics.js')
    const checks: Record<string, string> = {}

    // Check database connection with metrics
    const dbStart = process.hrtime.bigint()
    try {
      await prisma.$queryRaw`SELECT 1`
      checks.database = 'ok'
      healthStatus.set({ check: 'database' }, 1)
    } catch (error) {
      checks.database = 'error'
      healthStatus.set({ check: 'database' }, 0)
    }
    healthCheckDuration.observe({ check: 'database' }, Number(process.hrtime.bigint() - dbStart) / 1e9)

    // Check Redis connection (optional) with metrics
    if (env.REDIS_URL) {
      const redisStart = process.hrtime.bigint()
      try {
        const { getRedis } = await import('./utils/redis.js')
        const redis = getRedis()
        if (redis) {
          await redis.ping()
          checks.redis = 'ok'
          healthStatus.set({ check: 'redis' }, 1)
        } else {
          checks.redis = 'not configured'
        }
      } catch (error) {
        checks.redis = 'error'
        healthStatus.set({ check: 'redis' }, 0)
      }
      healthCheckDuration.observe({ check: 'redis' }, Number(process.hrtime.bigint() - redisStart) / 1e9)
    } else {
      checks.redis = 'not configured'
    }

    const allOk = Object.values(checks).every((v) => v === 'ok' || v === 'not configured')

    if (allOk) {
      return {
        status: 'ready',
        timestamp: new Date().toISOString(),
        checks,
      }
    } else {
      request.log.error({ checks }, 'Ready check failed')
      return reply.status(503).send({
        status: 'not_ready',
        timestamp: new Date().toISOString(),
        checks,
      })
    }
  })

  // Startup probe endpoint (for Cloud Run startup probe)
  app.get('/health/startup', async (request, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`
      return { status: 'started' }
    } catch (error) {
      reply.status(503)
      return { status: 'starting', message: 'Waiting for database connection' }
    }
  })

  // WebSocket health check endpoint
  app.get('/health/ws', async () => {
    const { getIO } = await import('./services/websocket.service.js')
    const io = getIO()

    if (!io) {
      return {
        status: 'not_initialized',
        adapter: 'none',
        connectedSockets: 0,
      }
    }

    const adapterType = io.adapter.constructor.name
    const connectedSockets = io.engine.clientsCount

    return {
      status: 'ok',
      adapter: adapterType,
      connectedSockets,
    }
  })

  // API info route
  app.get('/', async () => {
    return {
      name: 'Zorah CRM API',
      version: '0.1.0',
      environment: env.NODE_ENV,
    }
  })

  return app
}
