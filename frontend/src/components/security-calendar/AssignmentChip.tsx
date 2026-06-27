import { Link } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { CONTRACTOR_ROLE_LABELS, type Assignment } from '@/types/assignment'
import type { PsiraGrade } from '@/types/contractor'
import { cn } from '@/utils/cn'

// Rank palette (matches PsiraGradeBadge). A = darkest authority, E = muted.
// Background classes; text is white on the dark grades, slate on the light.
const PSIRA_BG: Record<PsiraGrade | 'none', string> = {
  A: 'bg-slate-900 text-slate-50',
  B: 'bg-slate-700 text-slate-50',
  C: 'bg-slate-400 text-slate-900',
  D: 'bg-slate-300 text-slate-700',
  E: 'bg-slate-200 text-slate-600',
  none: 'bg-muted text-muted-foreground',
}

/**
 * Phase 8.4 — three-way conflict signal:
 *   - 'override': red ring + AlertTriangle. Deliberate double-booking, the
 *     operator made this call and the reason is captured in overrideReason.
 *   - 'unexpected': amber dashed outline + small dot. Overlap exists but
 *     neither side is flagged as override — legacy data or a bug.
 *   - 'none': neutral, no ring.
 */
export type AssignmentChipKind = 'override' | 'unexpected' | 'none'

interface AssignmentChipProps {
  assignment: Assignment
  kind?: AssignmentChipKind
}

function initials(firstName: string, lastName: string): string {
  return `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase() || '??'
}

function fmtTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function AssignmentChip({ assignment, kind = 'none' }: AssignmentChipProps) {
  const c = assignment.contractor
  const grade: PsiraGrade | 'none' = c?.psiraGrade ?? 'none'
  const inits = c ? initials(c.firstName, c.lastName) : '??'
  const name = c ? `${c.firstName} ${c.lastName}` : 'Unknown'
  const role = CONTRACTOR_ROLE_LABELS[assignment.role]

  const isOverride = kind === 'override'
  const isUnexpected = kind === 'unexpected'

  const chipBody = (
    <span
      className={cn(
        'relative inline-flex h-6 min-w-6 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums px-1.5',
        PSIRA_BG[grade],
        // Override — strong red signal, the operator deliberately did this and
        // the reason is captured in overrideReason (shown in the tooltip).
        isOverride && 'ring-2 ring-red-500 ring-offset-1 ring-offset-card',
        // Unexpected — softer amber dashed outline; "investigate, don't panic".
        isUnexpected &&
          'ring-2 ring-dashed ring-amber-500/80 ring-offset-1 ring-offset-card'
      )}
    >
      {inits}
      {isOverride && (
        <AlertTriangle
          className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-red-500 p-0.5 text-white"
          aria-hidden
        />
      )}
      {isUnexpected && (
        <span
          className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-500 ring-1 ring-card"
          aria-hidden
        />
      )}
    </span>
  )

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {c ? (
          <Link to={`/security/contractors/${c.id}`} aria-label={`${name} — ${role}`}>
            {chipBody}
          </Link>
        ) : (
          <span>{chipBody}</span>
        )}
      </TooltipTrigger>
      <TooltipContent className="max-w-xs space-y-1 text-xs">
        {isOverride && (
          <span className="inline-block rounded-sm bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-800 dark:bg-red-950/60 dark:text-red-200">
            Double-booked
          </span>
        )}
        <p className="font-semibold">{name}</p>
        <p className="text-muted-foreground">{role}</p>
        <p className="tabular-nums">
          {fmtTime(assignment.startAt)} → {fmtTime(assignment.endAt)}
        </p>
        <p className="text-muted-foreground capitalize">Status: {assignment.status.replace('_', ' ')}</p>
        {isOverride && assignment.overrideReason && (
          <p className="rounded-sm bg-muted px-1.5 py-1 text-muted-foreground">
            <span className="font-medium text-foreground">Reason:</span> {assignment.overrideReason}
          </p>
        )}
        {isUnexpected && (
          <p className="rounded-sm bg-amber-100 px-1 py-0.5 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
            Unexpected overlap — no override reason recorded
          </p>
        )}
      </TooltipContent>
    </Tooltip>
  )
}
