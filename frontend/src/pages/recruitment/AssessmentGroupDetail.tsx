// Assessment Group detail — Phase R.5 centerpiece.
//
// Two-column layout. LEFT sidebar carries identity (group #, status, range,
// selected date, lifecycle stepper). MAIN column has four status-aware
// sections: members, range correspondence, outcomes, footer actions.
//
// The correspondence + outcomes sections render differently per status so the
// operator only sees the action that's currently valid (no clicking through
// dialogs that the server would reject).

import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarCheck2, Loader2, Mail, MailOpen, Phone, Send, Target, Users, XOctagon } from 'lucide-react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { PageLoader } from '@/components/ui/page-loader'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useAssessmentGroup, useCancelGroup, useGroupRangeConversation, useSendToRange } from '@/hooks/api/useAssessmentGroups'
import { GROUP_SIZE } from '@/types/assessment-groups'
import { useShootingRange } from '@/hooks/api/useShootingRanges'
import { GroupStatusBadge } from '@/components/recruitment/GroupStatusBadge'
import { GroupLifecycleStepper } from '@/components/recruitment/GroupLifecycleStepper'
import { RecordRangeResponseDialog } from '@/components/recruitment/RecordRangeResponseDialog'
import { SelectDateDialog } from '@/components/recruitment/SelectDateDialog'
import { OutcomesDialog } from '@/components/recruitment/OutcomesDialog'
import type { AssessmentGroup, AssessmentGroupMember, AssessmentOutcome } from '@/types/assessment-groups'

function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-ZA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function fmtLongDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-ZA', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

const OUTCOME_TONE: Record<AssessmentOutcome, string> = {
  pending: 'bg-muted text-muted-foreground',
  passed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  failed: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
}

const OUTCOME_LABEL: Record<AssessmentOutcome, string> = {
  pending: 'Pending',
  passed: 'Passed',
  failed: 'Failed',
}

export default function AssessmentGroupDetail() {
  const { id = '' } = useParams<{ id: string }>()
  const { data: group, isLoading } = useAssessmentGroup(id)
  useDocumentTitle(group ? `Group #${group.groupNumber}` : 'Assessment Group')

  if (isLoading || !group) return <PageLoader />

  return (
    <PageContainer className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild className="w-fit">
          <Link to="/recruitment/groups">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back to groups
          </Link>
        </Button>
        <GroupStatusBadge status={group.status} size="md" />
      </div>

      <PageTitle title={`Group #${group.groupNumber}`} description={`Created ${fmtDateTime(group.createdAt)}`} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
        <GroupSidebar group={group} />
        <div className="space-y-4">
          <GroupLifecycleStepper status={group.status} />
          <MembersSection group={group} />
          <CorrespondenceSection group={group} />
          <OutcomesSection group={group} />
          <ActionsSection group={group} />
        </div>
      </div>
    </PageContainer>
  )
}

// ----- Sidebar --------------------------------------------------------------

