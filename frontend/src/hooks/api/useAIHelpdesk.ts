import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useRef, useState } from 'react'
import api from '@/lib/api'

// ============================================
// Types
// ============================================

export interface HelpdeskMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  toolCalls?: Array<{
    name: string
    result: unknown
  }>
}

export interface HelpdeskChatResponse {
  response: string
  conversationId: string
  suggestedActions?: Array<{
    id: string
    label: string
    description?: string
    action: string
  }>
  toolResults?: Array<{ name: string; result: unknown }>
  cost?: number
}

export interface HelpdeskConversation {
  id: string
  messages: HelpdeskMessage[]
  createdAt: string
  updatedAt: string
  totalCost: number
}

export interface HelpdeskConversationSummary {
  id: string
  messageCount: number
  createdAt: string
  updatedAt: string
}

// ============================================
// Query Keys
// ============================================

export const helpdeskKeys = {
  all: ['helpdesk'] as const,
  conversations: () => [...helpdeskKeys.all, 'conversations'] as const,
  conversation: (id: string) => [...helpdeskKeys.conversations(), id] as const,
}

// ============================================
// Non-streaming Chat Hook
// ============================================

export function useSendHelpdeskMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (params: { message: string; conversationId?: string }) => {
      const response = await api.post<{ data: HelpdeskChatResponse }>('/helpdesk/chat', params)
      return response.data.data
    },
    onSuccess: (data) => {
      // Invalidate conversations list
      queryClient.invalidateQueries({ queryKey: helpdeskKeys.conversations() })
      // Invalidate specific conversation if we have an ID
      if (data.conversationId) {
        queryClient.invalidateQueries({ queryKey: helpdeskKeys.conversation(data.conversationId) })
      }
    },
  })
}

// ============================================
// Streaming Chat Hook
// ============================================

interface StreamEvent {
  type: 'text' | 'tool_start' | 'tool_result' | 'done' | 'error'
  data: unknown
}

interface UseStreamHelpdeskOptions {
  onText?: (text: string) => void
  onToolStart?: (name: string, id: string) => void
  onToolResult?: (name: string, id: string, result: unknown) => void
  onDone?: (conversationId: string, toolResults?: Array<{ name: string; result: unknown }>) => void
  onError?: (message: string) => void
}

export function useStreamHelpdeskMessage(options: UseStreamHelpdeskOptions = {}) {
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamedText, setStreamedText] = useState('')
  const abortControllerRef = useRef<AbortController | null>(null)
  const queryClient = useQueryClient()

  // Define handleStreamEvent first so it can be used in streamMessage
  const handleStreamEvent = useCallback(
    (event: StreamEvent) => {
      switch (event.type) {
        case 'text': {
          const { content } = event.data as { content: string }
          setStreamedText((prev) => prev + content)
          options.onText?.(content)
          break
        }
        case 'tool_start': {
          const { name, id } = event.data as { name: string; id: string }
          options.onToolStart?.(name, id)
          break
        }
        case 'tool_result': {
          const { name, id, result } = event.data as { name: string; id: string; result: unknown }
          options.onToolResult?.(name, id, result)
          break
        }
        case 'done': {
          const { conversationId, toolResults } = event.data as {
            conversationId: string
            toolResults?: Array<{ name: string; result: unknown }>
          }
          queryClient.invalidateQueries({ queryKey: helpdeskKeys.conversations() })
          options.onDone?.(conversationId, toolResults)
          break
        }
        case 'error': {
          const { message } = event.data as { message: string }
          options.onError?.(message)
          break
        }
      }
    },
    [options, queryClient]
  )

  const streamMessage = useCallback(
    async (params: { message: string; conversationId?: string }) => {
      // Abort any existing stream
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }

      abortControllerRef.current = new AbortController()
      setIsStreaming(true)
      setStreamedText('')

      try {
        const response = await fetch(`${api.defaults.baseURL}/helpdesk/chat/stream`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: api.defaults.headers.common['Authorization'] as string,
          },
          body: JSON.stringify(params),
          signal: abortControllerRef.current.signal,
          credentials: 'include',
        })

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }

        const reader = response.body?.getReader()
        if (!reader) throw new Error('No response body')

        const decoder = new TextDecoder()
        let buffer = ''

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })

          // Parse SSE events
          const lines = buffer.split('\n')
          buffer = lines.pop() || ''

          let eventType = ''
          for (const line of lines) {
            if (line.startsWith('event: ')) {
              eventType = line.slice(7)
            } else if (line.startsWith('data: ') && eventType) {
              try {
                const data = JSON.parse(line.slice(6))
                handleStreamEvent({ type: eventType as StreamEvent['type'], data })
              } catch {
                // Ignore parse errors
              }
              eventType = ''
            }
          }
        }
      } catch (error) {
        if ((error as Error).name !== 'AbortError') {
          options.onError?.((error as Error).message || 'Stream error')
        }
      } finally {
        setIsStreaming(false)
        abortControllerRef.current = null
      }
    },
    [options, handleStreamEvent]
  )

  const abort = useCallback(() => {
    abortControllerRef.current?.abort()
  }, [])

  const reset = useCallback(() => {
    setStreamedText('')
  }, [])

  return {
    streamMessage,
    abort,
    reset,
    isStreaming,
    streamedText,
  }
}

// ============================================
// Conversation Hooks
// ============================================

export function useHelpdeskConversations(options?: { limit?: number; offset?: number }) {
  return useQuery({
    queryKey: [...helpdeskKeys.conversations(), options],
    queryFn: async () => {
      const response = await api.get<{
        data: { conversations: HelpdeskConversationSummary[]; total: number }
      }>('/helpdesk/conversations', { params: options })
      return response.data.data
    },
  })
}

export function useHelpdeskConversation(conversationId: string | null) {
  return useQuery({
    queryKey: helpdeskKeys.conversation(conversationId || ''),
    queryFn: async () => {
      if (!conversationId) return null
      const response = await api.get<{ data: HelpdeskConversation }>(`/helpdesk/conversations/${conversationId}`)
      return response.data.data
    },
    enabled: !!conversationId,
  })
}

export function useDeleteHelpdeskConversation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (conversationId: string) => {
      await api.delete(`/helpdesk/conversations/${conversationId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: helpdeskKeys.conversations() })
    },
  })
}
