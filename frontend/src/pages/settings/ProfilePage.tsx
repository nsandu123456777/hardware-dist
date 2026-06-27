import { SettingsPageWrapper } from '@/components/settings'
import { ProfileSettings, UserPreferences } from '@/components/settings'

/**
 * Profile settings page.
 *
 * Wraps the existing ProfileSettings component with breadcrumb navigation.
 * All functionality preserved from the original Settings page.
 *
 * Functionality (from FUNCTIONALITY-AUDIT.md):
 * - Profile name editing (firstName, lastName)
 * - Email display (read-only)
 * - Password change with validation
 * - Avatar upload with crop
 * - Avatar delete
 * - User preferences (timezone, language, theme, accessibility)
 */
export default function ProfilePage() {
  return (
    <SettingsPageWrapper
      title="Profile"
      description="Manage your personal information and password"
      breadcrumbs={[{ label: 'Profile' }]}
      maxWidth="2xl"
    >
      <div className="space-y-8">
        <ProfileSettings />
        <UserPreferences />
      </div>
    </SettingsPageWrapper>
  )
}
