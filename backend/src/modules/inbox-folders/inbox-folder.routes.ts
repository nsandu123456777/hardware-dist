import type { FastifyInstance } from 'fastify'
import {
  listFolders,
  createFolder,
  updateFolder,
  deleteFolder,
  reorderFolders,
  addConversationsToFolder,
  removeConversationsFromFolder,
  getTemplates,
  getSmartFolderConversations,
} from './inbox-folder.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

export async function inboxFolderRoutes(fastify: FastifyInstance) {
  // List folders
  fastify.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'read')],
    handler: listFolders,
  })

  // Create folder
  fastify.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'create')],
    handler: createFolder,
  })

  // Get templates (must come before /:id routes)
  fastify.get('/templates', {
    preHandler: [authenticate, requireTenant],
    handler: getTemplates,
  })

  // Reorder folders (must come before /:id routes)
  fastify.put('/reorder', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'update')],
    handler: reorderFolders,
  })

  // Update folder
  fastify.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'update')],
    handler: updateFolder,
  })

  // Delete folder
  fastify.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'delete')],
    handler: deleteFolder,
  })

  // Add conversations to folder
  fastify.post('/:id/conversations', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'update')],
    handler: addConversationsToFolder,
  })

  // Remove conversations from folder
  fastify.delete('/:id/conversations', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'update')],
    handler: removeConversationsFromFolder,
  })

  // Get smart folder conversations
  fastify.get('/:id/conversations', {
    preHandler: [authenticate, requireTenant, requirePermission('conversations', 'read')],
    handler: getSmartFolderConversations,
  })
}
