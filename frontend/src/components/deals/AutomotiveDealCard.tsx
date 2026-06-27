import { useNavigate } from 'react-router-dom'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  MoreHorizontal,
  Trash2,
  CheckCircle,
  XCircle,
  Flame,
  Thermometer,
  Snowflake,
  Car,
  FileText,
  CreditCard,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip'
import { type Deal, type KanbanColumn, formatCurrency } from './types'

interface AutomotiveDealCardProps {
  deal: Deal
  onDelete: (id: string) => void
  onMove: (id: string, stageId: string) => void
  onMarkWon: (id: string) => void
  onMarkLost: (id: string) => void
  stages: KanbanColumn[]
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
function formatDaysAgo(days: number): string {
  if (days === 0) return 'Today'
  if (days === 1) return '1d ago'
  if (days < 7) return `${days}d ago`
  if (days < 30) return `${Math.floor(days / 7)}w ago`
  return `${Math.floor(days / 30)}mo ago`
}

type LeadTemperature = 'hot' | 'warm' | 'cold'

/**
 * Determine lead temperature based on deal activity and timing
 * Hot: Updated in last 2 days, or closing within 3 days
 * Warm: Updated in last 7 days, or closing within 2 weeks
 * Cold: Everything else
 */
function getLeadTemperature(deal: Deal): LeadTemperature {
  const daysSinceUpdate = getDaysSince(deal.updatedAt)
  const daysInStage = getDaysSince(deal.stageEnteredAt)

  // Check close date urgency
  if (deal.expectedCloseDate) {
    const closeDate = new Date(deal.expectedCloseDate)
    const now = new Date()
    const daysUntilClose = Math.floor((closeDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

    // Closing soon = hot
    if (daysUntilClose >= 0 && daysUntilClose <= 3) return 'hot'
    if (daysUntilClose >= 0 && daysUntilClose <= 14) return 'warm'
  }

  // Recent activity = hot/warm
  if (daysSinceUpdate <= 2) return 'hot'
  if (daysSinceUpdate <= 7) return 'warm'

  // Stale deals are cold
  if (daysInStage > 14) return 'cold'

  return 'warm'
}

/**
 * Get temperature indicator styling
 */
function getTemperatureConfig(temp: LeadTemperature) {
  switch (temp) {
    case 'hot':
      return {
        icon: Flame,
        label: 'Hot',
        className: 'text-orange-500',
        bgClassName: 'bg-orange-500/10',
      }
    case 'warm':
      return {
        icon: Thermometer,
        label: 'Warm',
        className: 'text-amber-500',
        bgClassName: 'bg-amber-500/10',
      }
    case 'cold':
      return {
        icon: Snowflake,
        label: 'Cold',
        className: 'text-blue-400',
        bgClassName: 'bg-blue-400/10',
      }
  }
}

/**
 * Calculate net deal value after trade-ins
 */
function getNetValue(deal: Deal): { gross: number; tradeIn: number; net: number } {
  const gross = deal.value
  const tradeIn =
    deal.tradeIns?.reduce((sum, t) => {
      return sum + (t.tradeIn.acceptedValue ?? t.tradeIn.offeredValue ?? 0)
    }, 0) ?? 0
  return { gross, tradeIn, net: gross - tradeIn }
}

/**
 * Milestone status for automotive deals
 * TODO: These will be enhanced when we add hasTestDrive, hasQuote, hasFinance flags to the API
 */
interface MilestoneStatus {
  testDrive: boolean
  quote: boolean
  finance: boolean
}

function getMilestoneStatus(deal: Deal): MilestoneStatus {
  // For now, infer milestones from stage progression and available data
  // This is a heuristic until we add explicit flags to the API
  const stageProb = deal.stage?.probability ?? 0

  return {
    // Trade-in presence suggests test drive happened (common automotive flow)
    testDrive: (deal.tradeIns?.length ?? 0) > 0 || stageProb >= 40,
    // Higher stage probability suggests quote sent
    quote: stageProb >= 60,
    // Very high probability suggests finance in progress
    finance: stageProb >= 80,
  }
}

export function AutomotiveDealCardContent({
  deal,
  onDelete,
  onMove,
  onMarkWon,
  onMarkLost,
  stages,
  isDragging,
}: AutomotiveDealCardProps) {
  const navigate = useNavigate()
  const temperature = getLeadTemperature(deal)
  const tempConfig = getTemperatureConfig(temperature)
  const TempIcon = tempConfig.icon
  const { gross, tradeIn, net } = getNetValue(deal)
  const milestones = getMilestoneStatus(deal)
  const daysSinceUpdate = getDaysSince(deal.updatedAt)
  const isPastDue = deal.expectedCloseDate && new Date(deal.expectedCloseDate) < new Date()

  // Get contact name
  const contactName = deal.contact ? `${deal.contact.firstName} ${deal.contact.lastName}` : deal.company?.name

  const handleCardClick = () => {
    navigate(`/deals/${deal.id}`)
  }

  // Won/Lost deals get simplified display
  if (deal.isWon || deal.isLost) {
    return (
      <div
        onClick={handleCardClick}
        className={cn(
          'group block rounded-lg border p-2.5 transition-all cursor-pointer',
          isDragging && 'opacity-0',
          deal.isWon
            ? 'bg-green-50/50 border-green-200 dark:bg-green-950/20 dark:border-green-900/50'
            : 'bg-red-50/50 border-red-200 dark:bg-red-950/20 dark:border-red-900/50'
        )}
      >
        {/* Vehicle info */}
        {deal.vehicle && (
          <div className="text-[11px] text-muted-foreground mb-1.5">
            <span className="font-medium">
              {deal.vehicle.year} {deal.vehicle.make} {deal.vehicle.model}
            </span>
            <span className="ml-1.5 opacity-75">#{deal.vehicle.stockNumber}</span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-xs truncate">{contactName || deal.name}</p>
            <p className="text-xs font-semibold mt-1">{formatCurrency(net)}</p>
          </div>
          <div
            className={cn(
              'px-2 py-1 rounded text-[10px] font-semibold',
              deal.isWon
                ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400'
                : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400'
            )}
          >
            {deal.isWon ? 'WON' : 'LOST'}
          </div>
        </div>
      </div>
    )
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div
        onClick={handleCardClick}
        className={cn(
          'group block rounded-lg border bg-card p-2.5 transition-all hover:shadow-sm cursor-grab active:cursor-grabbing',
          isDragging && 'opacity-0',
          isPastDue && 'border-red-300 dark:border-red-800'
        )}
      >
        {/* Row 1: Temperature + Owner */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className={cn(
                  'flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium',
                  tempConfig.bgClassName,
                  tempConfig.className
                )}
              >
                <TempIcon className="h-3 w-3" />
                {tempConfig.label}
              </div>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs">
              {temperature === 'hot' && 'Active deal - closing soon or recently updated'}
              {temperature === 'warm' && 'Engaged lead - moderate activity'}
              {temperature === 'cold' && 'Needs attention - no recent activity'}
            </TooltipContent>
          </Tooltip>

          <div className="flex items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 opacity-0 group-hover:opacity-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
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
                <DropdownMenuItem onClick={() => onMarkWon(deal.id)}>
                  <CheckCircle className="mr-2 h-4 w-4 text-green-500" />
                  Mark as Completed
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onMarkLost(deal.id)}>
                  <XCircle className="mr-2 h-4 w-4 text-red-500" />
                  Mark as Cancelled
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive" onClick={() => onDelete(deal.id)}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Row 2: Vehicle info */}
        {deal.vehicle && (
          <div className="text-[11px] text-muted-foreground bg-muted/50 rounded px-1.5 py-1 mb-2">
            <span className="font-medium text-foreground">
              {deal.vehicle.year} {deal.vehicle.make} {deal.vehicle.model}
            </span>
            <span className="ml-1.5 opacity-75">#{deal.vehicle.stockNumber}</span>
          </div>
        )}

        {/* Row 3: Contact name */}
        <p className="font-medium text-xs truncate">{contactName || deal.name}</p>

        {/* Row 4: Value with trade-in breakdown */}
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="text-sm font-semibold text-foreground">{formatCurrency(net)}</span>
          {tradeIn > 0 && (
            <span className="text-[10px] text-muted-foreground">
              ({formatCurrency(gross)} - {formatCurrency(tradeIn)} trade)
            </span>
          )}
        </div>

        {/* Row 5: Milestone chips */}
        <div className="mt-2 flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className={cn(
                  'flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px]',
                  milestones.testDrive
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                <Car className="h-3 w-3" />
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              {milestones.testDrive ? 'Test drive completed' : 'No test drive yet'}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className={cn(
                  'flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px]',
                  milestones.quote
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                <FileText className="h-3 w-3" />
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              {milestones.quote ? 'Quote sent' : 'No quote yet'}
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className={cn(
                  'flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px]',
                  milestones.finance
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                <CreditCard className="h-3 w-3" />
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              {milestones.finance ? 'Finance in progress' : 'No finance application'}
            </TooltipContent>
          </Tooltip>

          <div className="flex-1" />

          {/* Trade-in count badge */}
          {deal.tradeIns && deal.tradeIns.length > 0 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
                  {deal.tradeIns.length} TI
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {deal.tradeIns.length} trade-in{deal.tradeIns.length > 1 ? 's' : ''} linked
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Row 6: Last activity + Owner avatar */}
        <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
          <span>Last: {formatDaysAgo(daysSinceUpdate)}</span>
          {deal.owner && (
            <Avatar className="h-5 w-5">
              <AvatarFallback className="text-[9px] bg-primary/10 text-primary">
                {deal.owner.firstName?.[0]}
                {deal.owner.lastName?.[0]}
              </AvatarFallback>
            </Avatar>
          )}
        </div>
      </div>
    </TooltipProvider>
  )
}

export function SortableAutomotiveDealCard(props: AutomotiveDealCardProps) {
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
      <AutomotiveDealCardContent {...props} isDragging={isDragging} />
    </div>
  )
}
