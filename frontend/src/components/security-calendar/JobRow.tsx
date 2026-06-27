import { Link } from 'react-router-dom'
import { cn } from '@/utils/cn'
import type { Assignment } from '@/types/assignment'
import { AssignmentChip } from './AssignmentChip'

interface JobRowProps {
  /** The deal this row represents — derived from any of its assignments. */
  dealId: string
  dealName: string
  stageName: string
  stageColor: string | null
  branchName: string | null
  /** Assignments for this deal in the visible window. Determines bar extent. */
  assignments: Assignment[]
  /** Window bounds — used to position the bar within the timeline. */
  windowFromIso: string
  windowToIso: string
  /** Phase 8.4: assignment ids deliberately marked as overrides
   * (isOverride=true). The chip shows a red ring + AlertTriangle. */
  overrideAssignmentIds: Set<string>
  /** Phase 8.4: assignment ids in an unexpected non-override overlap pair.
   * The chip shows an amber dashed outline — a softer "investigate" signal. */
  unexpectedOverlapAssignmentIds: Set<string>
}

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n))
}

export function JobRow({
  dealId,
  dealName,
  stageName,
  stageColor,
  branchName,
  assignments,
  windowFromIso,
  windowToIso,
  overrideAssignmentIds,
  unexpectedOverlapAssignmentIds,
}: JobRowProps) {
  const windowFrom = new Date(windowFromIso).getTime()
  const windowTo = new Date(windowToIso).getTime()
  const windowSpan = windowTo - windowFrom

  // Derive the bar extent: earliest startAt → latest endAt across all
  // assignments in this row (clamped to the visible window).
  const rawStart = Math.min(...assignments.map((a) => new Date(a.startAt).getTime()))
  const rawEnd = Math.max(...assignments.map((a) => new Date(a.endAt).getTime()))
  const start = clamp(rawStart, windowFrom, windowTo)
  const end = clamp(rawEnd, windowFrom, windowTo)
  const leftPct = ((start - windowFrom) / windowSpan) * 100
  const widthPct = Math.max(((end - start) / windowSpan) * 100, 1.5) // floor for visibility

  const stageBg = stageColor ?? '#64748b'

  return (
    <div className="grid grid-cols-[280px_1fr] border-b">
      {/* Sticky left column — job identity */}
      <div className="border-r bg-card/60 p-3">
        <Link
          to={`/security/jobs/${dealId}?tab=assignments`}
          className="block text-sm font-semibold leading-tight hover:underline"
        >
          {dealName}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span
            className="inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 font-medium"
            style={{ backgroundColor: `${stageBg}22`, color: stageBg, border: `1px solid ${stageBg}55` }}
          >
            <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: stageBg }} />
            {stageName}
          </span>
          {branchName && <span className="text-muted-foreground">· {branchName}</span>}
          <span className="text-muted-foreground">· {assignments.length} contractor{assignments.length === 1 ? '' : 's'}</span>
        </div>
      </div>

      {/* Right column — the bar + chip row */}
      <div className="relative min-h-[72px] py-2">
        {/* The bar */}
        <Link
          to={`/security/jobs/${dealId}?tab=assignments`}
          className={cn(
            'absolute top-2 h-5 rounded-sm transition-opacity hover:opacity-90',
            'shadow-sm'
          )}
          style={{
            left: `${leftPct}%`,
            width: `${widthPct}%`,
            backgroundColor: `${stageBg}cc`,
            borderLeft: `3px solid ${stageBg}`,
          }}
          title={`${dealName} — ${stageName}`}
        />
        {/* Chip stack underneath */}
        <div className="absolute left-2 top-9 flex flex-wrap items-center gap-1 pr-2">
          {assignments.map((a) => {
            const kind = overrideAssignmentIds.has(a.id)
              ? 'override'
              : unexpectedOverlapAssignmentIds.has(a.id)
                ? 'unexpected'
                : 'none'
            return <AssignmentChip key={a.id} assignment={a} kind={kind} />
          })}
        </div>
      </div>
    </div>
  )
}
