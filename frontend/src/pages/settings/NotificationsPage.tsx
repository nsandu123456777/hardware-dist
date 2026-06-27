import { SettingsPageWrapper } from '@/components/settings'
import { NotificationSettings } from '@/components/settings'

/**
 * Notifications settings page.
 *
 * Wraps the existing NotificationSettings component with breadcrumb navigation.
 *
 * Note: Currently static toggles only (no backend persistence yet).
 * Functionality preserved from original Settings page.
 */
export default function NotificationsPage() {
  return (
    <SettingsPageWrapper
      title="Notifications"
      description="Configure email alerts and activity notifications"
      breadcrumbs={[{ label: 'Notifications' }]}
      maxWidth="2xl"
    >
      <NotificationSettings />
    </SettingsPageWrapper>
  )
}
