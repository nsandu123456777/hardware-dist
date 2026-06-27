import { useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PageLoader } from '@/components/ui/page-loader'
import { ContractorAvatar } from '@/components/security-contractors/ContractorAvatar'
import { PsiraGradeBadge } from '@/components/security-contractors/PsiraGradeBadge'
import { CertificationIcons } from '@/components/security-contractors/CertificationIcons'
import { useContractors } from '@/hooks/api/useContractors'
import { useContractorAvailability, useCreateAssignment } from '@/hooks/api/useAssignments'
import { useFirearms, useAllocateFirearm } from '@/hooks/api'
import { ARMED_ROLES, CONTRACTOR_ROLE_LABELS, type ContractorRoleValue } from '@/types/assignment'
import { ConflictWarning } from './ConflictWarning'
import { cn } from '@/utils/cn'

interface AssignContractorDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  dealId: string
  /** Optional default date window (defaults to tomorrow → day after). */
  defaultStartAt?: Date
  defaultEndAt?: Date
}

// Local datetime <input type="datetime-local"> works in user-local time, no
// timezone offset. We convert to ISO when submitting.
function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromLocalInputValue(s: string): Date {
  return new Date(s)
}

const ROLES: ContractorRoleValue[] = [
  'armed_guard',
  'unarmed_guard',
  'close_protection',
  'tactical',
  'driver',
  'escort',
]

// Per-row availability probe. Renders a conflict line under the contractor
// name if the API returns any overlap for the chosen window.
function ContractorRow({
  contractorId,
  fromIso,
  toIso,
  children,
  className,
  onSelect,
  blocked,
}: {
  contractorId: string
  fromIso: string
  toIso: string
  children: React.ReactNode
  className?: string
  onSelect?: () => void
  /** Externally disabled (e.g. an armed role with no firearm selected yet). */
  blocked?: boolean
}) {
  const { data: availability, isLoading } = useContractorAvailability({
    contractorId,
    from: fromIso,
    to: toIso,
  })
  const conflicts = availability?.conflicts ?? []
  const unavailable = conflicts.length > 0 || !!blocked

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={unavailable}
      className={cn(
        'flex w-full flex-col gap-1 rounded-md border bg-card px-3 py-2 text-left transition-colors',
        unavailable ? 'cursor-not-allowed opacity-70' : 'hover:border-primary/50 hover:bg-accent/30',
        className
      )}
    >
      {children}
      {isLoading && !availability && (
        <div className="text-[10px] text-muted-foreground">Checking availability…</div>
      )}
      {conflicts.length > 0 && <ConflictWarning conflicts={conflicts} subject="Unavailable — on" />}
    </button>
  )
}

