// Candidate detail — Phase R.4.
//
// Two-column layout. LEFT: identity + key facts (avatar, status, contact,
// source link, age, PSIRA grade, facility, document count, promotion link).
// MAIN: five stacked sections — checklist grid, extracted data accordion,
// current status + actions, status history, email log.

import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Mail,
  Phone,
  IdCard,
  FileText,
  Inbox,
  Sparkles,
  History,
  Clock,
} from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { PageLoader } from '@/components/ui/page-loader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  useCandidate,
  useCandidateEmails,
  useCandidateHistory,
} from '@/hooks/api/useRecruitment'
import { StatusBadge } from '@/components/recruitment/StatusBadge'
import { ChecklistResultCard } from '@/components/recruitment/ChecklistResultCard'
import { CandidateStatusActions } from '@/components/recruitment/CandidateStatusActions'
import { PromotedToManpowerCard } from '@/components/recruitment/PromotedToManpowerCard'
import {
  RECRUITMENT_STATUS_LABEL,
  type ChecklistVerdict,
  type RecruitmentCandidate,
} from '@/types/recruitment'

const VERDICT_TONE: Record<ChecklistVerdict, { label: string; chip: string; band: string }> = {
  passed: {
    label: 'Passed',
    chip: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    band: 'border-green-200 bg-green-50/60 dark:border-green-900/40 dark:bg-green-900/10',
  },
  flagged: {
    label: 'Flagged',
    chip: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    band: 'border-amber-200 bg-amber-50/60 dark:border-amber-900/40 dark:bg-amber-900/10',
  },
  rejected: {
    label: 'Rejected by checklist',
    chip: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
    band: 'border-red-200 bg-red-50/60 dark:border-red-900/40 dark:bg-red-900/10',
  },
}

function deriveVerdict(passed: number, total: number): ChecklistVerdict {
  if (total === 0) return 'rejected'
  if (passed === total) return 'passed'
  if (passed === total - 1) return 'flagged'
  return 'rejected'
}

function computeAge(dob: string | null | undefined): number | null {
  if (!dob) return null
  const d = new Date(dob)
  if (Number.isNaN(d.getTime())) return null
  const diffMs = Date.now() - d.getTime()
  return Math.floor(diffMs / (365.25 * 24 * 60 * 60 * 1000))
}

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-ZA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-ZA', { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function CandidateDetail() {
  const { id = '' } = useParams<{ id: string }>()
  const { data: candidate, isLoading } = useCandidate(id)
  useDocumentTitle(candidate ? candidate.fullName : 'Candidate')

  const { data: history } = useCandidateHistory(id)
  const { data: emails } = useCandidateEmails(id)

  if (isLoading || !candidate) return <PageLoader />

  return (
    <PageContainer className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild className="w-fit">
          <Link to="/recruitment/candidates">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back to candidates
          </Link>
        </Button>
        <StatusBadge status={candidate.status} size="md" />
      </div>

      <PageTitle
        title={candidate.fullName}
        description={`Pending since ${fmtDateTime(candidate.statusChangedAt)}`}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
        <CandidateSidebar candidate={candidate} />

        <div className="space-y-4">
          <ChecklistSection candidate={candidate} />
          <ExtractedDataSection candidate={candidate} />
          <StatusActionsSection candidate={candidate} />
          <HistorySection history={history ?? []} />
          <EmailsSection emails={emails ?? []} />
        </div>
      </div>
    </PageContainer>
  )
}

// ----- Sidebar --------------------------------------------------------------

