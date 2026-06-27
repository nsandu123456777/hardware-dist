/**
 * Test Server Helper
 *
 * Provides Fastify test server setup without starting HTTP listener.
 * Uses Fastify's .inject() method for testing (not SuperTest).
 */

import Fastify, { type FastifyInstance } from 'fastify'
import fastifyRawBody from 'fastify-raw-body'
import cors from '@fastify/cors'
import cookie from '@fastify/cookie'
import jwt from '@fastify/jwt'
import { PrismaClient } from '../../src/generated/prisma/client.js'
import { ZodError } from 'zod'
import { env } from '../../src/config/env.js'
import { __setPrismaForTesting } from '../../src/config/database.js'
import { isAppError, AppError } from '../../src/utils/errors.js'
import { tenantContext } from '../../src/middleware/tenantContext.js'
import { initializeWebSocket } from '../../src/services/websocket.service.js'

// Import all routes
import authRoutes from '../../src/modules/auth/auth.routes.js'
import tenantRoutes from '../../src/modules/tenants/tenant.routes.js'
import roleRoutes from '../../src/modules/roles/role.routes.js'
import contactRoutes from '../../src/modules/contacts/contact.routes.js'
import { contactGroupRoutes, contactGroupsForContactRoute } from '../../src/modules/contact-groups/index.js'
import { groupAutomationRoutes } from '../../src/modules/group-automations/index.js'
import pipelineRoutes from '../../src/modules/pipelines/pipeline.routes.js'
import pipelineFieldRoutes from '../../src/modules/pipeline-fields/pipeline-field.routes.js'
import dealRoutes from '../../src/modules/deals/deal.routes.js'
import activityRoutes from '../../src/modules/activities/activity.routes.js'
import productRoutes from '../../src/modules/products/product.routes.js'
import quoteRoutes, { publicQuoteRoutes } from '../../src/modules/quotes/quote.routes.js'
import quoteTemplateRoutes from '../../src/modules/quote-templates/quote-template.routes.js'
import schedulerRoutes from '../../src/modules/scheduler/scheduler.routes.js'
import inboxRoutes from '../../src/modules/inbox/inbox.routes.js'
import sequencesRoutes from '../../src/modules/sequences/sequences.routes.js'
import dataBuilderRoutes from '../../src/modules/data-builder/data-builder.routes.js'
import dashboardRoutes from '../../src/modules/dashboard/dashboard.routes.js'
import customFieldRoutes from '../../src/modules/custom-fields/custom-field.routes.js'
import { emailRoutes } from '../../src/modules/email/email.routes.js'
import { taskRoutes } from '../../src/modules/tasks/tasks.routes.js'
import { chatwootRoutes, chatwootWebhookRoutes } from '../../src/modules/chatwoot/index.js'
import { channelRoutes } from '../../src/modules/channels/index.js'
import { notificationsRoutes } from '../../src/modules/notifications/index.js'
import { complianceRoutes, unsubscribeRoutes } from '../../src/modules/compliance/index.js'
import { integrationsRoutes } from '../../src/modules/integrations/integrations.routes.js'
import promotionRoutes from '../../src/modules/promotions/promotion.routes.js'
import { tenantBillingRoutes } from '../../src/modules/tenant-billing/index.js'
import { invoiceRoutes, publicInvoiceRoutes } from '../../src/modules/invoices/index.js'
import automotiveRoutes from '../../src/modules/automotive/automotive.routes.js'

// Import types
import '../../src/types/index.js'

export interface TestServerOptions {
  /**
   * Inject a custom Prisma client (for integration tests with test database)
   */
  prisma?: PrismaClient
  /**
   * Initialize WebSocket server (for WebSocket integration tests)
   */
  withSocket?: boolean
}

/**
 * Build Fastify test server instance
 *
 * Creates a Fastify instance with all routes registered but WITHOUT starting HTTP server.
 * Use .inject() for testing endpoints.
 *
 * Usage:
 * ```ts
 * const app = await buildTestServer({ prisma: testPrismaClient });
 * const response = await app.inject({
 *   method: 'GET',
 *   url: '/contacts',
 *   headers: {
 *     authorization: `Bearer ${token}`
 *   }
 * });
 * await app.close();
 * ```
 */
