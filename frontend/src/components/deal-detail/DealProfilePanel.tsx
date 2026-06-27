import { Link } from 'react-router-dom'
import {
  Calendar,
  Car,
  Clock,
  DollarSign,
  User,
  Building2,
  Target,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'
import { differenceInDays, parseISO } from 'date-fns'
import { cn } from '@/utils/cn'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { CollapsibleProfileSection, ProfileField } from '@/components/contact-detail/CollapsibleProfileSection'
import { formatCurrency, formatDate } from '@/utils/format'
import type { Deal, Activity } from '@/types/api'
import type { FinanceApplicationSummary } from '@/types/finance-application'

interface DealProfilePanelProps {
  deal: Deal
  financeApplications?: FinanceApplicationSummary[]
  nextTask?: Activity
  onEdit: () => void
  className?: string
  isAutomotive?: boolean // Always true for automotive platform, kept for backwards compatibility
}

/**
 * DealProfilePanel
 *
 * Left-side panel displaying deal profile information with collapsible sections.
 * Follows the ContactProfilePanel/VehicleProfilePanel pattern for consistency.
 */
export function DealProfilePanel({
  deal,
  financeApplications = [],
  nextTask,
  onEdit,
  className,
  isAutomotive = true, // Default to true - this is an automotive platform
}: DealProfilePanelProps) {
  // Calculate deal age
  const dealAge = differenceInDays(new Date(), parseISO(deal.createdAt))

  // Days in current stage
  const daysInStage = deal.stageEnteredAt ? differenceInDays(new Date(), parseISO(deal.stageEnteredAt)) : dealAge

  // Days until expected close
  const daysUntilClose = deal.expectedCloseDate ? differenceInDays(parseISO(deal.expectedCloseDate), new Date()) : null

  // Probability
  const probability = deal.probability ?? deal.stage?.probability ?? 0

  // Weighted value
  const weightedValue = (deal.value * probability) / 100

  // Finance status
  const selectedFinance = financeApplications.find((f) => f.status === 'SELECTED')
  const approvedCount = financeApplications.filter((f) => f.status === 'APPROVED').length
  const pendingCount = financeApplications.filter((f) => ['DRAFT', 'SUBMITTED'].includes(f.status)).length

  // Trade-in status
  const hasTradeIns = deal.tradeIns && deal.tradeIns.length > 0
  const hasApprovedTradeIn = deal.tradeIns?.some(
    (ti) => ti.tradeIn.acceptedValue !== null && ti.tradeIn.acceptedValue > 0
  )

  function getDaysInStageColor(days: number): string {
    if (days <= 3) return 'text-green-600 dark:text-green-400'
    if (days <= 7) return 'text-yellow-600 dark:text-yellow-400'
    return 'text-red-600 dark:text-red-400'
  }

  function getCloseStatusColor(): string {
    if (daysUntilClose === null) return 'text-muted-foreground'
    if (daysUntilClose < 0) return 'text-red-600 dark:text-red-400'
    if (daysUntilClose <= 3) return 'text-yellow-600 dark:text-yellow-400'
    return 'text-green-600 dark:text-green-400'
  }

  return (
    <div className={cn('flex flex-col', className)}>
      {/* Header: Deal Name + Value + Stage */}
      <div className="flex flex-col items-center text-center pb-4 border-b">
        {/* Deal Value - Prominent */}
        <div className="mb-3">
          <p className="text-2xl font-bold text-primary">{formatCurrency(deal.value)}</p>
          {deal.netDealValue && deal.netDealValue !== deal.value && (
            <p className="text-xs text-muted-foreground">Net: {formatCurrency(deal.netDealValue)}</p>
          )}
        </div>

        {/* Deal Name */}
        <h2 className="text-base font-semibold">{deal.name}</h2>

        {/* Stage Badge */}
        {deal.stage && (
          <Badge
            variant="outline"
            className="mt-2"
            style={{
              borderColor: deal.stage.color || undefined,
              color: deal.stage.color || undefined,
            }}
          >
            {deal.stage.name}
          </Badge>
        )}

        {/* Won/Lost Status */}
        {(deal.isWon || deal.isLost) && (
          <div
            className={cn(
              'mt-2 px-3 py-1 rounded-full text-xs font-medium',
              deal.isWon
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
            )}
          >
            {deal.isWon ? 'Won' : 'Lost'}
          </div>
        )}
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto py-2">
        {/* Quick Stats */}
        <CollapsibleProfileSection title="Deal Health" onEdit={onEdit} defaultOpen={true}>
          <div className="space-y-3 pl-6">
            {/* Days in Stage */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className={cn('h-3.5 w-3.5', getDaysInStageColor(daysInStage))} />
                <span className="text-xs text-muted-foreground">In Stage</span>
              </div>
              <span className={cn('text-xs font-medium', getDaysInStageColor(daysInStage))}>
                {daysInStage} {daysInStage === 1 ? 'day' : 'days'}
              </span>
            </div>

            {/* Expected Close */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className={cn('h-3.5 w-3.5', getCloseStatusColor())} />
                <span className="text-xs text-muted-foreground">To Close</span>
              </div>
              <span className={cn('text-xs font-medium', getCloseStatusColor())}>
                {(() => {
                  if (daysUntilClose === null) return 'Not set'
                  if (daysUntilClose < 0) return `${Math.abs(daysUntilClose)}d overdue`
                  if (daysUntilClose === 0) return 'Today'
                  return `${daysUntilClose} days`
                })()}
              </span>
            </div>

            {/* Probability */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Probability</span>
              </div>
              <div className="flex items-center gap-1.5">
                {probability >= 50 ? (
                  <TrendingUp className="h-3 w-3 text-green-600" />
                ) : (
                  <TrendingDown className="h-3 w-3 text-orange-500" />
                )}
                <span className="text-xs font-medium">{probability}%</span>
              </div>
            </div>

            {/* Weighted Value */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Weighted</span>
              </div>
              <span className="text-xs font-medium">{formatCurrency(weightedValue)}</span>
            </div>

            {/* Deal Age */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Age</span>
              </div>
              <span className="text-xs font-medium">{dealAge} days</span>
            </div>
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Next Action */}
        {nextTask && (
          <>
            <CollapsibleProfileSection title="Next Action" defaultOpen={true}>
              <div className="pl-6">
                <div className="p-2 rounded-md bg-primary/5 border border-primary/20">
                  <p className="text-xs font-medium text-primary truncate">{nextTask.subject}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {nextTask.dueDate && <>Due: {formatDate(nextTask.dueDate)} · </>}
                    {nextTask.assignedTo && `${nextTask.assignedTo.firstName}`}
                  </p>
                </div>
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Status Indicators (Automotive only) */}
        {isAutomotive && (financeApplications.length > 0 || hasTradeIns) && (
          <>
            <CollapsibleProfileSection title="Status" defaultOpen={true}>
              <div className="space-y-2 pl-6">
                {/* Finance Status */}
                {financeApplications.length > 0 && (
                  <div className="flex items-center gap-2">
                    {selectedFinance ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                        <span className="text-xs text-green-600 font-medium">Finance: {selectedFinance.provider}</span>
                      </>
                    ) : approvedCount > 0 ? (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5 text-yellow-600" />
                        <span className="text-xs text-yellow-600">{approvedCount} approved, select one</span>
                      </>
                    ) : pendingCount > 0 ? (
                      <>
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">{pendingCount} pending</span>
                      </>
                    ) : null}
                  </div>
                )}

                {/* Trade-In Status */}
                {hasTradeIns && (
                  <div className="flex items-center gap-2">
                    {hasApprovedTradeIn ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                        <span className="text-xs text-green-600 font-medium">Trade-in valued</span>
                      </>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5 text-yellow-600" />
                        <span className="text-xs text-yellow-600">Trade-in pending</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Contact */}
        {deal.contact && (
          <>
            <CollapsibleProfileSection title="Contact" icon={User} defaultOpen={true}>
              <div className="pl-6">
                <Link
                  to={`/contacts/${deal.contactId}`}
                  className="flex items-center gap-2 p-2 rounded-md hover:bg-muted transition-colors"
                >
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-primary/10 text-primary text-xs">
                      {deal.contact.firstName?.[0]}
                      {deal.contact.lastName?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">
                      {deal.contact.firstName} {deal.contact.lastName}
                    </p>
                    {deal.contact.email && (
                      <p className="text-xs text-muted-foreground truncate">{deal.contact.email}</p>
                    )}
                  </div>
                </Link>
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Company */}
        {deal.company && (
          <>
            <CollapsibleProfileSection title="Company" icon={Building2} defaultOpen={false}>
              <div className="pl-6">
                <Link
                  to={`/companies/${deal.companyId}`}
                  className="flex items-center gap-2 p-2 rounded-md hover:bg-muted transition-colors"
                >
                  <div className="h-8 w-8 rounded-md bg-muted flex items-center justify-center">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{deal.company.name}</p>
                  </div>
                </Link>
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Vehicle (Automotive only) */}
        {isAutomotive && deal.vehicle && (
          <>
            <CollapsibleProfileSection title="Vehicle" icon={Car} defaultOpen={true}>
              <div className="pl-6">
                <Link
                  to={`/vehicles/${deal.vehicleId}`}
                  className="flex items-center gap-2 p-2 rounded-md hover:bg-muted transition-colors"
                >
                  <div className="h-8 w-8 rounded-md bg-muted flex items-center justify-center">
                    <Car className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">
                      {deal.vehicle.year} {deal.vehicle.make} {deal.vehicle.model}
                    </p>
                    <p className="text-xs text-muted-foreground">Stock: {deal.vehicle.stockNumber}</p>
                  </div>
                </Link>
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Owner & Details */}
        <CollapsibleProfileSection title="Details" defaultOpen={false}>
          <div className="space-y-3 pl-6">
            <ProfileField label="Owner" value={`${deal.owner?.firstName} ${deal.owner?.lastName}`} icon={User} />
            <ProfileField label="Pipeline" value={deal.pipeline?.name || 'Unknown'} />
            <ProfileField
              label="Expected Close"
              value={deal.expectedCloseDate ? formatDate(deal.expectedCloseDate) : 'Not set'}
              icon={Calendar}
            />
            <Separator className="my-2" />
            <ProfileField label="Created" value={formatDate(deal.createdAt)} icon={Calendar} />
          </div>
        </CollapsibleProfileSection>
      </div>
    </div>
  )
}
