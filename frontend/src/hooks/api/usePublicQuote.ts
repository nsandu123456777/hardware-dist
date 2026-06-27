import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type {
  QuoteExtended,
  QuoteComment,
  PublicAcceptQuoteInput,
  PublicRejectQuoteInput,
  PublicCommentInput,
} from '@/types/api'

// Public quote API client - uses raw fetch since it doesn't need auth
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000'

// Query keys
export const publicQuoteKeys = {
  all: ['public-quotes'] as const,
  details: () => [...publicQuoteKeys.all, 'detail'] as const,
  detail: (token: string) => [...publicQuoteKeys.details(), token] as const,
  comments: (token: string) => [...publicQuoteKeys.detail(token), 'comments'] as const,
}

// Response types
interface PublicQuoteResponse {
  success: boolean
  data: {
    quote: QuoteExtended
  }
}

interface PublicQuoteErrorResponse {
  success: boolean
  error: string
  details?: Record<string, string[]>
}

interface AcceptRejectResponse {
  success: boolean
  data: {
    quote: QuoteExtended
    success: boolean
  }
  message: string
}

interface CommentResponse {
  success: boolean
  data: {
    comment: QuoteComment
    success: boolean
  }
  message: string
}

interface CommentsResponse {
  success: boolean
  data: {
    comments: QuoteComment[]
  }
}

// Fetch public quote by token
export function usePublicQuote(token: string) {
  return useQuery({
    queryKey: publicQuoteKeys.detail(token),
    queryFn: async () => {
      const response = await fetch(`${API_URL}/public/q/${token}`)

      if (!response.ok) {
        const errorData = (await response.json()) as PublicQuoteErrorResponse
        throw new Error(errorData.error || 'Quote not found or link has expired')
      }

      const data = (await response.json()) as PublicQuoteResponse
      return data.data.quote
    },
    enabled: !!token,
    retry: false, // Don't retry on 404s
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  })
}

// Download public quote PDF
export function useDownloadPublicQuotePDF() {
  return useMutation({
    mutationFn: async ({ token, quoteNumber }: { token: string; quoteNumber: string }) => {
      const response = await fetch(`${API_URL}/public/q/${token}/pdf`)

      if (!response.ok) {
        throw new Error('Failed to download PDF')
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${quoteNumber}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      return { success: true }
    },
  })
}

// Accept quote from public link
export function useAcceptQuotePublic(token: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: PublicAcceptQuoteInput) => {
      const response = await fetch(`${API_URL}/public/q/${token}/accept`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const errorData = (await response.json()) as PublicQuoteErrorResponse
        throw new Error(errorData.error || 'Failed to accept quote')
      }

      const result = (await response.json()) as AcceptRejectResponse
      return result.data.quote
    },
    onSuccess: (updatedQuote) => {
      // Update the quote in cache
      queryClient.setQueryData(publicQuoteKeys.detail(token), updatedQuote)
    },
  })
}

// Reject quote from public link
export function useRejectQuotePublic(token: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: PublicRejectQuoteInput) => {
      const response = await fetch(`${API_URL}/public/q/${token}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const errorData = (await response.json()) as PublicQuoteErrorResponse
        throw new Error(errorData.error || 'Failed to decline quote')
      }

      const result = (await response.json()) as AcceptRejectResponse
      return result.data.quote
    },
    onSuccess: (updatedQuote) => {
      // Update the quote in cache
      queryClient.setQueryData(publicQuoteKeys.detail(token), updatedQuote)
    },
  })
}

// Add comment to quote from public link
export function useAddCommentPublic(token: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: PublicCommentInput) => {
      const response = await fetch(`${API_URL}/public/q/${token}/comment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const errorData = (await response.json()) as PublicQuoteErrorResponse
        throw new Error(errorData.error || 'Failed to add comment')
      }

      const result = (await response.json()) as CommentResponse
      return result.data.comment
    },
    onSuccess: (newComment) => {
      // Update the quote's comments in cache
      queryClient.setQueryData<QuoteExtended | undefined>(publicQuoteKeys.detail(token), (oldData) => {
        if (!oldData) return oldData
        return {
          ...oldData,
          comments: [...(oldData.comments || []), newComment],
        }
      })
      // Also invalidate comments query if used separately
      queryClient.invalidateQueries({ queryKey: publicQuoteKeys.comments(token) })
    },
  })
}

// Get comments for quote (optional separate query)
export function usePublicQuoteComments(token: string) {
  return useQuery({
    queryKey: publicQuoteKeys.comments(token),
    queryFn: async () => {
      const response = await fetch(`${API_URL}/public/q/${token}/comments`)

      if (!response.ok) {
        const errorData = (await response.json()) as PublicQuoteErrorResponse
        throw new Error(errorData.error || 'Failed to load comments')
      }

      const data = (await response.json()) as CommentsResponse
      return data.data.comments
    },
    enabled: !!token,
    staleTime: 1 * 60 * 1000, // Cache for 1 minute
  })
}
