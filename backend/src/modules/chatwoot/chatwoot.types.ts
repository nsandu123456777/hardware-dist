/**
 * Chatwoot Integration Types
 *
 * Type definitions for Chatwoot webhook payloads, API responses,
 * and internal data structures for the integration.
 *
 * Reference: https://www.chatwoot.com/developers/api/
 */

// ============================================
// Chatwoot Webhook Event Types
// ============================================

/**
 * Chatwoot webhook event types
 * Reference: https://www.chatwoot.com/hc/user-guide/articles/1677629547-webhooks
 */
export type ChatwootEventType =
  | 'message_created'
  | 'message_updated'
  | 'conversation_created'
  | 'conversation_status_changed'
  | 'conversation_updated'
  | 'webwidget_triggered'
  | 'contact_created'
  | 'contact_updated'

/**
 * Chatwoot message types
 */
export type ChatwootMessageType =
  | 0 // incoming
  | 1 // outgoing
  | 2 // activity
  | 3 // template

/**
 * Chatwoot conversation status
 */
export type ChatwootConversationStatus = 'open' | 'resolved' | 'pending' | 'snoozed'

/**
 * Chatwoot inbox channel types
 */
export type ChatwootChannelType =
  | 'Channel::WebWidget'
  | 'Channel::Api'
  | 'Channel::Email'
  | 'Channel::FacebookPage'
  | 'Channel::TwitterProfile'
  | 'Channel::TelegramChannel'
  | 'Channel::Whatsapp'
  | 'Channel::Sms'
  | 'Channel::Line'
  | 'Channel::InstagramDirect'

// ============================================
// Chatwoot Webhook Payload Structures
// ============================================

/**
 * Chatwoot sender (contact or agent)
 */
export interface ChatwootSender {
  id: number
  name: string
  email?: string | null
  phone_number?: string | null
  avatar?: string | null
  type: 'contact' | 'user'
  custom_attributes?: Record<string, unknown>
  identifier?: string | null
}

/**
 * Chatwoot contact
 */
export interface ChatwootContact {
  id: number
  name: string
  email?: string | null
  phone_number?: string | null
  avatar?: string | null
  custom_attributes?: Record<string, unknown>
  identifier?: string | null
  additional_attributes?: Record<string, unknown>
  created_at?: string
  last_activity_at?: string
}

/**
 * Chatwoot inbox
 */
export interface ChatwootInbox {
  id: number
  name: string
  channel_type: ChatwootChannelType
  channel_id?: number
  phone_number?: string
  website_url?: string
  widget_color?: string
}

/**
 * Chatwoot account
 */
export interface ChatwootAccount {
  id: number
  name: string
}

/**
 * Chatwoot conversation (from webhook)
 */
export interface ChatwootConversation {
  id: number
  account_id: number
  inbox_id: number
  status: ChatwootConversationStatus
  agent_last_seen_at?: string
  contact_last_seen_at?: string
  timestamp?: string
  can_reply?: boolean
  channel?: ChatwootChannelType
  contact_inbox?: {
    id: number
    source_id?: string
  }
  additional_attributes?: Record<string, unknown>
  custom_attributes?: Record<string, unknown>
  snoozed_until?: string | null
  unread_count?: number
  first_reply_created_at?: string | null
  priority?: string | null
  meta?: {
    sender?: ChatwootSender
    assignee?: ChatwootSender
    team?: { id: number; name: string } | null
    hmac_verified?: boolean
  }
  labels?: string[]
}

/**
 * Chatwoot attachment
 */
export interface ChatwootAttachment {
  id: number
  message_id: number
  file_type: string
  account_id: number
  extension?: string | null
  data_url: string
  thumb_url?: string
  file_size?: number
}

/**
 * Chatwoot message (from webhook)
 */
export interface ChatwootMessage {
  id: number
  content: string | null
  content_type?: string
  content_attributes?: Record<string, unknown>
  message_type: ChatwootMessageType
  created_at: number // Unix timestamp
  private?: boolean
  source_id?: string | null
  sender?: ChatwootSender
  inbox?: ChatwootInbox
  conversation?: ChatwootConversation
  attachments?: ChatwootAttachment[]
  account?: ChatwootAccount
}

/**
 * Base webhook payload structure
 */
