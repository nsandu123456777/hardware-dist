import { SettingsPageWrapper } from '@/components/settings'
import { CustomFieldsSettings } from '@/components/settings'

/**
 * Custom Fields settings page.
 *
 * Wraps the existing CustomFieldsSettings component with breadcrumb navigation.
 *
 * Functionality (from FUNCTIONALITY-AUDIT.md):
 * - Entity type tabs (Contact/Deal/Company)
 * - List custom fields with metadata
 * - Add new field button
 * - Edit field (opens dialog)
 * - Delete field (confirmation)
 * - Field type display
 * - Options count for select fields
 * - Required badge
 * - Inactive badge
 * - Field key display
 * - Empty state with CTA
 */
export default function CustomFieldsPage() {
  return (
    <SettingsPageWrapper
      title="Custom Fields"
      description="Add custom fields to contacts, deals, and companies"
      breadcrumbs={[{ label: 'Custom Fields' }]}
    >
      <CustomFieldsSettings />
    </SettingsPageWrapper>
  )
}
