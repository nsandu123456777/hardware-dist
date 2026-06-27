// Shooting Range detail — Phase R.8.
//
// Sidebar carries identity (name, contact, capacity, last assigned, actions).
// Main column has three sections: stats, conversation threads (per assessment
// group), and upcoming bookings.
//
// The conversation threads are the same rows that show up in the general
// inbox under the Recruitment workflow filter — see recruitment-conversations
// service. Range page is just a different lens on the same data.

import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CalendarCheck2,
  ChevronDown,
  ChevronRight,
  Mail,
  MessageSquare,
  Pencil,
  Phone,
  Power,
  Send,
  Target,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { PageLoader } from '@/components/ui/page-loader'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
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
import { cn } from '@/utils/cn'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  useDeactivateRange,
  useShootingRange,
  useShootingRangeThreads,
} from '@/hooks/api/useShootingRanges'
import { RangeFormDialog } from '@/components/recruitment/RangeFormDialog'
import type {
  ShootingRangeThread,
  ShootingRangeThreadMessage,
} from '@/types/shooting-ranges'

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return 'Never'
  return new Date(iso).toLocaleDateString('en-ZA', { year: 'numeric', month: 'short', day: 'numeric' })
}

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

const GROUP_STATUS_LABEL: Record<string, string> = {
  forming: 'Forming',
  range_contacted: 'Range contacted',
  date_selected: 'Date selected',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

const GROUP_STATUS_TONE: Record<string, string> = {
  forming: 'bg-muted text-muted-foreground',
  range_contacted: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  date_selected: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  confirmed: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  completed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
}

export default function ShootingRangeDetail() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: range, isLoading } = useShootingRange(id)
  const { data: threadsData, isLoading: isLoadingThreads } = useShootingRangeThreads(id)
  useDocumentTitle(range ? range.name : 'Shooting Range')

  const [editOpen, setEditOpen] = useState(false)
  const [deactivateOpen, setDeactivateOpen] = useState(false)
  const deactivate = useDeactivateRange()

  if (isLoading || !range) return <PageLoader />

  const threads = threadsData?.threads ?? []
  const upcomingBookings = threadsData?.upcomingBookings ?? []

  const confirmDeactivate = async () => {
    try {
      await deactivate.mutateAsync(id)
      toast.success(`Deactivated ${range.name}`)
      setDeactivateOpen(false)
      navigate('/recruitment/ranges')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to deactivate range'))
    }
  }

  return (
    <PageContainer className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild className="w-fit">
          <Link to="/recruitment/ranges">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back to ranges
          </Link>
        </Button>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-medium',
            range.active
              ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
              : 'bg-muted text-muted-foreground'
          )}
        >
          {range.active ? 'Active' : 'Inactive'}
        </span>
      </div>

      <PageTitle title={range.name} description={`Capacity ${range.capacity} per session`} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
        <RangeSidebar
          range={range}
          onEdit={() => setEditOpen(true)}
          onDeactivate={() => setDeactivateOpen(true)}
        />
        <div className="space-y-4">
          <RangeStats range={range} threadsCount={threads.length} upcomingCount={upcomingBookings.length} />
          <ConversationsSection threads={threads} isLoading={isLoadingThreads} />
          <UpcomingBookingsSection bookings={upcomingBookings} />
        </div>
      </div>

      <RangeFormDialog open={editOpen} onOpenChange={setEditOpen} initial={range} />
      <AlertDialog open={deactivateOpen} onOpenChange={setDeactivateOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate {range.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Inactive ranges are skipped by round-robin selection and hidden from the default list. Existing groups
              keep their range link for historical reference. You can re-activate via Edit.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deactivate.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeactivate} disabled={deactivate.isPending}>
              Deactivate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  )
}

