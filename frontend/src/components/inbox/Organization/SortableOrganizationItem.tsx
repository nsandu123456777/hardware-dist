import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, MoreHorizontal, Pencil, Trash2, Sparkles } from 'lucide-react'
import { cn } from '@/utils/cn'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

interface SortableOrganizationItemProps {
  id: string
  name: string
  color: string
  count?: number
  isActive: boolean
  isSmart?: boolean
  onClick: () => void
  onEdit: () => void
  onDelete: () => void
}

export function SortableOrganizationItem({
  id,
  name,
  color,
  count,
  isActive,
  isSmart,
  onClick,
  onEdit,
  onDelete,
}: SortableOrganizationItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex items-center gap-1 px-2 py-1.5 rounded-md cursor-pointer transition-colors group/item',
        isActive ? 'bg-accent' : 'hover:bg-accent/50',
        isDragging && 'opacity-50'
      )}
    >
      <button
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing p-0.5 opacity-0 group-hover/item:opacity-60 hover:opacity-100 transition-opacity"
      >
        <GripVertical className="h-3 w-3" />
      </button>
      <div className="flex items-center gap-1.5 min-w-0 flex-1" onClick={onClick}>
        {isSmart && <Sparkles className="h-3 w-3 text-primary shrink-0" />}
        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
        <span className="text-sm truncate">{name}</span>
      </div>
      {count !== undefined && <span className="text-xs text-muted-foreground tabular-nums">{count}</span>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            className="p-0.5 opacity-0 group-hover/item:opacity-60 hover:opacity-100 transition-opacity"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="h-3 w-3" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-32">
          <DropdownMenuItem onClick={onEdit}>
            <Pencil className="h-3 w-3 mr-2" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onDelete} className="text-destructive">
            <Trash2 className="h-3 w-3 mr-2" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
