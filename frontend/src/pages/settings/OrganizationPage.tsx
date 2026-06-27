import { SettingsPageWrapper } from '@/components/settings'
import { TenantSettings } from '@/components/settings'

/**
 * Organization settings page.
 *
 * Wraps the existing TenantSettings component with breadcrumb navigation.
 *
 * Functionality (from FUNCTIONALITY-AUDIT.md):
 * - Organization name (required)
 * - Legal company name
 * - Website URL
 * - Industry dropdown (11 options)
 * - Company size dropdown (6 ranges)
 * - Physical address (CAN-SPAM compliance)
 * - Privacy policy URL
 * - Change detection
 * - Form validation
 */
export default function OrganizationPage() {
  return (
    <SettingsPageWrapper
      title="Organization"
      description="Manage your workspace and company details"
      breadcrumbs={[{ label: 'Organization' }]}
      maxWidth="2xl"
    >
      <TenantSettings />
    </SettingsPageWrapper>
  )
}
