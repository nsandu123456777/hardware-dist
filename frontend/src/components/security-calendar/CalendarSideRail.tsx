/**
 * CalendarSideRail — command-center widgets shown beside the operations
 * timeline: live firearm allocation, personnel deployment by role, and roster
 * readiness. All wired to real data.
 */
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Crosshair, Gauge, Users } from 'lucide-react'
import { CommandPanel, AllocationBar } from '@/components/command/CommandKit'
import { useFirearms } from '@/hooks/api/useFirearms'
import { usePeopleAnalytics } from '@/hooks/api/useAnalytics'
import { CONTRACTOR_ROLE_LABELS } from '@/types/assignment'
import type { Assignment, ContractorRoleValue } from '@/types/assignment'
import type { FirearmStatus } from '@/types/firearm'
import { cn } from '@/utils/cn'

const ROLE_COLOR: Record<ContractorRoleValue, string> = {
  armed_guard: 'bg-rose-400',
  close_protection: 'bg-violet-400',
  tactical: 'bg-amber-400',
  driver: 'bg-sky-400',
  escort: 'bg-emerald-400',
  unarmed_guard: 'bg-primary',
}

const FA_STATUS: { key: FirearmStatus; label: string; bar: string }[] = [
  { key: 'allocated', label: 'Deployed', bar: 'bg-rose-400' },
  { key: 'in_service', label: 'In service', bar: 'bg-amber-400' },
  { key: 'in_stock', label: 'In safe', bar: 'bg-emerald-400' },
]

