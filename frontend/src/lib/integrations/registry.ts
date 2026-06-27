import type { ComponentType } from 'react'
import {
  SiGmail,
  SiGooglecalendar,
  SiZoom,
  SiTwilio,
  SiWhatsapp,
  SiTelegram,
  SiFacebook,
  SiInstagram,
} from 'react-icons/si'
import { Server, MessageCircle, Mail } from 'lucide-react'
import { PayfastLogo } from '@/components/icons/PayfastLogo'

export type IntegrationCategory = 'email' | 'calendar' | 'messaging' | 'social' | 'payments'
export type IntegrationAuthType = 'oauth-popup' | 'oauth-redirect' | 'form'

export interface IntegrationDefinition {
  id: string
  name: string
  description: string
  category: IntegrationCategory
  authType: IntegrationAuthType
  logo: ComponentType<{ className?: string }>
  logoColor?: string
  supportsMultiple: boolean
  supportsShared: boolean
  docsUrl?: string
  websiteUrl?: string
}

export const INTEGRATION_REGISTRY: IntegrationDefinition[] = [
  // Email
  {
    id: 'gmail',
    name: 'Gmail',
    description: 'Connect your Gmail account to send and receive emails',
    category: 'email',
    authType: 'oauth-popup',
    logo: SiGmail,
    logoColor: '#EA4335',
    supportsMultiple: true,
    supportsShared: true,
    docsUrl: 'https://support.google.com/mail',
    websiteUrl: 'https://mail.google.com',
  },
  {
    id: 'outlook',
    name: 'Outlook',
    description: 'Connect your Outlook or Microsoft 365 email account',
    category: 'email',
    authType: 'oauth-popup',
    logo: Mail,
    logoColor: '#0078D4',
    supportsMultiple: true,
    supportsShared: true,
    docsUrl: 'https://support.microsoft.com/outlook',
    websiteUrl: 'https://outlook.live.com',
  },
  {
    id: 'imap',
    name: 'IMAP/SMTP',
    description: 'Connect any email provider using IMAP and SMTP settings',
    category: 'email',
    authType: 'form',
    logo: Server,
    supportsMultiple: true,
    supportsShared: true,
  },
  // Calendar
  {
    id: 'google-calendar',
    name: 'Google Calendar',
    description: 'Sync your calendar to check availability and create events',
    category: 'calendar',
    authType: 'oauth-redirect',
    logo: SiGooglecalendar,
    logoColor: '#4285F4',
    supportsMultiple: false,
    supportsShared: false,
    docsUrl: 'https://support.google.com/calendar',
    websiteUrl: 'https://calendar.google.com',
  },
  {
    id: 'zoom',
    name: 'Zoom',
    description: 'Create Zoom meetings automatically for your bookings',
    category: 'calendar',
    authType: 'oauth-redirect',
    logo: SiZoom,
    logoColor: '#2D8CFF',
    supportsMultiple: false,
    supportsShared: false,
    docsUrl: 'https://support.zoom.us',
    websiteUrl: 'https://zoom.us',
  },
  // Messaging
  {
    id: 'sms',
    name: 'SMS',
    description: 'Send and receive SMS messages via Twilio',
    category: 'messaging',
    authType: 'form',
    logo: SiTwilio,
    logoColor: '#F22F46',
    supportsMultiple: true,
    supportsShared: true,
    docsUrl: 'https://www.twilio.com/docs/sms',
    websiteUrl: 'https://www.twilio.com',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    description: 'Connect WhatsApp Business via Twilio',
    category: 'messaging',
    authType: 'form',
    logo: SiWhatsapp,
    logoColor: '#25D366',
    supportsMultiple: true,
    supportsShared: true,
    docsUrl: 'https://www.twilio.com/docs/whatsapp',
    websiteUrl: 'https://business.whatsapp.com',
  },
  {
    id: 'telegram',
    name: 'Telegram',
    description: 'Connect a Telegram bot to receive messages',
    category: 'messaging',
    authType: 'form',
    logo: SiTelegram,
    logoColor: '#26A5E4',
    supportsMultiple: true,
    supportsShared: true,
    docsUrl: 'https://core.telegram.org/bots',
    websiteUrl: 'https://telegram.org',
  },
  {
    id: 'webchat',
    name: 'Web Chat',
    description: 'Add a chat widget to your website',
    category: 'messaging',
    authType: 'form',
    logo: MessageCircle,
    supportsMultiple: true,
    supportsShared: true,
  },
  // Social
  {
    id: 'facebook',
    name: 'Facebook',
    description: 'Connect Facebook Messenger for your page',
    category: 'social',
    authType: 'form',
    logo: SiFacebook,
    logoColor: '#1877F2',
    supportsMultiple: true,
    supportsShared: true,
    docsUrl: 'https://developers.facebook.com/docs/messenger-platform',
    websiteUrl: 'https://www.facebook.com/business',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    description: 'Connect Instagram Direct Messages',
    category: 'social',
    authType: 'form',
    logo: SiInstagram,
    logoColor: '#E4405F',
    supportsMultiple: true,
    supportsShared: true,
    docsUrl: 'https://developers.facebook.com/docs/instagram-api',
    websiteUrl: 'https://business.instagram.com',
  },
  // Payments
  {
    id: 'payfast',
    name: 'PayFast',
    description: 'Accept card, EFT, SnapScan, and more',
    category: 'payments',
    authType: 'form',
    logo: PayfastLogo,
    logoColor: '#00457C',
    supportsMultiple: false,
    supportsShared: false,
    docsUrl: 'https://developers.payfast.co.za',
    websiteUrl: 'https://www.payfast.co.za',
  },
]

export const INTEGRATION_CATEGORIES = [
  { id: 'email', label: 'Email' },
  { id: 'calendar', label: 'Calendar & Video' },
  { id: 'messaging', label: 'Messaging' },
  { id: 'social', label: 'Social' },
  { id: 'payments', label: 'Payments' },
] as const

export function getIntegration(id: string): IntegrationDefinition | undefined {
  return INTEGRATION_REGISTRY.find((i) => i.id === id)
}

export function getIntegrationsByCategory(category: IntegrationCategory): IntegrationDefinition[] {
  return INTEGRATION_REGISTRY.filter((i) => i.category === category)
}
