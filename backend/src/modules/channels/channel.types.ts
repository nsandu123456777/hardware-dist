/**
 * Channel Types
 *
 * Type definitions for the channel management module.
 * Channels are presented as native Zorah features while using Chatwoot under the hood.
 */

export type ChannelType = 'sms' | 'whatsapp' | 'chat' | 'facebook' | 'instagram' | 'telegram' | 'email'

export interface ChannelInfo {
  id: string
  type: ChannelType
  name: string
  identifier: string // Phone number, website URL, page name, etc.
  status: 'active' | 'inactive' | 'error'
  createdAt: Date
  config?: Record<string, any>
}

export interface TwilioSmsConfig {
  phoneNumber: string
  accountSid: string
  authToken: string
}

export interface TwilioWhatsappConfig {
  phoneNumber: string
  accountSid: string
  authToken: string
}

export interface WebChatConfig {
  websiteUrl: string
  welcomeTitle?: string
  welcomeTagline?: string
  primaryColor?: string
  replyTime?: 'few_minutes' | 'few_hours' | 'one_day'
}

export interface WebChatResult extends ChannelInfo {
  widgetScript: string
  widgetToken: string
}

export interface TelegramConfig {
  botToken: string
}

export interface FacebookConfig {
  pageAccessToken: string
  pageId: string
}

export interface InstagramConfig {
  pageAccessToken: string
  pageId: string
}

// Chatwoot channel type mapping
export const CHATWOOT_CHANNEL_TYPES: Record<string, ChannelType> = {
  'Channel::TwilioSms': 'sms',
  'Channel::Whatsapp': 'whatsapp',
  'Channel::WebWidget': 'chat',
  'Channel::FacebookPage': 'facebook',
  'Channel::Instagram': 'instagram',
  'Channel::Telegram': 'telegram',
  'Channel::Email': 'email',
}

export const CHANNEL_DISPLAY_NAMES: Record<ChannelType, string> = {
  sms: 'SMS',
  whatsapp: 'WhatsApp',
  chat: 'Website Chat',
  facebook: 'Facebook Messenger',
  instagram: 'Instagram DM',
  telegram: 'Telegram',
  email: 'Email',
}