export function CalendarSideRail({ assignments }: { assignments: Assignment[] }) {
  const { data: firearmsPage } = useFirearms({ limit: 100 })
  const { data: ppl } = usePeopleAnalytics()
  const firearms = firearmsPage?.data ?? []

  const faCounts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const f of firearms) m[f.status] = (m[f.status] ?? 0) + 1
    return m
  }, [firearms])
  const faTotal = firearms.length
  const deployedFirearms = useMemo(() => firearms.filter((f) => f.status === 'allocated').slice(0, 5), [firearms])

  const roleCounts = useMemo(() => {
    const m = new Map<ContractorRoleValue, Set<string>>()
    for (const a of assignments) {
      if (!a.contractor) continue
      if (!m.has(a.role)) m.set(a.role, new Set())
      m.get(a.role)!.add(a.contractor.id)
    }
    return [...m.entries()].map(([role, set]) => ({ role, count: set.size })).sort((a, b) => b.count - a.count)
  }, [assignments])
  const roleTotal = roleCounts.reduce((s, r) => s + r.count, 0)

  // Distinct deployed people with their role(s), for the expandable list.
  const [showAllPeople, setShowAllPeople] = useState(false)
  const deployedPeople = useMemo(() => {
    const m = new Map<string, { id: string; name: string; role: ContractorRoleValue }>()
    for (const a of assignments) {
      if (!a.contractor) continue
      if (!m.has(a.contractor.id)) {
        m.set(a.contractor.id, {
          id: a.contractor.id,
          name: `${a.contractor.firstName} ${a.contractor.lastName}`,
          role: a.role,
        })
      }
    }
    return [...m.values()].sort((x, y) => x.name.localeCompare(y.name))
  }, [assignments])

  const roster = ppl?.roster
  const cert = ppl?.certBreakdown

  return (
    <div className="space-y-4">
      {/* Firearm allocation */}
      <CommandPanel
        title="Firearm allocation"
        subtitle={`${faTotal} in armoury`}
        icon={Crosshair}
        action={
          <Link to="/firearms" className="text-xs text-muted-foreground hover:text-foreground">
            Armoury
          </Link>
        }
      >
        <div className="space-y-2">
          {FA_STATUS.map((s) => (
            <AllocationBar
              key={s.key}
              label={s.label}
              value={faCounts[s.key] ?? 0}
              total={faTotal || 1}
              barClassName={s.bar}
              dotClassName={s.bar}
            />
          ))}
        </div>
        {deployedFirearms.length > 0 && (
          <div className="mt-3 space-y-1.5 border-t pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">On deployment</p>
            {deployedFirearms.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="min-w-0 truncate">
                  <span className="font-medium">
                    {f.make} {f.model}
                  </span>
                  <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">{f.serialNumber}</span>
                </span>
                <span className="shrink-0 truncate text-muted-foreground">{f.currentHolderName ?? '—'}</span>
              </div>
            ))}
          </div>
        )}
      </CommandPanel>

      {/* Personnel deployment */}
      <CommandPanel title="Personnel deployed" subtitle={`${roleTotal} on assignment`} icon={Users}>
        {roleCounts.length === 0 ? (
          <p className="py-2 text-xs text-muted-foreground">No active deployments in range.</p>
        ) : (
          <>
            <div className="space-y-2">
              {roleCounts.map((r) => (
                <AllocationBar
                  key={r.role}
                  label={CONTRACTOR_ROLE_LABELS[r.role]}
                  value={r.count}
                  total={roleTotal}
                  barClassName={ROLE_COLOR[r.role]}
                  dotClassName={ROLE_COLOR[r.role]}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowAllPeople((v) => !v)}
              className="mt-3 flex w-full items-center justify-between border-t pt-2.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <span>{showAllPeople ? 'Hide' : 'View all'} personnel ({deployedPeople.length})</span>
              <ChevronDown className={cn('h-4 w-4 transition-transform', showAllPeople && 'rotate-180')} />
            </button>
            {showAllPeople && (
              <ul className="mt-2 max-h-52 space-y-1 overflow-y-auto">
                {deployedPeople.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/security/contractors/${p.id}`}
                      className="flex items-center justify-between gap-2 rounded-md px-2 py-1 text-xs transition-colors hover:bg-accent/40"
                    >
                      <span className="flex items-center gap-2">
                        <span className={cn('h-1.5 w-1.5 rounded-full', ROLE_COLOR[p.role])} />
                        <span className="font-medium">{p.name}</span>
                      </span>
                      <span className="text-muted-foreground">{CONTRACTOR_ROLE_LABELS[p.role]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </CommandPanel>

      {/* Roster readiness */}
      <CommandPanel title="Roster readiness" subtitle="Live workforce status" icon={Gauge}>
        <div className="grid grid-cols-2 gap-2 text-center">
          <ReadyTile label="Active" value={roster?.totalActive ?? 0} tone="emerald" />
          <ReadyTile label="Avg util" value={`${roster?.avgUtilization ?? 0}%`} tone="sky" />
          <ReadyTile label="Idle" value={roster?.idle ?? 0} tone="violet" />
          <ReadyTile label="Heavy load" value={roster?.heavy ?? 0} tone="amber" />
        </div>
        {cert && (
          <div className="mt-3 space-y-2 border-t pt-3">
            <AllocationBar label="Firearm competent" value={cert.firearmCompetent} total={roster?.totalActive ?? 1} barClassName="bg-rose-400" dotClassName="bg-rose-400" />
            <AllocationBar label="First aid" value={cert.firstAid} total={roster?.totalActive ?? 1} barClassName="bg-emerald-400" dotClassName="bg-emerald-400" />
            <AllocationBar label="Defensive driving" value={cert.defensiveDriving} total={roster?.totalActive ?? 1} barClassName="bg-sky-400" dotClassName="bg-sky-400" />
          </div>
        )}
      </CommandPanel>
    </div>
  )
}

function ReadyTile({
  label,
  value,
  tone,
}: {
  label: string
  value: number | string
  tone: 'emerald' | 'sky' | 'violet' | 'amber'
}) {
  const toneClass = { emerald: 'text-emerald-400', sky: 'text-sky-400', violet: 'text-violet-400', amber: 'text-amber-400' }[
    tone
  ]
  return (
    <div className="rounded-lg border bg-muted/20 px-2 py-2">
      <p className={cn('text-lg font-semibold tabular-nums', toneClass)}>{value}</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">{label}</p>
    </div>
  )
}
