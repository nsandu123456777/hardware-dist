import { AlertTriangle, Calendar, CheckCircle2, Clock, Zap } from 'lucide-react'
import { differenceInDays, parseISO, format } from 'date-fns'
import { cn } from '@/utils/cn'
import type { Deal, Activity, DealTradeIn } from '@/types/api'
import type { FinanceApplicationSummary } from '@/types/finance-application'

interface DealHealthIndicatorsProps {
  deal: Deal
  financeApplications?: FinanceApplicationSummary[]
  tradeIns?: DealTradeIn[]
  nextTask?: Activity
}

export function DealHealthIndicators({
  deal,
  financeApplications = [],
  tradeIns = [],
  nextTask,
}: DealHealthIndicatorsProps): React.ReactElement {
  // Calculate days in current stage
  const daysInStage = deal.stageEnteredAt
    ? differenceInDays(new Date(), parseISO(deal.stageEnteredAt))
    : differenceInDays(new Date(), parseISO(deal.createdAt))

  // Days until expected close
  const daysUntilClose = deal.expectedCloseDate ? differenceInDays(parseISO(deal.expectedCloseDate), new Date()) : null

  // Finance status
  const approvedFinance = financeApplications.filter((f) => f.status === 'APPROVED')
  const selectedFinance = financeApplications.find((f) => f.status === 'SELECTED')
  const pendingFinance = financeApplications.filter((f) => ['DRAFT', 'SUBMITTED'].includes(f.status))

  // Trade-in status - check if any are approved/accepted
  const hasApprovedTradeIn = tradeIns.some((ti) => ti.tradeIn.acceptedValue !== null && ti.tradeIn.acceptedValue > 0)

  function getDaysInStageColor(days: number): string {
    if (days <= 3) return 'text-green-600 dark:text-green-400'
    if (days <= 7) return 'text-yellow-600 dark:text-yellow-400'
    return 'text-red-600 dark:text-red-400'
  }

  function getDaysUntilCloseColor(days: number | null): string {
    if (days === null) return 'text-muted-foreground'
    if (days < 0) return 'text-red-600 dark:text-red-400'
    if (days <= 3) return 'text-yellow-600 dark:text-yellow-400'
    return 'text-muted-foreground'
  }

  return (
    <div className="rounded-lg border p-3 space-y-3">
      {/* Next Action - Most prominent */}
      {nextTask && (
        <div className="flex items-start gap-2 p-2 rounded-md bg-primary/5 border border-primary/20">
          <Zap className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-primary truncate">{nextTask.subject}</p>
            <p className="text-[10px] text-muted-foreground">
              {nextTask.dueDate && <>Due: {format(parseISO(nextTask.dueDate), 'MMM d')} · </>}
              {nextTask.assignedTo && `${nextTask.assignedTo.firstName}`}
            </p>
          </div>
        </div>
      )}

      {/* Health Metrics Grid */}
      <div className="grid grid-cols-2 gap-2">
        {/* Days in Stage */}
        <div className="flex items-center gap-1.5">
          <Clock className={cn('h-3 w-3', getDaysInStageColor(daysInStage))} />
          <div>
            <p className={cn('text-xs font-medium', getDaysInStageColor(daysInStage))}>
              {daysInStage} {daysInStage === 1 ? 'day' : 'days'}
            </p>
            <p className="text-[10px] text-muted-foreground">in stage</p>
          </div>
        </div>

        {/* Expected Close */}
        <div className="flex items-center gap-1.5">
          <Calendar className={cn('h-3 w-3', getDaysUntilCloseColor(daysUntilClose))} />
          <div>
            <p className={cn('text-xs font-medium', getDaysUntilCloseColor(daysUntilClose))}>
              {(() => {
                if (daysUntilClose === null) return 'Not set'
                if (daysUntilClose < 0) return `${Math.abs(daysUntilClose)}d overdue`
                if (daysUntilClose === 0) return 'Today'
                return `${daysUntilClose}d`
              })()}
            </p>
            <p className="text-[10px] text-muted-foreground">to close</p>
          </div>
        </div>

        {/* Probability */}
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 flex items-center justify-center">
            <span className="text-[10px] font-bold text-muted-foreground">%</span>
          </div>
          <div>
            <p className="text-xs font-medium">{deal.probability ?? deal.stage?.probability ?? 0}%</p>
            <p className="text-[10px] text-muted-foreground">probability</p>
          </div>
        </div>

        {/* Owner */}
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-full bg-primary/20 flex items-center justify-center">
            <span className="text-[8px] font-medium text-primary">{deal.owner?.firstName?.[0]}</span>
          </div>
          <div>
            <p className="text-xs font-medium truncate">{deal.owner?.firstName}</p>
            <p className="text-[10px] text-muted-foreground">owner</p>
          </div>
        </div>
      </div>

      {/* Finance & Trade-In Status */}
      {(financeApplications.length > 0 || tradeIns.length > 0) && (
        <div className="pt-2 border-t space-y-1.5">
          {/* Finance Status */}
          {financeApplications.length > 0 && (
            <div className="flex items-center gap-1.5">
              {selectedFinance ? (
                <>
                  <CheckCircle2 className="h-3 w-3 text-green-600" />
                  <span className="text-[10px] text-green-600 font-medium">
                    Finance: {selectedFinance.provider} selected
                  </span>
                </>
              ) : approvedFinance.length > 0 ? (
                <>
                  <AlertTriangle className="h-3 w-3 text-yellow-600" />
                  <span className="text-[10px] text-yellow-600">
                    Finance: {approvedFinance.length} approved, pending selection
                  </span>
                </>
              ) : pendingFinance.length > 0 ? (
                <>
                  <Clock className="h-3 w-3 text-muted-foreground" />
                  <span className="text-[10px] text-muted-foreground">Finance: {pendingFinance.length} pending</span>
                </>
              ) : null}
            </div>
          )}

          {/* Trade-In Status */}
          {tradeIns.length > 0 && (
            <div className="flex items-center gap-1.5">
              {hasApprovedTradeIn ? (
                <>
                  <CheckCircle2 className="h-3 w-3 text-green-600" />
                  <span className="text-[10px] text-green-600 font-medium">Trade-in: Valued</span>
                </>
              ) : (
                <>
                  <Clock className="h-3 w-3 text-yellow-600" />
                  <span className="text-[10px] text-yellow-600">Trade-in: Pending valuation</span>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
