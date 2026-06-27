import * as React from 'react'
import { cn } from '@/utils/cn'

interface PageTitleProps extends React.HTMLAttributes<HTMLDivElement> {
  /** The page title text */
  title: string
  /** Optional description text below the title */
  description?: string
  /** Optional actions (buttons, etc.) to display on the right */
  actions?: React.ReactNode
}

/**
 * PageTitle - Centralized page header component
 *
 * Provides consistent styling for page titles across the application.
 * Uses text-base font-semibold for uniform typography (no large headings).
 * This follows the Great SaaS UI pattern where hierarchy is achieved
 * through weight and color, not size.
 *
 * @example
 * // Basic usage
 * <PageTitle title="Contacts" description="Manage your contacts" />
 *
 * @example
 * // With actions
 * <PageTitle
 *   title="Contacts"
 *   description="Manage your contacts"
 *   actions={
 *     <Button>
 *       <Plus className="mr-2 h-4 w-4" />
 *       Add Contact
 *     </Button>
 *   }
 * />
 */
const PageTitle = React.forwardRef<HTMLDivElement, PageTitleProps>(
  ({ className, title, description, actions, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between', className)}
      {...props}
    >
      <div className="min-w-0">
        <h1 className="text-sm font-semibold text-foreground">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
)
PageTitle.displayName = 'PageTitle'

export { PageTitle }
