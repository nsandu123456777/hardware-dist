/**
 * CalendarJobTable — a job-management table beneath the operations timeline.
 * One row per job showing allocated personnel, allocated firearm(s) and the
 * deployment window. Rows expand to reveal every assignment in detail.
 */
import { Fragment, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronRight, Crosshair, Users } from 'lucide-react'
import { CONTRACTOR_ROLE_LABELS } from '@/types/assignment'
import type { Assignment } from '@/types/assignment'
import { cn } from '@/utils/cn'

interface JobGroup {
  dealId: string
  dealName: string
  stageName: string
  stageColor: string | null
  branchName: string | null
  assignments: Assignment[]
  contractorIds: Set<string>
  firearmCount: number
  earliest: number
  latest: number
}

function group(assignments: Assignment[]): JobGroup[] {
  const map = new Map<string, JobGroup>()
  for (const a of assignments) {
    if (!a.deal) continue
    const start = new Date(a.startAt).getTime()
    const end = new Date(a.endAt).getTime()
    let g = map.get(a.deal.id)
    if (!g) {
      g = {
        dealId: a.deal.id,
        dealName: a.deal.name,
        stageName: a.deal.stageName,
        stageColor: a.deal.stageColor,
        branchName: a.deal.branchName,
        assignments: [],
        contractorIds: new Set(),
        firearmCount: 0,
        earliest: start,
        latest: end,
      }
      map.set(a.deal.id, g)
    }
    g.assignments.push(a)
    if (a.contractor) g.contractorIds.add(a.contractor.id)
    if (a.firearm) g.firearmCount += 1
    if (start < g.earliest) g.earliest = start
    if (end > g.latest) g.latest = end
  }
  return [...map.values()].sort((x, y) => x.earliest - y.earliest)
}

function fmtDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}
function fmtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}
function fmtWindow(g: JobGroup): string {
  const sameDay = new Date(g.earliest).toDateString() === new Date(g.latest).toDateString()
  return sameDay ? fmtDate(g.earliest) : `${fmtDate(g.earliest)} → ${fmtDate(g.latest)}`
}

export function CalendarJobTable({ assignments }: { assignments: Assignment[] }) {
  const jobs = useMemo(() => group(assignments), [assignments])
  const [open, setOpen] = useState<Set<string>>(new Set())
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <section className="relative overflow-hidden rounded-xl border bg-card shadow-sm ring-1 ring-white/[0.02]">
      <header className="flex items-center gap-2 border-b px-4 py-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Users className="h-4 w-4" />
        </span>
        <div>
          <h3 className="text-sm font-semibold tracking-tight">Job management</h3>
          <p className="text-[11px] text-muted-foreground">Allocated personnel & firearms per job</p>
        </div>
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">{jobs.length} jobs</span>
      </header>

      {jobs.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted-foreground">No jobs scheduled in this range.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="w-8 px-2 py-2" />
                <th className="px-2 py-2 font-medium">Job</th>
                <th className="px-3 py-2 font-medium">Stage</th>
                <th className="px-3 py-2 text-center font-medium">Personnel</th>
                <th className="px-3 py-2 text-center font-medium">Firearms</th>
                <th className="px-4 py-2 font-medium">Window</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {jobs.map((g) => {
                const isOpen = open.has(g.dealId)
                return (
                  <Fragment key={g.dealId}>
                    <tr
                      className="cursor-pointer transition-colors hover:bg-accent/30"
                      onClick={() => toggle(g.dealId)}
                    >
                      <td className="px-2 py-2.5 text-muted-foreground">
                        {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </td>
                      <td className="px-2 py-2.5">
                        <Link
                          to={`/security/jobs/${g.dealId}`}
                          className="font-medium hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {g.dealName}
                        </Link>
                        {g.branchName && <div className="text-[11px] text-muted-foreground">{g.branchName}</div>}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className="inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs"
                          style={g.stageColor ? { backgroundColor: `${g.stageColor}22`, color: g.stageColor } : undefined}
                        >
                          {g.stageName}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums">
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Users className="h-3.5 w-3.5" />
                          {g.contractorIds.size}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center tabular-nums">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1',
                            g.firearmCount > 0 ? 'text-rose-400' : 'text-muted-foreground'
                          )}
                        >
                          <Crosshair className="h-3.5 w-3.5" />
                          {g.firearmCount}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-muted-foreground">{fmtWindow(g)}</td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-muted/20">
                        <td />
                        <td colSpan={5} className="px-2 py-2">
                          <div className="overflow-hidden rounded-lg border bg-card">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="border-b text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                                  <th className="px-3 py-1.5 font-medium">Operative</th>
                                  <th className="px-3 py-1.5 font-medium">Role</th>
                                  <th className="px-3 py-1.5 font-medium">Grade</th>
                                  <th className="px-3 py-1.5 font-medium">Firearm</th>
                                  <th className="px-3 py-1.5 font-medium">Times</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y">
                                {g.assignments.map((a) => (
                                  <tr key={a.id}>
                                    <td className="px-3 py-1.5">
                                      {a.contractor ? (
                                        <Link
                                          to={`/security/contractors/${a.contractor.id}`}
                                          className="hover:underline"
                                        >
                                          {a.contractor.firstName} {a.contractor.lastName}
                                        </Link>
                                      ) : (
                                        <span className="text-muted-foreground">Unassigned</span>
                                      )}
                                    </td>
                                    <td className="px-3 py-1.5 text-muted-foreground">
                                      {CONTRACTOR_ROLE_LABELS[a.role]}
                                    </td>
                                    <td className="px-3 py-1.5 text-muted-foreground">
                                      {a.contractor?.psiraGrade ?? '—'}
                                    </td>
                                    <td className="px-3 py-1.5">
                                      {a.firearm ? (
                                        <span className="text-rose-400">
                                          {a.firearm.make} {a.firearm.model}
                                          <span className="ml-1 font-mono text-[10px] text-muted-foreground">
                                            {a.firearm.serialNumber}
                                          </span>
                                        </span>
                                      ) : (
                                        <span className="text-muted-foreground">—</span>
                                      )}
                                    </td>
                                    <td className="px-3 py-1.5 tabular-nums text-muted-foreground">
                                      {fmtDate(new Date(a.startAt).getTime())} {fmtTime(a.startAt)}–{fmtTime(a.endAt)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
