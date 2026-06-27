import { PageContainer } from '@/components/layout'
import { SettingsBreadcrumb, type BreadcrumbItem } from './SettingsBreadcrumb'

export interface SettingsPageWrapperProps {
  /** Page title */
  title: string
  /** Optional page description */
  description?: string
  /** Breadcrumb items (after "Settings") */
  breadcrumbs: BreadcrumbItem[]
  /** Page content */
  children: React.ReactNode
  /** Optional max-width constraint (default: none - full width) */
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | 'none'
  /** Optional action buttons for the header */
  actions?: React.ReactNode
}

const maxWidthClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '3xl': 'max-w-3xl',
  '4xl': 'max-w-4xl',
  none: '',
}

/**
 * Wrapper component for settings sub-pages.
 *
 * Provides consistent layout with:
 * - Breadcrumb navigation
 * - Page title and description
 * - Optional action buttons
 * - Configurable max-width
 *
 * @example
 * <SettingsPageWrapper
 *   title="Profile"
 *   description="Manage your personal information"
 *   breadcrumbs={[{ label: 'Profile' }]}
 * >
 *   <ProfileForm />
 * </SettingsPageWrapper>
 */
export function SettingsPageWrapper({
  title,
  description,
  breadcrumbs,
  children,
  maxWidth = 'none',
  actions,
}: SettingsPageWrapperProps) {
  return (
    <PageContainer className="space-y-6">
      <SettingsBreadcrumb items={breadcrumbs} />

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="text-muted-foreground mt-1">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>

      <div className={maxWidthClasses[maxWidth]}>{children}</div>
    </PageContainer>
  )
}
