/**
 * AI Agent Hooks
 * React Query hooks for the conversational AI assistant
 */

import React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

// =====================================================
// TYPES
// =====================================================

export interface AgentMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: Date
  toolCalls?: Array<{
    name: string
    arguments: Record<string, unknown>
    result?: unknown
  }>
}

export interface SendMessageRequest {
  message: string
  brandId?: string
  conversationId?: string
}

export interface SendMessageResponse {
  response: string
  conversationId: string
  toolResults?: Array<{ name: string; result: unknown }>
  cost: number
}

export interface Conversation {
  id: string
  messages: AgentMessage[]
  brandId: string | null
  createdAt: string
  totalCost: number
}

export interface ConversationSummary {
  id: string
  brandId: string | null
  contextType: string
  messageCount: number
  createdAt: string
  updatedAt: string
}

// =====================================================
// QUERY KEYS
// =====================================================

export const agentKeys = {
  all: ['agent'] as const,
  conversations: () => [...agentKeys.all, 'conversations'] as const,
  conversationList: (filters?: { limit?: number; offset?: number }) =>
    [...agentKeys.conversations(), 'list', filters] as const,
  conversation: (id: string) => [...agentKeys.conversations(), 'detail', id] as const,
}

// =====================================================
// MUTATIONS
// =====================================================

export function useSendAgentMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (request: SendMessageRequest): Promise<SendMessageResponse> => {
      const response = await api.post('/agent/chat', request)
      return response.data
    },
    onSuccess: (data) => {
      // Invalidate conversation queries
      queryClient.invalidateQueries({ queryKey: agentKeys.conversations() })
      // Update specific conversation if we have the ID
      if (data.conversationId) {
        queryClient.invalidateQueries({
          queryKey: agentKeys.conversation(data.conversationId),
        })
      }
    },
  })
}

export function useArchiveConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (conversationId: string): Promise<void> => {
      await api.delete(`/agent/conversations/${conversationId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: agentKeys.conversations() })
    },
  })
}

// =====================================================
// QUERIES
// =====================================================

export function useConversation(conversationId: string | null) {
  return useQuery({
    queryKey: agentKeys.conversation(conversationId || ''),
    queryFn: async (): Promise<Conversation> => {
      const response = await api.get(`/agent/conversations/${conversationId}`)
      return response.data
    },
    enabled: !!conversationId,
  })
}

export function useConversations(options?: { limit?: number; offset?: number }) {
  return useQuery({
    queryKey: agentKeys.conversationList(options),
    queryFn: async (): Promise<{ conversations: ConversationSummary[]; total: number }> => {
      const params = new URLSearchParams()
      if (options?.limit) params.append('limit', String(options.limit))
      if (options?.offset) params.append('offset', String(options.offset))

      const response = await api.get(`/agent/conversations?${params.toString()}`)
      return response.data
    },
  })
}

// =====================================================
// STREAMING SUPPORT
// =====================================================

export interface StreamEvent {
  type: 'text' | 'tool_start' | 'tool_result' | 'done' | 'error'
  data: unknown
}

export interface StreamState {
  isStreaming: boolean
  partialContent: string
  toolResults: Array<{ name: string; result: unknown }>
  error: string | null
  conversationId: string | null
  cost: number | null
}

/**
 * Hook for streaming agent messages using Server-Sent Events
 */
export function useStreamAgentMessage() {
  const queryClient = useQueryClient()
  const [state, setState] = React.useState<StreamState>({
    isStreaming: false,
    partialContent: '',
    toolResults: [],
    error: null,
    conversationId: null,
    cost: null,
  })

  const streamMessage = React.useCallback(
    async (
      request: SendMessageRequest,
      callbacks?: {
        onText?: (content: string) => void
        onToolStart?: (name: string, id: string) => void
        onToolResult?: (name: string, result: unknown) => void
        onComplete?: (conversationId: string, cost: number) => void
        onError?: (error: string) => void
      }
    ) => {
      // Reset state
      setState({
        isStreaming: true,
        partialContent: '',
        toolResults: [],
        error: null,
        conversationId: null,
        cost: null,
      })

      try {
        // Get auth token from localStorage (same source as api interceptor)
        const token = localStorage.getItem('zorah_access_token')
        const tenantData = localStorage.getItem('zorah_current_tenant')
        const tenant = tenantData ? JSON.parse(tenantData) : null

        // Build headers matching what the api interceptor would set
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        }

        if (token) {
          headers['Authorization'] = `Bearer ${token}`
        }

        if (tenant?.id) {
          headers['X-Tenant-ID'] = tenant.id
        }

        // Create SSE connection
        const response = await fetch(`${api.defaults.baseURL}/agent/chat/stream`, {
          method: 'POST',
          headers,
          body: JSON.stringify(request),
        })

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }

        const reader = response.body?.getReader()
        const decoder = new TextDecoder()

        if (!reader) {
          throw new Error('Response body is not readable')
        }

        let buffer = ''
        let currentEvent = 'text'

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          for (const line of lines) {
            if (line.startsWith('event: ')) {
              currentEvent = line.substring(7).trim()
              continue
            }

            if (line.startsWith('data: ')) {
              const data = JSON.parse(line.substring(6))

              switch (currentEvent) {
                case 'text': {
                  const content = (data as { content?: string }).content || ''
                  setState((prev) => ({
                    ...prev,
                    partialContent: prev.partialContent + content,
                  }))
                  callbacks?.onText?.(content)
                  break
                }

                case 'tool_start': {
                  const { name, id } = data as { name: string; id: string }
                  callbacks?.onToolStart?.(name, id)
                  break
                }

                case 'tool_result': {
                  const { name, result } = data as { name: string; result: unknown }
                  setState((prev) => ({
                    ...prev,
                    toolResults: [...prev.toolResults, { name, result }],
                  }))
                  callbacks?.onToolResult?.(name, result)
                  break
                }

                case 'done': {
                  const { conversationId, cost, toolResults } = data as {
                    conversationId: string
                    cost: number
                    toolResults?: Array<{ name: string; result: unknown }>
                  }
                  setState((prev) => ({
                    ...prev,
                    isStreaming: false,
                    conversationId,
                    cost,
                    toolResults: toolResults || prev.toolResults,
                  }))

                  // Invalidate conversation queries
                  queryClient.invalidateQueries({ queryKey: agentKeys.conversations() })
                  if (conversationId) {
                    queryClient.invalidateQueries({
                      queryKey: agentKeys.conversation(conversationId),
                    })
                  }

                  callbacks?.onComplete?.(conversationId, cost)
                  break
                }

                case 'error': {
                  const errorMessage = (data as { message?: string }).message || 'An error occurred'
                  setState((prev) => ({
                    ...prev,
                    isStreaming: false,
                    error: errorMessage,
                  }))
                  callbacks?.onError?.(errorMessage)
                  break
                }
              }
            }
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'An error occurred'
        setState((prev) => ({
          ...prev,
          isStreaming: false,
          error: errorMessage,
        }))
        callbacks?.onError?.(errorMessage)
      }
    },
    [queryClient]
  )

  return {
    ...state,
    streamMessage,
  }
}
