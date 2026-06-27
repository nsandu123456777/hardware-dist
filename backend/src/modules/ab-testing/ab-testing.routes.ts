/**
 * A/B Testing Routes
 * API endpoints for email campaign A/B testing
 */

import type { FastifyPluginAsync } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { abTestService } from './ab-testing.service.js'
import { createABTestSchema, updateABTestSchema, selectWinnerSchema, listQuerySchema } from './ab-testing.schema.js'

const abTestingRoutes: FastifyPluginAsync = async (fastify) => {
  // All routes require authentication
  fastify.addHook('preHandler', authenticate)

  // =====================================================
  // LIST A/B TESTS
  // =====================================================

  /**
   * List A/B tests
   * GET /ab-tests
   */
  fastify.get(
    '/',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const parsed = listQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const result = await abTestService.list(request, parsed.data)

      return reply.send(result)
    }
  )

  // =====================================================
  // GET A/B TEST
  // =====================================================

  /**
   * Get single A/B test
   * GET /ab-tests/:id
   */
  fastify.get(
    '/:id',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }

      const test = await abTestService.getById(request, id)

      return reply.send({
        success: true,
        data: test,
      })
    }
  )

  // =====================================================
  // GET TEST RESULTS
  // =====================================================

  /**
   * Get test results with statistical analysis
   * GET /ab-tests/:id/results
   */
  fastify.get(
    '/:id/results',
    {
      preHandler: [requirePermission('campaigns', 'read')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }

      const results = await abTestService.getResults(request, id)

      return reply.send({
        success: true,
        data: results,
      })
    }
  )

  // =====================================================
  // CREATE A/B TEST
  // =====================================================

  /**
   * Create new A/B test
   * POST /ab-tests
   */
  fastify.post(
    '/',
    {
      preHandler: [requirePermission('campaigns', 'create')],
    },
    async (request, reply) => {
      const parsed = createABTestSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const test = await abTestService.create(request, parsed.data)

      return reply.status(201).send({
        success: true,
        data: test,
      })
    }
  )

  // =====================================================
  // UPDATE A/B TEST
  // =====================================================

  /**
   * Update A/B test (draft only)
   * PUT /ab-tests/:id
   */
  fastify.put(
    '/:id',
    {
      preHandler: [requirePermission('campaigns', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }

      const parsed = updateABTestSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const test = await abTestService.update(request, id, parsed.data)

      return reply.send({
        success: true,
        data: test,
      })
    }
  )

  // =====================================================
  // DELETE A/B TEST
  // =====================================================

  /**
   * Delete A/B test (draft only)
   * DELETE /ab-tests/:id
   */
  fastify.delete(
    '/:id',
    {
      preHandler: [requirePermission('campaigns', 'delete')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }

      await abTestService.delete(request, id)

      return reply.send({
        success: true,
        message: 'A/B test deleted successfully',
      })
    }
  )

  // =====================================================
  // START A/B TEST
  // =====================================================

  /**
   * Start A/B test
   * POST /ab-tests/:id/start
   */
  fastify.post(
    '/:id/start',
    {
      preHandler: [requirePermission('campaigns', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }

      const test = await abTestService.start(request, id)

      return reply.send({
        success: true,
        data: test,
      })
    }
  )

  // =====================================================
  // STOP A/B TEST
  // =====================================================

  /**
   * Stop A/B test
   * POST /ab-tests/:id/stop
   */
  fastify.post(
    '/:id/stop',
    {
      preHandler: [requirePermission('campaigns', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }

      const test = await abTestService.stop(request, id)

      return reply.send({
        success: true,
        data: test,
      })
    }
  )

  // =====================================================
  // SELECT WINNER
  // =====================================================

  /**
   * Select winning variant
   * POST /ab-tests/:id/select-winner
   */
  fastify.post(
    '/:id/select-winner',
    {
      preHandler: [requirePermission('campaigns', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }

      const parsed = selectWinnerSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const test = await abTestService.selectWinner(request, id, parsed.data)

      return reply.send({
        success: true,
        data: test,
      })
    }
  )

  // =====================================================
  // SEND WINNER TO REMAINING
  // =====================================================

  /**
   * Send winning variant to remaining recipients
   * POST /ab-tests/:id/send-winner-to-remaining
   */
  fastify.post(
    '/:id/send-winner-to-remaining',
    {
      preHandler: [requirePermission('campaigns', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }

      const result = await abTestService.sendWinnerToRemaining(request, id)

      return reply.send({
        success: true,
        data: result,
        message:
          result.queuedRecipients > 0
            ? `Queued ${result.queuedRecipients} recipients to receive the winning variant`
            : 'No remaining recipients to send to',
      })
    }
  )
}

export { abTestingRoutes }
