import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface SettingsCardSectionProps {
  title: string
  description?: string
  children: React.ReactNode
  action?: React.ReactNode
  contentClassName?: string
}

/**
 * Reusable settings card section using shadcn Card.
 *
 * Use for settings sections that need Card styling (Notifications, Preferences, Security, etc.)
 */
export function SettingsCardSection({
  title,
  description,
  children,
  action,
  contentClassName,
}: SettingsCardSectionProps) {
  return (
    <Card>
      <CardHeader>
        {action ? (
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{title}</CardTitle>
              {description && <CardDescription className="text-xs">{description}</CardDescription>}
            </div>
            {action}
          </div>
        ) : (
          <>
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription className="text-xs">{description}</CardDescription>}
          </>
        )}
      </CardHeader>
      <CardContent className={contentClassName}>{children}</CardContent>
    </Card>
  )
}
