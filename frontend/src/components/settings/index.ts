// Settings components
export { ProfileSettings } from './ProfileSettings'
export { UserPreferences } from './UserPreferences'
export { NotificationSettings } from './NotificationSettings'
export { TenantSettings } from './TenantSettings'
export { TeamSettings } from './TeamSettings'
export { ImapConnectionForm } from './ImapConnectionForm'
export { ChatwootConnectionForm } from './ChatwootConnectionForm'
export { ConnectSmsDialog } from './ConnectSmsDialog'
export { ConnectWhatsappDialog } from './ConnectWhatsappDialog'
export { ConnectWebChatDialog } from './ConnectWebChatDialog'
export { ConnectTelegramDialog } from './ConnectTelegramDialog'
export { ConnectFacebookDialog } from './ConnectFacebookDialog'
export { ConnectInstagramDialog } from './ConnectInstagramDialog'
export { CustomFieldsSettings } from './CustomFieldsSettings'
export { TradeInSettings } from './TradeInSettings'
export { CalendarZoomIntegrations } from './CalendarZoomIntegrations'

// New architecture components (Phase 19)
export { SettingsCard, type SettingsCardProps } from './SettingsCard'
export { SettingsBreadcrumb, type SettingsBreadcrumbProps, type BreadcrumbItem } from './SettingsBreadcrumb'
export { SettingsPageWrapper, type SettingsPageWrapperProps } from './SettingsPageWrapper'

// Shared layout components
export { SettingsSection } from './SettingsSection'
export { SettingsCardSection } from './SettingsCardSection'
export { SettingsTwoColumnLayout } from './SettingsTwoColumnLayout'

// Types and configuration
export {
  settingsSections,
  integrations,
  plans,
  notificationSettings,
  type SettingsSectionId,
  type Integration,
  type Plan,
  type NotificationSetting,
} from './types'
