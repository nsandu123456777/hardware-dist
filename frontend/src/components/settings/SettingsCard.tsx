import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'

export interface SettingsCardProps {
  /** Route to navigate to */
  to: string
  /** Icon component from lucide-react */
  icon: LucideIcon
  /** Card title (displayed as link) */
  title: string
  /** Card description */
  description: string
  /** Optional badge text (e.g., "3 connected") */
  badge?: string
  /** Optional badge variant */
  badgeVariant?: 'default' | 'secondary' | 'outline'
  /** Whether the card is disabled (e.g., no permission) */
  disabled?: boolean
  /** Tooltip for disabled state */
  disabledReason?: string
}

/**
 * Settings landing page card component.
 *
 * Displays a clickable card with icon, title, and description.
 * Used on the main /settings page to navigate to sub-pages.
 *
 * @example
 * <SettingsCard
 *   to="/settings/profile"
 *   icon={User}
 *   title="Profile"
 *   description="Manage your personal information and password"
 * />
 */
export function SettingsCard({
  to,
  icon: Icon,
  title,
  description,
  badge,
  badgeVariant = 'secondary',
  disabled = false,
  disabledReason,
}: SettingsCardProps) {
  const content = (
    <div
      className={cn(
        'rounded-lg border p-5 transition-all',
        disabled
          ? 'opacity-60 cursor-not-allowed bg-muted/30'
          : 'hover:border-primary/50 hover:shadow-sm cursor-pointer'
      )}
      title={disabled ? disabledReason : undefined}
    >
      <div className="flex items-start gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Icon className="h-5 w-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {/* text-sm matches description size - remove text-sm to restore larger title */}
            <h3 className={cn('text-sm font-semibold', !disabled && 'text-primary')}>{title}</h3>
            {badge && (
              <Badge variant={badgeVariant} className="text-xs">
                {badge}
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{description}</p>
        </div>
      </div>
    </div>
  )

  if (disabled) {
    return content
  }

  return (
    <Link to={to} className="block">
      {content}
    </Link>
  )
}
