import { useNavigate } from 'react-router-dom'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { User, Calendar } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/lib/currency'
import type { TradeIn, ConditionRating } from '@/types/trade-in'

interface TradeInKanbanCardProps {
  tradeIn: TradeIn
  isDragging?: boolean
}

/**
 * Calculate days since a date
 */
function getDaysSince(dateStr: string): number {
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)))
}

/**
 * Format days as relative time string
 */
function formatDaysInStage(days: number): string {
  if (days === 0) return 'Today'
  if (days === 1) return '1 day'
  if (days < 7) return `${days} days`
  if (days < 30) return `${Math.floor(days / 7)}w`
  return `${Math.floor(days / 30)}mo`
}

/**
 * Get condition badge styling
 */
function getConditionConfig(condition: ConditionRating | null) {
  switch (condition) {
    case 'EXCELLENT':
      return { label: 'Excellent', className: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' }
    case 'GOOD':
      return { label: 'Good', className: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' }
    case 'FAIR':
      return { label: 'Fair', className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' }
    case 'POOR':
      return { label: 'Poor', className: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' }
    default:
      return null
  }
}

export function TradeInKanbanCardContent({ tradeIn, isDragging }: TradeInKanbanCardProps) {
  const navigate = useNavigate()
  const primaryContact = tradeIn.contacts?.find((c) => c.isPrimary)
  const daysInStage = getDaysSince(tradeIn.updatedAt)
  const conditionConfig = getConditionConfig(tradeIn.overallCondition)

  const handleCardClick = () => {
    navigate(`/trade-ins/${tradeIn.id}`)
  }

  return (
    <div
      onClick={handleCardClick}
      className={cn(
        'group block rounded-lg border bg-card p-2.5 transition-all hover:shadow-sm cursor-grab active:cursor-grabbing',
        isDragging && 'opacity-0'
      )}
    >
      {/* Row 1: Vehicle info - styled like deals card */}
      <div className="text-[11px] text-muted-foreground bg-muted/50 rounded px-1.5 py-1 mb-2">
        <span className="font-medium text-foreground">
          {tradeIn.year} {tradeIn.make} {tradeIn.model}
        </span>
        {tradeIn.variant && <span className="ml-1 opacity-75">{tradeIn.variant}</span>}
      </div>

      {/* Row 2: Contact name */}
      {primaryContact && (
        <div className="flex items-center gap-1 text-xs">
          <User className="h-3 w-3 text-muted-foreground" />
          <span className="font-medium truncate">
            {primaryContact.contact.firstName} {primaryContact.contact.lastName}
          </span>
        </div>
      )}

      {/* Row 3: Value */}
      <div className="mt-1.5">
        {tradeIn.offeredValue ? (
          <span className="text-sm font-semibold text-foreground">
            {formatCurrency(tradeIn.offeredValue, tradeIn.currency)}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Pending appraisal</span>
        )}
      </div>

      {/* Row 4: Condition badge + Days in stage */}
      <div className="mt-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          {conditionConfig && (
            <Badge variant="secondary" className={cn('text-[10px] px-1.5 py-0', conditionConfig.className)}>
              {conditionConfig.label}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <Calendar className="h-3 w-3" />
          <span>{formatDaysInStage(daysInStage)}</span>
        </div>
      </div>
    </div>
  )
}

export function SortableTradeInKanbanCard(props: TradeInKanbanCardProps) {
  const { tradeIn } = props
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: tradeIn.id,
    data: { type: 'trade-in', tradeIn },
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      <TradeInKanbanCardContent {...props} isDragging={isDragging} />
    </div>
  )
}