export interface ChatwootWebhookPayloadBase {
  event: ChatwootEventType
  account?: ChatwootAccount
}

/**
 * message_created webhook payload
 */
export interface ChatwootMessageCreatedPayload extends ChatwootWebhookPayloadBase {
  event: 'message_created'
  id: number
  content: string | null
  content_type?: string
  content_attributes?: Record<string, unknown>
  message_type: ChatwootMessageType
  created_at: number
  private?: boolean
  source_id?: string | null
  sender?: ChatwootSender
  inbox?: ChatwootInbox
  conversation?: ChatwootConversation
  attachments?: ChatwootAttachment[]
  account?: ChatwootAccount
}

/**
 * message_updated webhook payload
 */
export interface ChatwootMessageUpdatedPayload extends ChatwootWebhookPayloadBase {
  event: 'message_updated'
  id: number
  content: string | null
  content_type?: string
  content_attributes?: Record<string, unknown>
  message_type: ChatwootMessageType
  created_at: number
  private?: boolean
  source_id?: string | null
  sender?: ChatwootSender
  inbox?: ChatwootInbox
  conversation?: ChatwootConversation
  attachments?: ChatwootAttachment[]
  account?: ChatwootAccount
}

/**
 * conversation_created webhook payload
 */
export interface ChatwootConversationCreatedPayload extends ChatwootWebhookPayloadBase {
  event: 'conversation_created'
  id: number
  inbox_id: number
  account_id: number
  status: ChatwootConversationStatus
  messages?: ChatwootMessage[]
  contact?: ChatwootContact
  inbox?: ChatwootInbox
  meta?: {
    sender?: ChatwootSender
    assignee?: ChatwootSender
    team?: { id: number; name: string } | null
    hmac_verified?: boolean
  }
  additional_attributes?: Record<string, unknown>
  custom_attributes?: Record<string, unknown>
  labels?: string[]
  timestamp?: string
}

/**
 * conversation_status_changed webhook payload
 */
export interface ChatwootConversationStatusChangedPayload extends ChatwootWebhookPayloadBase {
  event: 'conversation_status_changed'
  id: number
  inbox_id: number
  account_id: number
  status: ChatwootConversationStatus
  contact?: ChatwootContact
  inbox?: ChatwootInbox
  meta?: {
    sender?: ChatwootSender
    assignee?: ChatwootSender
    team?: { id: number; name: string } | null
    hmac_verified?: boolean
  }
  additional_attributes?: Record<string, unknown>
  custom_attributes?: Record<string, unknown>
  labels?: string[]
  timestamp?: string
}

/**
 * conversation_updated webhook payload
 */
export interface ChatwootConversationUpdatedPayload extends ChatwootWebhookPayloadBase {
  event: 'conversation_updated'
  id: number
  inbox_id: number
  account_id: number
  status: ChatwootConversationStatus
  contact?: ChatwootContact
  inbox?: ChatwootInbox
  meta?: {
    sender?: ChatwootSender
    assignee?: ChatwootSender
    team?: { id: number; name: string } | null
    hmac_verified?: boolean
  }
  additional_attributes?: Record<string, unknown>
  custom_attributes?: Record<string, unknown>
  labels?: string[]
  timestamp?: string
}

/**
 * contact_created webhook payload
 */
export interface ChatwootContactCreatedPayload extends ChatwootWebhookPayloadBase {
  event: 'contact_created'
  id: number
  name: string
  email?: string | null
  phone_number?: string | null
  avatar?: string | null
  custom_attributes?: Record<string, unknown>
  identifier?: string | null
  additional_attributes?: Record<string, unknown>
}

/**
 * contact_updated webhook payload
 */
export interface ChatwootContactUpdatedPayload extends ChatwootWebhookPayloadBase {
  event: 'contact_updated'
  id: number
  name: string
  email?: string | null
  phone_number?: string | null
  avatar?: string | null
  custom_attributes?: Record<string, unknown>
  identifier?: string | null
  additional_attributes?: Record<string, unknown>
}

/**
 * Union type for all webhook payloads
 */
export type ChatwootWebhookPayload =
  | ChatwootMessageCreatedPayload
  | ChatwootMessageUpdatedPayload
  | ChatwootConversationCreatedPayload
  | ChatwootConversationStatusChangedPayload
  | ChatwootConversationUpdatedPayload
  | ChatwootContactCreatedPayload
  | ChatwootContactUpdatedPayload

