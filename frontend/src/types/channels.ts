/**
 * Channel Types for Communication Channels
 *
 * These types represent communication channels that users can connect
 * to send and receive messages through the CRM.
 */

export type ChannelType = 'sms' | 'whatsapp' | 'chat' | 'facebook' | 'instagram' | 'telegram' | 'email'

export type ChannelStatus = 'active' | 'inactive' | 'error'

export interface Channel {
  id: string
  type: ChannelType
  name: string
  identifier: string
  status: ChannelStatus
  createdAt: string
  config?: Record<string, unknown>
}

export interface ConnectSmsInput {
  phoneNumber: string
  accountSid: string
  authToken: string
}

export interface ConnectWhatsappInput {
  phoneNumber: string
  accountSid: string
  authToken: string
}

export interface ConnectWebChatInput {
  websiteUrl: string
  welcomeTitle?: string
  welcomeTagline?: string
  primaryColor?: string
}

export interface ConnectTelegramInput {
  botToken: string
}

export interface ConnectFacebookInput {
  pageAccessToken: string
  pageId: string
}

export interface ConnectInstagramInput {
  pageAccessToken: string
  pageId: string
}

export interface WebChatResult extends Channel {
  widgetScript: string
  widgetToken: string
}

export const channelTypeLabels: Record<ChannelType, string> = {
  sms: 'SMS',
  whatsapp: 'WhatsApp',
  chat: 'Web Chat',
  facebook: 'Facebook',
  instagram: 'Instagram',
  telegram: 'Telegram',
  email: 'Email',
}

export const channelTypeIcons: Record<ChannelType, string> = {
  sms: 'MessageSquare',
  whatsapp: 'Phone',
  chat: 'MessageCircle',
  facebook: 'Facebook',
  instagram: 'Instagram',
  telegram: 'Send',
  email: 'Mail',
}

export const channelTypeColors: Record<ChannelType, string> = {
  sms: 'text-blue-500',
  whatsapp: 'text-green-500',
  chat: 'text-purple-500',
  facebook: 'text-blue-600',
  instagram: 'text-pink-500',
  telegram: 'text-sky-500',
  email: 'text-orange-500',
}
