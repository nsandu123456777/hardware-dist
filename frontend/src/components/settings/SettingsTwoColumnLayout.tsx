import { cn } from '@/utils/cn'

interface SettingsTwoColumnLayoutProps {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}

/**
 * Two-column settings layout (Supabase-style).
 *
 * Left column: Title + description (fixed 280px)
 * Right column: Content (flexible)
 *
 * Use for billing pages and settings with detailed explanations.
 */
export function SettingsTwoColumnLayout({ title, description, children, className }: SettingsTwoColumnLayoutProps) {
  return (
    <div className={cn('grid gap-8 md:grid-cols-[280px_1fr] py-8', className)}>
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      <div>{children}</div>
    </div>
  )
}