// ============================================
// Chatwoot API Types
// ============================================

/**
 * Chatwoot API message creation request
 */
export interface ChatwootCreateMessageRequest {
  content: string
  message_type?: 'outgoing' | 'incoming'
  private?: boolean
  content_type?: 'text' | 'input_email' | 'cards' | 'input_select' | 'form' | 'article'
  content_attributes?: Record<string, unknown>
  template_params?: {
    name: string
    category: string
    language: string
    processed_params?: Record<string, string>
  }
  attachments?: Array<{
    content: string // Base64 encoded
    encoding: 'base64'
    filename: string
  }>
}

/**
 * Chatwoot API message response
 */
export interface ChatwootMessageResponse {
  id: number
  content: string | null
  content_type: string
  content_attributes: Record<string, unknown>
  message_type: number
  created_at: number
  private: boolean
  source_id: string | null
  sender: ChatwootSender
  conversation_id: number
  account_id: number
  inbox_id: number
}

/**
 * Chatwoot API conversation response
 */
export interface ChatwootConversationResponse {
  id: number
  account_id: number
  inbox_id: number
  status: ChatwootConversationStatus
  agent_last_seen_at: string
  contact_last_seen_at: string
  timestamp: string
  can_reply: boolean
  channel: ChatwootChannelType
  contact: ChatwootContact
  inbox: ChatwootInbox
  messages: ChatwootMessage[]
  meta: {
    sender: ChatwootSender
    assignee: ChatwootSender | null
    team: { id: number; name: string } | null
    hmac_verified: boolean
  }
  additional_attributes: Record<string, unknown>
  custom_attributes: Record<string, unknown>
  labels: string[]
}

/**
 * Chatwoot API inbox response
 */
export interface ChatwootInboxResponse {
  id: number
  name: string
  channel_type: ChatwootChannelType
  channel_id: number
  greeting_enabled: boolean
  greeting_message: string | null
  working_hours_enabled: boolean
  enable_email_collect: boolean
  csat_survey_enabled: boolean
  enable_auto_assignment: boolean
  out_of_office_message: string | null
  phone_number?: string
  widget_color?: string
}

/**
 * Chatwoot API list inboxes response
 */
export interface ChatwootListInboxesResponse {
  payload: ChatwootInboxResponse[]
}

/**
 * Chatwoot API error response
 */
export interface ChatwootApiError {
  description?: string
  errors?: Array<{
    field: string
    message: string
    code: string
  }>
}

// ============================================
// Internal Types
// ============================================

/**
 * Mapped Chatwoot channel to internal channel
 */
export const CHATWOOT_CHANNEL_MAP: Record<ChatwootChannelType, string> = {
  'Channel::WebWidget': 'chat',
  'Channel::Api': 'api',
  'Channel::Email': 'email',
  'Channel::FacebookPage': 'facebook',
  'Channel::TwitterProfile': 'chat', // Map to generic chat
  'Channel::TelegramChannel': 'telegram',
  'Channel::Whatsapp': 'whatsapp',
  'Channel::Sms': 'sms',
  'Channel::Line': 'line',
  'Channel::InstagramDirect': 'instagram',
}

/**
 * Internal channel to Chatwoot channel mapping
 */
export const INTERNAL_TO_CHATWOOT_CHANNEL: Record<string, ChatwootChannelType> = {
  chat: 'Channel::WebWidget',
  api: 'Channel::Api',
  email: 'Channel::Email',
  facebook: 'Channel::FacebookPage',
  telegram: 'Channel::TelegramChannel',
  whatsapp: 'Channel::Whatsapp',
  sms: 'Channel::Sms',
  line: 'Channel::Line',
  instagram: 'Channel::InstagramDirect',
}

/**
 * Result of processing a webhook
 */
export interface WebhookProcessingResult {
  success: boolean
  eventType: ChatwootEventType
  conversationId?: string
  messageId?: string
  error?: string
}

/**
 * Chatwoot connection validation result
 */
export interface ConnectionValidationResult {
  valid: boolean
  accountName?: string
  inboxCount?: number
  error?: string
}