function RangeSidebar({
  range,
  onEdit,
  onDeactivate,
}: {
  range: ReturnType<typeof useShootingRange>['data'] extends infer T ? (T extends undefined ? never : NonNullable<T>) : never
  onEdit: () => void
  onDeactivate: () => void
}) {
  return (
    <aside className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Target className="h-7 w-7" />
        </div>
        <p className="text-sm font-semibold">{range.name}</p>
      </div>

      <div className="space-y-2 border-t pt-3 text-sm">
        <a href={`mailto:${range.contactEmail}`} className="flex items-center gap-2 text-primary hover:underline">
          <Mail className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{range.contactEmail}</span>
        </a>
        {range.contactPhone && (
          <a href={`tel:${range.contactPhone}`} className="flex items-center gap-2 text-muted-foreground hover:underline">
            <Phone className="h-3.5 w-3.5 shrink-0" />
            <span>{range.contactPhone}</span>
          </a>
        )}
      </div>

      <div className="space-y-1.5 border-t pt-3 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <Users className="h-3 w-3" />
          <span>Capacity {range.capacity} per session</span>
        </div>
        <div className="flex items-center gap-2">
          <CalendarCheck2 className="h-3 w-3" />
          <span>Last assigned {fmtDate(range.lastAssignedAt)}</span>
        </div>
      </div>

      {range.notes && (
        <div className="border-t pt-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Notes</h4>
          <p className="mt-1 text-sm text-foreground/90">{range.notes}</p>
        </div>
      )}

      <div className="flex items-center gap-2 border-t pt-3">
        <Button variant="outline" size="sm" onClick={onEdit}>
          <Pencil className="mr-1 h-3.5 w-3.5" />
          Edit
        </Button>
        {range.active && (
          <Button variant="outline" size="sm" onClick={onDeactivate}>
            <Power className="mr-1 h-3.5 w-3.5" />
            Deactivate
          </Button>
        )}
      </div>
    </aside>
  )
}

function RangeStats({
  range,
  threadsCount,
  upcomingCount,
}: {
  range: { id: string }
  threadsCount: number
  upcomingCount: number
}) {
  // Hint to the linter that range is intentionally received for symmetry.
  void range
  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <StatCard label="Total groups" value={threadsCount} />
      <StatCard label="Upcoming assessments" value={upcomingCount} />
      <StatCard label="Completed" value={Math.max(0, threadsCount - upcomingCount)} />
    </section>
  )
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  )
}

function ConversationsSection({
  threads,
  isLoading,
}: {
  threads: ShootingRangeThread[]
  isLoading: boolean
}) {
  if (isLoading) {
    return (
      <section className="rounded-lg border bg-card p-4">
        <p className="text-sm text-muted-foreground">Loading conversations…</p>
      </section>
    )
  }

  if (threads.length === 0) {
    return (
      <section className="rounded-lg border bg-card">
        <header className="border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Conversations</h2>
          <p className="text-xs text-muted-foreground">
            Email threads with this range, one per assessment group.
          </p>
        </header>
        <div className="p-6">
          <EmptyState
            icon={MessageSquare}
            title="No conversations yet"
            description="When a group is assigned to this range, the booking request thread will appear here."
          />
        </div>
      </section>
    )
  }

  return (
    <section className="rounded-lg border bg-card">
      <header className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Conversations ({threads.length})</h2>
        <p className="text-xs text-muted-foreground">
          Email threads with this range. Most recent expanded by default.
        </p>
      </header>
      <ul className="divide-y">
        {threads.map((thread, idx) => (
          <ThreadRow key={thread.groupId} thread={thread} defaultOpen={idx === 0} />
        ))}
      </ul>
    </section>
  )
}

