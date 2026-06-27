/**
 * CollapsibleProfileSection.tsx - Reusable Collapsible Section Components
 *
 * This module provides building blocks for the contact profile panel.
 * It exports two components:
 *
 * 1. CollapsibleProfileSection - A section that can be expanded/collapsed
 *    with optional add/edit action buttons in the header
 *
 * 2. ProfileField - A label-value display row with optional icon and link
 *
 * These components are designed to be composable and consistent,
 * allowing the profile panel to have a uniform look and feel while
 * supporting different types of content in each section.
 *
 * Uses Radix UI Collapsible primitive for accessible expand/collapse behavior.
 *
 * @module CollapsibleProfileSection
 */

import * as React from 'react'
import { ChevronDown, Plus, Pencil } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'

/**
 * Props for the CollapsibleProfileSection component
 *
 * @property title - Section heading text
 * @property icon - Optional icon to show next to the title
 * @property defaultOpen - Initial expanded state (default: true)
 * @property onAdd - Callback for add action button (if provided, shows + button)
 * @property onEdit - Callback for edit action button (if provided, shows pencil button)
 * @property addLabel - Tooltip/title for add button (default: "Add")
 * @property editLabel - Tooltip/title for edit button (default: "Edit")
 * @property children - Section content (shown when expanded)
 * @property className - Additional classes for the wrapper
 * @property headerClassName - Additional classes for the header row
 * @property contentClassName - Additional classes for the content area
 */
interface CollapsibleProfileSectionProps {
  title: string
  icon?: React.ElementType
  defaultOpen?: boolean
  onAdd?: () => void
  onEdit?: () => void
  addLabel?: string
  editLabel?: string
  children: React.ReactNode
  className?: string
  headerClassName?: string
  contentClassName?: string
}

/**
 * CollapsibleProfileSection - Expandable/collapsible content section
 *
 * A reusable section component for the contact profile panel.
 * Features:
 * - Animated expand/collapse with chevron rotation
 * - Optional section icon next to title
 * - Optional add and/or edit action buttons
 * - Consistent styling across all profile sections
 *
 * The section header is always visible and acts as the toggle trigger.
 * Action buttons (edit/add) are positioned on the right side of the header.
 *
 * @example
 * <CollapsibleProfileSection
 *   title="Contact Details"
 *   icon={Mail}
 *   onEdit={() => openEditDialog()}
 *   defaultOpen={true}
 * >
 *   <ProfileField label="Email" value={email} icon={Mail} />
 * </CollapsibleProfileSection>
 */
export function CollapsibleProfileSection({
  title,
  icon: Icon,
  defaultOpen = true,
  onAdd,
  onEdit,
  addLabel = 'Add',
  editLabel = 'Edit',
  children,
  className,
  headerClassName,
  contentClassName,
}: CollapsibleProfileSectionProps) {
  // Track open/closed state locally (controlled by Radix Collapsible)
  const [isOpen, setIsOpen] = React.useState(defaultOpen)

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className={className}>
      {/* Section Header - Always visible */}
      <div className={cn('flex items-center justify-between py-2', headerClassName)}>
        {/* Toggle Trigger - Clicking expands/collapses the section */}
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-2 text-sm font-medium hover:text-foreground transition-colors"
          >
            {/* Chevron rotates 90° when collapsed */}
            <ChevronDown
              className={cn('h-4 w-4 text-muted-foreground transition-transform duration-200', !isOpen && '-rotate-90')}
            />
            {/* Optional section icon */}
            {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
            <span>{title}</span>
          </button>
        </CollapsibleTrigger>

        {/* Action Buttons - Edit and/or Add */}
        <div className="flex items-center gap-1">
          {/* Edit button - only shown if onEdit callback provided */}
          {onEdit && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={(e) => {
                e.stopPropagation() // Prevent toggle when clicking button
                onEdit()
              }}
              title={editLabel}
            >
              <Pencil className="h-3 w-3 text-muted-foreground" />
            </Button>
          )}
          {/* Add button - only shown if onAdd callback provided */}
          {onAdd && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={(e) => {
                e.stopPropagation() // Prevent toggle when clicking button
                onAdd()
              }}
              title={addLabel}
            >
              <Plus className="h-3 w-3 text-muted-foreground" />
            </Button>
          )}
        </div>
      </div>

      {/* Collapsible Content - Hidden when collapsed */}
      <CollapsibleContent className={cn('pb-3', contentClassName)}>{children}</CollapsibleContent>
    </Collapsible>
  )
}

/**
 * Props for the ProfileField component
 *
 * @property label - Field label (e.g., "Email", "Phone")
 * @property value - Field value (can be string or React node for custom rendering)
 * @property icon - Optional icon to display on the left
 * @property href - Optional link URL (makes the field clickable)
 * @property className - Additional CSS classes
 */
interface ProfileFieldProps {
  label: string
  value: React.ReactNode
  icon?: React.ElementType
  href?: string
  className?: string
}

/**
 * ProfileField - Display a labeled value with optional icon and link
 *
 * A simple, consistent way to display contact information fields.
 * Used throughout the profile panel for showing data like email, phone, etc.
 *
 * Features:
 * - Optional icon on the left side
 * - Small label text above the value
 * - Automatic link handling (opens external links in new tab)
 * - Hover state when clickable
 *
 * @example
 * // Simple field
 * <ProfileField label="Phone" value="+1 234 567 8900" icon={Phone} />
 *
 * @example
 * // Clickable email
 * <ProfileField label="Email" value="john@example.com" icon={Mail} href="mailto:john@example.com" />
 *
 * @example
 * // External link
 * <ProfileField label="LinkedIn" value="john-doe" icon={Linkedin} href="https://linkedin.com/in/john-doe" />
 */
export function ProfileField({ label, value, icon: Icon, href, className }: ProfileFieldProps) {
  // Base content structure - icon + label/value
  const content = (
    <div className={cn('flex items-start gap-3', className)}>
      {/* Optional icon on the left */}
      {Icon && <Icon className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />}
      <div className="min-w-0 flex-1">
        {/* Small label above */}
        <p className="text-xs text-muted-foreground">{label}</p>
        {/* Value with word-break for long text */}
        <div className="text-sm break-words">{value}</div>
      </div>
    </div>
  )

  // Wrap in anchor tag if href provided
  if (href) {
    return (
      <a
        href={href}
        className="block hover:text-primary transition-colors"
        // External links (starting with http) open in new tab with security attributes
        target={href.startsWith('http') ? '_blank' : undefined}
        rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
      >
        {content}
      </a>
    )
  }

  // Return plain content if not a link
  return content
}