export function AssignContractorDialog({
  open,
  onOpenChange,
  dealId,
  defaultStartAt,
  defaultEndAt,
}: AssignContractorDialogProps) {
  const tomorrow = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    d.setHours(8, 0, 0, 0)
    return d
  }, [])
  const dayAfter = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    d.setHours(20, 0, 0, 0)
    return d
  }, [])

  const [startLocal, setStartLocal] = useState(() => toLocalInputValue(defaultStartAt ?? tomorrow))
  const [endLocal, setEndLocal] = useState(() => toLocalInputValue(defaultEndAt ?? dayAfter))
  const [role, setRole] = useState<ContractorRoleValue>('armed_guard')
  const [search, setSearch] = useState('')
  // Firearm to allocate alongside the assignment when the role is armed.
  const [firearmId, setFirearmId] = useState('')

  useEffect(() => {
    if (open) {
      setStartLocal(toLocalInputValue(defaultStartAt ?? tomorrow))
      setEndLocal(toLocalInputValue(defaultEndAt ?? dayAfter))
      setRole('armed_guard')
      setSearch('')
      setFirearmId('')
    }
  }, [open, defaultStartAt, defaultEndAt, tomorrow, dayAfter])

  // Armed roles must carry a firearm — show the picker and require a selection
  // before a contractor can be assigned (mirrors the manpower-first workflow).
  const isArmed = ARMED_ROLES.includes(role)

  // Eligible firearms: anything not in service or decommissioned.
  const { data: firearmsPage, isLoading: firearmsLoading } = useFirearms({})
  const firearms = useMemo(
    () => (firearmsPage?.data ?? []).filter((f) => f.status !== 'in_service' && f.status !== 'decommissioned'),
    [firearmsPage]
  )
  const allocate = useAllocateFirearm()

  const startIso = useMemo(() => fromLocalInputValue(startLocal).toISOString(), [startLocal])
  const endIso = useMemo(() => fromLocalInputValue(endLocal).toISOString(), [endLocal])
  const datesValid = fromLocalInputValue(startLocal) < fromLocalInputValue(endLocal)

  const { data: contractorsPage, isLoading: contractorsLoading } = useContractors(
    { limit: 50, active: true, search: search || undefined },
    { enabled: open }
  )
  const contractors = contractorsPage?.data ?? []

  const create = useCreateAssignment(dealId)

  const submit = (contractorId: string) => {
    if (!datesValid) {
      toast.error('End time must be after start time')
      return
    }
    if (isArmed && !firearmId) {
      toast.error('Select a firearm to assign an armed contractor')
      return
    }
    create.mutate(
      { contractorId, role, startAt: startIso, endAt: endIso },
      {
        onSuccess: ({ assignment, conflicts }) => {
          const name = assignment.contractor
            ? `${assignment.contractor.firstName} ${assignment.contractor.lastName}`
            : 'contractor'
          const conflictNote =
            conflicts.length > 0
              ? ` (despite ${conflicts.length} conflict${conflicts.length === 1 ? '' : 's'})`
              : ''

          // For armed roles, allocate the chosen firearm to the new assignment
          // before closing — the assignment isn't "done" until armed.
          if (isArmed && firearmId) {
            allocate.mutate(
              { dealId, assignmentId: assignment.id, firearmId },
              {
                onSuccess: () => {
                  toast.success(`Assigned ${name} with firearm${conflictNote}`)
                  onOpenChange(false)
                },
                onError: (error) => {
                  // Assignment succeeded; only the firearm step failed. Keep the
                  // assignment and point the operator at the row-level allocator
                  // (which handles the override path for overlaps).
                  toast.warning(
                    `Assigned ${name}, but firearm allocation failed: ${getApiErrorMessage(
                      error,
                      'allocate manually from the assignment row'
                    )}`
                  )
                  onOpenChange(false)
                },
              }
            )
            return
          }

          toast.success(`Assigned ${name}${conflictNote}`)
          onOpenChange(false)
        },
        onError: (error) => toast.error(getApiErrorMessage(error, 'Failed to assign contractor')),
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-hidden p-0">
        <div className="flex flex-col gap-4 p-6 pb-2">
          <DialogHeader>
            <DialogTitle>Assign contractor</DialogTitle>
            <DialogDescription>
              Pick the role, dates and contractor. Conflict warnings appear inline beside each contractor.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-1">
              <Label className="text-xs">Role</Label>
              <Select value={role} onValueChange={(v) => setRole(v as ContractorRoleValue)}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {CONTRACTOR_ROLE_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs" htmlFor="start-at">
                Start
              </Label>
              <Input
                id="start-at"
                type="datetime-local"
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="h-9"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs" htmlFor="end-at">
                End
              </Label>
              <Input
                id="end-at"
                type="datetime-local"
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
                className={cn('h-9', !datesValid && 'border-destructive')}
              />
            </div>
          </div>

          {/* Firearm picker — armed roles must carry a firearm. */}
          {isArmed && (
            <div className="space-y-1.5">
              <Label className="text-xs">Firearm (required for armed roles)</Label>
              <select
                value={firearmId}
                onChange={(e) => setFirearmId(e.target.value)}
                disabled={firearmsLoading}
                className={cn(
                  'flex h-9 w-full rounded-md border bg-background px-3 py-1 text-sm shadow-sm',
                  !firearmId ? 'border-amber-400' : 'border-input'
                )}
              >
                <option value="">
                  {firearmsLoading ? 'Loading firearms…' : 'Select a firearm…'}
                </option>
                {firearms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.make} {f.model} · {f.serialNumber} ({f.status})
                  </option>
                ))}
              </select>
              {!firearmId && (
                <p className="text-[11px] text-amber-600">
                  Pick a firearm to enable assigning an armed contractor.
                </p>
              )}
            </div>
          )}

          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-3.5 w-3.5 text-muted-foreground" aria-hidden />
            <Input
              placeholder="Search contractor by name or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 pl-7"
            />
          </div>
        </div>

        <div className="max-h-[40vh] overflow-y-auto px-6 pb-2">
          {contractorsLoading ? (
            <PageLoader />
          ) : contractors.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No contractors match.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {contractors.map((c) => (
                <ContractorRow
                  key={c.id}
                  contractorId={c.id}
                  fromIso={startIso}
                  toIso={endIso}
                  blocked={isArmed && !firearmId}
                  onSelect={() => submit(c.id)}
                >
                  <div className="flex items-start gap-2.5">
                    <ContractorAvatar firstName={c.firstName} lastName={c.lastName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {c.firstName} {c.lastName}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <PsiraGradeBadge grade={c.psiraGrade} />
                        <CertificationIcons
                          firearmCompetent={c.firearmCompetent}
                          firstAidCertified={c.firstAidCertified}
                          defensiveDriving={c.defensiveDriving}
                        />
                      </div>
                    </div>
                  </div>
                </ContractorRow>
              ))}
            </div>
          )}
        </div>

        <DialogFooter className="border-t px-6 py-3">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={create.isPending || allocate.isPending}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