function CandidateSidebar({ candidate }: { candidate: RecruitmentCandidate }) {
  const initials = candidate.fullName
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const age = computeAge(candidate.extractedData?.identity?.dateOfBirth)
  const psira = candidate.extractedData?.training?.psiraGrade ?? null
  const facility = candidate.extractedData?.training?.facility ?? null
  const docs = candidate.extractedData?.documents?.totalCount ?? 0
  const idOrPassport =
    candidate.extractedData?.identity?.idNumber ?? candidate.extractedData?.identity?.passportNumber ?? null

  return (
    <aside className="space-y-4 rounded-lg border bg-card p-4">
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-xl font-semibold text-primary">
          {initials || '?'}
        </div>
        <div>
          <p className="text-sm font-semibold">{candidate.fullName}</p>
          {idOrPassport && <p className="text-xs text-muted-foreground">{idOrPassport}</p>}
        </div>
        <StatusBadge status={candidate.status} size="md" />
      </div>

      {/* Phase R.6 — "happy outcome" surface. Rendered prominently near the
          top of the sidebar (right below the status badge) when the candidate
          has been promoted to the operational roster. */}
      {candidate.promotedContractorProfileId && (
        <PromotedToManpowerCard
          contractorProfileId={candidate.promotedContractorProfileId}
          promotedAt={candidate.promotedAt}
        />
      )}

      <div className="space-y-2 border-t pt-3 text-sm">
        <div className="flex items-center gap-2">
          <Mail className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="truncate text-muted-foreground">{candidate.email}</span>
        </div>
        <div className="flex items-center gap-2">
          <Phone className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="truncate text-muted-foreground">{candidate.phone ?? '—'}</span>
        </div>
        <div className="flex items-center gap-2">
          <IdCard className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="truncate text-muted-foreground">{idOrPassport ?? '—'}</span>
        </div>
        {candidate.sourceConversationId && (
          <div className="flex items-center gap-2">
            <Inbox className="h-3.5 w-3.5 text-muted-foreground" />
            <Link
              to={`/inbox?conversationId=${candidate.sourceConversationId}`}
              className="truncate text-primary hover:underline"
            >
              View source conversation
            </Link>
          </div>
        )}
      </div>

      <div className="space-y-1.5 border-t pt-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Quick facts</h4>
        <ul className="space-y-1 text-sm">
          <li className="flex items-center justify-between">
            <span className="text-muted-foreground">Age</span>
            <span>{age ?? '—'}</span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted-foreground">PSIRA grade</span>
            <span>{psira ?? '—'}</span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted-foreground">Facility</span>
            <span className="truncate text-right">{facility ?? '—'}</span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted-foreground">Documents</span>
            <span>{docs}</span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-muted-foreground">AI confidence</span>
            <span>{candidate.aiConfidence !== null ? `${Math.round(candidate.aiConfidence * 100)}%` : '—'}</span>
          </li>
        </ul>
      </div>

    </aside>
  )
}

// ----- Checklist ------------------------------------------------------------

function ChecklistSection({ candidate }: { candidate: RecruitmentCandidate }) {
  const results = candidate.checklistResult ?? []
  const passed = candidate.checklistScore ?? results.filter((r) => r.pass).length
  const total = results.length || 12
  const verdict = deriveVerdict(passed, total)
  const tone = VERDICT_TONE[verdict]

  if (results.length === 0) {
    return (
      <section className="rounded-lg border bg-card p-4">
        <h2 className="text-sm font-semibold">Checklist</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          No checklist evaluation yet. Re-parse the source conversation or trigger evaluate.
        </p>
      </section>
    )
  }

  return (
    <section className={`rounded-lg border p-4 ${tone.band}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">12-Criteria Checklist</h2>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tone.chip}`}>{tone.label}</span>
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums">
        {passed} <span className="text-base font-normal text-muted-foreground">of {total} criteria met</span>
      </p>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {results.map((r) => (
          <ChecklistResultCard key={r.key} result={r} />
        ))}
      </div>
    </section>
  )
}

// ----- Extracted data accordion --------------------------------------------

const SECTIONS = ['Identity', 'Training', 'Medical', 'Background', 'Documents', 'AI parse metadata'] as const
type SectionKey = (typeof SECTIONS)[number]

