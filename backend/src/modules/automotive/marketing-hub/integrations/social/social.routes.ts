/**
 * Social Media Routes
 *
 * Fastify routes for social media account management, posting, and engagement.
 */

import type { FastifyInstance } from 'fastify'
import { socialController } from './social.controller.js'
import { authenticate } from '../../../../../middleware/authenticate.js'
import { handleFacebookVerification, handleFacebookCommentWebhook } from './facebook-comment.webhook.js'

export async function socialRoutes(fastify: FastifyInstance) {
  // Apply authentication middleware to all routes
  fastify.addHook('preHandler', authenticate)

  // ============================================================================
  // Webhook Routes (No Auth - Facebook calls these directly)
  // ============================================================================

  // Facebook webhook verification (GET)
  fastify.get(
    '/webhooks/facebook',
    { onRequest: [] }, // Override - no auth for webhooks
    handleFacebookVerification
  )

  // Facebook webhook handler (POST)
  fastify.post(
    '/webhooks/facebook',
    { onRequest: [] }, // Override - no auth for webhooks
    handleFacebookCommentWebhook
  )

  // ============================================================================
  // Account Routes
  // ============================================================================

  // Connect a social media account
  fastify.post('/accounts', socialController.connectAccount)

  // List connected accounts
  fastify.get('/accounts', socialController.listAccounts)

  // Get a specific account
  fastify.get('/accounts/:accountId', socialController.getAccount)

  // Disconnect an account
  fastify.delete('/accounts/:accountId', socialController.disconnectAccount)

  // ============================================================================
  // Post Routes
  // ============================================================================

  // Create a post
  fastify.post('/posts', socialController.createPost)

  // List posts
  fastify.get('/posts', socialController.listPosts)

  // Get a specific post
  fastify.get('/posts/:postId', socialController.getPost)

  // Publish a post
  fastify.post('/posts/:postId/publish', socialController.publishPost)

  // Delete a post
  fastify.delete('/posts/:postId', socialController.deletePost)

  // Sync comments for a post
  fastify.post('/posts/:postId/sync-comments', socialController.syncComments)

  // ============================================================================
  // Comment Routes
  // ============================================================================

  // Get comment stats
  fastify.get('/comments/stats', socialController.getCommentStats)

  // List comments
  fastify.get('/comments', socialController.listComments)

  // Reply to a comment
  fastify.post('/comments/:commentId/reply', socialController.replyToComment)

  // Ignore a comment
  fastify.post('/comments/:commentId/ignore', socialController.ignoreComment)

  // Mark a comment as spam
  fastify.post('/comments/:commentId/spam', socialController.markAsSpam)
}

export default socialRoutes
