/**
 * ApprovalStage Component
 *
 * Stage 3: Manager approval workflow.
 */

import { CheckCircle, XCircle, Clock, AlertTriangle } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { WorkflowField, WorkflowFieldGrid } from './WorkflowField'
import { StageSection } from './StageSection'
import { formatCurrency } from '@/lib/currency'
import { formatDate } from '@/utils/format'
import { useRequestApproval, useApproveTradeIn, useRejectTradeIn } from '@/hooks/api/useTradeIns'
import { toast } from 'sonner'
import type { TradeIn } from '@/types/trade-in'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'
import type { TradeInSettings } from '@/types/tenant-settings'

interface ApprovalStageProps {
  tradeIn: TradeIn
  stage: StageInfo
  settings: TradeInSettings
  onFieldChange: (field: string, value: unknown) => void
}

export function ApprovalStage({ tradeIn, stage, settings, onFieldChange }: ApprovalStageProps) {
  const requestApprovalMutation = useRequestApproval()
  const approveMutation = useApproveTradeIn()
  const rejectMutation = useRejectTradeIn()

  const handleRequestApproval = async () => {
    try {
      const result = await requestApprovalMutation.mutateAsync(tradeIn.id)
      if (result.autoApproved) {
        toast.success('Trade-in auto-approved (below threshold)')
      } else {
        toast.success('Approval requested - managers notified')
      }
    } catch {
      toast.error('Failed to request approval')
    }
  }

  const handleApprove = async () => {
    try {
      await approveMutation.mutateAsync({ id: tradeIn.id })
      toast.success('Trade-in approved')
    } catch {
      toast.error('Failed to approve trade-in')
    }
  }

  const handleReject = async () => {
    const reason = prompt('Enter rejection reason:')
    if (!reason) return

    try {
      await rejectMutation.mutateAsync({ id: tradeIn.id, reason })
      toast.success('Trade-in rejected')
    } catch {
      toast.error('Failed to reject trade-in')
    }
  }

  const isPending = requestApprovalMutation.isPending || approveMutation.isPending || rejectMutation.isPending

  // Determine approval status display
  const renderStatusContent = () => {
    switch (tradeIn.status) {
      case 'APPRAISED':
        return (
          <PendingRequestContent
            tradeIn={tradeIn}
            settings={settings}
            onRequest={handleRequestApproval}
            isPending={isPending}
          />
        )

      case 'PENDING_APPROVAL':
        return (
          <AwaitingApprovalContent
            tradeIn={tradeIn}
            onApprove={handleApprove}
            onReject={handleReject}
            isPending={isPending}
          />
        )

      case 'APPROVED':
        return <ApprovedContent tradeIn={tradeIn} onFieldChange={onFieldChange} />

      case 'REJECTED':
        return <RejectedContent tradeIn={tradeIn} />

      default:
        return null
    }
  }

  return <StageSection stage={stage}>{renderStatusContent()}</StageSection>
}

// Sub-components for different states

function PendingRequestContent({
  tradeIn,
  settings,
  onRequest,
  isPending,
}: {
  tradeIn: TradeIn
  settings: TradeInSettings
  onRequest: () => void
  isPending: boolean
}) {
  const threshold = settings.approvalThreshold
  const offeredValue = tradeIn.offeredValue || 0
  const willAutoApprove = threshold !== null && offeredValue <= threshold

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 p-4">
        <div className="flex items-start gap-3">
          <Clock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-amber-800 dark:text-amber-200">Ready for Approval</p>
            <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
              Appraisal complete. Submit for manager approval to proceed.
            </p>
          </div>
        </div>
      </div>

      {/* Value Summary */}
      <div className="rounded-lg bg-muted/30 p-4">
        <div className="flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Offered Value</span>
          <span className="text-lg font-semibold">{formatCurrency(offeredValue, tradeIn.currency)}</span>
        </div>

        {threshold !== null && (
          <div className="flex justify-between items-center mt-2 pt-2 border-t">
            <span className="text-xs text-muted-foreground">Auto-approve threshold</span>
            <span className="text-xs">{formatCurrency(threshold, tradeIn.currency)}</span>
          </div>
        )}

        {willAutoApprove && (
          <div className="mt-3 text-xs text-green-600 flex items-center gap-1">
            <CheckCircle className="h-3.5 w-3.5" />
            Below threshold - will be auto-approved
          </div>
        )}
      </div>

      <Button onClick={onRequest} disabled={isPending} className="w-full">
        {isPending ? 'Submitting...' : willAutoApprove ? 'Submit (Auto-Approve)' : 'Request Manager Approval'}
      </Button>
    </div>
  )
}

