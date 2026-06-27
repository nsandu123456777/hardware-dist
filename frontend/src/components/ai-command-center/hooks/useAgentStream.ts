import * as React from 'react'
import { api } from '@/lib/api'

export interface StreamState {
  isStreaming: boolean
  isConnecting: boolean
  error: string | null
}

export interface StreamCallbacks {
  onText?: (content: string) => void
  onToolStart?: (name: string, id: string) => void
  onToolResult?: (name: string, id: string, result: unknown) => void
  onComplete?: (conversationId: string, cost: number) => void
  onError?: (error: string) => void
}

export interface StreamOptions {
  brandId?: string
  conversationId?: string
}

export interface UseAgentStreamReturn {
  state: StreamState
  streamMessage: (message: string, options?: StreamOptions, callbacks?: StreamCallbacks) => Promise<void>
  abort: () => void
}

export function useAgentStream(): UseAgentStreamReturn {
  const [state, setState] = React.useState<StreamState>({
    isStreaming: false,
    isConnecting: false,
    error: null,
  })

  const abortControllerRef = React.useRef<AbortController | null>(null)

  const abort = React.useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    setState((prev) => ({ ...prev, isStreaming: false, isConnecting: false }))
  }, [])

  const streamMessage = React.useCallback(
    async (message: string, options?: StreamOptions, callbacks?: StreamCallbacks) => {
      // Abort any existing stream
      abort()

      // Create new abort controller
      abortControllerRef.current = new AbortController()

      setState({
        isStreaming: true,
        isConnecting: true,
        error: null,
      })

      try {
        // Get auth token from localStorage
        const token = localStorage.getItem('zorah_access_token')
        const tenantData = localStorage.getItem('zorah_current_tenant')
        const tenant = tenantData ? JSON.parse(tenantData) : null

        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        }

        if (token) {
          headers['Authorization'] = `Bearer ${token}`
        }

        if (tenant?.id) {
          headers['X-Tenant-ID'] = tenant.id
        }

        const response = await fetch(`${api.defaults.baseURL}/agent/chat/stream`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            message,
            brandId: options?.brandId,
            conversationId: options?.conversationId,
          }),
          signal: abortControllerRef.current.signal,
        })

        if (!response.ok) {
          const errorText = await response.text()
          let errorMessage = `HTTP ${response.status}`
          try {
            const errorJson = JSON.parse(errorText)
            errorMessage = errorJson.error || errorJson.message || errorMessage
          } catch {
            errorMessage = errorText || errorMessage
          }
          throw new Error(errorMessage)
        }

        setState((prev) => ({ ...prev, isConnecting: false }))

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
              try {
                const data = JSON.parse(line.substring(6))

                switch (currentEvent) {
                  case 'text': {
                    const content = (data as { content?: string }).content || ''
                    callbacks?.onText?.(content)
                    break
                  }

                  case 'tool_start': {
                    const { name, id } = data as { name: string; id: string }
                    callbacks?.onToolStart?.(name, id)
                    break
                  }

                  case 'tool_result': {
                    const { name, id, result } = data as {
                      name: string
                      id?: string
                      result: unknown
                    }
                    // Use id if provided, otherwise generate from name
                    const toolId = id || `tool_${name}_${Date.now()}`
                    callbacks?.onToolResult?.(name, toolId, result)
                    break
                  }

                  case 'done': {
                    const { conversationId, cost } = data as {
                      conversationId: string
                      cost: number
                    }
                    setState((prev) => ({ ...prev, isStreaming: false }))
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
              } catch (parseError) {
                console.error('Failed to parse SSE data:', parseError)
              }
            }
          }
        }

        // Stream ended normally
        setState((prev) => ({ ...prev, isStreaming: false }))
      } catch (error) {
        if ((error as Error).name === 'AbortError') {
          // Aborted by user, don't treat as error
          setState((prev) => ({ ...prev, isStreaming: false }))
          return
        }

        const errorMessage = error instanceof Error ? error.message : 'An error occurred'
        setState((prev) => ({
          ...prev,
          isStreaming: false,
          isConnecting: false,
          error: errorMessage,
        }))
        callbacks?.onError?.(errorMessage)
      }
    },
    [abort]
  )

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      abort()
    }
  }, [abort])

  return {
    state,
    streamMessage,
    abort,
  }
}
