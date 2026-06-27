import * as React from 'react'
import { useMessageReducer, generateId } from './useMessageReducer'
import { useAgentStream } from './useAgentStream'

export interface UseMessageOrchestratorOptions {
  brandId?: string
  initialConversationId?: string
}

export interface UseMessageOrchestratorReturn {
  messages: ReturnType<typeof useMessageReducer>['messages']
  isStreaming: boolean
  isConnecting: boolean
  error: string | null
  conversationId: string | null
  sendMessage: (content: string) => Promise<void>
  cancelStream: () => void
  clearMessages: () => void
  retryLastMessage: () => void
}

export function useMessageOrchestrator(options?: UseMessageOrchestratorOptions): UseMessageOrchestratorReturn {
  const { messages, dispatch } = useMessageReducer()
  const { state: streamState, streamMessage, abort } = useAgentStream()

  const [conversationId, setConversationId] = React.useState<string | null>(options?.initialConversationId || null)
  const [lastUserMessage, setLastUserMessage] = React.useState<string | null>(null)

  const sendMessage = React.useCallback(
    async (content: string) => {
      // Save for potential retry
      setLastUserMessage(content)

      // Add user message
      dispatch({ type: 'ADD_USER_MESSAGE', payload: { content } })

      // Create assistant message
      const assistantId = generateId()
      dispatch({ type: 'ADD_ASSISTANT_MESSAGE', payload: { id: assistantId } })

      // Stream the response
      await streamMessage(
        content,
        {
          brandId: options?.brandId,
          conversationId: conversationId || undefined,
        },
        {
          onText: (text) => {
            dispatch({
              type: 'APPEND_CONTENT',
              payload: { id: assistantId, content: text },
            })
          },

          onToolStart: (name, toolId) => {
            dispatch({
              type: 'ADD_TOOL_RESULT',
              payload: {
                messageId: assistantId,
                toolResult: {
                  id: toolId,
                  name,
                  result: null,
                  status: 'pending',
                },
              },
            })
          },

          onToolResult: (_name, toolId, result) => {
            dispatch({
              type: 'UPDATE_TOOL_RESULT',
              payload: {
                messageId: assistantId,
                toolId,
                result,
                status: 'complete',
              },
            })
          },

          onComplete: (newConversationId, _cost) => {
            setConversationId(newConversationId)
            dispatch({
              type: 'SET_STREAMING',
              payload: { id: assistantId, isStreaming: false },
            })
          },

          onError: (error) => {
            dispatch({
              type: 'SET_STREAMING',
              payload: { id: assistantId, isStreaming: false },
            })
            // Update any pending tool results to error state
            const currentMessage = messages.find((m) => m.id === assistantId)
            currentMessage?.toolResults?.forEach((tool) => {
              if (tool.status === 'pending') {
                dispatch({
                  type: 'UPDATE_TOOL_RESULT',
                  payload: {
                    messageId: assistantId,
                    toolId: tool.id,
                    result: null,
                    status: 'error',
                  },
                })
              }
            })
            console.error('Stream error:', error)
          },
        }
      )
    },
    [dispatch, streamMessage, options?.brandId, conversationId, messages]
  )

  const cancelStream = React.useCallback(() => {
    abort()
  }, [abort])

  const clearMessages = React.useCallback(() => {
    dispatch({ type: 'CLEAR_MESSAGES' })
    setConversationId(null)
    setLastUserMessage(null)
  }, [dispatch])

  const retryLastMessage = React.useCallback(() => {
    if (lastUserMessage && !streamState.isStreaming) {
      // Remove the last assistant message (the failed one)
      // For now, we'll just send the message again which adds new messages
      sendMessage(lastUserMessage)
    }
  }, [lastUserMessage, streamState.isStreaming, sendMessage])

  return {
    messages,
    isStreaming: streamState.isStreaming,
    isConnecting: streamState.isConnecting,
    error: streamState.error,
    conversationId,
    sendMessage,
    cancelStream,
    clearMessages,
    retryLastMessage,
  }
}
