/**
 * Channel API Hooks
 *
 * React Query hooks for managing communication channels.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  Channel,
  ConnectSmsInput,
  ConnectWhatsappInput,
  ConnectWebChatInput,
  ConnectTelegramInput,
  ConnectFacebookInput,
  ConnectInstagramInput,
  WebChatResult,
} from '@/types/channels'

// Query keys
export const channelKeys = {
  all: ['channels'] as const,
  lists: () => [...channelKeys.all, 'list'] as const,
  list: () => [...channelKeys.lists()] as const,
  details: () => [...channelKeys.all, 'detail'] as const,
  detail: (id: string) => [...channelKeys.details(), id] as const,
  widget: (id: string) => [...channelKeys.all, 'widget', id] as const,
}

interface ChannelsListResponse {
  success: boolean
  channels: Channel[]
}

interface ChannelResponse {
  success: boolean
  channel: Channel
}

interface WebChatResponse {
  success: boolean
  channel: Channel
  widgetScript: string
  widgetToken: string
}

interface WidgetResponse {
  success: boolean
  widgetScript: string
  widgetToken: string
}

interface SyncResponse {
  success: boolean
  synced: number
  channels: Channel[]
}

// List all channels
export function useChannels() {
  return useQuery({
    queryKey: channelKeys.list(),
    queryFn: async () => {
      const response = await api.get<ChannelsListResponse>('/channels')
      return response.data.channels
    },
  })
}

// Get single channel
export function useChannel(id: string) {
  return useQuery({
    queryKey: channelKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ChannelResponse>(`/channels/${id}`)
      return response.data.channel
    },
    enabled: !!id,
  })
}

// Get widget embed code
export function useChannelWidget(id: string) {
  return useQuery({
    queryKey: channelKeys.widget(id),
    queryFn: async () => {
      const response = await api.get<WidgetResponse>(`/channels/${id}/widget`)
      return {
        widgetScript: response.data.widgetScript,
        widgetToken: response.data.widgetToken,
      }
    },
    enabled: !!id,
  })
}

// Connect SMS channel
export function useConnectSms() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: ConnectSmsInput) => {
      const response = await api.post<ChannelResponse>('/channels/sms', data)
      return response.data.channel
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.lists() })
    },
  })
}

// Connect WhatsApp channel
export function useConnectWhatsapp() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: ConnectWhatsappInput) => {
      const response = await api.post<ChannelResponse>('/channels/whatsapp', data)
      return response.data.channel
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.lists() })
    },
  })
}

// Connect Web Chat channel
export function useConnectWebChat() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: ConnectWebChatInput): Promise<WebChatResult> => {
      const response = await api.post<WebChatResponse>('/channels/chat', data)
      return {
        ...response.data.channel,
        widgetScript: response.data.widgetScript,
        widgetToken: response.data.widgetToken,
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.lists() })
    },
  })
}

// Connect Telegram channel
export function useConnectTelegram() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: ConnectTelegramInput) => {
      const response = await api.post<ChannelResponse>('/channels/telegram', data)
      return response.data.channel
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.lists() })
    },
  })
}

// Connect Facebook channel
export function useConnectFacebook() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: ConnectFacebookInput) => {
      const response = await api.post<ChannelResponse>('/channels/facebook', data)
      return response.data.channel
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.lists() })
    },
  })
}

// Connect Instagram channel
export function useConnectInstagram() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: ConnectInstagramInput) => {
      const response = await api.post<ChannelResponse>('/channels/instagram', data)
      return response.data.channel
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.lists() })
    },
  })
}

// Disconnect channel
export function useDisconnectChannel() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/channels/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.lists() })
    },
  })
}

// Sync channels from provider
export function useSyncChannels() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async () => {
      const response = await api.post<SyncResponse>('/channels/sync')
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: channelKeys.lists() })
    },
  })
}
