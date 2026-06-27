/**
 * Social Media Service
 *
 * Handles social media account management, posting, and comment engagement.
 * Supports Facebook and Instagram platforms.
 */

import type { TenantContext } from '../../services/base.service.js';
import { BaseService } from '../../services/base.service.js'
import type { FacebookGraphClient } from './facebook-graph.client.js';
import { createFacebookClient } from './facebook-graph.client.js'
import { NotFoundError, BadRequestError } from '../../../../../utils/errors.js'
import type {
  SocialMediaAccount,
  SocialPost,
  SocialComment,
  SocialPlatform,
  SocialPostStatus,
  SocialCommentStatus,
} from '../../../../../generated/prisma/client.js'

// Input types
export interface ConnectAccountInput {
  platform: SocialPlatform
  platformId: string
  platformName: string
  accessToken: string
  tokenExpiry?: Date
  branchId?: string
}

export interface CreatePostInput {
  accountId: string
  content: string
  imageUrl?: string
  linkUrl?: string
  campaignId?: string
  scheduledAt?: Date
}

export interface ReplyToCommentInput {
  commentId: string
  responseContent: string
}

export interface ListPostsQuery {
  accountId?: string
  status?: SocialPostStatus
  campaignId?: string
  mainCampaignId?: string
  page?: number
  limit?: number
}

export interface ListCommentsQuery {
  postId?: string
  accountId?: string
  status?: SocialCommentStatus
  page?: number
  limit?: number
}

export type SocialAccountWithStats = SocialMediaAccount & {
  _count: { posts: number; comments: number }
}

export type SocialPostWithRelations = SocialPost & {
  account: { platformName: string }
  _count: { comments: number }
}

export type SocialCommentWithRelations = SocialComment & {
  post?: { content: string; platformPostId: string | null } | null
  account: { platformName: string }
}

/**
 * Social Media Service
 */
export class SocialService extends BaseService {
  constructor() {
    super('SocialService')
  }

  // ============================================================================
  // Account Management
  // ============================================================================

  /**
   * Connect a new social media account
   */
  async connectAccount(ctx: TenantContext, input: ConnectAccountInput): Promise<SocialMediaAccount> {
    this.logStart('connectAccount', ctx, { platform: input.platform, platformId: input.platformId })

    // Verify the token works by making a test API call
    if (input.platform === 'facebook') {
      const client = createFacebookClient(input.platformId, input.accessToken)
      try {
        const pageInfo = await client.verifyAccess()
        // Update platformName with actual name from API
        input.platformName = pageInfo.name
      } catch (error) {
        throw new BadRequestError(`Failed to verify Facebook access: ${(error as Error).message}`)
      }
    }

    // Check if account already exists
    const existing = await this.prisma.socialMediaAccount.findFirst({
      where: {
        tenantId: ctx.tenantId,
        platform: input.platform,
        platformId: input.platformId,
      },
    })

    if (existing) {
      // Update existing account with new token
      const updated = await this.prisma.socialMediaAccount.update({
        where: { id: existing.id },
        data: {
          accessToken: input.accessToken,
          tokenExpiry: input.tokenExpiry,
          platformName: input.platformName,
          isActive: true,
          lastSyncAt: new Date(),
        },
      })
      this.logSuccess('connectAccount', ctx, { accountId: updated.id, updated: true })
      return updated
    }

    // Create new account
    const account = await this.prisma.socialMediaAccount.create({
      data: {
        tenantId: ctx.tenantId,
        branchId: input.branchId || ctx.branchId,
        platform: input.platform,
        platformId: input.platformId,
        platformName: input.platformName,
        accessToken: input.accessToken,
        tokenExpiry: input.tokenExpiry,
        lastSyncAt: new Date(),
      },
    })

    this.logSuccess('connectAccount', ctx, { accountId: account.id })
    return account
  }

