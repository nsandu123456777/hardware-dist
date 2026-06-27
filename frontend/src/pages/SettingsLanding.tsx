import type { LucideIcon } from 'lucide-react'
import {
  User,
  Bell,
  Palette,
  Building2,
  Users,
  CreditCard,
  Plug,
  Key,
  Database,
  HardDrive,
  Car,
  Wand2,
} from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { SettingsCard } from '@/components/settings'
import { useTenantLabels } from '@/hooks/useTenantLabels'

interface SettingsGroup {
  title: string
  description?: string
  cards: {
    to: string
    icon: LucideIcon
    title: string
    description: string
    badge?: string
    ownerOnly?: boolean
  }[]
}

const settingsGroups: SettingsGroup[] = [
  {
    title: 'Personal Settings',
    description: 'Manage your personal preferences and account',
    cards: [
      {
        to: '/settings/profile',
        icon: User,
        title: 'Profile',
        description: 'Manage your personal information, avatar, and password',
      },
      {
        to: '/settings/notifications',
        icon: Bell,
        title: 'Notifications',
        description: 'Configure email alerts and activity notifications',
      },
      {
        to: '/settings/alerts',
        icon: Bell,
        title: 'Alert rules',
        description: 'Configure expiry, overdue and conflict alerts',
      },
      {
        to: '/settings/appearance',
        icon: Palette,
        title: 'Appearance',
        description: 'Customize theme, colors, and display preferences',
      },
    ],
  },
  {
    title: 'Account Settings',
    description: 'Manage your workspace and team',
    cards: [
      {
        to: '/settings/organization',
        icon: Building2,
        title: 'Organization',
        description: 'Workspace name, company details, and compliance settings',
      },
      {
        to: '/settings/team',
        icon: Users,
        title: 'Team & Security',
        description: 'Manage team members, roles, and security settings',
      },
      {
        to: '/settings/billing',
        icon: CreditCard,
        title: 'Billing & Plans',
        description: 'Subscription plans, payment methods, and invoices',
        ownerOnly: true,
      },
      {
        to: '/settings/automotive',
        icon: Car,
        title: 'Automotive',
        description: 'Trade-in workflow, approval thresholds, and compliance settings',
      },
    ],
  },
  {
    title: 'Integrations & Automation',
    description: 'Connect external tools and customize your CRM',
    cards: [
      {
        to: '/settings/integrations',
        icon: Plug,
        title: 'Integrations',
        description: 'Connect email, calendar, messaging, and other services',
      },
      {
        to: '/settings/api',
        icon: Key,
        title: 'API & Webhooks',
        description: 'API keys, webhook endpoints, and developer documentation',
      },
      {
        to: '/settings/custom-fields',
        icon: Database,
        title: 'Custom Fields',
        description: 'Add custom fields to contacts, deals, and companies',
      },
      {
        to: '/settings/data',
        icon: HardDrive,
        title: 'Data Management',
        description: 'Export, import, and manage your CRM data and GDPR compliance',
      },
    ],
  },
]

export default function SettingsLanding() {
  // Check if user is owner (for showing owner-only badges)
  // This is a simplified check - actual owner check should use tenantUser.isOwner
  const isOwner = true // TODO: Get from actual tenant membership

  // R.10: Demo Tools section renders only for the NSA demo tenant. Other
  // tenants don't see the link; the backend also 403s any attempt to reach
  // /demo-tools/* from a non-NSA tenant.
  const { isManpowerTenant } = useTenantLabels()
  const groupsToShow: SettingsGroup[] = isManpowerTenant
    ? [
        ...settingsGroups,
        {
          title: 'Demo & Presentation',
          description: 'NSA-only utilities for live demos and onboarding sessions',
          cards: [
            {
              to: '/settings/demo-tools',
              icon: Wand2,
              title: 'Demo Tools',
              description: 'Inject candidates, reset state, and restore the full demo baseline mid-presentation',
              badge: 'NSA only',
            },
          ],
        },
      ]
    : settingsGroups

  return (
    <PageContainer className="space-y-8">
      <PageTitle title="Settings" description="Manage your account, workspace, and integrations" />

      {groupsToShow.map((group) => (
        <section key={group.title}>
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">{group.title}</h2>
            {group.description && <p className="text-sm text-muted-foreground mt-0.5">{group.description}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {group.cards.map((card) => (
              <SettingsCard
                key={card.to}
                to={card.to}
                icon={card.icon}
                title={card.title}
                description={card.description}
                badge={card.badge}
                disabled={card.ownerOnly && !isOwner}
                disabledReason={card.ownerOnly && !isOwner ? 'Owner only' : undefined}
              />
            ))}
          </div>
        </section>
      ))}
    </PageContainer>
  )
}
