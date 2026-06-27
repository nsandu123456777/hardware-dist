/**
 * Social Media API Hooks
 *
 * React Query hooks for social media account management, posting, and engagement.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'

// ============================================================================
// Types
// ============================================================================

export type SocialPlatform = 'facebook' | 'instagram'
export type SocialPostStatus = 'draft' | 'scheduled' | 'publishing' | 'published' | 'failed'
export type SocialCommentStatus = 'new' | 'responded' | 'ignored' | 'spam'
export type SocialPostType = 'text' | 'image' | 'video' | 'link'

export interface SocialMediaAccount {
  id: string
  tenantId: string
  branchId: string | null
  platform: SocialPlatform
  platformId: string
  platformName: string
  tokenExpiry: string | null
  isActive: boolean
  lastSyncAt: string | null
  createdAt: string
  updatedAt: string
  _count: {
    posts: number
    comments: number
  }
}

export interface SocialPost {
  id: string
  tenantId: string
  accountId: string
  platform: SocialPlatform
  postType: SocialPostType
  status: SocialPostStatus
  content: string
  imageUrl: string | null
  linkUrl: string | null
  platformPostId: string | null
  platformPermalink: string | null
  scheduledAt: string | null
  publishedAt: string | null
  likesCount: number
  commentsCount: number
  sharesCount: number
  campaignId: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
  account: {
    platformName: string
  }
  _count: {
    comments: number
  }
}

export interface SocialComment {
  id: string
  tenantId: string
  accountId: string
  postId: string | null
  platform: SocialPlatform
  platformCommentId: string
  platformPostId: string
  parentCommentId: string | null
  authorId: string
  authorName: string
  content: string
  sentiment: string | null
  status: SocialCommentStatus
  respondedAt: string | null
  respondedBy: string | null
  responseContent: string | null
  responsePlatformId: string | null
  platformCreatedAt: string
  createdAt: string
  updatedAt: string
  post?: {
    content: string
    platformPostId: string | null
  } | null
  account: {
    platformName: string
  }
}

export interface ConnectAccountInput {
  platform: SocialPlatform
  platformId: string
  platformName: string
  accessToken: string
  tokenExpiry?: string
  branchId?: string
}

export interface CreatePostInput {
  accountId: string
  content: string
  imageUrl?: string
  linkUrl?: string
  campaignId?: string
  scheduledAt?: string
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

interface PaginatedResponse<T> {
  success: boolean
  data: T[]
  pagination: {
    total: number
    page: number
    limit: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

export interface SocialCommentStats {
  total: number
  byStatus: Record<string, number>
  bySentiment: Record<string, number>
  responseRate: number
}

// ============================================================================
// Query Keys
// ============================================================================

export const socialKeys = {
  all: ['social'] as const,
  accounts: () => [...socialKeys.all, 'accounts'] as const,
  account: (id: string) => [...socialKeys.accounts(), id] as const,
  posts: () => [...socialKeys.all, 'posts'] as const,
  postList: (query: ListPostsQuery) => [...socialKeys.posts(), 'list', query] as const,
  post: (id: string) => [...socialKeys.posts(), id] as const,
  comments: () => [...socialKeys.all, 'comments'] as const,
  commentList: (query: ListCommentsQuery) => [...socialKeys.comments(), 'list', query] as const,
  commentStats: () => [...socialKeys.comments(), 'stats'] as const,
}

// ============================================================================
// Account Hooks
// ============================================================================

/**
 * Fetch all connected social media accounts
 */
export function useSocialAccounts() {
  return useQuery({
    queryKey: socialKeys.accounts(),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: SocialMediaAccount[] }>(
        '/automotive/marketing-hub/social/accounts'
      )
      return response.data.data
    },
  })
}

/**
 * Fetch a single social media account
 */
export function useSocialAccount(accountId: string) {
  return useQuery({
    queryKey: socialKeys.account(accountId),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: SocialMediaAccount }>(
        `/automotive/marketing-hub/social/accounts/${accountId}`
      )
      return response.data.data
    },
    enabled: !!accountId,
  })
}

/**
 * Connect a new social media account
 */