  /**
   * List connected social media accounts
   */
  async listAccounts(ctx: TenantContext): Promise<SocialAccountWithStats[]> {
    this.logStart('listAccounts', ctx)

    const accounts = await this.prisma.socialMediaAccount.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...this.branchAccessFilter(ctx),
      },
      include: {
        _count: {
          select: { posts: true, comments: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return accounts
  }

  /**
   * Get a specific account
   */
  async getAccount(ctx: TenantContext, accountId: string): Promise<SocialAccountWithStats> {
    const account = await this.prisma.socialMediaAccount.findFirst({
      where: {
        id: accountId,
        tenantId: ctx.tenantId,
      },
      include: {
        _count: {
          select: { posts: true, comments: true },
        },
      },
    })

    if (!account) {
      throw new NotFoundError('Social media account not found')
    }

    return account
  }

  /**
   * Disconnect (deactivate) an account
   */
  async disconnectAccount(ctx: TenantContext, accountId: string): Promise<void> {
    this.logStart('disconnectAccount', ctx, { accountId })

    const account = await this.getAccount(ctx, accountId)

    await this.prisma.socialMediaAccount.update({
      where: { id: account.id },
      data: { isActive: false },
    })

    this.logSuccess('disconnectAccount', ctx, { accountId })
  }

  // ============================================================================
  // Post Management
  // ============================================================================

  /**
   * Create and optionally publish a social post
   */
  async createPost(ctx: TenantContext, input: CreatePostInput): Promise<SocialPost> {
    this.logStart('createPost', ctx, { accountId: input.accountId })

    const account = await this.getAccount(ctx, input.accountId)

    if (!account.isActive) {
      throw new BadRequestError('Social media account is not active')
    }

    // Determine post type
    const postType = input.imageUrl ? 'image' : input.linkUrl ? 'link' : 'text'

    // Determine initial status
    const status: SocialPostStatus = input.scheduledAt ? 'scheduled' : 'draft'

    const post = await this.prisma.socialPost.create({
      data: {
        tenantId: ctx.tenantId,
        accountId: account.id,
        platform: account.platform,
        postType,
        status,
        content: input.content,
        imageUrl: input.imageUrl,
        linkUrl: input.linkUrl,
        campaignId: input.campaignId,
        scheduledAt: input.scheduledAt,
        createdBy: ctx.userId,
      },
    })

    this.logSuccess('createPost', ctx, { postId: post.id, status })
    return post
  }

  /**
   * Publish a draft or scheduled post immediately
   */
  async publishPost(ctx: TenantContext, postId: string): Promise<SocialPost> {
    this.logStart('publishPost', ctx, { postId })

    const post = await this.prisma.socialPost.findFirst({
      where: {
        id: postId,
        tenantId: ctx.tenantId,
      },
      include: { account: true },
    })

    if (!post) {
      throw new NotFoundError('Post not found')
    }

    if (post.status === 'published') {
      throw new BadRequestError('Post is already published')
    }

    if (!post.account.isActive) {
      throw new BadRequestError('Social media account is not active')
    }

    // Mark as publishing
    await this.prisma.socialPost.update({
      where: { id: postId },
      data: { status: 'publishing' },
    })

    try {
      // Publish to Facebook
      if (post.platform === 'facebook') {
        const client = createFacebookClient(post.account.platformId, post.account.accessToken)

        let result
        if (post.imageUrl) {
          result = await client.postPhoto(post.content, post.imageUrl)
        } else {
          result = await client.postText(post.content)
        }

        // Get permalink
        const fbPost = await client.getPost(result.id)

        const updated = await this.prisma.socialPost.update({
          where: { id: postId },
          data: {
            status: 'published',
            platformPostId: result.id,
            platformPermalink: fbPost.permalink_url,
            publishedAt: new Date(),
          },
        })

        this.logSuccess('publishPost', ctx, { postId, platformPostId: result.id })
        return updated
      }

      throw new BadRequestError(`Platform ${post.platform} is not yet supported`)
    } catch (error) {
      // Mark as failed
      await this.prisma.socialPost.update({
        where: { id: postId },
        data: { status: 'failed' },
      })

      this.logError('publishPost', ctx, error as Error, { postId })
      throw error
    }
  }

  /**
   * List posts with filtering
   */
  async listPosts(
    ctx: TenantContext,
    query: ListPostsQuery
  ): Promise<{
    items: SocialPostWithRelations[]
    pagination: { total: number; page: number; limit: number; pages: number }
  }> {
    this.logStart('listPosts', ctx, { ...query })

    const page = query.page || 1
    const limit = query.limit || 20
    const skip = (page - 1) * limit

    const where: any = {
      tenantId: ctx.tenantId,
    }

    if (query.accountId) where.accountId = query.accountId
    if (query.status) where.status = query.status
    if (query.campaignId) where.campaignId = query.campaignId
    if (query.mainCampaignId) where.mainCampaignId = query.mainCampaignId

    const [total, items] = await Promise.all([
      this.prisma.socialPost.count({ where }),
      this.prisma.socialPost.findMany({
        where,
        include: {
          account: { select: { platformName: true } },
          _count: { select: { comments: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ])

    return {
      items,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    }
  }

  /**
   * Get a specific post
   */
  async getPost(ctx: TenantContext, postId: string): Promise<SocialPostWithRelations> {
    const post = await this.prisma.socialPost.findFirst({
      where: {
        id: postId,
        tenantId: ctx.tenantId,
      },
      include: {
        account: { select: { platformName: true } },
        _count: { select: { comments: true } },
      },
    })

    if (!post) {
      throw new NotFoundError('Post not found')
    }

    return post
  }

  /**
   * Delete a post (only drafts can be deleted)
   */
  async deletePost(ctx: TenantContext, postId: string): Promise<void> {
    this.logStart('deletePost', ctx, { postId })

    const post = await this.getPost(ctx, postId)

    if (post.status === 'published') {
      throw new BadRequestError('Published posts cannot be deleted')
    }

    await this.prisma.socialPost.delete({
      where: { id: postId },
    })

    this.logSuccess('deletePost', ctx, { postId })
  }

  // ============================================================================
  // Comment Management
  // ============================================================================

  /**
   * Sync comments from Facebook for a post
   */
  async syncComments(ctx: TenantContext, postId: string): Promise<number> {
    this.logStart('syncComments', ctx, { postId })

    const post = await this.prisma.socialPost.findFirst({
      where: {
        id: postId,
        tenantId: ctx.tenantId,
      },
      include: { account: true },
    })

    if (!post) {
      throw new NotFoundError('Post not found')
    }

    if (!post.platformPostId) {
      throw new BadRequestError('Post has not been published yet')
    }

    if (post.platform !== 'facebook') {
      throw new BadRequestError(`Platform ${post.platform} is not yet supported`)
    }

    const client = createFacebookClient(post.account.platformId, post.account.accessToken)
    const commentsResponse = await client.getComments(post.platformPostId)

    let newCount = 0

    for (const fbComment of commentsResponse.data) {
      // Check if comment already exists
      const existing = await this.prisma.socialComment.findFirst({
        where: {
          tenantId: ctx.tenantId,
          platform: 'facebook',
          platformCommentId: fbComment.id,
        },
      })

      if (!existing) {
        await this.prisma.socialComment.create({
          data: {
            tenantId: ctx.tenantId,
            accountId: post.accountId,
            postId: post.id,
            platform: 'facebook',
            platformCommentId: fbComment.id,
            platformPostId: post.platformPostId,
            parentCommentId: fbComment.parent?.id ? undefined : undefined, // TODO: Handle nested comments
            authorId: fbComment.from.id,
            authorName: fbComment.from.name,
            content: fbComment.message,
            platformCreatedAt: new Date(fbComment.created_time),
          },
        })
        newCount++
      }
    }

    // Update post comment count
    await this.prisma.socialPost.update({
      where: { id: postId },
      data: { commentsCount: commentsResponse.data.length },
    })

    this.logSuccess('syncComments', ctx, { postId, newComments: newCount })
    return newCount
  }

  /**
   * List comments with filtering
   */
  async listComments(
    ctx: TenantContext,
    query: ListCommentsQuery
  ): Promise<{
    items: SocialCommentWithRelations[]
    pagination: { total: number; page: number; limit: number; pages: number }
  }> {
    this.logStart('listComments', ctx, { ...query })

    const page = query.page || 1
    const limit = query.limit || 20
    const skip = (page - 1) * limit

    const where: any = {
      tenantId: ctx.tenantId,
    }

    if (query.postId) where.postId = query.postId
    if (query.accountId) where.accountId = query.accountId
    if (query.status) where.status = query.status

    const [total, items] = await Promise.all([
      this.prisma.socialComment.count({ where }),
      this.prisma.socialComment.findMany({
        where,
        include: {
          post: { select: { content: true, platformPostId: true } },
          account: { select: { platformName: true } },
        },
        orderBy: { platformCreatedAt: 'desc' },
        skip,
        take: limit,
      }),
    ])

    return {
      items,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit),
      },
    }
  }

  /**
   * Reply to a comment
   */
  async replyToComment(ctx: TenantContext, input: ReplyToCommentInput): Promise<SocialComment> {
    this.logStart('replyToComment', ctx, { commentId: input.commentId })

    const comment = await this.prisma.socialComment.findFirst({
      where: {
        id: input.commentId,
        tenantId: ctx.tenantId,
      },
      include: { account: true },
    })

    if (!comment) {
      throw new NotFoundError('Comment not found')
    }

    if (comment.status === 'responded') {
      throw new BadRequestError('Comment has already been responded to')
    }

    if (comment.platform !== 'facebook') {
      throw new BadRequestError(`Platform ${comment.platform} is not yet supported`)
    }

    // Post reply to Facebook
    const client = createFacebookClient(comment.account.platformId, comment.account.accessToken)
    const result = await client.replyToComment(comment.platformCommentId, input.responseContent)

    // Update comment record
    const updated = await this.prisma.socialComment.update({
      where: { id: comment.id },
      data: {
        status: 'responded',
        respondedAt: new Date(),
        respondedBy: ctx.userId,
        responseContent: input.responseContent,
        responsePlatformId: result.id,
      },
    })

    this.logSuccess('replyToComment', ctx, { commentId: comment.id, replyId: result.id })
    return updated
  }

  /**
   * Mark a comment as ignored
   */
  async ignoreComment(ctx: TenantContext, commentId: string): Promise<SocialComment> {
    this.logStart('ignoreComment', ctx, { commentId })

    const comment = await this.prisma.socialComment.findFirst({
      where: {
        id: commentId,
        tenantId: ctx.tenantId,
      },
    })

    if (!comment) {
      throw new NotFoundError('Comment not found')
    }

    const updated = await this.prisma.socialComment.update({
      where: { id: commentId },
      data: { status: 'ignored' },
    })

    this.logSuccess('ignoreComment', ctx, { commentId })
    return updated
  }

  /**
   * Mark a comment as spam
   */
  async markAsSpam(ctx: TenantContext, commentId: string): Promise<SocialComment> {
    this.logStart('markAsSpam', ctx, { commentId })

    const comment = await this.prisma.socialComment.findFirst({
      where: {
        id: commentId,
        tenantId: ctx.tenantId,
      },
    })

    if (!comment) {
      throw new NotFoundError('Comment not found')
    }

    const updated = await this.prisma.socialComment.update({
      where: { id: commentId },
      data: { status: 'spam' },
    })

    this.logSuccess('markAsSpam', ctx, { commentId })
    return updated
  }

  // ============================================================================
  // Stats
  // ============================================================================

  /**
   * Get social comment statistics
   */
  async getCommentStats(ctx: TenantContext): Promise<{
    total: number
    byStatus: Record<string, number>
    bySentiment: Record<string, number>
    responseRate: number
  }> {
    this.logStart('getCommentStats', ctx)

    const where = { tenantId: ctx.tenantId }

    // Get counts by status
    const statusCounts = await this.prisma.socialComment.groupBy({
      by: ['status'],
      where,
      _count: { status: true },
    })

    // Get counts by sentiment
    const sentimentCounts = await this.prisma.socialComment.groupBy({
      by: ['sentiment'],
      where,
      _count: { sentiment: true },
    })

    // Get total
    const total = await this.prisma.socialComment.count({ where })

    // Build response
    const byStatus: Record<string, number> = {}
    for (const row of statusCounts) {
      byStatus[row.status] = row._count.status
    }

    const bySentiment: Record<string, number> = {}
    for (const row of sentimentCounts) {
      if (row.sentiment) {
        bySentiment[row.sentiment] = row._count.sentiment
      }
    }

    // Calculate response rate
    const responded = byStatus['responded'] || 0
    const actionable = total - (byStatus['spam'] || 0)
    const responseRate = actionable > 0 ? (responded / actionable) * 100 : 0

    return {
      total,
      byStatus,
      bySentiment,
      responseRate,
    }
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  /**
   * Get Facebook client for an account
   */
  private async getFacebookClient(accountId: string): Promise<FacebookGraphClient> {
    const account = await this.prisma.socialMediaAccount.findUnique({
      where: { id: accountId },
    })

    if (!account) {
      throw new NotFoundError('Social media account not found')
    }

    if (account.platform !== 'facebook') {
      throw new BadRequestError('Account is not a Facebook account')
    }

    return createFacebookClient(account.platformId, account.accessToken)
  }
}

// Singleton instance
export const socialService = new SocialService()
