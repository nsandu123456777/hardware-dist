import { useNavigate } from 'react-router-dom'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { MoreHorizontal, Trash2, CheckCircle, XCircle, Clock, ArrowDownRight } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { type Deal, type KanbanColumn, formatCurrency, formatDate } from './types'

interface DealCardProps {
  deal: Deal
  onDelete: (id: string) => void
  onMove: (id: string, stageId: string) => void
  onMarkWon: (id: string) => void
  onMarkLost: (id: string) => void
  stages: KanbanColumn[]
  isDragging?: boolean
}

/**
 * Calculate the number of days a deal has been in its current stage.
 */
function getDaysInStage(stageEnteredAt: string): number {
  const entered = new Date(stageEnteredAt)
  const now = new Date()
  const diffMs = now.getTime() - entered.getTime()
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)))
}

/**
 * Check if the deal's expected close date has passed (and deal is still open).
 */
function isPastDue(deal: Deal): boolean {
  if (!deal.expectedCloseDate || deal.isWon || deal.isLost) return false
  const closeDate = new Date(deal.expectedCloseDate)
  return closeDate < new Date()
}

export function DealCardContent({ deal, onDelete, onMove, onMarkWon, onMarkLost, stages, isDragging }: DealCardProps) {
  const navigate = useNavigate()
  const daysInStage = getDaysInStage(deal.stageEnteredAt)
  const pastDue = isPastDue(deal)

  // Get association display (company or contact name)
  const associationName =
    deal.company?.name || (deal.contact ? `${deal.contact.firstName} ${deal.contact.lastName}` : null)

  // Navigate to deal detail on click (unless clicking interactive elements)
  const handleCardClick = () => {
    navigate(`/deals/${deal.id}`)
  }

  return (
    <div
      onClick={handleCardClick}
      className={cn(
        'group block rounded-lg border bg-muted/40 p-2.5 transition-all hover:bg-muted/60 cursor-grab active:cursor-grabbing',
        // When dragging, hide the original card - only DragOverlay shows
        isDragging && 'opacity-0',
        pastDue && 'border-red-200 bg-red-50/50 dark:border-red-900/50 dark:bg-red-950/20'
      )}
    >
      {/* Vehicle thumbnail */}
      {deal.vehicle && (
        <div className="mb-2 text-[11px] text-muted-foreground bg-background/60 rounded px-1.5 py-0.5">
          <span className="font-medium">
            {deal.vehicle.year} {deal.vehicle.make} {deal.vehicle.model}
          </span>
          <span className="ml-1.5 opacity-75">#{deal.vehicle.stockNumber}</span>
        </div>
      )}

      {/* Row 1: Name + Menu */}
      <div className="flex items-start justify-between gap-1">
        <div className="flex-1 min-w-0">
          <p className="font-medium text-xs truncate group-hover:text-primary">{deal.name}</p>
          {associationName && <p className="text-[11px] text-muted-foreground truncate">{associationName}</p>}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 opacity-0 group-hover:opacity-100 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenuItem onClick={() => navigate(`/deals/${deal.id}`)}>View Details</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="p-0">
              <Select onValueChange={(stageId) => onMove(deal.id, stageId)}>
                <SelectTrigger className="border-0 shadow-none h-8 px-2">
                  <span className="text-sm">Move to Stage</span>
                </SelectTrigger>
                <SelectContent>
                  {stages.map((stage) => (
                    <SelectItem key={stage.id} value={stage.id}>
                      {stage.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {!deal.isWon && !deal.isLost && (
              <>
                <DropdownMenuItem onClick={() => onMarkWon(deal.id)}>
                  <CheckCircle className="mr-2 h-4 w-4 text-green-500" />
                  Mark as Won
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onMarkLost(deal.id)}>
                  <XCircle className="mr-2 h-4 w-4 text-red-500" />
                  Mark as Lost
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem className="text-destructive" onClick={() => onDelete(deal.id)}>
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Row 2: Value */}
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-primary">{formatCurrency(deal.value)}</span>
      </div>

      {/* Row 3: Date + Days in stage */}
      <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
        <span className={cn(pastDue && 'text-red-600 dark:text-red-400 font-medium')}>
          {pastDue ? 'Past due: ' : ''}
          {formatDate(deal.expectedCloseDate)}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {daysInStage}d
        </span>
      </div>

      {/* Row 4: Tags + Owner avatar */}
      {(deal.tags?.length > 0 || deal.owner) && (
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 flex-1 min-w-0 overflow-hidden">
            {deal.tags?.slice(0, 2).map((tag) => (
              <Badge key={tag} variant="outline" className="text-[10px] px-1.5 py-0 h-5 shrink-0 max-w-[80px] truncate">
                {tag}
              </Badge>
            ))}
            {deal.tags && deal.tags.length > 2 && (
              <span className="text-[10px] text-muted-foreground shrink-0">+{deal.tags.length - 2}</span>
            )}
          </div>
          {deal.owner && (
            <Avatar className="h-6 w-6 shrink-0">
              <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                {deal.owner.firstName?.[0]}
                {deal.owner.lastName?.[0]}
              </AvatarFallback>
            </Avatar>
          )}
        </div>
      )}

      {/* Trade-in indicator */}
      {deal.tradeIns && deal.tradeIns.length > 0 && (
        <div className="mt-2 text-xs text-green-600 flex items-center">
          <ArrowDownRight className="h-3 w-3 mr-1" />
          {deal.tradeIns.length} trade-in{deal.tradeIns.length > 1 ? 's' : ''}
        </div>
      )}

      {/* Won/Lost Status Badge */}
      {(deal.isWon || deal.isLost) && (
        <div
          className={cn(
            'mt-2 px-2 py-1 rounded text-xs font-medium text-center',
            deal.isWon
              ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
              : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
          )}
        >
          {deal.isWon ? 'Completed' : 'Cancelled'}
        </div>
      )}
    </div>
  )
}

export function SortableDealCard(props: DealCardProps) {
  const { deal } = props
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: { type: 'deal', deal },
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      <DealCardContent {...props} isDragging={isDragging} />
    </div>
  )
}

// Keep alias for backwards compatibility with any imports
export const DraggableDealCard = SortableDealCard
