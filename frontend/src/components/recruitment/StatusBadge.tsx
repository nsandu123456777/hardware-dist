// Recruitment status badge — Phase R.4.
//
// Mirrors the existing ContractorStatusBadge surface (small inline badge,
// status-driven colour). Colour mapping aligns with the platform signal
// hierarchy from Phase 8.4:
//   red   = terminal-negative (rejected, do_not_use)
//   amber = needs operator attention (flagged_for_review)
//   blue  = active funnel (called_in, awaiting_assessment, grouped, booked)
//   green = success terminal (passed_assessment)
//   grey  = neutral / starting (pending_review)

import { cn } from '@/utils/cn'
import { RECRUITMENT_STATUS_LABEL, type RecruitmentCandidateStatus } from '@/types/recruitment'

const TONE: Record<RecruitmentCandidateStatus, string> = {
  pending_review: 'bg-muted text-muted-foreground border-muted',
  flagged_for_review: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-900/50',
  rejected: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-900/50',
  called_in: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-900/50',
  do_not_use: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-900/50',
  awaiting_assessment: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-900/50',
  grouped: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-900/50',
  assessment_booked: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-900/50',
  passed_assessment: 'bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-900/50',
}

interface Props {
  status: RecruitmentCandidateStatus
  size?: 'sm' | 'md'
  className?: string
}

export function StatusBadge({ status, size = 'sm', className }: Props) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border font-medium',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-0.5 text-sm',
        TONE[status],
        className
      )}
    >
      {RECRUITMENT_STATUS_LABEL[status]}
    </span>
  )
}
