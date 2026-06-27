import * as React from 'react'
import type { ToolResult } from '../primitives/MessageBubble'

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  toolResults?: ToolResult[]
  timestamp: Date
  isStreaming?: boolean
}

export type MessageAction =
  | { type: 'ADD_USER_MESSAGE'; payload: { content: string } }
  | { type: 'ADD_ASSISTANT_MESSAGE'; payload: { id: string } }
  | { type: 'APPEND_CONTENT'; payload: { id: string; content: string } }
  | { type: 'SET_STREAMING'; payload: { id: string; isStreaming: boolean } }
  | { type: 'ADD_TOOL_RESULT'; payload: { messageId: string; toolResult: ToolResult } }
  | {
      type: 'UPDATE_TOOL_RESULT'
      payload: { messageId: string; toolId: string; result: unknown; status: 'complete' | 'error' }
    }
  | { type: 'CLEAR_MESSAGES' }

function generateId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function messageReducer(state: Message[], action: MessageAction): Message[] {
  switch (action.type) {
    case 'ADD_USER_MESSAGE':
      return [
        ...state,
        {
          id: generateId(),
          role: 'user',
          content: action.payload.content,
          timestamp: new Date(),
        },
      ]

    case 'ADD_ASSISTANT_MESSAGE':
      return [
        ...state,
        {
          id: action.payload.id,
          role: 'assistant',
          content: '',
          timestamp: new Date(),
          isStreaming: true,
        },
      ]

    case 'APPEND_CONTENT':
      return state.map((msg) =>
        msg.id === action.payload.id ? { ...msg, content: msg.content + action.payload.content } : msg
      )

    case 'SET_STREAMING':
      return state.map((msg) =>
        msg.id === action.payload.id ? { ...msg, isStreaming: action.payload.isStreaming } : msg
      )

    case 'ADD_TOOL_RESULT':
      return state.map((msg) =>
        msg.id === action.payload.messageId
          ? {
              ...msg,
              toolResults: [...(msg.toolResults || []), action.payload.toolResult],
            }
          : msg
      )

    case 'UPDATE_TOOL_RESULT':
      return state.map((msg) => {
        if (msg.id !== action.payload.messageId) return msg
        return {
          ...msg,
          toolResults: msg.toolResults?.map((tool) =>
            tool.id === action.payload.toolId
              ? { ...tool, result: action.payload.result, status: action.payload.status }
              : tool
          ),
        }
      })

    case 'CLEAR_MESSAGES':
      return []

    default:
      return state
  }
}

export function useMessageReducer(initialMessages: Message[] = []) {
  const [messages, dispatch] = React.useReducer(messageReducer, initialMessages)

  return { messages, dispatch }
}

export { generateId }
