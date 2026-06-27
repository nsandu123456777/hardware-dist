/**
 * CompletionStage Component
 *
 * Stage 5: Final disposition - convert to inventory or link to deal.
 */

import { Car, FileText, CheckCircle, ExternalLink, AlertCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { StageSection } from './StageSection'
import { formatCurrency } from '@/lib/currency'
import { formatDate } from '@/utils/format'
import { useConvertTradeIn } from '@/hooks/api/useTradeIns'
import { toast } from 'sonner'
import type { TradeIn } from '@/types/trade-in'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'
import type { TradeInSettings } from '@/types/tenant-settings'

interface CompletionStageProps {
  tradeIn: TradeIn
  stage: StageInfo
  settings: TradeInSettings
}

export function CompletionStage({ tradeIn, stage, settings }: CompletionStageProps) {
  const convertMutation = useConvertTradeIn()

  const handleConvert = async () => {
    if (!confirm('Convert this trade-in to an inventory vehicle?')) return

    try {
      const result = await convertMutation.mutateAsync(tradeIn.id)
      toast.success(`Converted to vehicle ${result.vehicle.stockNumber}`)
    } catch {
      toast.error('Failed to convert trade-in')
    }
  }

  // Check if ready for completion
  const canComplete = tradeIn.status === 'APPROVED' && !tradeIn.convertedVehicleId

  // Check for blocking requirements
  const blockingRequirements: string[] = []
  if (settings.requireFinanceClearance && tradeIn.hasOutstandingFinance && tradeIn.clearanceStatus !== 'CLEARED') {
    blockingRequirements.push('Finance clearance required')
  }
  if (settings.requireRoadworthy && !tradeIn.convertedVehicleId) {
    // This would need a roadworthy field on the trade-in
    // For now we'll just show the requirement
  }

  const isBlocked = blockingRequirements.length > 0

  return (
    <StageSection stage={stage}>
      {tradeIn.status === 'COMPLETED' ? (
        <CompletedContent tradeIn={tradeIn} />
      ) : tradeIn.convertedVehicleId ? (
        <ConvertedContent tradeIn={tradeIn} />
      ) : canComplete ? (
        <ReadyToCompleteContent
          tradeIn={tradeIn}
          settings={settings}
          isBlocked={isBlocked}
          blockingRequirements={blockingRequirements}
          onConvert={handleConvert}
          isPending={convertMutation.isPending}
        />
      ) : (
        <PendingContent tradeIn={tradeIn} />
      )}
    </StageSection>
  )
}

function CompletedContent({ tradeIn }: { tradeIn: TradeIn }) {
  const completedActivity = tradeIn.activities?.find(
    (a) => a.type === 'STATUS_CHANGED' && (a.metadata as { newStatus?: string })?.newStatus === 'COMPLETED'
  )

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-green-200 bg-green-50 dark:bg-green-900/20 dark:border-green-800 p-6 text-center">
        <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-3" />
        <h4 className="text-lg font-semibold text-green-800 dark:text-green-200">Trade-In Completed</h4>
        <p className="text-sm text-green-700 dark:text-green-300 mt-1">This trade-in has been fully processed.</p>
      </div>

      {/* Summary */}
      <div className="rounded-lg bg-muted/30 p-4 space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Final Value</span>
          <span className="font-semibold">
            {formatCurrency(tradeIn.acceptedValue || tradeIn.offeredValue || 0, tradeIn.currency)}
          </span>
        </div>

        {completedActivity && (
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Completed</span>
            <span>{formatDate(completedActivity.createdAt)}</span>
          </div>
        )}

        {tradeIn.convertedVehicle && (
          <div className="pt-2 border-t">
            <Button variant="outline" size="sm" className="w-full" asChild>
              <Link to={`/vehicles/${tradeIn.convertedVehicleId}`}>
                <Car className="h-4 w-4 mr-2" />
                View Vehicle: {tradeIn.convertedVehicle.stockNumber}
                <ExternalLink className="h-3 w-3 ml-2" />
              </Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

function ConvertedContent({ tradeIn }: { tradeIn: TradeIn }) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-800 p-4">
        <div className="flex items-start gap-3">
          <Car className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-blue-800 dark:text-blue-200">Converted to Inventory</p>
            <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
              This trade-in has been added to your vehicle inventory.
            </p>
          </div>
        </div>
      </div>

      {tradeIn.convertedVehicle && (
        <div className="rounded-lg bg-muted/30 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Stock #{tradeIn.convertedVehicle.stockNumber}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {tradeIn.year} {tradeIn.make} {tradeIn.model}
              </p>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to={`/vehicles/${tradeIn.convertedVehicleId}`}>
                <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                View Vehicle
              </Link>
            </Button>
          </div>
        </div>
      )}

      {/* Still need to mark as complete */}
      {tradeIn.status !== 'COMPLETED' && (
        <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 p-3 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700 dark:text-amber-300">
            Vehicle created. Mark this trade-in as complete when all paperwork is finalized.
          </p>
        </div>
      )}
    </div>
  )
}

function ReadyToCompleteContent({
  tradeIn,
  settings,
  isBlocked,
  blockingRequirements,
  onConvert,
  isPending,
}: {
  tradeIn: TradeIn
  settings: TradeInSettings
  isBlocked: boolean
  blockingRequirements: string[]
  onConvert: () => void
  isPending: boolean
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-green-200 bg-green-50 dark:bg-green-900/20 dark:border-green-800 p-4">
        <div className="flex items-start gap-3">
          <CheckCircle className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-green-800 dark:text-green-200">Ready for Completion</p>
            <p className="text-sm text-green-700 dark:text-green-300 mt-1">Trade-in approved. Choose how to proceed.</p>
          </div>
        </div>
      </div>

      {/* Blocking Requirements */}
      {isBlocked && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-900/20 p-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-800 dark:text-amber-200">Requirements Pending</p>
              <ul className="mt-1 text-xs text-amber-700 dark:text-amber-300 space-y-0.5">
                {blockingRequirements.map((req, i) => (
                  <li key={i}>• {req}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Value Summary */}
      <div className="rounded-lg bg-muted/30 p-4">
        <div className="flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Accepted Value</span>
          <span className="text-lg font-semibold">
            {formatCurrency(tradeIn.acceptedValue || tradeIn.offeredValue || 0, tradeIn.currency)}
          </span>
        </div>
      </div>

      {/* SA Compliance Checklist */}
      {(settings.requireRoadworthy || settings.enforceNatisDeadline) && (
        <div className="rounded-lg border p-3 space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">SA Compliance</p>

          {settings.requireRoadworthy && (
            <div className="flex items-center gap-2 text-sm">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span>Roadworthy certificate required (valid {settings.roadworthyValidityDays} days)</span>
            </div>
          )}

          {settings.enforceNatisDeadline && (
            <div className="flex items-center gap-2 text-sm">
              <AlertCircle className="h-4 w-4 text-amber-500" />
              <span>NaTIS transfer within 21 days</span>
            </div>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Button onClick={onConvert} disabled={isPending || isBlocked} className="w-full">
          <Car className="h-4 w-4 mr-2" />
          {isPending ? 'Converting...' : 'Convert to Inventory'}
        </Button>

        <Button variant="outline" className="w-full" disabled>
          <FileText className="h-4 w-4 mr-2" />
          Complete Without Converting
        </Button>
      </div>

      <p className="text-xs text-muted-foreground text-center">
        Converting will create a new vehicle in your inventory with this trade-in's details.
      </p>
    </div>
  )
}

function PendingContent({ tradeIn }: { tradeIn: TradeIn }) {
  return (
    <div className="text-center py-8">
      <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
        <CheckCircle className="h-6 w-6 text-muted-foreground" />
      </div>
      <p className="text-sm text-muted-foreground">Complete previous stages to unlock completion options.</p>
      {tradeIn.status === 'REJECTED' && (
        <Badge variant="destructive" className="mt-2">
          Rejected - Review Required
        </Badge>
      )}
      {tradeIn.status === 'CANCELLED' && (
        <Badge variant="outline" className="mt-2">
          Cancelled
        </Badge>
      )}
    </div>
  )
}
