import * as React from 'react'
import type { Message } from './useMessageReducer'

const STORAGE_KEY = 'ai_command_center_history'
const MAX_CONVERSATIONS = 10

export interface SavedConversation {
  id: string
  messages: Message[]
  brandId: string | null
  createdAt: string
  updatedAt: string
  title: string
}

export interface UseConversationHistoryOptions {
  maxConversations?: number
  storageKey?: string
}

export interface UseConversationHistoryReturn {
  conversations: SavedConversation[]
  currentConversationId: string | null
  saveConversation: (messages: Message[], brandId: string | null) => void
  loadConversation: (id: string) => Message[] | null
  deleteConversation: (id: string) => void
  createNewConversation: () => void
  setCurrentConversationId: (id: string | null) => void
}

function generateId(): string {
  return `conv_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function generateTitle(messages: Message[]): string {
  const firstUserMessage = messages.find((m) => m.role === 'user')
  if (firstUserMessage) {
    const content = firstUserMessage.content
    if (content.length <= 50) return content
    return content.slice(0, 47) + '...'
  }
  return 'New conversation'
}

// Serialize messages for storage (convert Date to string)
function serializeMessages(messages: Message[]): Message[] {
  return messages.map((msg) => ({
    ...msg,
    timestamp: msg.timestamp instanceof Date ? msg.timestamp.toISOString() : msg.timestamp,
  })) as unknown as Message[]
}

// Deserialize messages from storage (convert string back to Date)
function deserializeMessages(messages: Message[]): Message[] {
  return messages.map((msg) => ({
    ...msg,
    timestamp: new Date(msg.timestamp as unknown as string),
  }))
}

export function useConversationHistory(options?: UseConversationHistoryOptions): UseConversationHistoryReturn {
  const { maxConversations = MAX_CONVERSATIONS, storageKey = STORAGE_KEY } = options || {}

  const [conversations, setConversations] = React.useState<SavedConversation[]>([])
  const [currentId, setCurrentId] = React.useState<string | null>(null)
  const [initialized, setInitialized] = React.useState(false)

  // Load from localStorage on mount
  React.useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey)
      if (stored) {
        const parsed = JSON.parse(stored) as SavedConversation[]
        // Deserialize message timestamps
        const deserialized = parsed.map((conv) => ({
          ...conv,
          messages: deserializeMessages(conv.messages),
        }))
        setConversations(deserialized)
      }
    } catch (e) {
      console.error('Failed to load conversation history:', e)
    }
    setInitialized(true)
  }, [storageKey])

  // Save to localStorage on change (after initialization)
  React.useEffect(() => {
    if (!initialized) return
    try {
      // Serialize message timestamps for storage
      const serialized = conversations.map((conv) => ({
        ...conv,
        messages: serializeMessages(conv.messages),
      }))
      localStorage.setItem(storageKey, JSON.stringify(serialized))
    } catch (e) {
      console.error('Failed to save conversation history:', e)
    }
  }, [conversations, storageKey, initialized])

  const saveConversation = React.useCallback(
    (messages: Message[], brandId: string | null) => {
      if (messages.length === 0) return

      const now = new Date().toISOString()
      const title = generateTitle(messages)

      setConversations((prev) => {
        // Check if we're updating an existing conversation
        const existingIndex = prev.findIndex((c) => c.id === currentId)

        if (existingIndex !== -1) {
          // Update existing
          const updated = [...prev]
          updated[existingIndex] = {
            ...updated[existingIndex],
            messages,
            brandId,
            updatedAt: now,
            title,
          }
          return updated
        }

        // Create new conversation
        const newConversation: SavedConversation = {
          id: generateId(),
          messages,
          brandId,
          createdAt: now,
          updatedAt: now,
          title,
        }

        setCurrentId(newConversation.id)

        // Add to front, limit to max
        return [newConversation, ...prev].slice(0, maxConversations)
      })
    },
    [currentId, maxConversations]
  )

  const loadConversation = React.useCallback(
    (id: string): Message[] | null => {
      const conversation = conversations.find((c) => c.id === id)
      if (conversation) {
        setCurrentId(id)
        return conversation.messages
      }
      return null
    },
    [conversations]
  )

  const deleteConversation = React.useCallback(
    (id: string) => {
      setConversations((prev) => prev.filter((c) => c.id !== id))
      if (currentId === id) {
        setCurrentId(null)
      }
    },
    [currentId]
  )

  const createNewConversation = React.useCallback(() => {
    setCurrentId(null)
  }, [])

  const setCurrentConversationId = React.useCallback((id: string | null) => {
    setCurrentId(id)
  }, [])

  return {
    conversations,
    currentConversationId: currentId,
    saveConversation,
    loadConversation,
    deleteConversation,
    createNewConversation,
    setCurrentConversationId,
  }
}
