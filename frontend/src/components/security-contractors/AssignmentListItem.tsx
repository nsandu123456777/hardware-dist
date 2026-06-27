// Phase 8.5 — compact row used in Current / Upcoming / History lists on the
// contractor detail page. Tight density: single row, all key info inline.

import { Link } from 'react-router-dom'
import { AlertTriangle, Target } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { AssignmentStatusBadge } from '@/components/security-assignments/AssignmentStatusBadge'
import {
  CONTRACTOR_ROLE_LABELS,
  type AssignmentStatusValue,
  type ContractorRoleValue,
} from '@/types/assignment'
import type { ContractorAssignmentRow } from '@/types/contractor'

function formatRange(startAt: string, endAt: string): string {
  const s = new Date(startAt)
  const e = new Date(endAt)
  const sameDay = s.toDateString() === e.toDateString()
  const fmtDate = (d: Date) =>
    d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })
  const fmtTime = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  if (sameDay) return `${fmtDate(s)} · ${fmtTime(s)} → ${fmtTime(e)}`
  return `${fmtDate(s)} ${fmtTime(s)} → ${fmtDate(e)} ${fmtTime(e)}`
}

interface AssignmentListItemProps {
  assignment: ContractorAssignmentRow
}

export function AssignmentListItem({ assignment }: AssignmentListItemProps) {
  const stageColor = assignment.dealStageColor ?? '#64748b'
  return (
    <Link
      to={`/security/jobs/${assignment.dealId}?tab=assignments`}
      className="flex items-center gap-3 rounded-md border bg-card px-3 py-2 text-sm transition-colors hover:border-primary/40 hover:bg-accent/30"
    >
      <div
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: stageColor }}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium leading-tight">{assignment.dealName}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {CONTRACTOR_ROLE_LABELS[assignment.role as ContractorRoleValue] ?? assignment.role}
          {assignment.dealStageName && (
            <>
              {' · '}
              <span style={{ color: stageColor }}>{assignment.dealStageName}</span>
            </>
          )}
        </p>
      </div>
      <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">
        {formatRange(assignment.startAt, assignment.endAt)}
      </span>
      {assignment.firearm && (
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Target className="h-3 w-3" aria-hidden />
                {assignment.firearm.make} {assignment.firearm.model}
              </span>
            </TooltipTrigger>
            <TooltipContent className="text-xs">
              Carrying {assignment.firearm.make} {assignment.firearm.model} · serial {assignment.firearm.serialNumber}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
      {assignment.isOverride && (
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex items-center gap-1 rounded-sm border border-red-300 bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                <AlertTriangle className="h-3 w-3" aria-hidden />
                Double-booked
              </span>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs space-y-1 text-xs">
              <p className="font-semibold">Double-booking acknowledged</p>
              {assignment.overrideReason ? (
                <p className="text-muted-foreground">
                  <span className="font-medium text-foreground">Reason:</span> {assignment.overrideReason}
                </p>
              ) : (
                <p className="text-muted-foreground">No reason recorded.</p>
              )}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
      <AssignmentStatusBadge status={assignment.status as AssignmentStatusValue} />
    </Link>
  )
}
