import { cn } from '@/utils/cn'

interface SettingsSectionProps {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
  borderStyle?: 'solid' | 'dashed'
  footer?: React.ReactNode
}

/**
 * Reusable settings section card with consistent styling.
 *
 * Use for form sections in settings pages (Profile, Organization, Appearance, etc.)
 */
export function SettingsSection({
  title,
  description,
  children,
  className,
  borderStyle = 'solid',
  footer,
}: SettingsSectionProps) {
  return (
    <div className={cn('rounded-lg border p-4', borderStyle === 'dashed' && 'border-dashed', className)}>
      <h2 className="text-sm font-semibold">{title}</h2>
      {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      <div className="mt-4">{children}</div>
      {footer && <div className="mt-4 flex justify-end gap-2">{footer}</div>}
    </div>
  )
}