function ExtractedDataSection({ candidate }: { candidate: RecruitmentCandidate }) {
  const [open, setOpen] = useState<Set<SectionKey>>(new Set(['Identity']))
  const ed = candidate.extractedData
  if (!ed) {
    return null
  }
  const toggle = (k: SectionKey) => {
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(k)) next.delete(k)
      else next.add(k)
      return next
    })
  }

  return (
    <section className="rounded-lg border bg-card">
      <header className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Extracted data</h2>
        <p className="text-xs text-muted-foreground">AI-extracted profile from the application packet.</p>
      </header>

      {SECTIONS.map((label) => {
        const isOpen = open.has(label)
        return (
          <div key={label} className="border-b last:border-b-0">
            <button
              type="button"
              onClick={() => toggle(label)}
              className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-muted/30"
            >
              <span className="text-sm font-medium">{label}</span>
              {isOpen ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
            {isOpen && (
              <div className="px-4 pb-3 pt-1 text-sm">
                {label === 'Identity' && (
                  <KVList
                    items={[
                      ['Full name', ed.identity.fullName],
                      ['ID number', ed.identity.idNumber],
                      ['Passport', ed.identity.passportNumber],
                      ['Date of birth', fmtDate(ed.identity.dateOfBirth)],
                      ['Nationality', ed.identity.nationality],
                      ['Email', ed.identity.email],
                      ['Phone', ed.identity.phone],
                      ['Address', ed.identity.address],
                    ]}
                  />
                )}
                {label === 'Training' && (
                  <KVList
                    items={[
                      ['Facility', ed.training.facility],
                      ['Completion', fmtDate(ed.training.completionDate)],
                      ['PSIRA grade', ed.training.psiraGrade],
                      ['PSIRA #', ed.training.psiraNumber],
                      [
                        'Firearm competency',
                        ed.training.firearmCompetency
                          ? `${ed.training.firearmCompetency.type ?? '—'} (expires ${fmtDate(ed.training.firearmCompetency.expiryDate)})`
                          : null,
                      ],
                      [
                        'First aid',
                        ed.training.firstAid
                          ? `${ed.training.firstAid.level ?? '—'} (expires ${fmtDate(ed.training.firstAid.expiryDate)})`
                          : null,
                      ],
                      ['Defensive driving', ed.training.defensiveDriving === null ? null : ed.training.defensiveDriving ? 'Yes' : 'No'],
                      ['Other certs', ed.training.otherCertifications.join(', ') || null],
                    ]}
                  />
                )}
                {label === 'Medical' && (
                  <KVList
                    items={[
                      ['Issued', fmtDate(ed.medical.certificateIssuedDate)],
                      ['Expiry', fmtDate(ed.medical.expiryDate)],
                      ['Vision', ed.medical.visionStatus],
                      ['Fitness clearance', ed.medical.fitnessClearance === null ? null : ed.medical.fitnessClearance ? 'Yes' : 'No'],
                    ]}
                  />
                )}
                {label === 'Background' && (
                  <>
                    <KVList
                      items={[
                        ['Prior security work', ed.background.previousSecurityEmployment],
                        ['Languages', ed.background.languagesSpoken.join(', ') || null],
                      ]}
                    />
                    {ed.background.references.length > 0 && (
                      <div className="mt-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">References</h4>
                        <ul className="mt-1 space-y-1 text-sm">
                          {ed.background.references.map((r, idx) => (
                            <li key={idx} className="flex items-center justify-between">
                              <span>{r.name}</span>
                              <span className="text-muted-foreground">{r.contact ?? '—'}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
                {label === 'Documents' && (
                  <KVList
                    items={[
                      ['ID document', ed.documents.idDocumentPresent ? 'Present' : 'Missing'],
                      ['Training certificates', String(ed.documents.trainingCertificatesCount)],
                      ['Medical certificate', ed.documents.medicalCertificatePresent ? 'Present' : 'Missing'],
                      ['Reference letters', String(ed.documents.referenceLettersCount)],
                      ['Total docs', String(ed.documents.totalCount)],
                    ]}
                  />
                )}
                {label === 'AI parse metadata' && (
                  <>
                    <KVList
                      items={[
                        ['Model', candidate.aiModel],
                        ['Confidence', candidate.aiConfidence !== null ? `${Math.round(candidate.aiConfidence * 100)}%` : null],
                        ['Created', fmtDateTime(candidate.createdAt)],
                      ]}
                    />
                    <details className="mt-2 text-xs">
                      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                        Raw extractedData JSON
                      </summary>
                      <pre className="mt-2 max-h-72 overflow-auto rounded-md border bg-muted/40 p-2 font-mono text-[11px]">
                        {JSON.stringify(ed, null, 2)}
                      </pre>
                    </details>
                  </>
                )}
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}

function KVList({ items }: { items: Array<[string, string | number | null | undefined]> }) {
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-3">
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">{k}</dt>
          <dd className="truncate text-right text-sm">{v === null || v === undefined || v === '' ? '—' : v}</dd>
        </div>
      ))}
    </dl>
  )
}

// ----- Status & actions -----------------------------------------------------

function StatusActionsSection({ candidate }: { candidate: RecruitmentCandidate }) {
  return (
    <section className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">Status & actions</h2>
          <p className="text-xs text-muted-foreground">
            {RECRUITMENT_STATUS_LABEL[candidate.status]} since {fmtDateTime(candidate.statusChangedAt)}
          </p>
        </div>
        <Sparkles className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="mt-3">
        <CandidateStatusActions candidate={candidate} />
      </div>
    </section>
  )
}

// ----- Status history -------------------------------------------------------

function HistorySection({ history }: { history: Array<{ id: string; fromStatus: string | null; toStatus: string; changedBy: string; changedAt: string; notes: string | null }> }) {
  return (
    <section className="rounded-lg border bg-card p-4">
      <div className="mb-2 flex items-center gap-2">
        <History className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Status history</h2>
      </div>
      {history.length === 0 ? (
        <p className="text-sm text-muted-foreground">No transitions recorded yet.</p>
      ) : (
        <ol className="space-y-2">
          {history.map((entry) => (
            <li key={entry.id} className="flex items-start gap-2 text-sm">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <p>
                  <span className="font-medium">
                    {entry.fromStatus ? entry.fromStatus.replace(/_/g, ' ') : '(created)'}
                  </span>{' '}
                  → <span className="font-medium">{entry.toStatus.replace(/_/g, ' ')}</span>
                </p>
                <p className="text-xs text-muted-foreground">{fmtDateTime(entry.changedAt)}</p>
                {entry.notes && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    <span className="font-medium">Note:</span> {entry.notes}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

// ----- Email log ------------------------------------------------------------

function EmailsSection({ emails }: { emails: Array<{ id: string; templateKey: string; subject: string; body: string; toEmail: string; fromEmail: string; createdAt: string }> }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const sorted = useMemo(() => [...emails].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [emails])

  return (
    <section className="rounded-lg border bg-card p-4">
      <div className="mb-2 flex items-center gap-2">
        <FileText className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Emails sent (preview)</h2>
        <Badge variant="secondary" className="text-xs">
          {emails.length}
        </Badge>
      </div>
      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">No emails have been queued for this candidate yet.</p>
      ) : (
        <ul className="space-y-2">
          {sorted.map((email) => {
            const isOpen = openId === email.id
            return (
              <li key={email.id} className="rounded-md border">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : email.id)}
                  className="flex w-full items-start justify-between gap-2 px-3 py-2 text-left hover:bg-muted/30"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{email.subject}</p>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-mono">{email.templateKey}</span> · would send to{' '}
                      <span className="font-medium">{email.toEmail}</span> · {fmtDateTime(email.createdAt)}
                    </p>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
                {isOpen && (
                  <div className="border-t bg-muted/30 px-3 py-2">
                    <pre className="whitespace-pre-wrap font-sans text-sm">{email.body}</pre>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
