/**
 * Brand Hub Routes
 * API endpoints for brand identity and asset management
 */

import type { FastifyPluginAsync } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { zodToOpenAPI } from '../../utils/openapi.js'
import { brandIdentityService, brandAssetService } from './brand.service.js'
import {
  createBrandIdentitySchema,
  updateBrandIdentitySchema,
  createBrandAssetSchema,
  updateBrandAssetSchema,
  saveAIImageToBrandHubSchema,
} from './brand.schema.js'

const brandRoutes: FastifyPluginAsync = async (fastify) => {
  // All routes require authentication
  fastify.addHook('preHandler', authenticate)

  // =====================================================
  // BRAND IDENTITY ROUTES
  // =====================================================

  // List brand identities
  fastify.get(
    '/identities',
    {
      preHandler: [requirePermission('brands', 'read')],
    },
    async (request, reply) => {
      const query = request.query as any

      const result = await brandIdentityService.list(request, {
        page: query.page ? parseInt(query.page) : undefined,
        limit: query.limit ? parseInt(query.limit) : undefined,
        search: query.search,
        branchId: query.branchId,
        isDefault: query.isDefault === 'true' ? true : query.isDefault === 'false' ? false : undefined,
      })

      return reply.send({ success: true, data: result.data, meta: result.meta })
    }
  )

  // Get default brand
  fastify.get(
    '/identities/default',
    {
      preHandler: [requirePermission('brands', 'read')],
    },
    async (request, reply) => {
      const brand = await brandIdentityService.getDefault(request)
      return reply.send({ success: true, data: brand })
    }
  )

  // Get brand identity by ID
  fastify.get(
    '/identities/:id',
    {
      preHandler: [requirePermission('brands', 'read')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const brand = await brandIdentityService.getById(request, id)
      return reply.send({ success: true, data: brand })
    }
  )

  // Create brand identity
  fastify.post(
    '/identities',
    {
      schema: { body: zodToOpenAPI(createBrandIdentitySchema) },
      preHandler: [requirePermission('brands', 'create')],
    },
    async (request, reply) => {
      const brand = await brandIdentityService.create(request, request.body as any)
      return reply.code(201).send({ success: true, data: brand })
    }
  )

  // Update brand identity
  fastify.patch(
    '/identities/:id',
    {
      schema: { body: zodToOpenAPI(updateBrandIdentitySchema) },
      preHandler: [requirePermission('brands', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const brand = await brandIdentityService.update(request, id, request.body as any)
      return reply.send({ success: true, data: brand })
    }
  )

  // Delete brand identity
  fastify.delete(
    '/identities/:id',
    {
      preHandler: [requirePermission('brands', 'delete')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await brandIdentityService.delete(request, id)
      return reply.code(204).send()
    }
  )

  // Update logo analysis
  fastify.post(
    '/identities/:id/analyze-logo',
    {
      preHandler: [requirePermission('brands', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const { logoAnalysis } = request.body as { logoAnalysis: Record<string, unknown> }
      const brand = await brandIdentityService.updateLogoAnalysis(request, id, logoAnalysis)
      return reply.send({ success: true, data: brand })
    }
  )

  // =====================================================
  // BRAND ASSET ROUTES
  // =====================================================

  // List brand assets
  fastify.get(
    '/assets',
    {
      preHandler: [requirePermission('brands', 'read')],
    },
    async (request, reply) => {
      const query = request.query as any

      const result = await brandAssetService.list(request, {
        page: query.page ? parseInt(query.page) : undefined,
        limit: query.limit ? parseInt(query.limit) : undefined,
        search: query.search,
        brandId: query.brandId,
        type: query.type,
        category: query.category,
        tags: query.tags ? query.tags.split(',') : undefined,
      })

      return reply.send({ success: true, data: result.data, meta: result.meta })
    }
  )

  // Get asset categories
  fastify.get(
    '/assets/categories',
    {
      preHandler: [requirePermission('brands', 'read')],
    },
    async (request, reply) => {
      const categories = await brandAssetService.getCategories(request)
      return reply.send({ success: true, data: categories })
    }
  )

  // Get brand asset by ID
  fastify.get(
    '/assets/:id',
    {
      preHandler: [requirePermission('brands', 'read')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const asset = await brandAssetService.getById(request, id)
      return reply.send({ success: true, data: asset })
    }
  )

  // Create brand asset
  fastify.post(
    '/assets',
    {
      schema: { body: zodToOpenAPI(createBrandAssetSchema) },
      preHandler: [requirePermission('brands', 'create')],
    },
    async (request, reply) => {
      const asset = await brandAssetService.create(request, request.body as any)
      return reply.code(201).send({ success: true, data: asset })
    }
  )

  // Update brand asset
  fastify.patch(
    '/assets/:id',
    {
      schema: { body: zodToOpenAPI(updateBrandAssetSchema) },
      preHandler: [requirePermission('brands', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const asset = await brandAssetService.update(request, id, request.body as any)
      return reply.send({ success: true, data: asset })
    }
  )

  // Delete brand asset
  fastify.delete(
    '/assets/:id',
    {
      preHandler: [requirePermission('brands', 'delete')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      await brandAssetService.delete(request, id)
      return reply.code(204).send()
    }
  )

  // Update asset analysis
  fastify.post(
    '/assets/:id/analyze',
    {
      preHandler: [requirePermission('brands', 'update')],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const { dominantColors, analysis } = request.body as {
        dominantColors: Record<string, unknown>
        analysis: Record<string, unknown>
      }
      const asset = await brandAssetService.updateAnalysis(request, id, dominantColors, analysis)
      return reply.send({ success: true, data: asset })
    }
  )

  // Save AI-generated image to Brand Hub
  // Increased body limit to 10MB to accommodate base64-encoded images
  fastify.post(
    '/assets/save-ai-image',
    {
      schema: { body: zodToOpenAPI(saveAIImageToBrandHubSchema) },
      preHandler: [requirePermission('brands', 'create')],
      bodyLimit: 10 * 1024 * 1024, // 10MB
    },
    async (request, reply) => {
      const asset = await brandAssetService.saveAIGeneratedImage(request, request.body as any)
      return reply.code(201).send({ success: true, data: asset })
    }
  )
}

export default brandRoutes
