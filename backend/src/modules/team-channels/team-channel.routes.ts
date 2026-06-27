/**
 * Team Channel Routes
 *
 * REST API endpoints for team channels.
 */

import type { FastifyInstance } from 'fastify'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { teamChannelController } from './team-channel.controller.js'

export async function teamChannelRoutes(fastify: FastifyInstance) {
  // All routes require authentication and tenant context
  fastify.addHook('preHandler', authenticate)
  fastify.addHook('preHandler', requireTenant)

  // Channel CRUD
  fastify.post('/', teamChannelController.createChannel.bind(teamChannelController))
  fastify.get('/', teamChannelController.listChannels.bind(teamChannelController))
  fastify.get('/:channelId', teamChannelController.getChannel.bind(teamChannelController))
  fastify.patch('/:channelId', teamChannelController.updateChannel.bind(teamChannelController))
  fastify.delete('/:channelId', teamChannelController.deleteChannel.bind(teamChannelController))

  // Membership
  fastify.post('/:channelId/members', teamChannelController.addMembers.bind(teamChannelController))
  fastify.delete('/:channelId/members/:userId', teamChannelController.removeMember.bind(teamChannelController))
  fastify.post('/:channelId/join', teamChannelController.joinChannel.bind(teamChannelController))
  fastify.post('/:channelId/leave', teamChannelController.leaveChannel.bind(teamChannelController))
  fastify.patch('/:channelId/members/:userId/role', teamChannelController.updateMemberRole.bind(teamChannelController))
  fastify.patch(
    '/:channelId/notification-pref',
    teamChannelController.updateNotificationPref.bind(teamChannelController)
  )
  fastify.post('/:channelId/read', teamChannelController.markAsRead.bind(teamChannelController))

  // Messages
  fastify.get('/:channelId/messages', teamChannelController.getMessages.bind(teamChannelController))
  fastify.post('/:channelId/messages', teamChannelController.sendMessage.bind(teamChannelController))
  fastify.put('/:channelId/messages/:messageId', teamChannelController.editMessage.bind(teamChannelController))
  fastify.delete('/:channelId/messages/:messageId', teamChannelController.deleteMessage.bind(teamChannelController))
}
