/**
 * dashboard-card.tsx - Reusable Dashboard Widget Card Component
 *
 * Provides a consistent card layout for dashboard widgets. Handles common
 * patterns like headers with icons, loading states, empty states, and
 * scrollable content areas.
 *
 * This component is used across the dashboard to ensure visual consistency
 * between different widgets (tasks, deals, activity, etc.).
 *
 * Features:
 * - Header with icon, title, and optional action element
 * - Automatic loading state with spinner
 * - Customizable empty state with icon, message, and action
 * - Scrollable content area with configurable max height
 * - Built with forwardRef for DOM access
 *
 * @module DashboardCard
 */

import * as React from 'react'
import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'

/**
 * Props for the DashboardCard component
 *
 * Extends HTMLDivElement attributes for full DOM prop support.
 *
 * @property title - Card title displayed in the header (required)
 * @property icon - Lucide icon component to display next to the title (required)
 * @property headerAction - Optional action element in header (typically a "View all" link)
 * @property isLoading - When true, shows loading spinner instead of content
 * @property isEmpty - When true and not loading, shows empty state
 * @property emptyIcon - Icon for empty state (defaults to header icon)
 * @property emptyMessage - Text message for empty state (default: "No items")
 * @property emptyActionHref - Link URL for empty state action button
 * @property emptyActionLabel - Text for empty state action button
 * @property maxHeight - Maximum height of content area (default: "400px")
 * @property children - Content to render when not loading and not empty
 */
interface DashboardCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Card title displayed in the header */
  title: string
  /** Icon component to display next to the title */
  icon: React.ElementType
  /** Action element in header (typically a Link) */
  headerAction?: React.ReactNode
  /** Whether data is loading */
  isLoading?: boolean
  /** Whether the list is empty (no items to display) */
  isEmpty?: boolean
  /** Icon to show in empty state (defaults to the header icon) */
  emptyIcon?: React.ElementType
  /** Message to show in empty state */
  emptyMessage?: string
  /** Link href for empty state action button */
  emptyActionHref?: string
  /** Label for empty state action button */
  emptyActionLabel?: string
  /** Maximum height of the content area (default: 400px) */
  maxHeight?: string
}

/**
 * DashboardCard - Reusable card component for dashboard widgets
 *
 * Provides consistent styling for dashboard cards with header (icon + title + action),
 * loading state, empty state, and scrollable content area.
 *
 * Render states (in priority order):
 * 1. Loading: Shows centered spinner
 * 2. Empty: Shows icon, message, and optional action button
 * 3. Content: Renders children in scrollable container
 *
 * The card uses semantic structure:
 * - Header: Always visible, contains icon + title + action
 * - Content: Scrollable area with max-height constraint
 *
 * @example
 * // Basic usage with loading and empty states
 * <DashboardCard
 *   title="Upcoming Tasks"
 *   icon={CalendarCheck}
 *   headerAction={<Link to="/tasks">View all</Link>}
 *   isLoading={isLoading}
 *   isEmpty={tasks.length === 0}
 *   emptyMessage="No pending tasks"
 *   emptyActionHref="/tasks"
 *   emptyActionLabel="Create a task"
 * >
 *   {tasks.map((task) => (
 *     <TaskItem key={task.id} task={task} />
 *   ))}
 * </DashboardCard>
 */
const DashboardCard = React.forwardRef<HTMLDivElement, DashboardCardProps>(
  (
    {
      className,
      title,
      icon: Icon,
      headerAction,
      isLoading = false,
      isEmpty = false,
      emptyIcon,
      emptyMessage = 'No items',
      emptyActionHref,
      emptyActionLabel,
      maxHeight = '400px',
      children,
      ...props
    },
    ref
  ) => {
    // Use provided empty icon or fall back to the header icon
    const EmptyIcon = emptyIcon || Icon

    return (
      <div ref={ref} className={cn('rounded-lg border bg-card shadow-sm', className)} {...props}>
        {/* Header - Always visible section with title and optional action */}
        <div className="flex items-center justify-between border-b p-4">
          {/* Left side: Icon and title */}
          <div className="flex items-center gap-2">
            <Icon className="h-5 w-5 text-muted-foreground" />
            <h2 className="font-semibold">{title}</h2>
          </div>
          {/* Right side: Optional header action (e.g., "View all" link) */}
          {headerAction}
        </div>

        {/* Content - Scrollable area with conditional rendering */}
        {/* Uses inline style for maxHeight to allow dynamic configuration */}
        <div className="space-y-2 overflow-y-auto p-4" style={{ maxHeight }}>
          {/* State 1: Loading - centered spinner */}
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : isEmpty ? (
            /* State 2: Empty - icon, message, and optional action */
            <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
              <EmptyIcon className="mb-2 h-8 w-8" />
              <p className="text-sm">{emptyMessage}</p>
              {/* Only show action button if both href and label are provided */}
              {emptyActionHref && emptyActionLabel && (
                <Button variant="link" size="sm" asChild>
                  <Link to={emptyActionHref}>{emptyActionLabel}</Link>
                </Button>
              )}
            </div>
          ) : (
            /* State 3: Content - render children */
            children
          )}
        </div>
      </div>
    )
  }
)

// Display name for React DevTools
DashboardCard.displayName = 'DashboardCard'

export { DashboardCard }
export type { DashboardCardProps }
