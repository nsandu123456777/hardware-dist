import { cn } from '@/utils/cn'

interface KanbanColumnHeaderProps {
  /** Column name displayed in the header */
  name: string
  /** Optional color dot displayed next to the name */
  color?: string
  /** Count of items in this column */
  count: number
  /** Optional total value to display (formatted externally) */
  totalValue?: string
  /** Additional className for the container */
  className?: string
}

/**
 * Header for a Kanban column showing name, count, and optional value.
 * Includes an optional color indicator dot.
 */
export function KanbanColumnHeader({ name, color, count, totalValue, className }: KanbanColumnHeaderProps) {
  return (
    <div className={cn('flex items-center gap-1.5 px-1 pb-2', className)}>
      {color && <div className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />}
      <span className="text-xs font-medium text-foreground">{name}</span>
      <span className="text-xs text-muted-foreground">{count}</span>
      {totalValue && (
        <>
          <span className="text-xs text-muted-foreground/50">|</span>
          <span className="text-xs text-muted-foreground">{totalValue}</span>
        </>
      )}
    </div>
  )
}