function AwaitingApprovalContent({
  tradeIn,
  onApprove,
  onReject,
  isPending,
}: {
  tradeIn: TradeIn
  onApprove: () => void
  onReject: () => void
  isPending: boolean
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-blue-200 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-800 p-4">
        <div className="flex items-start gap-3">
          <Clock className="h-5 w-5 text-blue-600 shrink-0 mt-0.5 animate-pulse" />
          <div>
            <p className="text-sm font-medium text-blue-800 dark:text-blue-200">Awaiting Manager Approval</p>
            <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
              This trade-in is pending approval from a manager.
            </p>
          </div>
        </div>
      </div>

      {/* Value Display */}
      <div className="rounded-lg bg-muted/30 p-4">
        <div className="flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Offered Value</span>
          <span className="text-lg font-semibold">{formatCurrency(tradeIn.offeredValue || 0, tradeIn.currency)}</span>
        </div>
      </div>

      {/* Approval Actions - only show if user is a manager */}
      <div className="flex gap-2">
        <Button variant="outline" onClick={onReject} disabled={isPending} className="flex-1">
          <XCircle className="h-4 w-4 mr-1.5" />
          Reject
        </Button>
        <Button onClick={onApprove} disabled={isPending} className="flex-1">
          <CheckCircle className="h-4 w-4 mr-1.5" />
          Approve
        </Button>
      </div>
    </div>
  )
}

function ApprovedContent({
  tradeIn,
  onFieldChange,
}: {
  tradeIn: TradeIn
  onFieldChange: (field: string, value: unknown) => void
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-green-200 bg-green-50 dark:bg-green-900/20 dark:border-green-800 p-4">
        <div className="flex items-start gap-3">
          <CheckCircle className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-green-800 dark:text-green-200">Approved</p>
            <p className="text-sm text-green-700 dark:text-green-300 mt-1">
              This trade-in has been approved. Enter the final accepted value.
            </p>
          </div>
        </div>
      </div>

      {/* Value Summary */}
      <div className="rounded-lg bg-muted/30 p-4 space-y-2">
        <div className="flex justify-between items-center">
          <span className="text-sm text-muted-foreground">Offered Value</span>
          <span className="text-sm">{formatCurrency(tradeIn.offeredValue || 0, tradeIn.currency)}</span>
        </div>
        {tradeIn.marketValue && (
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Market Value</span>
            <span className="text-sm">{formatCurrency(tradeIn.marketValue, tradeIn.currency)}</span>
          </div>
        )}
      </div>

      {/* Accepted Value Input */}
      <WorkflowFieldGrid>
        <WorkflowField
          label="Accepted Value"
          htmlFor="acceptedValue"
          required
          complete={tradeIn.acceptedValue !== null}
          description="Final agreed value with customer"
        >
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">R</span>
            <Input
              id="acceptedValue"
              type="number"
              defaultValue={tradeIn.acceptedValue || tradeIn.offeredValue || ''}
              onBlur={(e) => onFieldChange('acceptedValue', e.target.value ? parseFloat(e.target.value) : null)}
              placeholder="0"
            />
          </div>
        </WorkflowField>
      </WorkflowFieldGrid>

      {tradeIn.acceptedValue && (
        <div className="text-center py-2">
          <Badge variant="secondary" className="text-sm">
            Final Value: {formatCurrency(tradeIn.acceptedValue, tradeIn.currency)}
          </Badge>
        </div>
      )}
    </div>
  )
}

function RejectedContent({ tradeIn }: { tradeIn: TradeIn }) {
  // Find rejection activity for reason
  const rejectionActivity = tradeIn.activities?.find((a) => a.type === 'REJECTED')
  const rejectionReason = (rejectionActivity?.metadata as { reason?: string })?.reason

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800 p-4">
        <div className="flex items-start gap-3">
          <XCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-red-800 dark:text-red-200">Rejected</p>
            <p className="text-sm text-red-700 dark:text-red-300 mt-1">
              This trade-in was rejected and requires review.
            </p>
          </div>
        </div>
      </div>

      {rejectionReason && (
        <div className="rounded-lg border border-dashed p-3">
          <p className="text-xs font-medium text-muted-foreground mb-1">Rejection Reason</p>
          <p className="text-sm">{rejectionReason}</p>
        </div>
      )}

      {rejectionActivity && (
        <p className="text-xs text-muted-foreground text-center">
          Rejected on {formatDate(rejectionActivity.createdAt)}
          {rejectionActivity.userName && ` by ${rejectionActivity.userName}`}
        </p>
      )}

      <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 p-3 flex items-start gap-2">
        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
        <p className="text-xs text-amber-700 dark:text-amber-300">
          Review the appraisal and resubmit for approval, or cancel this trade-in.
        </p>
      </div>
    </div>
  )
}
