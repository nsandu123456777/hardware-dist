// Settings sections configuration
export const settingsSections = [
  { id: 'profile', name: 'Profile', icon: 'User' },
  { id: 'notifications', name: 'Notifications', icon: 'Bell' },
  { id: 'appearance', name: 'Appearance', icon: 'Palette' },
  { id: 'team', name: 'Team', icon: 'Users' },
  { id: 'integrations', name: 'Integrations', icon: 'Plug' },
  { id: 'billing', name: 'Billing', icon: 'CreditCard' },
  { id: 'customization', name: 'Customization', icon: 'Database' },
  { id: 'api', name: 'API Keys', icon: 'Key' },
  { id: 'security', name: 'Security', icon: 'Shield' },
  { id: 'organization', name: 'Organization', icon: 'Building2' },
] as const

export type SettingsSectionId = (typeof settingsSections)[number]['id']

// Integrations configuration
// Note: Email integrations (Gmail, Outlook, IMAP) are handled dynamically
// via the EmailIntegrations component and useEmailConnections hook.
// These are other third-party integrations.
export interface Integration {
  id: string
  name: string
  description: string
  icon: string
  connected: boolean
  category: 'communication' | 'scheduling' | 'automation'
}

export const integrations: Integration[] = [
  {
    id: 'slack',
    name: 'Slack',
    description: 'Get CRM notifications in Slack channels',
    icon: 'Slack',
    connected: false,
    category: 'communication',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp Business',
    description: 'Send and receive WhatsApp messages',
    icon: 'Smartphone',
    connected: false,
    category: 'communication',
  },
  {
    id: 'calendly',
    name: 'Calendly',
    description: 'Schedule meetings with contacts automatically',
    icon: 'Calendar',
    connected: false,
    category: 'scheduling',
  },
  {
    id: 'zapier',
    name: 'Zapier',
    description: 'Connect with 5000+ apps via Zapier',
    icon: 'Globe',
    connected: false,
    category: 'automation',
  },
]

// Billing plans configuration
export interface Plan {
  name: string
  price: string
  period: string
  features: string[]
  current: boolean
}

export const plans: Plan[] = [
  {
    name: 'Starter',
    price: 'R499',
    period: '/month',
    features: ['Up to 1,000 contacts', '2 users', 'Email sync', 'Basic reports'],
    current: false,
  },
  {
    name: 'Professional',
    price: 'R999',
    period: '/month',
    features: [
      'Up to 10,000 contacts',
      '10 users',
      'Full integrations',
      'Advanced reports',
      'AI Agents (3)',
      'Automations',
    ],
    current: true,
  },
  {
    name: 'Enterprise',
    price: 'R2,499',
    period: '/month',
    features: [
      'Unlimited contacts',
      'Unlimited users',
      'Custom integrations',
      'White-label',
      'AI Agents (Unlimited)',
      'Priority support',
      'API access',
    ],
    current: false,
  },
]

// Notification settings configuration
export interface NotificationSetting {
  title: string
  description: string
}

export const notificationSettings: NotificationSetting[] = [
  {
    title: 'Email Notifications',
    description: 'Receive email updates about your activity',
  },
  {
    title: 'Deal Updates',
    description: 'Get notified when deals are updated',
  },
  {
    title: 'Task Reminders',
    description: 'Receive reminders for upcoming tasks',
  },
  {
    title: 'Team Activity',
    description: 'Get notified about team member actions',
  },
  {
    title: 'AI Agent Alerts',
    description: 'Get notified when AI agents complete actions',
  },
  {
    title: 'Weekly Summary',
    description: 'Receive a weekly summary of your CRM activity',
  },
]
