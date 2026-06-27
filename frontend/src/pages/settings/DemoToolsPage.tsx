// Settings → Demo Tools — Phase R.10.
//
// NSA-tenant-only page. Seven action cards that let the operator inject or
// reset demo data mid-presentation. Each action POSTs to /v1/demo-tools/...
// and invalidates the relevant TanStack Query keys so the rest of the app
// reflects the new state without a refresh.
//
// The destructive Reset action requires the operator to type the literal
// "RESET RECRUITMENT" into the confirmation modal — guards against accidental
// wipes from a misclick or hover.

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  AlertTriangle,
  CheckCircle2,
  FileSignature,
  Flag,
  Link2,
  Loader2,
  Mail,
  RefreshCw,
  Trash2,
  UserCheck,
  UserPlus,
  XCircle,
  type LucideIcon,
} from 'lucide-react'
import { SettingsPageWrapper } from '@/components/settings'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import api from '@/lib/api'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useTenantLabels } from '@/hooks/useTenantLabels'
import { getApiErrorMessage } from '@/lib/api-errors'

const RESET_CONFIRMATION_PHRASE = 'RESET RECRUITMENT'

interface ActionCardProps {
  icon: LucideIcon
  title: string
  description: string
  impact: string
  buttonLabel: string
  destructive?: boolean
  pending: boolean
  onClick: () => void
}

function ActionCard({ icon: Icon, title, description, impact, buttonLabel, destructive, pending, onClick }: ActionCardProps) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <Icon
          className={`mt-0.5 h-5 w-5 shrink-0 ${destructive ? 'text-destructive' : 'text-primary'}`}
          aria-hidden
        />
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Impact: {impact}</p>
      <div className="mt-auto pt-2">
        <Button
          variant={destructive ? 'destructive' : 'default'}
          size="sm"
          className="w-full"
          onClick={onClick}
          disabled={pending}
        >
          {pending ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
          {buttonLabel}
        </Button>
      </div>
    </div>
  )
}

