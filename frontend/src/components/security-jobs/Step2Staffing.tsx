// Phase 8.3 — Step 2: Staffing.
//
// Slot-by-slot contractor picker with availability awareness. Compact rows:
// one slot per row, contractor picker inline. Override toggle at the top
// reveals double-booked options; selecting one requires a reason.

import { useMemo, useState } from 'react'
import { AlertTriangle, Check, ChevronsUpDown, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { cn } from '@/lib/utils'
import { useContractors, useCalendar } from '@/hooks/api'
import type { Contractor } from '@/types/contractor'
import type { Assignment } from '@/types/assignment'
import type { ContractorRole } from '@/hooks/api/useSecurityJobs'
import type { SecurityJobForm } from './useSecurityJobForm'

const ROLE_LABELS: Record<ContractorRole, string> = {
  armed_guard: 'Armed guard',
  unarmed_guard: 'Unarmed guard',
  close_protection: 'Close protection',
  tactical: 'Tactical operator',
  driver: 'Driver',
  escort: 'Escort vehicle operator',
}

interface ContractorAvailability {
  contractor: Contractor
  conflicts: Assignment[]
}

function ContractorPicker({
  form,
  role,
  slotIndex,
  availabilities,
}: {
  form: SecurityJobForm
  role: ContractorRole
  slotIndex: number
  availabilities: ContractorAvailability[]
}) {
  const [open, setOpen] = useState(false)
  const slot = form.slots[form.slotKey(role, slotIndex)]
  const selectedId = slot?.contractorId ?? null
  const selected = availabilities.find((a) => a.contractor.id === selectedId)

  // Track other slots' selections so a contractor can't be assigned twice.
  const otherSelectedIds = useMemo(() => {
    const ids = new Set<string>()
    for (const [k, v] of Object.entries(form.slots)) {
      if (k === form.slotKey(role, slotIndex)) continue
      if (v.contractorId) ids.add(v.contractorId)
    }
    return ids
  }, [form.slots, form, role, slotIndex])

  // Sort: available (no conflicts) first, then conflicted, alpha within group.
  const sorted = useMemo(
    () =>
      [...availabilities].sort((a, b) => {
        const aConf = a.conflicts.length > 0 ? 1 : 0
        const bConf = b.conflicts.length > 0 ? 1 : 0
        if (aConf !== bConf) return aConf - bConf
        const an = `${a.contractor.firstName} ${a.contractor.lastName}`.trim().toLowerCase()
        const bn = `${b.contractor.firstName} ${b.contractor.lastName}`.trim().toLowerCase()
        return an.localeCompare(bn)
      }),
    [availabilities]
  )

  const onPick = (c: Contractor, hasConflict: boolean) => {
    if (hasConflict && !form.overrideMode) return
    form.setSlot(role, slotIndex, {
      contractorId: c.id,
      // Preserve any reason the operator already typed for this slot
      overrideReason: slot?.overrideReason ?? '',
    })
    setOpen(false)
  }

  const isConflicted =
    selected !== undefined && selected.conflicts.length > 0

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="sm"
              role="combobox"
              aria-expanded={open}
              className="h-7 flex-1 justify-between px-2 text-sm font-normal"
            >
              <span
                className={cn(
                  'truncate',
                  !selected && 'text-muted-foreground',
                  isConflicted && 'text-amber-700 dark:text-amber-400'
                )}
              >
                {selected
                  ? `${selected.contractor.firstName} ${selected.contractor.lastName}`.trim()
                  : 'Unassigned'}
              </span>
              <div className="flex items-center gap-1.5">
                {selected?.contractor.psiraGrade && (
                  <Badge variant="outline" className="h-4 px-1 text-[10px] font-medium">
                    {selected.contractor.psiraGrade}
                  </Badge>
                )}
                {isConflicted && <AlertTriangle className="h-3 w-3 text-amber-500" />}
                <ChevronsUpDown className="h-3 w-3 opacity-50" />
              </div>
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 p-0">
            <Command>
              <CommandInput placeholder="Search contractors…" />
              <CommandList className="max-h-72">
                <CommandEmpty>No contractors.</CommandEmpty>
                <CommandGroup>
                  {sorted.map(({ contractor: c, conflicts }) => {
                    const taken = otherSelectedIds.has(c.id)
                    const conflicted = conflicts.length > 0
                    const disabled = taken || (conflicted && !form.overrideMode)
                    const conflictDeal = conflicted ? conflicts[0]?.deal?.name : null
                    const conflictWindow = conflicted
                      ? formatWindow(conflicts[0].startAt, conflicts[0].endAt)
                      : null
                    return (
                      <CommandItem
                        key={c.id}
                        value={`${c.firstName} ${c.lastName} ${c.id}`}
                        disabled={disabled}
                        onSelect={() => !disabled && onPick(c, conflicted)}
                        className={cn(
                          'text-sm flex items-start gap-2 py-1.5',
                          disabled && 'opacity-50 cursor-not-allowed'
                        )}
                      >
                        <Check
                          className={cn(
                            'mt-0.5 h-3.5 w-3.5 shrink-0',
                            c.id === selectedId ? 'opacity-100' : 'opacity-0'
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate">
                              {c.firstName} {c.lastName}
                            </span>
                            {c.psiraGrade && (
                              <Badge variant="outline" className="h-4 px-1 text-[10px] font-medium">
                                PSIRA {c.psiraGrade}
                              </Badge>
                            )}
                            {c.firearmCompetent && (
                              <Badge variant="outline" className="h-4 px-1 text-[10px]">
                                F
                              </Badge>
                            )}
                            {c.defensiveDriving && (
                              <Badge variant="outline" className="h-4 px-1 text-[10px]">
                                DD
                              </Badge>
                            )}
                          </div>
                          {taken && (
                            <div className="text-[11px] text-muted-foreground mt-0.5">
                              Already assigned to another slot in this job
                            </div>
                          )}
                          {!taken && conflicted && (
                            <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                              Unavailable — on {conflictDeal || 'another job'}, {conflictWindow}
                            </div>
                          )}
                        </div>
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {selected && (
          <button
            type="button"
            onClick={() => form.clearSlot(role, slotIndex)}
            className="text-muted-foreground hover:text-foreground"
            title="Clear slot"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {selected && isConflicted && form.overrideMode && (
        <Textarea
          value={slot?.overrideReason ?? ''}
          onChange={(e) =>
            form.setSlot(role, slotIndex, { overrideReason: e.target.value, contractorId: selectedId })
          }
          placeholder="Reason (required): why is double-booking this contractor acceptable?"
          rows={2}
          className="text-xs"
        />
      )}
    </div>
  )
}

function formatWindow(startIso: string, endIso: string): string {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString('en-ZA', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  return `${fmt(startIso)} → ${fmt(endIso)}`
}

export function Step2Staffing({ form }: { form: SecurityJobForm }) {
  // Fetch all active contractors for this tenant
  const { data: contractorsData, isLoading: contractorsLoading } = useContractors({ active: true, limit: 100 })
  const contractors = useMemo<Contractor[]>(
    () => contractorsData?.data ?? [],
    [contractorsData?.data]
  )

  // Fetch all assignments in the job's window to compute per-contractor conflicts.
  // useCalendar takes from/to as ISO strings and returns Assignment[].
  const fromIso = form.startAtIso ?? ''
  const toIso = form.endAtIso ?? ''
  const { data: calendarData } = useCalendar(fromIso, toIso, {}, { enabled: !!fromIso && !!toIso })
  const calendarAssignments = useMemo<Assignment[]>(
    () => calendarData?.assignments ?? [],
    [calendarData?.assignments]
  )

  // contractorContactId → conflicts[] (we match by ContractorProfile.id since
  // both the contractors hook and the calendar return profile ids)
  const conflictsByContractorId = useMemo(() => {
    const m = new Map<string, Assignment[]>()
    for (const a of calendarAssignments) {
      const id = a.contractor?.id
      if (!id) continue
      const list = m.get(id) ?? []
      list.push(a)
      m.set(id, list)
    }
    return m
  }, [calendarAssignments])

  const availabilities = useMemo<ContractorAvailability[]>(
    () =>
      contractors.map((c) => ({
        contractor: c,
        conflicts: conflictsByContractorId.get(c.id) ?? [],
      })),
    [contractors, conflictsByContractorId]
  )

  // Operator confirmation guard: if overrideMode is on AND any selected
  // contractor has a conflict, that slot needs a reason.
  const overrideReasonMissing = useMemo(() => {
    for (const p of form.personnel) {
      for (let i = 0; i < p.count; i++) {
        const slot = form.slots[form.slotKey(p.role, i)]
        if (!slot?.contractorId) continue
        const av = availabilities.find((a) => a.contractor.id === slot.contractorId)
        if (av && av.conflicts.length > 0 && !slot.overrideReason.trim()) return true
      }
    }
    return false
  }, [form.personnel, form.slots, form, availabilities])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-md border bg-muted/30 px-3 py-2">
        <div>
          <div className="text-sm font-medium">Allow double-booking</div>
          <div className="text-xs text-muted-foreground">
            Show contractors who are already booked elsewhere. Each requires a written reason and is flagged on the calendar.
          </div>
        </div>
        <Switch checked={form.overrideMode} onCheckedChange={form.setOverrideMode} />
      </div>

      <div className="space-y-3">
        {form.personnel.map((p) => (
          <div key={p.role} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium text-muted-foreground">
                {ROLE_LABELS[p.role]} × {p.count}
              </Label>
              <span className="text-xs text-muted-foreground">
                {Array.from({ length: p.count }).filter(
                  (_, i) => !!form.slots[form.slotKey(p.role, i)]?.contractorId
                ).length}{' '}
                of {p.count} filled
              </span>
            </div>
            <div className="space-y-1.5">
              {Array.from({ length: p.count }).map((_, slotIndex) => (
                <div key={slotIndex} className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground w-24 shrink-0">
                    Slot {slotIndex + 1}
                  </span>
                  <div className="flex-1">
                    <ContractorPicker
                      form={form}
                      role={p.role}
                      slotIndex={slotIndex}
                      availabilities={availabilities}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {contractorsLoading && (
        <p className="text-xs text-muted-foreground">Loading contractors…</p>
      )}

      {form.totalSlots > 0 && (
        <div className="rounded-md border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/20 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
          {form.filledSlots} of {form.totalSlots} slots filled.{' '}
          {form.filledSlots < form.totalSlots
            ? 'Unassigned slots are OK — the job will land at Inquiry stage for later staffing.'
            : 'All slots filled — the job will auto-advance to Staffed after creation.'}
        </div>
      )}

      {overrideReasonMissing && (
        <p className="text-xs text-destructive">
          One or more double-bookings need a reason before you can continue.
        </p>
      )}

      {/* Expose overrideReasonMissing to the wrapper via a data attribute the
          parent reads — simpler than threading another return value. */}
      <div data-override-reason-missing={overrideReasonMissing ? 'true' : 'false'} />
    </div>
  )
}
