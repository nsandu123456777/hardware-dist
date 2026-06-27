/**
 * AI Services Routes
 * API endpoints for AI generation features
 */

import type { FastifyPluginAsync } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import {
  generateBrandedImages,
  generateBrandedCopy,
  generateVehicleSpotlight,
  getBrandContext,
  getUsageStats,
  getGenerationHistory,
  getGeneratedAssets,
  analyzeLogo,
  generateSubjectLines,
} from './ai.service.js'
import { checkBrandCompliance, generateVehicleDescription } from './claude.service.js'
import {
  generateImagesSchema,
  generateCopySchema,
  generateSubjectLinesSchema,
  generateVehicleDescriptionSchema,
  generateVehicleSpotlightSchema,
  checkBrandComplianceSchema,
  analyzeLogoSchema,
  generationHistoryQuerySchema,
  generatedAssetsQuerySchema,
  usageQuerySchema,
} from './ai.schema.js'

const aiRoutes: FastifyPluginAsync = async (fastify) => {
  // All routes require authentication
  fastify.addHook('preHandler', authenticate)

  // =====================================================
  // IMAGE GENERATION
  // =====================================================

  /**
   * Generate images
   * POST /ai/generate/images
   */
  fastify.post(
    '/generate/images',
    {
      preHandler: [requirePermission('brands', 'create')],
    },
    async (request, reply) => {
      const parsed = generateImagesSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const result = await generateBrandedImages({
        tenantId: request.tenantId!,
        userId: request.userId!,
        request: parsed.data,
      })

      return reply.status(201).send(result)
    }
  )

  // =====================================================
  // COPY GENERATION
  // =====================================================

  /**
   * Generate copy
   * POST /ai/generate/copy
   */
  fastify.post(
    '/generate/copy',
    {
      preHandler: [requirePermission('brands', 'create')],
    },
    async (request, reply) => {
      const parsed = generateCopySchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const result = await generateBrandedCopy({
        tenantId: request.tenantId!,
        userId: request.userId!,
        request: parsed.data,
      })

      return reply.status(201).send(result)
    }
  )

  /**
   * Generate email subject lines
   * POST /ai/generate/subject-lines
   */
  fastify.post(
    '/generate/subject-lines',
    {
      preHandler: [requirePermission('brands', 'create')],
    },
    async (request, reply) => {
      const parsed = generateSubjectLinesSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      let brandContext
      if (parsed.data.brandId) {
        brandContext = (await getBrandContext(parsed.data.brandId)) || undefined
      }

      const subjectLines = await generateSubjectLines(parsed.data.context, brandContext, parsed.data.count)

      return reply.send({ subjectLines })
    }
  )

  /**
   * Generate vehicle description
   * POST /ai/generate/vehicle-description
   */
  fastify.post(
    '/generate/vehicle-description',
    {
      preHandler: [requirePermission('brands', 'create')],
    },
    async (request, reply) => {
      const parsed = generateVehicleDescriptionSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      let brandContext
      if (parsed.data.brandId) {
        brandContext = (await getBrandContext(parsed.data.brandId)) || undefined
      }

      const description = await generateVehicleDescription(parsed.data.vehicleData, brandContext, parsed.data.length)

      return reply.send({ description })
    }
  )

  // =====================================================
  // VEHICLE SPOTLIGHT
  // =====================================================

  /**
   * Generate vehicle spotlight
   * POST /ai/spotlight
   */
  fastify.post(
    '/spotlight',
    {
      preHandler: [requirePermission('brands', 'create')],
    },
    async (request, reply) => {
      const parsed = generateVehicleSpotlightSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const result = await generateVehicleSpotlight(request.tenantId!, request.userId!, parsed.data)

      return reply.status(201).send(result)
    }
  )

  // =====================================================
  // BRAND COMPLIANCE
  // =====================================================

  /**
   * Check brand compliance
   * POST /ai/compliance/check
   */
  fastify.post(
    '/compliance/check',
    {
      preHandler: [requirePermission('brands', 'read')],
    },
    async (request, reply) => {
      const parsed = checkBrandComplianceSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const brandContext = await getBrandContext(parsed.data.brandId)
      if (!brandContext) {
        return reply.status(404).send({ error: 'Brand not found' })
      }

      const result = await checkBrandCompliance(parsed.data.content, brandContext)

      return reply.send(result)
    }
  )

  // =====================================================
  // LOGO ANALYSIS
  // =====================================================

  /**
   * Analyze logo
   * POST /ai/analyze/logo
   */
  fastify.post(
    '/analyze/logo',
    {
      preHandler: [requirePermission('brands', 'create')],
    },
    async (request, reply) => {
      const parsed = analyzeLogoSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const result = await analyzeLogo(parsed.data.logoUrl)

      return reply.send(result)
    }
  )

  // =====================================================
  // GENERATION HISTORY
  // =====================================================

  /**
   * Get generation history
   * GET /ai/generations
   */
  fastify.get(
    '/generations',
    {
      preHandler: [requirePermission('brands', 'read')],
    },
    async (request, reply) => {
      const parsed = generationHistoryQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const result = await getGenerationHistory(request.tenantId!, parsed.data)

      return reply.send(result)
    }
  )

  /**
   * Get generated assets
   * GET /ai/assets
   */
  fastify.get(
    '/assets',
    {
      preHandler: [requirePermission('brands', 'read')],
    },
    async (request, reply) => {
      const parsed = generatedAssetsQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const result = await getGeneratedAssets(request.tenantId!, parsed.data)

      return reply.send(result)
    }
  )

  // =====================================================
  // USAGE STATS
  // =====================================================

  /**
   * Get usage statistics
   * GET /ai/usage
   */
  fastify.get(
    '/usage',
    {
      preHandler: [requirePermission('brands', 'read')],
    },
    async (request, reply) => {
      const parsed = usageQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation error',
          details: parsed.error.flatten(),
        })
      }

      const result = await getUsageStats(request.tenantId!, parsed.data.periodStart)

      return reply.send(result)
    }
  )
}

export { aiRoutes }
