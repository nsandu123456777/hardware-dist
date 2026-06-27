import { create } from 'zustand'

interface AIHelpdeskState {
  isOpen: boolean
  conversationId: string | null
  open: () => void
  close: () => void
  toggle: () => void
  setConversationId: (id: string | null) => void
  startNewConversation: () => void
}

export const useAIHelpdeskStore = create<AIHelpdeskState>((set) => ({
  isOpen: false,
  conversationId: null,

  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
  toggle: () => set((state) => ({ isOpen: !state.isOpen })),

  setConversationId: (id) => set({ conversationId: id }),

  startNewConversation: () => set({ conversationId: null }),
}))
