import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, FileText, Mail, Send, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { PageLoader } from '@/components/ui/page-loader'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  useApproveQuoteRequest,
  useQuoteRequest,
  useRejectQuoteRequest,
  useUpdateQuoteRequest,
} from '@/hooks/api/useQuoteRequests'
import { QuoteRequestForm } from '@/components/security-quoting/QuoteRequestForm'
import { QuoteRequestStatusBadge } from '@/components/security-quoting/QuoteRequestStatusBadge'

export default function QuoteRequestDetail() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { data: qr, isLoading } = useQuoteRequest(id)
  const update = useUpdateQuoteRequest()
  const approve = useApproveQuoteRequest()
  const reject = useRejectQuoteRequest()
  const [rejectReason, setRejectReason] = useState('')

  if (isLoading || !qr) return <PageLoader />

  const isTerminal = qr.status === 'quoted' || qr.status === 'rejected'

  const onSubmit = (data: Parameters<typeof update.mutate>[0] extends { id: string; data: infer D } ? D : never) => {
    update.mutate(
      { id: qr.id, data },
      {
        onSuccess: () => toast.success('Saved'),
        onError: () => toast.error('Failed to save'),
      }
    )
  }

  const onApprove = () => {
    approve.mutate(qr.id, {
      onSuccess: ({ quoteId }) => {
        toast.success('Quote generated')
        navigate(`/billing/quotes/${quoteId}`)
      },
      onError: (err) => {
        const message =
          err && typeof err === 'object' && 'response' in err
            ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message ??
              'Failed to approve')
            : 'Failed to approve'
        toast.error(message)
      },
    })
  }

  const onReject = () => {
    reject.mutate(
      { id: qr.id, reason: rejectReason.trim() || null },
      {
        onSuccess: () => {
          toast.success('Request rejected')
          setRejectReason('')
        },
        onError: () => toast.error('Failed to reject'),
      }
    )
  }

  return (
    <PageContainer className="space-y-4">
      <Button variant="ghost" size="sm" asChild className="w-fit">
        <Link to="/security/quote-requests">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to quote requests
        </Link>
      </Button>

      <PageTitle
        title={qr.clientName ?? 'Unparsed quote request'}
        description={`Created ${new Date(qr.createdAt).toLocaleString('en-GB')}`}
        actions={<QuoteRequestStatusBadge status={qr.status} size="md" />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <section className="rounded-lg border bg-card p-6">
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Parsed details {!isTerminal && <span className="ml-1 text-muted-foreground/70">— edit then approve</span>}
            </h3>
            {isTerminal ? (
              <ReadOnlyView qr={qr} />
            ) : (
              <QuoteRequestForm
                initial={qr}
                submitting={update.isPending}
                submitLabel="Save edits"
                onSubmit={onSubmit}
              />
            )}
          </section>

          {/* Actions card — primary path */}
          {!isTerminal && (
            <section className="flex items-center justify-between rounded-lg border bg-card p-4">
              <div>
                <p className="text-sm font-medium">Ready to generate a quote?</p>
                <p className="text-xs text-muted-foreground">
                  Save edits first, then approve to create a Deal in the Security Operations pipeline and a Quote with rate-card pricing.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="sm" className="text-destructive">
                      <XCircle className="mr-1.5 h-3.5 w-3.5" /> Reject
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Reject this quote request?</AlertDialogTitle>
                      <AlertDialogDescription>
                        The request will move to a terminal &apos;rejected&apos; status. Optionally add a reason —
                        useful for the demo to demonstrate the rejection trail.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="space-y-1.5">
                      <Textarea
                        rows={3}
                        placeholder="Reason (optional)"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                      />
                    </div>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={onReject}>Reject</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <Button onClick={onApprove} disabled={approve.isPending}>
                  <Send className="mr-1.5 h-3.5 w-3.5" /> {approve.isPending ? 'Generating…' : 'Generate quote'}
                </Button>
              </div>
            </section>
          )}

          {qr.status === 'quoted' && qr.quoteId && (
            <section className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
              <div className="flex items-center justify-between">
                <div className="flex items-start gap-2 text-sm">
                  <FileText className="mt-0.5 h-4 w-4 text-emerald-700" />
                  <div>
                    <p className="font-medium text-emerald-900 dark:text-emerald-200">Quote generated</p>
                    <p className="text-xs text-emerald-800 dark:text-emerald-300">
                      Send the quote to the client or convert it into an invoice from the quote page.
                    </p>
                  </div>
                </div>
                <Button size="sm" asChild>
                  <Link to={`/billing/quotes/${qr.quoteId}`}>Open quote →</Link>
                </Button>
              </div>
            </section>
          )}

          {qr.status === 'rejected' && qr.rejectionReason && (
            <section className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950/40">
              <p className="text-xs uppercase tracking-wide text-red-700 dark:text-red-300">Rejection reason</p>
              <p className="mt-1 text-sm text-red-900 dark:text-red-200">{qr.rejectionReason}</p>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <section className="rounded-lg border bg-card p-4">
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Source</h4>
            {qr.conversationId ? (
              <Link
                to={`/inbox?conversationId=${qr.conversationId}`}
                className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
              >
                <Mail className="h-3.5 w-3.5" /> Inbox conversation
              </Link>
            ) : (
              <p className="text-xs text-muted-foreground">Pasted manually (no inbox link).</p>
            )}
            <details className="mt-3 group">
              <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
                Show original text
              </summary>
              <pre className="mt-2 whitespace-pre-wrap rounded-md border bg-muted/30 p-3 font-mono text-[11px]">
                {qr.sourceText}
              </pre>
            </details>
          </section>

          {qr.dealId && (
            <section className="rounded-lg border bg-card p-4">
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Linked deal
              </h4>
              <Link to={`/deals/${qr.dealId}`} className="text-sm text-primary hover:underline">
                Open deal →
              </Link>
            </section>
          )}
        </aside>
      </div>
    </PageContainer>
  )
}

// Read-only view for terminal-status requests — same data, no edit affordance.
function ReadOnlyView({
  qr,
}: {
  qr: import('@/types/quoteRequest').QuoteRequest
}) {
  const Row = ({ label, value }: { label: string; value: string | number | null }) => (
    <div className="flex items-start gap-3 py-1">
      <dt className="w-36 shrink-0 text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="flex-1 text-sm">{value ?? <span className="text-muted-foreground">—</span>}</dd>
    </div>
  )
  return (
    <dl>
      <Row label="Client" value={qr.clientName} />
      <Row label="Email" value={qr.clientEmail} />
      <Row label="Phone" value={qr.clientPhone} />
      <Row label="Personnel" value={qr.personnelCount} />
      <Row label="Role" value={qr.roleType} />
      <Row label="Hours / shift" value={qr.hours} />
      <Row label="Start" value={qr.startDate ? new Date(qr.startDate).toLocaleString('en-GB') : null} />
      <Row label="End" value={qr.endDate ? new Date(qr.endDate).toLocaleString('en-GB') : null} />
      <Row label="Location" value={qr.location} />
      <Row label="Notes" value={qr.notes} />
    </dl>
  )
}
