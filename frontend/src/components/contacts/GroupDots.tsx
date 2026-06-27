/**
 * GroupDots.tsx - Visual Indicator for Contact Group Memberships
 *
 * This component displays a compact visualization of which groups
 * a contact belongs to using colored dots. It's designed for use in
 * tables and lists where space is limited.
 *
 * Features:
 * - Shows colored dots matching each group's assigned color
 * - Limits visible dots with configurable maximum
 * - Shows "+N" indicator for additional groups
 * - Tooltips reveal group names on hover
 * - Each dot links to the group's detail page
 *
 * This component is useful in:
 * - Contacts table (showing group memberships)
 * - Contact detail view (compact group list)
 * - Any list where groups need to be shown in minimal space
 *
 * @module GroupDots
 */

import { Link } from 'react-router-dom'
import { cn } from '@/utils/cn'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { ContactGroupRef } from '@/types/api'

/**
 * Props for the GroupDots component
 *
 * @property groups - Array of group references (id, name, color)
 * @property maxVisible - Maximum number of dots to show (default: 3)
 * @property className - Optional additional CSS classes
 */
interface GroupDotsProps {
  groups: ContactGroupRef[]
  maxVisible?: number
  className?: string
}

/**
 * GroupDots - Displays contact group memberships as colored dots
 *
 * This component provides a space-efficient way to show group memberships.
 * Each dot is colored to match the group's color for quick visual identification.
 *
 * Interaction patterns:
 * - Hover over a dot to see the group name in a tooltip
 * - Click a dot to navigate to that group's detail page
 * - Hover over "+N" to see the names of additional groups
 *
 * @example
 * // Show up to 3 groups with dots
 * <GroupDots groups={contact.groups} />
 *
 * @example
 * // Show more dots before truncating
 * <GroupDots groups={contact.groups} maxVisible={5} />
 */
export function GroupDots({ groups, maxVisible = 3, className }: GroupDotsProps) {
  // Empty state - show dash when contact has no groups
  if (!groups || groups.length === 0) {
    return <span className="text-sm text-muted-foreground">—</span>
  }

  // Split groups into visible and overflow
  const visibleGroups = groups.slice(0, maxVisible)
  const remainingCount = groups.length - maxVisible
  const hasMore = remainingCount > 0

  return (
    // TooltipProvider wraps all tooltips for consistent behavior
    <TooltipProvider>
      <div className={cn('flex items-center gap-1.5', className)}>
        {/* Visible group dots */}
        {visibleGroups.map((group) => (
          <Tooltip key={group.id}>
            <TooltipTrigger asChild>
              {/* Each dot is a link to the group detail page */}
              {/* stopPropagation prevents row click events in tables */}
              <Link
                to={`/contacts/groups/${group.id}`}
                onClick={(e) => e.stopPropagation()}
                className="shrink-0"
                aria-label={`Group: ${group.name}`}
              >
                {/* The colored dot - scales up on hover for better interaction feedback */}
                <div
                  className="h-2.5 w-2.5 rounded-full transition-transform hover:scale-125"
                  style={{ backgroundColor: group.color }}
                />
              </Link>
            </TooltipTrigger>
            {/* Tooltip shows group name */}
            <TooltipContent side="top" className="text-xs">
              {group.name}
            </TooltipContent>
          </Tooltip>
        ))}

        {/* Overflow indicator - shows when more groups exist than maxVisible */}
        {hasMore && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="text-xs text-muted-foreground cursor-default">+{remainingCount}</span>
            </TooltipTrigger>
            {/* Tooltip lists all remaining groups with their colors */}
            <TooltipContent side="top" className="text-xs">
              <div className="space-y-1">
                {groups.slice(maxVisible).map((group) => (
                  <div key={group.id} className="flex items-center gap-1.5">
                    <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: group.color }} />
                    <span>{group.name}</span>
                  </div>
                ))}
              </div>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  )
}
