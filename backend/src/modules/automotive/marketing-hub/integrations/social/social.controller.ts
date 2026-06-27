/**
 * Social Media Controller
 *
 * API controller for social media account management, posting, and engagement.
 */

import type { FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { socialService } from './social.service.js'
import { success, error, paginated } from '../../../../../utils/response.js'
import { AppError } from '../../../../../utils/errors.js'
import type { TenantContext } from '../../services/base.service.js'
import type { PaginationMeta } from '../../../../../utils/pagination.js'

/**
 * Build tenant context from Fastify request
 */
function buildTenantContext(request: FastifyRequest): TenantContext {
  return {
    tenantId: request.tenant!.id,
    branchId: request.tenantUser?.branchIds[0],
    userId: request.userId,
    isCorporate: request.tenantUser?.effectiveCorporate,
  }
}

/**
 * Convert pagination format to standard PaginationMeta
 */
function toPaginationMeta(pagination: { total: number; page: number; limit: number; pages: number }): PaginationMeta {
  return {
    total: pagination.total,
    page: pagination.page,
    limit: pagination.limit,
    totalPages: pagination.pages,
    hasNextPage: pagination.page < pagination.pages,
    hasPrevPage: pagination.page > 1,
  }
}

// ============================================================================
// Schemas
// ============================================================================

const connectAccountSchema = z.object({
  platform: z.enum(['facebook', 'instagram']),
  platformId: z.string().min(1),
  platformName: z.string().min(1),
  accessToken: z.string().min(1),
  tokenExpiry: z
    .string()
    .datetime()
    .optional()
    .transform((val) => (val ? new Date(val) : undefined)),
  branchId: z.string().uuid().optional(),
})

const createPostSchema = z.object({
  accountId: z.string().uuid(),
  content: z.string().min(1).max(5000),
  imageUrl: z.string().url().optional(),
  linkUrl: z.string().url().optional(),
  campaignId: z.string().uuid().optional(),
  scheduledAt: z
    .string()
    .datetime()
    .optional()
    .transform((val) => (val ? new Date(val) : undefined)),
})

const listPostsSchema = z.object({
  accountId: z.string().uuid().optional(),
  status: z.enum(['draft', 'scheduled', 'publishing', 'published', 'failed']).optional(),
  campaignId: z.string().uuid().optional(),
  mainCampaignId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
})

const listCommentsSchema = z.object({
  postId: z.string().uuid().optional(),
  accountId: z.string().uuid().optional(),
  status: z.enum(['new', 'responded', 'ignored', 'spam']).optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
})

const replySchema = z.object({
  responseContent: z.string().min(1).max(2000),
})

// ============================================================================
// Controller
// ============================================================================

export const socialController = {
  // --------------------------------------------------------------------------
  // Account Management
  // --------------------------------------------------------------------------

  /**
   * Connect a social media account
   */
  async connectAccount(request: FastifyRequest<{ Body: any }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = connectAccountSchema.parse(request.body)

      const account = await socialService.connectAccount(ctx, input)
      return success(reply, account, 201)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * List connected accounts
   */
  async listAccounts(request: FastifyRequest, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const accounts = await socialService.listAccounts(ctx)
      return success(reply, accounts)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Get a specific account
   */
  async getAccount(request: FastifyRequest<{ Params: { accountId: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const account = await socialService.getAccount(ctx, request.params.accountId)
      return success(reply, account)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Disconnect an account
   */
  async disconnectAccount(request: FastifyRequest<{ Params: { accountId: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      await socialService.disconnectAccount(ctx, request.params.accountId)
      return success(reply, { message: 'Account disconnected' })
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  // --------------------------------------------------------------------------
  // Post Management
  // --------------------------------------------------------------------------

  /**
   * Create a post
   */
  async createPost(request: FastifyRequest<{ Body: any }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = createPostSchema.parse(request.body)

      const post = await socialService.createPost(ctx, input)
      return success(reply, post, 201)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * List posts
   */
  async listPosts(request: FastifyRequest<{ Querystring: any }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const query = listPostsSchema.parse(request.query)

      const result = await socialService.listPosts(ctx, query)
      return paginated(reply, result.items, toPaginationMeta(result.pagination))
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Get a specific post
   */
  async getPost(request: FastifyRequest<{ Params: { postId: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const post = await socialService.getPost(ctx, request.params.postId)
      return success(reply, post)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Publish a post
   */
  async publishPost(request: FastifyRequest<{ Params: { postId: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const post = await socialService.publishPost(ctx, request.params.postId)
      return success(reply, post)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Delete a post
   */
  async deletePost(request: FastifyRequest<{ Params: { postId: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      await socialService.deletePost(ctx, request.params.postId)
      return success(reply, { message: 'Post deleted' })
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Sync comments for a post
   */
  async syncComments(request: FastifyRequest<{ Params: { postId: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const newCount = await socialService.syncComments(ctx, request.params.postId)
      return success(reply, { newComments: newCount })
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  // --------------------------------------------------------------------------
  // Comment Management
  // --------------------------------------------------------------------------

  /**
   * List comments
   */
  async listComments(request: FastifyRequest<{ Querystring: any }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const query = listCommentsSchema.parse(request.query)

      const result = await socialService.listComments(ctx, query)
      return paginated(reply, result.items, toPaginationMeta(result.pagination))
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Get comment statistics
   */
  async getCommentStats(request: FastifyRequest, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const stats = await socialService.getCommentStats(ctx)
      return success(reply, stats)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Reply to a comment
   */
  async replyToComment(request: FastifyRequest<{ Params: { commentId: string }; Body: any }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const input = replySchema.parse(request.body)

      const comment = await socialService.replyToComment(ctx, {
        commentId: request.params.commentId,
        responseContent: input.responseContent,
      })
      return success(reply, comment)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Ignore a comment
   */
  async ignoreComment(request: FastifyRequest<{ Params: { commentId: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const comment = await socialService.ignoreComment(ctx, request.params.commentId)
      return success(reply, comment)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },

  /**
   * Mark a comment as spam
   */
  async markAsSpam(request: FastifyRequest<{ Params: { commentId: string } }>, reply: FastifyReply) {
    try {
      const ctx = buildTenantContext(request)
      const comment = await socialService.markAsSpam(ctx, request.params.commentId)
      return success(reply, comment)
    } catch (err) {
      if (err instanceof AppError) {
        return error(reply, err.code, err.message, err.statusCode, err.details)
      }
      throw err
    }
  },
}