export function useConnectSocialAccount() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: ConnectAccountInput) => {
      const response = await api.post<{ success: boolean; data: SocialMediaAccount }>(
        '/automotive/marketing-hub/social/accounts',
        input
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: socialKeys.accounts() })
    },
  })
}

/**
 * Disconnect a social media account
 */
export function useDisconnectSocialAccount() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (accountId: string) => {
      await api.delete(`/automotive/marketing-hub/social/accounts/${accountId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: socialKeys.accounts() })
    },
  })
}

// ============================================================================
// Post Hooks
// ============================================================================

/**
 * Fetch social posts with filtering
 */
export function useSocialPosts(query: ListPostsQuery = {}) {
  return useQuery({
    queryKey: socialKeys.postList(query),
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<SocialPost>>('/automotive/marketing-hub/social/posts', {
        params: query,
      })
      return response.data
    },
  })
}

/**
 * Fetch a single social post
 */
export function useSocialPost(postId: string) {
  return useQuery({
    queryKey: socialKeys.post(postId),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: SocialPost }>(
        `/automotive/marketing-hub/social/posts/${postId}`
      )
      return response.data.data
    },
    enabled: !!postId,
  })
}

/**
 * Create a new social post
 */
export function useCreateSocialPost() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (input: CreatePostInput) => {
      const response = await api.post<{ success: boolean; data: SocialPost }>(
        '/automotive/marketing-hub/social/posts',
        input
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: socialKeys.posts() })
    },
  })
}

/**
 * Publish a social post
 */
export function usePublishSocialPost() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (postId: string) => {
      const response = await api.post<{ success: boolean; data: SocialPost }>(
        `/automotive/marketing-hub/social/posts/${postId}/publish`
      )
      return response.data.data
    },
    onSuccess: (_data, postId) => {
      queryClient.invalidateQueries({ queryKey: socialKeys.posts() })
      queryClient.invalidateQueries({ queryKey: socialKeys.post(postId) })
    },
  })
}

/**
 * Delete a social post
 */
export function useDeleteSocialPost() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (postId: string) => {
      await api.delete(`/automotive/marketing-hub/social/posts/${postId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: socialKeys.posts() })
    },
  })
}

/**
 * Sync comments for a post from Facebook
 */
export function useSyncComments() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (postId: string) => {
      const response = await api.post<{ success: boolean; data: { newComments: number } }>(
        `/automotive/marketing-hub/social/posts/${postId}/sync-comments`
      )
      return response.data.data
    },
    onSuccess: (_data, postId) => {
      queryClient.invalidateQueries({ queryKey: socialKeys.comments() })
      queryClient.invalidateQueries({ queryKey: socialKeys.post(postId) })
    },
  })
}

// ============================================================================
// Comment Hooks
// ============================================================================

/**
 * Fetch social comments with filtering
 */
export function useSocialComments(query: ListCommentsQuery = {}) {
  return useQuery({
    queryKey: socialKeys.commentList(query),
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<SocialComment>>('/automotive/marketing-hub/social/comments', {
        params: query,
      })
      return response.data
    },
  })
}

/**
 * Fetch social comment statistics
 */
export function useSocialCommentStats() {
  return useQuery({
    queryKey: socialKeys.commentStats(),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: SocialCommentStats }>(
        '/automotive/marketing-hub/social/comments/stats'
      )
      return response.data.data
    },
  })
}

/**
 * Reply to a comment
 */
export function useReplyToComment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ commentId, responseContent }: ReplyToCommentInput) => {
      const response = await api.post<{ success: boolean; data: SocialComment }>(
        `/automotive/marketing-hub/social/comments/${commentId}/reply`,
        { responseContent }
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: socialKeys.comments() })
    },
  })
}

/**
 * Ignore a comment
 */
export function useIgnoreComment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (commentId: string) => {
      const response = await api.post<{ success: boolean; data: SocialComment }>(
        `/automotive/marketing-hub/social/comments/${commentId}/ignore`
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: socialKeys.comments() })
    },
  })
}

/**
 * Mark a comment as spam
 */
export function useMarkCommentAsSpam() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (commentId: string) => {
      const response = await api.post<{ success: boolean; data: SocialComment }>(
        `/automotive/marketing-hub/social/comments/${commentId}/spam`
      )
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: socialKeys.comments() })
    },
  })
}
