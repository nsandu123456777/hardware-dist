/**
 * Facebook Comment Webhook Handler
 *
 * Handles incoming comment notifications from Facebook Graph API webhooks.
 * Stores comments in the database and emits WebSocket events for real-time updates.
 */

import { createHmac } from 'crypto'
import { prisma } from '../../../../../config/database.js'
import { logger } from '../../../../../utils/logger.js'
import { emitToTenant } from '../../../../../services/websocket.service.js'
import type { FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'

// ============================================================================
// Webhook Payload Types
// ============================================================================

const facebookCommentChangeSchema = z.object({
  field: z.literal('feed'),
  value: z.object({
    item: z.enum(['comment', 'reaction', 'share', 'status', 'photo', 'video', 'post']),
    verb: z.enum(['add', 'edit', 'remove']),
    post_id: z.string(),
    comment_id: z.string().optional(),
    parent_id: z.string().optional(),
    from: z.object({
      id: z.string(),
      name: z.string(),
    }),
    message: z.string().optional(),
    created_time: z.number(),
  }),
})

const facebookWebhookSchema = z.object({
  object: z.literal('page'),
  entry: z.array(
    z.object({
      id: z.string(), // Page ID
      time: z.number(),
      changes: z.array(facebookCommentChangeSchema).optional(),
    })
  ),
})

type FacebookWebhookPayload = z.infer<typeof facebookWebhookSchema>

// ============================================================================
// Webhook Handlers
// ============================================================================

/**
 * Facebook webhook verification (GET request)
 * Facebook sends this to verify the endpoint
 */
export async function handleFacebookVerification(
  request: FastifyRequest<{
    Querystring: {
      'hub.mode'?: string
      'hub.verify_token'?: string
      'hub.challenge'?: string
    }
  }>,
  reply: FastifyReply
): Promise<void> {
  const mode = request.query['hub.mode']
  const token = request.query['hub.verify_token']
  const challenge = request.query['hub.challenge']

  logger.info({ mode, hasToken: !!token }, 'Facebook social webhook verification request')

  if (mode === 'subscribe') {
    // Look up verify token from config or env
    const verifyToken = process.env.FACEBOOK_WEBHOOK_VERIFY_TOKEN

    if (token === verifyToken) {
      logger.info('Facebook social webhook verified')
      reply.status(200).send(challenge)
      return
    }

    // Also check tenant configs
    const config = await prisma.marketingHubConfig.findFirst({
      where: {
        config: {
          path: ['facebookCommentWebhookVerifyToken'],
          equals: token,
        },
      },
    })

    if (config) {
      logger.info({ tenantId: config.tenantId }, 'Facebook social webhook verified via config')
      reply.status(200).send(challenge)
      return
    }
  }

  reply.status(403).send('Forbidden')
}

/**
 * Facebook webhook handler (POST request)
 * Receives comment notifications from Facebook
 */
export async function handleFacebookCommentWebhook(
  request: FastifyRequest<{
    Body: unknown
    Headers: {
      'x-hub-signature-256'?: string
    }
  }>,
  reply: FastifyReply
): Promise<void> {
  try {
    // Verify signature if app secret is configured
    const appSecret = process.env.FACEBOOK_APP_SECRET
    if (appSecret) {
      const signature = request.headers['x-hub-signature-256']
      const isValid = verifySignature(JSON.stringify(request.body), signature, appSecret)

      if (!isValid) {
        logger.warn('Invalid Facebook comment webhook signature')
        reply.status(401).send({ error: 'Invalid signature' })
        return
      }
    }

    // Validate payload structure
    const parseResult = facebookWebhookSchema.safeParse(request.body)
    if (!parseResult.success) {
      logger.debug({ errors: parseResult.error.errors }, 'Non-comment webhook event received')
      // Return 200 to avoid Facebook retries
      reply.status(200).send({ status: 'ignored' })
      return
    }

    const payload = parseResult.data

    // Process each entry
    for (const entry of payload.entry) {
      const pageId = entry.id

      // Find the social media account for this page
      const account = await prisma.socialMediaAccount.findFirst({
        where: {
          platform: 'facebook',
          platformId: pageId,
          isActive: true,
        },
      })

      if (!account) {
        logger.debug({ pageId }, 'No active account found for page')
        continue
      }

      // Process changes (comments)
      if (entry.changes) {
        for (const change of entry.changes) {
          if (change.field !== 'feed') continue

          const value = change.value

          // Only process comment additions
          if (value.item !== 'comment' || value.verb !== 'add') {
            continue
          }

          if (!value.comment_id || !value.message) {
            continue
          }

          // Check if this is our own reply (from the page)
          if (value.from.id === pageId) {
            logger.debug({ commentId: value.comment_id }, 'Ignoring our own reply')
            continue
          }

          // Find the post this comment belongs to
          const post = await prisma.socialPost.findFirst({
            where: {
              accountId: account.id,
              platformPostId: value.post_id,
            },
          })

          // Check if comment already exists
          const existingComment = await prisma.socialComment.findFirst({
            where: {
              tenantId: account.tenantId,
              platform: 'facebook',
              platformCommentId: value.comment_id,
            },
          })

          if (existingComment) {
            logger.debug({ commentId: value.comment_id }, 'Comment already exists')
            continue
          }

          // Create the comment
          const comment = await prisma.socialComment.create({
            data: {
              tenantId: account.tenantId,
              accountId: account.id,
              postId: post?.id,
              platform: 'facebook',
              platformCommentId: value.comment_id,
              platformPostId: value.post_id,
              parentCommentId: value.parent_id ? undefined : undefined, // TODO: Link to parent comment if exists
              authorId: value.from.id,
              authorName: value.from.name,
              content: value.message,
              platformCreatedAt: new Date(value.created_time * 1000),
            },
          })

          logger.info(
            {
              commentId: comment.id,
              platformCommentId: value.comment_id,
              authorName: value.from.name,
              tenantId: account.tenantId,
            },
            'New Facebook comment received'
          )

          // Emit WebSocket event for real-time updates
          emitToTenant(account.tenantId, 'social:new_comment', {
            type: 'social:new_comment',
            comment: {
              id: comment.id,
              postId: post?.id,
              platformCommentId: comment.platformCommentId,
              authorName: comment.authorName,
              content: comment.content,
              createdAt: comment.platformCreatedAt,
            },
          })

          // Update post comment count if we have a linked post
          if (post) {
            await prisma.socialPost.update({
              where: { id: post.id },
              data: {
                commentsCount: { increment: 1 },
              },
            })
          }
        }
      }
    }

    reply.status(200).send({ status: 'processed' })
  } catch (error) {
    logger.error({ err: error }, 'Error processing Facebook comment webhook')
    // Return 200 to avoid retries for unexpected errors
    reply.status(200).send({ status: 'error' })
  }
}

// ============================================================================
// Helpers
// ============================================================================

/**
 * Verify Facebook webhook signature
 */
function verifySignature(payload: string, signature: string | undefined, appSecret: string): boolean {
  if (!signature) {
    return false
  }

  const expectedSignature = 'sha256=' + createHmac('sha256', appSecret).update(payload).digest('hex')

  return signature === expectedSignature
}
