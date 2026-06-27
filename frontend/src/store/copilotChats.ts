/**
 * Copilot chat store — persists conversations in the browser (localStorage) so
 * the demo has working chat history: new chat, pinned/recent list, reopen,
 * continue, rename, delete. No backend required.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type CopilotRole = 'user' | 'assistant'

export interface CopilotMessage {
  id: string
  role: CopilotRole
  content: string
  ts: number
}

export interface CopilotChat {
  id: string
  title: string
  messages: CopilotMessage[]
  createdAt: number
  updatedAt: number
  pinned: boolean
}

function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now()}-${Math.floor(Math.random() * 1e6)}`
}

interface CopilotState {
  chats: CopilotChat[]
  activeId: string | null

  newChat: () => string
  setActive: (id: string | null) => void
  addMessage: (chatId: string, role: CopilotRole, content: string) => string
  appendToMessage: (chatId: string, messageId: string, chunk: string) => void
  setMessageContent: (chatId: string, messageId: string, content: string) => void
  renameChat: (chatId: string, title: string) => void
  deleteChat: (chatId: string) => void
  togglePin: (chatId: string) => void
}

export const useCopilotChats = create<CopilotState>()(
  persist(
    (set) => ({
      chats: [],
      activeId: null,

      newChat: () => {
        const id = uid()
        const now = Date.now()
        const chat: CopilotChat = { id, title: 'New chat', messages: [], createdAt: now, updatedAt: now, pinned: false }
        set((s) => ({ chats: [chat, ...s.chats], activeId: id }))
        return id
      },

      setActive: (id) => set({ activeId: id }),

      addMessage: (chatId, role, content) => {
        const messageId = uid()
        const now = Date.now()
        set((s) => ({
          chats: s.chats.map((c) => {
            if (c.id !== chatId) return c
            const isFirstUser = role === 'user' && c.messages.length === 0
            return {
              ...c,
              title: isFirstUser ? content.slice(0, 48) : c.title,
              messages: [...c.messages, { id: messageId, role, content, ts: now }],
              updatedAt: now,
            }
          }),
        }))
        return messageId
      },

      appendToMessage: (chatId, messageId, chunk) =>
        set((s) => ({
          chats: s.chats.map((c) =>
            c.id !== chatId
              ? c
              : {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) => (m.id === messageId ? { ...m, content: m.content + chunk } : m)),
                }
          ),
        })),

      setMessageContent: (chatId, messageId, content) =>
        set((s) => ({
          chats: s.chats.map((c) =>
            c.id !== chatId
              ? c
              : { ...c, messages: c.messages.map((m) => (m.id === messageId ? { ...m, content } : m)) }
          ),
        })),

      renameChat: (chatId, title) =>
        set((s) => ({ chats: s.chats.map((c) => (c.id === chatId ? { ...c, title } : c)) })),

      deleteChat: (chatId) =>
        set((s) => ({
          chats: s.chats.filter((c) => c.id !== chatId),
          activeId: s.activeId === chatId ? null : s.activeId,
        })),

      togglePin: (chatId) =>
        set((s) => ({ chats: s.chats.map((c) => (c.id === chatId ? { ...c, pinned: !c.pinned } : c)) })),
    }),
    { name: 'nsa-copilot-chats' }
  )
)
