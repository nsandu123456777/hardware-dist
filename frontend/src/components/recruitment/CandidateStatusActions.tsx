// Status-aware action buttons for CandidateDetail — Phase R.4.
//
// Renders the operator actions allowed for the candidate's current status.
// Each button kicks the candidate to the next status via /transition; some
// require a reason captured via a confirmation dialog.

import { useState } from 'react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { CheckCircle2, AlertCircle, FileWarning, Fingerprint, Ban } from 'lucide-react'
import { useTransitionCandidate, useUpdateCandidate } from '@/hooks/api/useRecruitment'
import type { RecruitmentCandidate, RecruitmentCandidateStatus } from '@/types/recruitment'

interface ActionDef {
  key: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  toStatus: RecruitmentCandidateStatus
  requiresReason: boolean
  reasonField?: 'rejectionReason' | 'doNotUseReason'
  reasonPrompt?: string
  variant?: 'default' | 'destructive' | 'outline'
  description?: string
}

// Action mapping. Mirrors the spec in the R.4 briefing: which buttons appear
// depends on the candidate's current status.
const ACTIONS_BY_STATUS: Record<RecruitmentCandidateStatus, ActionDef[]> = {
  pending_review: [
    {
      key: 'approve-call-in',
      label: 'Approve & Call In',
      icon: CheckCircle2,
      toStatus: 'called_in',
      requiresReason: false,
    },
    {
      key: 'flag',
      label: 'Flag for Review',
      icon: FileWarning,
      toStatus: 'flagged_for_review',
      requiresReason: false,
      variant: 'outline',
    },
    {
      key: 'reject',
      label: 'Reject',
      icon: AlertCircle,
      toStatus: 'rejected',
      requiresReason: true,
      reasonField: 'rejectionReason',
      reasonPrompt: 'Why is this candidate being rejected?',
      variant: 'destructive',
    },
  ],
  flagged_for_review: [
    {
      key: 'override-approve',
      label: 'Override & Approve',
      icon: CheckCircle2,
      toStatus: 'called_in',
      requiresReason: true,
      reasonField: 'rejectionReason', // stored in notes via transition; we pass it as the notes
      reasonPrompt:
        'Why are you overriding the flagged criteria? This is captured in the status history.',
      description: 'Bypass the failed criteria and call the candidate in for interview.',
    },
    {
      key: 'reject',
      label: 'Reject',
      icon: AlertCircle,
      toStatus: 'rejected',
      requiresReason: true,
      reasonField: 'rejectionReason',
      reasonPrompt: 'Why is this candidate being rejected?',
      variant: 'destructive',
    },
  ],
  called_in: [
    {
      key: 'fingerprint-cleared',
      label: 'Mark Fingerprint Cleared',
      icon: Fingerprint,
      toStatus: 'awaiting_assessment',
      requiresReason: false,
    },
    {
      key: 'criminal-record-found',
      label: 'Mark Criminal Record Found',
      icon: Ban,
      toStatus: 'do_not_use',
      requiresReason: true,
      reasonField: 'doNotUseReason',
      reasonPrompt: 'Capture the reason this candidate cannot be used (criminal record details).',
      variant: 'destructive',
    },
  ],
  // Read-only states intentionally produce no actions.
  awaiting_assessment: [],
  grouped: [],
  assessment_booked: [],
  rejected: [],
  do_not_use: [],
  passed_assessment: [],
}

interface CandidateStatusActionsProps {
  candidate: RecruitmentCandidate
}

export function CandidateStatusActions({ candidate }: CandidateStatusActionsProps) {
  const actions = ACTIONS_BY_STATUS[candidate.status]
  const transition = useTransitionCandidate()
  const updateCandidate = useUpdateCandidate()
  const [openAction, setOpenAction] = useState<ActionDef | null>(null)
  const [reason, setReason] = useState('')

  if (actions.length === 0) {
    return (
      <div className="rounded-md border border-dashed bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
        No actions available — this candidate is in a read-only state.
        {candidate.status === 'awaiting_assessment' && ' Awaiting assessment group formation (R.5).'}
        {candidate.status === 'passed_assessment' && candidate.promotedContractorProfileId && (
          <span className="ml-1">
            Promoted to manpower record{' '}
            <a
              className="underline hover:text-foreground"
              href={`/security/contractors/${candidate.promotedContractorProfileId}`}
            >
              view contractor →
            </a>
          </span>
        )}
        {candidate.rejectionReason && candidate.status === 'rejected' && (
          <p className="mt-1.5">
            <span className="font-medium">Reason:</span> {candidate.rejectionReason}
          </p>
        )}
        {candidate.doNotUseReason && candidate.status === 'do_not_use' && (
          <p className="mt-1.5">
            <span className="font-medium">Reason:</span> {candidate.doNotUseReason}
          </p>
        )}
      </div>
    )
  }

  const runTransition = (action: ActionDef, reasonText: string | null) => {
    const commit = () =>
      transition.mutate(
        { id: candidate.id, toStatus: action.toStatus, notes: reasonText ?? undefined },
        {
          onSuccess: () => {
            toast.success(`Candidate moved to "${action.toStatus.replace(/_/g, ' ')}"`)
            setOpenAction(null)
            setReason('')
          },
          onError: (err) => toast.error(getApiErrorMessage(err, 'Transition failed')),
        }
      )

    // Persist the reason onto the candidate row first when a dedicated field
    // exists so it survives outside of the status-history notes (the
    // CandidateDetail header reads rejectionReason / doNotUseReason directly).
    if (action.requiresReason && action.reasonField && reasonText) {
      updateCandidate.mutate(
        { id: candidate.id, data: { [action.reasonField]: reasonText } as never },
        {
          onSuccess: commit,
          onError: (err) => toast.error(getApiErrorMessage(err, 'Saving reason failed')),
        }
      )
    } else {
      commit()
    }
  }

  const handleClick = (action: ActionDef) => {
    if (action.requiresReason) {
      setOpenAction(action)
      setReason('')
    } else {
      runTransition(action, null)
    }
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => {
          const Icon = action.icon
          return (
            <Button
              key={action.key}
              variant={action.variant ?? 'default'}
              size="sm"
              onClick={() => handleClick(action)}
              disabled={transition.isPending || updateCandidate.isPending}
            >
              <Icon className="mr-1.5 h-4 w-4" />
              {action.label}
            </Button>
          )
        })}
      </div>

      <Dialog
        open={!!openAction}
        onOpenChange={(open) => {
          if (!open) {
            setOpenAction(null)
            setReason('')
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{openAction?.label}</DialogTitle>
            <DialogDescription>{openAction?.description ?? openAction?.reasonPrompt}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="action-reason">Reason</Label>
            <Textarea
              id="action-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              placeholder="Type a reason…"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setOpenAction(null)
                setReason('')
              }}
              disabled={transition.isPending}
            >
              Cancel
            </Button>
            <Button
              variant={openAction?.variant === 'destructive' ? 'destructive' : 'default'}
              onClick={() => openAction && runTransition(openAction, reason.trim())}
              disabled={!reason.trim() || transition.isPending}
            >
              {transition.isPending ? 'Saving…' : 'Confirm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
