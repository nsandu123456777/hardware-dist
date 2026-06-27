import type { FastifyInstance } from 'fastify'
import { listTags, createTag, updateTag, deleteTag, reorderTags } from './inbox-tag.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

export async function inboxTagRoutes(fastify: FastifyInstance) {
  // List tags
  fastify.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'read')],
    handler: listTags,
  })

  // Create tag
  fastify.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'create')],
    handler: createTag,
  })

  // Reorder tags (must come before /:id routes)
  fastify.put('/reorder', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'update')],
    handler: reorderTags,
  })

  // Update tag
  fastify.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'update')],
    handler: updateTag,
  })

  // Delete tag
  fastify.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'delete')],
    handler: deleteTag,
  })
}
