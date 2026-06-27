import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { RuleGroupType } from '@/components/filters/SimpleFilterBuilder'
import api from '@/lib/api'
import type { Conversation } from './useInbox'

export const inboxFolderKeys = {
  all: ['inbox-folders'] as const,
  lists: () => [...inboxFolderKeys.all, 'list'] as const,
  list: () => [...inboxFolderKeys.lists()] as const,
  forConversation: (conversationId: string) => [...inboxFolderKeys.all, 'conversation', conversationId] as const,
  templates: () => [...inboxFolderKeys.all, 'templates'] as const,
  smartFolderConversations: (folderId: string, options?: { skip?: number; take?: number }) =>
    [...inboxFolderKeys.all, folderId, 'conversations', options] as const,
}

export interface FilterTemplate {
  id: string
  name: string
  description: string
  category: 'inbox' | 'contacts'
  icon: string
  filterCriteria: RuleGroupType
  requiresConfiguration?: {
    field: string
    type: 'select' | 'multiselect' | 'number'
    label: string
  }[]
}

export interface InboxFolder {
  id: string
  name: string
  color: string
  order: number
  type: 'manual' | 'smart'
  filterCriteria?: RuleGroupType
  contactGroupId?: string
  conversationCount?: number
  createdAt: string
  updatedAt: string
}

// useInboxFolders - list all folders
export function useInboxFolders() {
  return useQuery({
    queryKey: inboxFolderKeys.list(),
    queryFn: async () => {
      const response = await api.get('/inbox/folders', { params: { includeCount: true } })
      return response.data.data.folders as InboxFolder[]
    },
  })
}

// useFilterTemplates
export function useFilterTemplates() {
  return useQuery({
    queryKey: inboxFolderKeys.templates(),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { templates: FilterTemplate[] } }>(
        '/inbox/folders/templates'
      )
      return response.data.data.templates
    },
  })
}

// useCreateInboxFolder
export interface CreateManualFolderInput {
  name: string
  color?: string
  type?: 'manual'
}

export interface CreateSmartFolderInput {
  name: string
  color?: string
  type: 'smart'
  filterCriteria: RuleGroupType
}

export type CreateFolderInput = CreateManualFolderInput | CreateSmartFolderInput

export function useCreateInboxFolder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (data: CreateFolderInput) => {
      const response = await api.post('/inbox/folders', data)
      return response.data.data.folder as InboxFolder
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxFolderKeys.lists() })
    },
  })
}

// useUpdateInboxFolder
export function useUpdateInboxFolder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name?: string; color?: string } }) => {
      const response = await api.patch(`/inbox/folders/${id}`, data)
      return response.data.data.folder as InboxFolder
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxFolderKeys.lists() })
    },
  })
}

// useDeleteInboxFolder
export function useDeleteInboxFolder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/inbox/folders/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxFolderKeys.lists() })
    },
  })
}

// useReorderInboxFolders
export function useReorderInboxFolders() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (folderIds: string[]) => {
      const response = await api.put('/inbox/folders/reorder', { folderIds })
      return response.data.data.folders as InboxFolder[]
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxFolderKeys.lists() })
    },
  })
}

// useAddConversationToFolder
export function useAddConversationToFolder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ folderId, conversationIds }: { folderId: string; conversationIds: string[] }) => {
      const response = await api.post(`/inbox/folders/${folderId}/conversations`, { conversationIds })
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxFolderKeys.all })
    },
  })
}

// useRemoveConversationFromFolder
export function useRemoveConversationFromFolder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ folderId, conversationIds }: { folderId: string; conversationIds: string[] }) => {
      const response = await api.delete(`/inbox/folders/${folderId}/conversations`, { data: { conversationIds } })
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxFolderKeys.all })
    },
  })
}

interface SmartFolderConversationsResult {
  conversations: Conversation[]
  total: number
}

// useSmartFolderConversations
export function useSmartFolderConversations(folderId: string | null, options?: { skip?: number; take?: number }) {
  return useQuery({
    queryKey: inboxFolderKeys.smartFolderConversations(folderId!, options),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: SmartFolderConversationsResult }>(
        `/inbox/folders/${folderId}/conversations`,
        { params: options }
      )
      return response.data.data
    },
    enabled: !!folderId,
  })
}
