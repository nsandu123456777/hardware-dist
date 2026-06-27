import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

export interface BreadcrumbItem {
  /** Display label */
  label: string
  /** Route href (optional - last item has no href) */
  href?: string
}

export interface SettingsBreadcrumbProps {
  /** Breadcrumb items after "Settings" */
  items: BreadcrumbItem[]
}

/**
 * Breadcrumb navigation for settings sub-pages.
 *
 * Always starts with "Settings" link, then shows provided items.
 * Last item is displayed as current page (no link).
 *
 * @example
 * // Settings > Profile
 * <SettingsBreadcrumb items={[{ label: 'Profile' }]} />
 *
 * @example
 * // Settings > Integrations > Email
 * <SettingsBreadcrumb items={[
 *   { label: 'Integrations', href: '/settings/integrations' },
 *   { label: 'Email' }
 * ]} />
 */
export function SettingsBreadcrumb({ items }: SettingsBreadcrumbProps) {
  return (
    <nav className="flex items-center gap-1.5 text-sm mb-6">
      <Link to="/settings" className="text-muted-foreground hover:text-foreground transition-colors">
        Settings
      </Link>
      {items.map((item, index) => (
        <span key={index} className="flex items-center gap-1.5">
          <ChevronRight className="h-4 w-4 text-muted-foreground/60" />
          {item.href ? (
            <Link to={item.href} className="text-muted-foreground hover:text-foreground transition-colors">
              {item.label}
            </Link>
          ) : (
            <span className="text-foreground font-medium">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  )
}