function ThreadRow({ thread, defaultOpen }: { thread: ShootingRangeThread; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const lastMessage = thread.messages[thread.messages.length - 1]
  const tone = GROUP_STATUS_TONE[thread.groupStatus] ?? 'bg-muted text-muted-foreground'
  const label = GROUP_STATUS_LABEL[thread.groupStatus] ?? thread.groupStatus

  return (
    <li className="flex flex-col">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/40"
      >
        <div className="flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              <Link
                to={`/recruitment/groups/${thread.groupId}`}
                onClick={(e) => e.stopPropagation()}
                className="hover:underline"
              >
                Group #{thread.groupNumber}
              </Link>
              {thread.conversationSubject && (
                <span className="ml-2 text-xs text-muted-foreground">— {thread.conversationSubject}</span>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {thread.messages.length} message{thread.messages.length === 1 ? '' : 's'}
              {lastMessage && (
                <>
                  {' · '}
                  Last {fmtDateTime(lastMessage.createdAt)}
                </>
              )}
            </p>
          </div>
        </div>
        <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs font-medium', tone)}>{label}</span>
      </button>

      {open && thread.messages.length > 0 && (
        <div className="space-y-2 border-t bg-muted/20 px-4 py-3">
          {thread.messages.map((msg) => (
            <MessageCard key={msg.id} message={msg} />
          ))}
        </div>
      )}
      {open && thread.messages.length === 0 && (
        <div className="border-t bg-muted/20 px-4 py-3 text-xs text-muted-foreground">No messages on this thread.</div>
      )}
    </li>
  )
}

function MessageCard({ message }: { message: ShootingRangeThreadMessage }) {
  const isInbound = message.direction === 'inbound'
  return (
    <article
      className={cn(
        'rounded-md border p-3 text-sm',
        isInbound ? 'border-blue-200 bg-blue-50/60 dark:border-blue-900/40 dark:bg-blue-900/10' : 'bg-card'
      )}
    >
      <header className="flex items-center justify-between gap-3">
        <span
          className={cn(
            'inline-flex items-center gap-1 text-xs font-medium',
            isInbound ? 'text-blue-700 dark:text-blue-300' : 'text-muted-foreground'
          )}
        >
          {isInbound ? <Mail className="h-3 w-3" /> : <Send className="h-3 w-3" />}
          {isInbound ? 'From range' : 'NSA Recruitment'}
        </span>
        <span className="text-xs text-muted-foreground">{fmtDateTime(message.createdAt)}</span>
      </header>
      {message.subject && (
        <p className="mt-1 text-xs font-semibold text-foreground/80">{message.subject}</p>
      )}
      <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm text-foreground/90">{message.content}</pre>
      {message.parsedDates && message.parsedDates.length > 0 && (
        <div className="mt-3 rounded-md border border-dashed bg-card p-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Proposed dates</p>
          <ul className="mt-1 space-y-0.5 text-xs">
            {message.parsedDates.map((iso) => (
              <li key={iso}>· {fmtLongDate(iso)}</li>
            ))}
          </ul>
        </div>
      )}
    </article>
  )
}

function UpcomingBookingsSection({
  bookings,
}: {
  bookings: { id: string; groupNumber: number; status: string; selectedDate: string | null; memberCount: number }[]
}) {
  const sorted = useMemo(
    () =>
      [...bookings].sort((a, b) => {
        const da = a.selectedDate ? new Date(a.selectedDate).getTime() : Number.POSITIVE_INFINITY
        const db = b.selectedDate ? new Date(b.selectedDate).getTime() : Number.POSITIVE_INFINITY
        return da - db
      }),
    [bookings]
  )

  if (sorted.length === 0) {
    return (
      <section className="rounded-lg border bg-card">
        <header className="border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Upcoming bookings</h2>
          <p className="text-xs text-muted-foreground">Groups currently scheduled with this range.</p>
        </header>
        <div className="p-6 text-center text-sm text-muted-foreground">No upcoming bookings.</div>
      </section>
    )
  }

  return (
    <section className="rounded-lg border bg-card">
      <header className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Upcoming bookings ({sorted.length})</h2>
        <p className="text-xs text-muted-foreground">Sorted by selected date (unscheduled last).</p>
      </header>
      <ul className="divide-y">
        {sorted.map((b) => {
          const tone = GROUP_STATUS_TONE[b.status] ?? 'bg-muted text-muted-foreground'
          const label = GROUP_STATUS_LABEL[b.status] ?? b.status
          return (
            <li key={b.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <Link to={`/recruitment/groups/${b.id}`} className="text-sm font-medium hover:underline">
                  Group #{b.groupNumber}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {b.memberCount} member{b.memberCount === 1 ? '' : 's'}
                  {' · '}
                  {b.selectedDate ? fmtLongDate(b.selectedDate) : 'Awaiting date'}
                </p>
              </div>
              <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', tone)}>{label}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