export default function DemoToolsPage() {
  useDocumentTitle('Demo Tools — Settings')
  const { isManpowerTenant } = useTenantLabels()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [resetOpen, setResetOpen] = useState(false)
  const [resetConfirm, setResetConfirm] = useState('')

  // Invalidate every recruitment / inbox query so the UI re-fetches.
  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['inbox'] })
    queryClient.invalidateQueries({ queryKey: ['recruitment'] })
    queryClient.invalidateQueries({ queryKey: ['assessment-groups'] })
    queryClient.invalidateQueries({ queryKey: ['auto-form-suggestion'] })
  }

  const addApplications = useMutation({
    mutationFn: async () => {
      const res = await api.post('/demo-tools/recruitment/add-applications', { count: 5 })
      return res.data?.data ?? res.data
    },
    onSuccess: (data) => {
      invalidateAll()
      const count = data?.conversationsCreated ?? 5
      toast.success(`Added ${count} new application${count === 1 ? '' : 's'} to the inbox`)
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to add applications')),
  })

  // R.16: same shape as addApplications but lands on the quoting intake so
  // the conversations surface under the Quoting workflow chip.
  const addQuoteRequests = useMutation({
    mutationFn: async () => {
      const res = await api.post('/demo-tools/quoting/add-quote-requests', { count: 3 })
      return res.data?.data ?? res.data
    },
    onSuccess: (data) => {
      invalidateAll()
      const count = data?.conversationsCreated ?? 3
      toast.success(`Added ${count} new quote request${count === 1 ? '' : 's'} to the inbox`)
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to add quote requests')),
  })

  // R.12: one-click commercial chain — Quote → Invoice → Paid → Job
  const runChain = useMutation({
    mutationFn: async () => {
      const res = await api.post('/demo-tools/quoting/run-commercial-chain')
      return res.data?.data ?? res.data
    },
    onSuccess: (data) => {
      invalidateAll()
      toast.success('Commercial chain created', {
        description: `Quote ${data?.quoteNumber ?? ''} → Invoice ${data?.invoiceNumber ?? ''} → Job created.`,
        action: data?.jobId
          ? { label: 'View Job', onClick: () => navigate(`/deals/${data.jobId}`) }
          : undefined,
      })
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to run commercial chain')),
  })

  const addPassing = useMutation({
    mutationFn: async () => {
      const res = await api.post('/demo-tools/recruitment/add-passing-candidate')
      return res.data?.data ?? res.data
    },
    onSuccess: (data) => {
      invalidateAll()
      toast.success(`Added passing candidate: ${data?.fullName ?? 'new candidate'}`)
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to add passing candidate')),
  })

  const addFlagged = useMutation({
    mutationFn: async () => {
      const res = await api.post('/demo-tools/recruitment/add-flagged')
      return res.data?.data ?? res.data
    },
    onSuccess: (data) => {
      invalidateAll()
      toast.success(`Added flagged candidate: ${data?.fullName ?? 'new candidate'}`)
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to add flagged candidate')),
  })

  const addFailing = useMutation({
    mutationFn: async () => {
      const res = await api.post('/demo-tools/recruitment/add-failing-candidate')
      return res.data?.data ?? res.data
    },
    onSuccess: (data) => {
      invalidateAll()
      toast.success(`Added failing candidate: ${data?.fullName ?? 'new candidate'}`)
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to add failing candidate')),
  })

  const addCleared = useMutation({
    mutationFn: async () => {
      const res = await api.post('/demo-tools/recruitment/add-cleared')
      return res.data?.data ?? res.data
    },
    onSuccess: (data) => {
      invalidateAll()
      const count = data?.candidatesCreated ?? 6
      toast.success(`Added ${count} cleared candidates — auto-form banner should appear`)
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to add cleared candidates')),
  })

  const reset = useMutation({
    mutationFn: async () => {
      const res = await api.post('/demo-tools/recruitment/reset', { confirm: RESET_CONFIRMATION_PHRASE })
      return res.data?.data ?? res.data
    },
    onSuccess: (data) => {
      invalidateAll()
      setResetOpen(false)
      setResetConfirm('')
      toast.success(
        `Reset complete — wiped ${data?.candidates ?? 0} candidates, ${data?.conversations ?? 0} conversations, ${
          data?.groups ?? 0
        } groups`
      )
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Reset failed')),
  })

  const restore = useMutation({
    mutationFn: async () => {
      const res = await api.post('/demo-tools/recruitment/restore', {})
      return res.data?.data ?? res.data
    },
    onSuccess: (data) => {
      invalidateAll()
      const seconds = Math.round((data?.durationMs ?? 0) / 1000)
      toast.success(`Demo state restored (${seconds}s)`)
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Restore failed')),
  })

  // Defence in depth: the backend already 403s non-NSA tenants, but render a
  // friendly message on the frontend rather than triggering an API call.
  if (!isManpowerTenant) {
    return (
      <SettingsPageWrapper
        title="Demo Tools"
        description="Available on the NSA demo tenant only."
        breadcrumbs={[{ label: 'Demo Tools' }]}
        maxWidth="2xl"
      >
        <div className="rounded-lg border border-dashed bg-muted/30 p-6 text-sm text-muted-foreground">
          Demo Tools are only available on the NSA demo tenant. Contact the workspace owner if you need access.
        </div>
      </SettingsPageWrapper>
    )
  }

  return (
    <SettingsPageWrapper
      title="Demo Tools"
      description="Inject and reset demo data for NSA presentations. Affects the NSA tenant only."
      breadcrumbs={[{ label: 'Demo Tools' }]}
      maxWidth="3xl"
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <ActionCard
          icon={Mail}
          title="Add 5 new inbound applications"
          description="5 fresh candidate applications appear in the recruitment inbox. Mix of profiles — some will pass checklist, some will be flagged, some will fail."
          impact="+5 inbox conversations"
          buttonLabel="Add applications"
          pending={addApplications.isPending}
          onClick={() => addApplications.mutate()}
        />

        <ActionCard
          icon={FileSignature}
          title="Add 3 new quote requests"
          description="3 fresh quote-request emails appear in the quoting inbox. Mix of client types and event briefs — ready for the operator to parse + quote."
          impact="+3 quoting inbox conversations"
          buttonLabel="Add quote requests"
          pending={addQuoteRequests.isPending}
          onClick={() => addQuoteRequests.mutate()}
        />

        <ActionCard
          icon={Link2}
          title="Run complete commercial chain"
          description="Generates one of each so you can walk the full chain: Quote → Invoice → Paid → Job. Created in a single click with all records bidirectionally linked."
          impact="+1 quote, +1 invoice (paid), +1 job"
          buttonLabel="Run commercial chain"
          pending={runChain.isPending}
          onClick={() => runChain.mutate()}
        />

        <ActionCard
          icon={UserCheck}
          title="Add 1 candidate that will pass everything"
          description="Single perfect candidate, full 12/12 checklist. Lets you demo the full happy path repeatedly."
          impact="+1 candidate at pending_review"
          buttonLabel="Add passing candidate"
          pending={addPassing.isPending}
          onClick={() => addPassing.mutate()}
        />

        <ActionCard
          icon={Flag}
          title="Add 1 flagged candidate"
          description="Single candidate at flagged_for_review status. Demos the override flow."
          impact="+1 candidate at flagged_for_review"
          buttonLabel="Add flagged candidate"
          pending={addFlagged.isPending}
          onClick={() => addFlagged.mutate()}
        />

        <ActionCard
          icon={XCircle}
          title="Add 1 candidate that won't pass"
          description="Single candidate with checklist failures (unapproved training facility, expired certs). Demos the rejection flow."
          impact="+1 candidate at pending_review (will reject)"
          buttonLabel="Add failing candidate"
          pending={addFailing.isPending}
          onClick={() => addFailing.mutate()}
        />

        <ActionCard
          icon={UserPlus}
          title="Add 6 cleared candidates ready for grouping"
          description="6 candidates pre-cleared — demonstrates the strict server-side auto-form. The auto-form banner appears immediately on Candidates and Groups pages."
          impact="+6 candidates at awaiting_assessment"
          buttonLabel="Add cleared candidates"
          pending={addCleared.isPending}
          onClick={() => addCleared.mutate()}
        />

        <ActionCard
          icon={RefreshCw}
          title="Restore full demo state"
          description="Re-runs the base seed. Idempotent. Safe to re-run anytime."
          impact="Re-seeds 40 candidates, 3 groups, 5 inbox threads"
          buttonLabel="Restore demo state"
          pending={restore.isPending}
          onClick={() => restore.mutate()}
        />

        <ActionCard
          icon={Trash2}
          title="Reset recruitment data"
          description="Wipes all candidates, recruitment conversations, groups, and promotions. Quoting, jobs, branches, and tenant settings are untouched."
          impact="Destructive — requires confirmation"
          buttonLabel="Reset recruitment data"
          destructive
          pending={reset.isPending}
          onClick={() => setResetOpen(true)}
        />
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        Tip: actions are idempotent at the email-domain layer — re-clicking the candidate cards always produces new
        rows. Want a clean slate? Use Reset, then Restore.
      </p>

      {/* Reset confirmation modal */}
      <Dialog
        open={resetOpen}
        onOpenChange={(open) => {
          setResetOpen(open)
          if (!open) setResetConfirm('')
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden />
              Reset recruitment data
            </DialogTitle>
            <DialogDescription>
              This will delete every candidate, recruitment conversation, group, and promotion for the NSA tenant.
              Quoting, jobs, branches, and tenant settings are not affected. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-4">
            <Label htmlFor="reset-confirm" className="text-sm">
              Type <span className="font-mono font-semibold">{RESET_CONFIRMATION_PHRASE}</span> to confirm
            </Label>
            <Input
              id="reset-confirm"
              autoComplete="off"
              value={resetConfirm}
              onChange={(e) => setResetConfirm(e.target.value)}
              placeholder={RESET_CONFIRMATION_PHRASE}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetOpen(false)} disabled={reset.isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => reset.mutate()}
              disabled={resetConfirm !== RESET_CONFIRMATION_PHRASE || reset.isPending}
            >
              {reset.isPending ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
              Reset recruitment data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <p className="mt-2 text-xs text-muted-foreground">
        Bug?{' '}
        <button
          type="button"
          className="text-primary underline-offset-2 hover:underline"
          onClick={() => navigate('/recruitment/candidates')}
        >
          Go to Candidates
        </button>{' '}
        to verify the state after each action.
      </p>

      <div className="sr-only" aria-hidden>
        <CheckCircle2 />
      </div>
    </SettingsPageWrapper>
  )
}
