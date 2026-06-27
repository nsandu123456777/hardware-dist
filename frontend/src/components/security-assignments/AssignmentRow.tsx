import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, MoreHorizontal, Trash2, Target } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ContractorAvatar } from '@/components/security-contractors/ContractorAvatar'
import { PsiraGradeBadge } from '@/components/security-contractors/PsiraGradeBadge'
import { AssignmentStatusBadge } from './AssignmentStatusBadge'
import {
  ASSIGNMENT_TRANSITIONS,
  ARMED_ROLES,
  CONTRACTOR_ROLE_LABELS,
  type Assignment,
  type AssignmentStatusValue,
} from '@/types/assignment'
import { useUpdateAssignment, useDeleteAssignment } from '@/hooks/api/useAssignments'
import { useDeallocateFirearm } from '@/hooks/api'
import { AllocateFirearmDialog } from './AllocateFirearmDialog'
import { cn } from '@/utils/cn'

interface AssignmentRowProps {
  assignment: Assignment
  dealId: string
}

function formatRange(startAt: string, endAt: string): string {
  const s = new Date(startAt)
  const e = new Date(endAt)
  const sameDay = s.toDateString() === e.toDateString()
  const fmtDate = (d: Date) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
  const fmtTime = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  if (sameDay) return `${fmtDate(s)} · ${fmtTime(s)} → ${fmtTime(e)}`
  return `${fmtDate(s)} ${fmtTime(s)} → ${fmtDate(e)} ${fmtTime(e)}`
}

export function AssignmentRow({ assignment, dealId }: AssignmentRowProps) {
  const update = useUpdateAssignment(dealId)
  const remove = useDeleteAssignment(dealId)
  const deallocate = useDeallocateFirearm()
  const [busy, setBusy] = useState(false)
  const [allocateOpen, setAllocateOpen] = useState(false)

  const allowedTransitions = ASSIGNMENT_TRANSITIONS[assignment.status]
  const contractor = assignment.contractor
  const isArmed = ARMED_ROLES.includes(assignment.role)
  const contractorName = contractor ? `${contractor.firstName} ${contractor.lastName}` : 'contractor'

  const setStatus = (next: AssignmentStatusValue) => {
    setBusy(true)
    update.mutate(
      { id: assignment.id, data: { status: next } },
      {
        onSuccess: () => toast.success(`Status: ${next}`),
        onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to update status')),
        onSettled: () => setBusy(false),
      }
    )
  }

  const deleteRow = () => {
    setBusy(true)
    remove.mutate(assignment.id, {
      onSuccess: () => toast.success('Assignment removed'),
      onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to remove assignment')),
      onSettled: () => setBusy(false),
    })
  }

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-md border bg-card px-3 py-2.5',
        busy && 'opacity-60'
      )}
    >
      {contractor && (
        <Link
          to={`/security/contractors/${contractor.id}`}
          className="flex items-center gap-2.5 hover:opacity-80"
        >
          <ContractorAvatar
            firstName={contractor.firstName}
            lastName={contractor.lastName}
            size="sm"
            active={contractor.active}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              {contractor.firstName} {contractor.lastName}
            </p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <PsiraGradeBadge grade={contractor.psiraGrade} />
            </div>
          </div>
        </Link>
      )}

      <div className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{CONTRACTOR_ROLE_LABELS[assignment.role]}</span>
        <span className="tabular-nums">{formatRange(assignment.startAt, assignment.endAt)}</span>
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
                Carrying {assignment.firearm.make} {assignment.firearm.model} · serial{' '}
                {assignment.firearm.serialNumber}
                {assignment.firearm.isOverride ? ' (override)' : ''}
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
        <AssignmentStatusBadge status={assignment.status} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" disabled={busy}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {allowedTransitions.length > 0 && <DropdownMenuLabel>Move to</DropdownMenuLabel>}
            {allowedTransitions.map((s) => (
              <DropdownMenuItem key={s} onClick={() => setStatus(s)}>
                {s.replace('_', ' ')}
              </DropdownMenuItem>
            ))}
            {isArmed && (
              <>
                <DropdownMenuSeparator />
                {assignment.firearm ? (
                  <DropdownMenuItem
                    onClick={() =>
                      deallocate.mutate({ dealId, assignmentId: assignment.id })
                    }
                  >
                    <Target className="mr-2 h-3.5 w-3.5" /> Return firearm
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={() => setAllocateOpen(true)}>
                    <Target className="mr-2 h-3.5 w-3.5" /> Allocate firearm
                  </DropdownMenuItem>
                )}
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={deleteRow} className="text-destructive focus:text-destructive">
              <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete assignment
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {isArmed && (
        <AllocateFirearmDialog
          open={allocateOpen}
          onOpenChange={setAllocateOpen}
          dealId={dealId}
          assignmentId={assignment.id}
          contractorName={contractorName}
        />
      )}
    </div>
  )
}