export async function buildTestServer(options: TestServerOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false, // Disable logging in tests
  })

  // Register raw body plugin for webhook signature verification
  await app.register(fastifyRawBody, {
    field: 'rawBody',
    global: false,
    encoding: 'utf8',
    runFirst: true,
  })

  // Register CORS
  await app.register(cors, {
    origin: true, // Allow all origins in test
    credentials: true,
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

  // Inject custom Prisma client if provided (for integration tests)
  if (options.prisma) {
    app.decorate('prisma', options.prisma)
    // Also inject into global singleton so services use the test database
    __setPrismaForTesting(options.prisma)
  }

  // Register tenant context middleware globally
  app.addHook('preHandler', tenantContext)

  // Global error handler - MUST be set before routes for proper error catching
  app.setErrorHandler((error, request, reply) => {
    // In tests, we might want to see the full error
    if (process.env.NODE_ENV === 'test' && process.env.DEBUG_TESTS === 'true') {
      console.error('Test error:', error)
    }

    // Check both instanceof and duck-typing for cross-module compatibility
    // (instanceof can fail across ESM/CJS boundaries or multiple module copies)
    const isAppErrorLike =
      isAppError(error) ||
      (error && typeof error === 'object' && 'code' in error && 'statusCode' in error && 'message' in error)

    if (isAppErrorLike) {
      const appError = error as AppError
      const errorResponse: { code: string; message: string; details?: unknown } = {
        code: appError.code,
        message: appError.message,
      }
      if (appError.details) {
        errorResponse.details = appError.details
      }
      return reply.status(appError.statusCode).send({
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
        message: error.message,
      },
    })
  })

  // Register all routes
  await app.register(authRoutes, { prefix: '/auth' })
  await app.register(tenantRoutes, { prefix: '/tenants' })
  await app.register(roleRoutes, { prefix: '/roles' })
  await app.register(contactRoutes, { prefix: '/contacts' })
  await app.register(contactGroupsForContactRoute, { prefix: '/contacts' })
  await app.register(contactGroupRoutes, { prefix: '/contact-groups' })
  await app.register(groupAutomationRoutes, { prefix: '/group-automations' })
  await app.register(pipelineRoutes, { prefix: '/pipelines' })
  await app.register(pipelineFieldRoutes, { prefix: '/pipelines' })
  await app.register(dealRoutes, { prefix: '/deals' })
  await app.register(activityRoutes, { prefix: '/activities' })
  await app.register(productRoutes, { prefix: '/products' })
  await app.register(quoteRoutes, { prefix: '/quotes' })
  await app.register(quoteTemplateRoutes, { prefix: '/quote-templates' })
  await app.register(schedulerRoutes, { prefix: '/scheduler' })
  await app.register(inboxRoutes, { prefix: '/inbox' })
  await app.register(sequencesRoutes, { prefix: '/sequences' })
  await app.register(dataBuilderRoutes, { prefix: '/data' })
  await app.register(dashboardRoutes, { prefix: '/dashboard' })
  await app.register(customFieldRoutes, { prefix: '/custom-fields' })
  await app.register(emailRoutes, { prefix: '/email' })
  await app.register(taskRoutes, { prefix: '/tasks' })
  await app.register(chatwootRoutes, { prefix: '/chatwoot' })
  await app.register(chatwootWebhookRoutes, { prefix: '/webhooks/chatwoot' })
  await app.register(channelRoutes, { prefix: '/channels' })
  await app.register(notificationsRoutes, { prefix: '/notifications' })
  await app.register(complianceRoutes, { prefix: '/compliance' })
  await app.register(integrationsRoutes, { prefix: '/integrations' })
  await app.register(promotionRoutes, { prefix: '/promotions' })
  await app.register(tenantBillingRoutes, { prefix: '/tenant-billing' })
  await app.register(invoiceRoutes, { prefix: '/invoices' })
  await app.register(automotiveRoutes, { prefix: '/automotive' })

  // Public routes (no auth required)
  await app.register(unsubscribeRoutes, { prefix: '/compliance' })
  await app.register(publicQuoteRoutes, { prefix: '/public' })
  await app.register(publicInvoiceRoutes, { prefix: '/public' })

  // Health check route
  app.get('/health', async () => {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    }
  })

  // Initialize WebSocket if requested (before server starts)
  if (options.withSocket) {
    // Decorate app with io placeholder before listen
    app.decorate('io', null)
  }

  return app
}

/**
 * Initialize WebSocket on test server after listen
 *
 * Must be called AFTER app.listen() since WebSocket requires HTTP server.
 * Updates the 'io' decorator (which must be added before server starts).
 *
 * Usage:
 * ```ts
 * const app = await buildTestServer({ prisma, withSocket: true });
 * await app.listen({ port: 0 });
 * initializeTestWebSocket(app);
 * // Now app.io is available
 * app.io.to('tenant:123').emit('test', { data: 'value' });
 * ```
 */
export function initializeTestWebSocket(app: FastifyInstance): void {
  const io = initializeWebSocket(app.server)
  // Update the io decorator (must have been declared before server started)
  ;(app as any).io = io
}