function GroupSidebar({ group }: { group: AssessmentGroup }) {
  // The group payload only has shootingRangeName for compactness — pull the
  // full range record (with contact email/phone) for the sidebar.
  const { data: range } = useShootingRange(group.shootingRangeId ?? '')

  return (
    <aside className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-xl font-semibold text-primary">
          #{group.groupNumber}
        </div>
        <GroupStatusBadge status={group.status} size="md" />
      </div>

      <div className="space-y-2 border-t pt-3 text-sm">
        <div className="flex items-center gap-2">
          <Users className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">{group.members.length} members</span>
        </div>
        <div className="flex items-center gap-2">
          <CalendarCheck2 className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">
            {group.selectedDate ? fmtLongDate(group.selectedDate) : 'No date confirmed'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Target className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="truncate text-muted-foreground">{group.shootingRangeName ?? 'No range assigned'}</span>
        </div>
      </div>

      {range && (
        <div className="space-y-1.5 border-t pt-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Range contact</h4>
          <div className="flex items-center gap-2 text-sm">
            <Mail className="h-3.5 w-3.5 text-muted-foreground" />
            <a href={`mailto:${range.contactEmail}`} className="truncate text-primary hover:underline">
              {range.contactEmail}
            </a>
          </div>
          {range.contactPhone && (
            <div className="flex items-center gap-2 text-sm">
              <Phone className="h-3.5 w-3.5 text-muted-foreground" />
              <a href={`tel:${range.contactPhone}`} className="truncate text-muted-foreground hover:underline">
                {range.contactPhone}
              </a>
            </div>
          )}
        </div>
      )}

      {group.completedAt && (
        <div className="border-t pt-3 text-sm">
          <span className="text-muted-foreground">
            {group.status === 'cancelled' ? 'Cancelled' : 'Completed'} {fmtDateTime(group.completedAt)}
          </span>
        </div>
      )}
    </aside>
  )
}

// ----- Members section ------------------------------------------------------

function MembersSection({ group }: { group: AssessmentGroup }) {
  const showOutcomes = group.status === 'completed'
  const showBooked = group.status === 'confirmed' && !!group.selectedDate

  return (
    <section className="rounded-lg border bg-card">
      <header className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Members ({group.members.length})</h2>
        <p className="text-xs text-muted-foreground">
          {showOutcomes
            ? 'Per-candidate outcomes from this assessment.'
            : showBooked
              ? `Booked for ${fmtLongDate(group.selectedDate!)}.`
              : 'Candidates in this group.'}
        </p>
      </header>
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/40">
          <tr>
            <th className="px-3 py-2 text-left font-medium text-muted-foreground">Name</th>
            <th className="px-3 py-2 text-left font-medium text-muted-foreground">Email</th>
            <th className="px-3 py-2 text-left font-medium text-muted-foreground">
              {showOutcomes ? 'Outcome' : 'Status'}
            </th>
          </tr>
        </thead>
        <tbody>
          {group.members.map((m) => (
            <MemberRow key={m.id} member={m} showOutcome={showOutcomes} showBooked={showBooked} />
          ))}
        </tbody>
      </table>
    </section>
  )
}

function MemberRow({
  member,
  showOutcome,
  showBooked,
}: {
  member: AssessmentGroupMember
  showOutcome: boolean
  showBooked: boolean
}) {
  return (
    <tr className="border-b last:border-b-0">
      <td className="px-3 py-2 font-medium">
        <Link to={`/recruitment/candidates/${member.candidateId}`} className="text-foreground hover:underline">
          {member.candidateName}
        </Link>
      </td>
      <td className="px-3 py-2 text-muted-foreground">{member.candidateEmail}</td>
      <td className="px-3 py-2">
        {showOutcome ? (
          <div className="space-y-0.5">
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${OUTCOME_TONE[member.outcome]}`}
            >
              {OUTCOME_LABEL[member.outcome]}
            </span>
            {member.outcomeNotes && <p className="text-xs text-muted-foreground">{member.outcomeNotes}</p>}
          </div>
        ) : showBooked ? (
          <span className="text-xs text-muted-foreground">Booked</span>
        ) : (
          <span className="text-xs text-muted-foreground">Grouped</span>
        )}
      </td>
    </tr>
  )
}

// ----- Range correspondence section ----------------------------------------

function CorrespondenceSection({ group }: { group: AssessmentGroup }) {
  const [responseDialogOpen, setResponseDialogOpen] = useState(false)
  const [selectDateOpen, setSelectDateOpen] = useState(false)
  const [pendingDate, setPendingDate] = useState<string>('')
  const [threadOpen, setThreadOpen] = useState(false)
  const { data: rangeConv } = useGroupRangeConversation(group.id)
  const sendToRange = useSendToRange()

  // R.12: Forming group, not yet sent to the range. Show "Send to Range" CTA
  // gated on having a full roster.
  const inForming = group.status === 'forming'
  const memberCount = group.members.length
  const fullRoster = memberCount >= GROUP_SIZE

  // Awaiting range response: email is out, range hasn't replied yet.
  const awaitingResponse =
    group.status === 'range_contacted' &&
    (!group.proposedDates || group.proposedDates.length === 0)

  // Dates have arrived; operator must pick one.
  const choosingDate =
    (group.status === 'range_contacted' || group.status === 'date_selected') &&
    !!group.proposedDates &&
    group.proposedDates.length > 0 &&
    !group.selectedDate

  // Date is locked in.
  const dateConfirmed = (group.status === 'confirmed' || group.status === 'completed') && !!group.selectedDate

  // R.8: most recent inbound message from the range, used to surface the
  // actual email body alongside the proposed-date buttons.
  const inboundMessages = rangeConv?.messages.filter((m) => m.direction === 'inbound') ?? []
  const latestInbound = inboundMessages[inboundMessages.length - 1] ?? null

  return (
    <section className="rounded-lg border bg-card">
      <header className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Range correspondence</h2>
        <p className="text-xs text-muted-foreground">
          The range responds with available weekends; you pick one to confirm.
        </p>
      </header>

      <div className="space-y-4 p-4">
        {inForming && (
          <div className="rounded-md border border-dashed bg-muted/20 p-4 text-center">
            <Send className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium">
              {fullRoster ? 'Group is ready — send to range' : 'Group still forming'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {fullRoster
                ? group.shootingRangeName
                  ? `Click below to email ${group.shootingRangeName} with the booking request.`
                  : 'Assign a shooting range first.'
                : `${memberCount} of ${GROUP_SIZE} candidates in this group. Send unlocks at ${GROUP_SIZE}.`}
            </p>
            <Button
              className="mt-3"
              size="sm"
              disabled={!fullRoster || !group.shootingRangeId || sendToRange.isPending}
              onClick={() => {
                sendToRange.mutate(group.id, {
                  onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to send to range')),
                  onSuccess: () => toast.success(`Booking request sent to ${group.shootingRangeName ?? 'range'}`),
                })
              }}
            >
              <Send className="mr-1 h-4 w-4" />
              {sendToRange.isPending ? 'Sending...' : `Send to range (${memberCount}/${GROUP_SIZE})`}
            </Button>
          </div>
        )}

        {awaitingResponse && (
          <div className="rounded-md border border-dashed bg-muted/20 p-4 text-center">
            <Send className="mx-auto h-6 w-6 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium">Awaiting range response</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {group.shootingRangeName
                ? `Email sent to ${group.shootingRangeName}. They'll respond with available weekends.`
                : 'Contact the range manually; record their response here when it arrives.'}
            </p>
            <Button className="mt-3" variant="outline" size="sm" onClick={() => setResponseDialogOpen(true)}>
              <MailOpen className="mr-1 h-4 w-4" />
              Record range response
            </Button>
          </div>
        )}

        {choosingDate && (
          <div className="space-y-3">
            {latestInbound && (
              <article className="rounded-md border border-blue-200 bg-blue-50/60 p-3 text-sm dark:border-blue-900/40 dark:bg-blue-900/10">
                <header className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-300">
                    <MailOpen className="h-3 w-3" />
                    From {rangeConv?.rangeName ?? group.shootingRangeName ?? 'range'}
                  </span>
                  <span className="text-xs text-muted-foreground">{fmtDateTime(latestInbound.createdAt)}</span>
                </header>
                {latestInbound.subject && (
                  <p className="mt-1 text-xs font-semibold text-foreground/80">{latestInbound.subject}</p>
                )}
                <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm text-foreground/90">
                  {latestInbound.content}
                </pre>
              </article>
            )}
            <div>
              <p className="text-sm font-medium">Pick an assessment date</p>
              <p className="text-xs text-muted-foreground">
                Dates parsed from the range's reply above.
              </p>
              <ul className="mt-2 space-y-2">
                {group.proposedDates!.map((iso) => (
                  <li key={iso} className="flex items-center justify-between gap-3 rounded-md border bg-card p-3">
                    <span className="text-sm font-medium">{fmtLongDate(iso)}</span>
                    <Button
                      size="sm"
                      onClick={() => {
                        setPendingDate(iso)
                        setSelectDateOpen(true)
                      }}
                    >
                      Select this date
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {dateConfirmed && (
          <div className="rounded-md border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900/40 dark:bg-blue-900/10">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">Confirmed</p>
            <p className="mt-1 text-base font-semibold text-blue-900 dark:text-blue-100">
              {fmtLongDate(group.selectedDate!)}
            </p>
            {group.proposedDates && group.proposedDates.length > 1 && (
              <p className="mt-2 text-xs text-blue-800 dark:text-blue-300">
                Range proposed {group.proposedDates.length} dates; this one was selected.
              </p>
            )}
          </div>
        )}

        {rangeConv && rangeConv.messages.length > 0 && (
          <details
            open={threadOpen}
            onToggle={(e) => setThreadOpen((e.currentTarget as HTMLDetailsElement).open)}
            className="rounded-md border bg-muted/10"
          >
            <summary className="cursor-pointer list-none px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground">
              {threadOpen ? '▼' : '▶'} Full thread ({rangeConv.messages.length} message
              {rangeConv.messages.length === 1 ? '' : 's'})
            </summary>
            <ul className="space-y-2 border-t bg-card p-3">
              {rangeConv.messages.map((m) => (
                <li
                  key={m.id}
                  className={`rounded-md border p-2 text-sm ${
                    m.direction === 'inbound'
                      ? 'border-blue-200 bg-blue-50/40 dark:border-blue-900/40 dark:bg-blue-900/10'
                      : 'bg-card'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span>{m.direction === 'inbound' ? 'From range' : 'NSA Recruitment'}</span>
                    <span>{fmtDateTime(m.createdAt)}</span>
                  </div>
                  {m.subject && (
                    <p className="mt-1 text-xs font-semibold text-foreground/80">{m.subject}</p>
                  )}
                  <pre className="mt-1.5 whitespace-pre-wrap break-words font-sans text-sm text-foreground/90">
                    {m.content}
                  </pre>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <RecordRangeResponseDialog
        open={responseDialogOpen}
        onOpenChange={setResponseDialogOpen}
        groupId={group.id}
        groupNumber={group.groupNumber}
      />
      {pendingDate && (
        <SelectDateDialog
          open={selectDateOpen}
          onOpenChange={(o) => {
            setSelectDateOpen(o)
            if (!o) setPendingDate('')
          }}
          groupId={group.id}
          groupNumber={group.groupNumber}
          rangeName={group.shootingRangeName}
          date={pendingDate}
          memberCount={group.members.length}
        />
      )}
    </section>
  )
}

// ----- Outcomes section -----------------------------------------------------

function OutcomesSection({ group }: { group: AssessmentGroup }) {
  const [open, setOpen] = useState(false)

  // Hidden until at least 'confirmed' status — there's nothing to record
  // before the assessment is booked.
  if (group.status !== 'confirmed' && group.status !== 'completed') return null

  if (group.status === 'confirmed') {
    return (
      <section className="rounded-lg border bg-card p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Outcomes</h2>
            <p className="text-xs text-muted-foreground">
              After the assessment runs, record per-candidate outcomes here.
            </p>
          </div>
          <Button size="sm" onClick={() => setOpen(true)}>
            Record outcomes
          </Button>
        </div>
        <OutcomesDialog
          open={open}
          onOpenChange={setOpen}
          groupId={group.id}
          groupNumber={group.groupNumber}
          members={group.members}
        />
      </section>
    )
  }

  // Completed — render summary.
  const passed = group.members.filter((m) => m.outcome === 'passed')
  const failed = group.members.filter((m) => m.outcome === 'failed')

  return (
    <section className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Outcomes</h2>
        <span className="text-xs text-muted-foreground">
          {passed.length} passed · {failed.length} failed
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-md border border-green-200 bg-green-50/60 p-3 dark:border-green-900/40 dark:bg-green-900/10">
          <p className="text-xs font-semibold uppercase tracking-wide text-green-700 dark:text-green-300">
            Promoted to manpower ({passed.length})
          </p>
          {passed.length === 0 ? (
            <p className="mt-1 text-sm text-muted-foreground">No candidates passed.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {passed.map((m) => (
                <li key={m.id}>
                  <Link to={`/recruitment/candidates/${m.candidateId}`} className="text-foreground hover:underline">
                    {m.candidateName}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-md border border-red-200 bg-red-50/60 p-3 dark:border-red-900/40 dark:bg-red-900/10">
          <p className="text-xs font-semibold uppercase tracking-wide text-red-700 dark:text-red-300">
            Failed → Do Not Use ({failed.length})
          </p>
          {failed.length === 0 ? (
            <p className="mt-1 text-sm text-muted-foreground">No candidates failed.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {failed.map((m) => (
                <li key={m.id}>
                  <Link to={`/recruitment/candidates/${m.candidateId}`} className="text-foreground hover:underline">
                    {m.candidateName}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}

// ----- Footer actions -------------------------------------------------------

function ActionsSection({ group }: { group: AssessmentGroup }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const cancelMutation = useCancelGroup()

  // Cancel only valid for non-terminal groups.
  const canCancel = group.status !== 'completed' && group.status !== 'cancelled'
  if (!canCancel) return null

  const confirm = async () => {
    try {
      await cancelMutation.mutateAsync({ id: group.id })
      toast.success(`Group #${group.groupNumber} cancelled`)
      setOpen(false)
      navigate('/recruitment/groups')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to cancel group'))
    }
  }

  return (
    <section className="rounded-lg border border-dashed p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Group actions</h2>
          <p className="text-xs text-muted-foreground">
            Cancelling reverts all {group.members.length} candidates to awaiting assessment.
          </p>
        </div>
        <Button variant="destructive" size="sm" onClick={() => setOpen(true)}>
          <XOctagon className="mr-1 h-4 w-4" />
          Cancel group
        </Button>
      </div>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Group #{group.groupNumber}?</AlertDialogTitle>
            <AlertDialogDescription>
              All {group.members.length} candidates will be reverted to awaiting_assessment. This cannot be undone for
              this group — you'll need to form a new one.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelMutation.isPending}>Keep group</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirm}
              disabled={cancelMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancelMutation.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Cancel group
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
