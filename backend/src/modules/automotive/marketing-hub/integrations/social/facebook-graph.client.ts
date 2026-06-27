/**
 * Facebook Graph API Client
 *
 * Handles posting to Facebook pages and managing comments.
 * Uses the Graph API v19.0 (latest stable).
 */

import { logger } from '../../../../../utils/logger.js'

const GRAPH_API_BASE = 'https://graph.facebook.com/v19.0'

export interface FacebookPostResult {
  id: string // Format: {page_id}_{post_id}
  postId: string
}

export interface FacebookCommentResult {
  id: string
}

export interface FacebookComment {
  id: string
  message: string
  from: {
    id: string
    name: string
  }
  created_time: string
  parent?: {
    id: string
  }
}

export interface FacebookCommentsResponse {
  data: FacebookComment[]
  paging?: {
    cursors: {
      before: string
      after: string
    }
    next?: string
  }
}

export interface FacebookPost {
  id: string
  message?: string
  created_time: string
  permalink_url?: string
  full_picture?: string
}

export class FacebookGraphClient {
  private accessToken: string
  private pageId: string

  constructor(pageId: string, accessToken: string) {
    this.pageId = pageId
    this.accessToken = accessToken
  }

  /**
   * Post a text-only update to the page
   */
  async postText(message: string): Promise<FacebookPostResult> {
    // Use /me/feed with page token instead of /{page_id}/feed
    const url = `${GRAPH_API_BASE}/me/feed`

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message,
        access_token: this.accessToken,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      logger.error({ error, pageId: this.pageId }, 'Facebook post failed')
      throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`)
    }

    const result = (await response.json()) as { id: string }
    const postId = result.id.split('_')[1] || result.id

    logger.info({ postId: result.id, pageId: this.pageId }, 'Posted to Facebook')
    return { id: result.id, postId }
  }

  /**
   * Post with a photo (URL must be publicly accessible)
   */
  async postPhoto(message: string, imageUrl: string): Promise<FacebookPostResult> {
    // Use /me/photos with page token instead of /{page_id}/photos
    const url = `${GRAPH_API_BASE}/me/photos`

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message,
        url: imageUrl,
        access_token: this.accessToken,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      logger.error({ error, pageId: this.pageId, imageUrl }, 'Facebook photo post failed')
      throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`)
    }

    const result = (await response.json()) as { id: string; post_id: string }
    const postId = result.post_id || result.id

    logger.info({ postId, pageId: this.pageId }, 'Posted photo to Facebook')
    return { id: postId, postId: result.id }
  }

  /**
   * Get a post by ID
   */
  async getPost(postId: string): Promise<FacebookPost> {
    const url = `${GRAPH_API_BASE}/${postId}?fields=id,message,created_time,permalink_url,full_picture&access_token=${this.accessToken}`

    const response = await fetch(url)

    if (!response.ok) {
      const error = await response.json()
      throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`)
    }

    return (await response.json()) as FacebookPost
  }

  /**
   * Get comments on a post
   */
  async getComments(postId: string, limit = 25): Promise<FacebookCommentsResponse> {
    const url = `${GRAPH_API_BASE}/${postId}/comments?fields=id,message,from,created_time,parent&limit=${limit}&access_token=${this.accessToken}`

    const response = await fetch(url)

    if (!response.ok) {
      const error = await response.json()
      throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`)
    }

    return (await response.json()) as FacebookCommentsResponse
  }

  /**
   * Reply to a comment
   */
  async replyToComment(commentId: string, message: string): Promise<FacebookCommentResult> {
    const url = `${GRAPH_API_BASE}/${commentId}/comments`

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message,
        access_token: this.accessToken,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      logger.error({ error, commentId }, 'Facebook comment reply failed')
      throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`)
    }

    const result = (await response.json()) as { id: string }
    logger.info({ replyId: result.id, commentId }, 'Replied to Facebook comment')
    return result
  }

  /**
   * Delete a post
   */
  async deletePost(postId: string): Promise<boolean> {
    const url = `${GRAPH_API_BASE}/${postId}?access_token=${this.accessToken}`

    const response = await fetch(url, { method: 'DELETE' })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`)
    }

    const result = (await response.json()) as { success: boolean }
    return result.success
  }

  /**
   * Get page info to verify token is valid
   */
  async verifyAccess(): Promise<{ id: string; name: string }> {
    const url = `${GRAPH_API_BASE}/${this.pageId}?fields=id,name&access_token=${this.accessToken}`

    const response = await fetch(url)

    if (!response.ok) {
      const error = await response.json()
      throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`)
    }

    return (await response.json()) as { id: string; name: string }
  }

  /**
   * Subscribe to webhooks for the page (comments, feed updates)
   */
  async subscribeToWebhooks(): Promise<boolean> {
    const url = `${GRAPH_API_BASE}/${this.pageId}/subscribed_apps`

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        subscribed_fields: ['feed', 'mention', 'conversations'],
        access_token: this.accessToken,
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      logger.error({ error, pageId: this.pageId }, 'Failed to subscribe to webhooks')
      throw new Error(`Facebook API error: ${error.error?.message || 'Unknown error'}`)
    }

    const result = (await response.json()) as { success: boolean }
    logger.info({ pageId: this.pageId }, 'Subscribed to Facebook webhooks')
    return result.success
  }
}

export function createFacebookClient(pageId: string, accessToken: string): FacebookGraphClient {
  return new FacebookGraphClient(pageId, accessToken)
}
