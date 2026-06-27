export type IntegrationCategory = 'email' | 'calendar' | 'messaging' | 'social'

export type IntegrationStatus = 'connected' | 'disconnected' | 'error' | 'pending'

export interface IntegrationDefinition {
  id: string
  name: string
  description: string
  category: IntegrationCategory
  icon: string // Icon name or URL
  badge?: 'official' | 'beta' | 'personal'
  // Connection status will be determined at runtime from hooks
}

export interface IntegrationCategoryInfo {
  id: IntegrationCategory
  label: string
  description: string
}

export const INTEGRATION_CATEGORIES: IntegrationCategoryInfo[] = [
  { id: 'email', label: 'Email', description: 'Email service connections' },
  { id: 'calendar', label: 'Calendar & Video', description: 'Calendar and video conferencing' },
  { id: 'messaging', label: 'Messaging', description: 'SMS, WhatsApp, and chat' },
  { id: 'social', label: 'Social', description: 'Social media integrations' },
]

// Static integration catalog
export const INTEGRATIONS: IntegrationDefinition[] = [
  // Email
  {
    id: 'gmail',
    name: 'Gmail',
    description: 'Connect your Gmail account to send and receive emails',
    category: 'email',
    icon: 'Mail',
    badge: 'official',
  },
  {
    id: 'outlook',
    name: 'Outlook',
    description: 'Connect your Outlook account to send and receive emails',
    category: 'email',
    icon: 'Mail',
    badge: 'official',
  },
  {
    id: 'imap',
    name: 'IMAP/SMTP',
    description: 'Connect any email provider using IMAP and SMTP',
    category: 'email',
    icon: 'Mail',
  },

  // Calendar & Video
  {
    id: 'google-calendar',
    name: 'Google Calendar',
    description: 'Sync your calendar for scheduling and conflict detection',
    category: 'calendar',
    icon: 'Calendar',
    badge: 'official',
  },
  {
    id: 'zoom',
    name: 'Zoom',
    description: 'Automatically create Zoom meeting links for bookings',
    category: 'calendar',
    icon: 'Video',
    badge: 'official',
  },

  // Messaging
  {
    id: 'sms',
    name: 'SMS',
    description: 'Send and receive SMS messages via Twilio',
    category: 'messaging',
    icon: 'MessageSquare',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    description: 'Connect WhatsApp Business via Twilio',
    category: 'messaging',
    icon: 'MessageCircle',
  },
  {
    id: 'telegram',
    name: 'Telegram',
    description: 'Connect a Telegram bot for messaging',
    category: 'messaging',
    icon: 'Send',
  },
  {
    id: 'webchat',
    name: 'Web Chat',
    description: 'Add a chat widget to your website',
    category: 'messaging',
    icon: 'MessageSquare',
  },

  // Social
  {
    id: 'facebook',
    name: 'Facebook Messenger',
    description: 'Connect your Facebook page for Messenger',
    category: 'social',
    icon: 'Facebook',
  },
  {
    id: 'instagram',
    name: 'Instagram DM',
    description: 'Connect Instagram for direct messages',
    category: 'social',
    icon: 'Instagram',
  },
]
