import * as React from 'react'
import { cn } from '@/utils/cn'

interface DataListProps extends React.HTMLAttributes<HTMLDListElement> {
  /** Orientation of items */
  orientation?: 'horizontal' | 'vertical'
}

/**
 * DataList - Semantic data list component for key-value pairs
 *
 * Uses semantic HTML with <dl>, <dt>, <dd> elements.
 * Follows Chakra UI DataList pattern for accessibility.
 */
function DataList({ className, orientation = 'horizontal', ...props }: DataListProps): React.ReactElement {
  return <dl className={cn('space-y-1.5', orientation === 'vertical' && 'space-y-3', className)} {...props} />
}
DataList.displayName = 'DataList'

interface DataListItemProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Label text */
  label: string
  /** Value to display */
  value: React.ReactNode
  /** Optional icon */
  icon?: React.ReactNode
  /** Additional class for the label */
  labelClassName?: string
  /** Additional class for the value */
  valueClassName?: string
  /** Orientation - horizontal puts label and value on same row */
  orientation?: 'horizontal' | 'vertical'
}

/**
 * DataListItem - Individual item in a DataList
 *
 * Renders a label-value pair with optional icon.
 * Horizontal orientation: label left, value right
 * Vertical orientation: label above value
 */
function DataListItem({
  label,
  value,
  icon,
  className,
  labelClassName,
  valueClassName,
  orientation = 'horizontal',
  ...props
}: DataListItemProps): React.ReactElement {
  if (orientation === 'vertical') {
    return (
      <div className={cn('space-y-0.5', className)} {...props}>
        <dt className={cn('flex items-center gap-1.5 text-xs text-muted-foreground', labelClassName)}>
          {icon && <span className="h-3.5 w-3.5 shrink-0">{icon}</span>}
          {label}
        </dt>
        <dd className={cn('text-xs', valueClassName)}>{value}</dd>
      </div>
    )
  }

  return (
    <div className={cn('flex items-center justify-between py-0.5', className)} {...props}>
      <dt className={cn('flex items-center gap-1.5 text-xs text-muted-foreground', labelClassName)}>
        {icon && <span className="h-3.5 w-3.5 shrink-0">{icon}</span>}
        {label}
      </dt>
      <dd className={cn('text-xs font-medium text-right', valueClassName)}>{value}</dd>
    </div>
  )
}
DataListItem.displayName = 'DataListItem'

interface DataListSectionProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Section title */
  title: string
}

/**
 * DataListSection - Section header within a DataList
 */
function DataListSection({ title, className, children, ...props }: DataListSectionProps): React.ReactElement {
  return (
    <div className={cn('space-y-2', className)} {...props}>
      <h4 className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{title}</h4>
      {children}
    </div>
  )
}
DataListSection.displayName = 'DataListSection'

export { DataList, DataListItem, DataListSection }
export type { DataListProps, DataListItemProps, DataListSectionProps }
