// Phase 8.5 — operational contractor detail. Status badge prominent in the
// header; Current + Upcoming sections appear before profile data; full
// assignment history collapsed behind a single click.

import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Pencil,
  Trash2,
  Mail,
  Phone,
  Smartphone,
  MapPin,
  Briefcase,
  CalendarClock,
  History,
} from 'lucide-react'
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
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  useContractor,
  useContractorAssignments,
  useContractorStatus,
  useUpdateContractor,
  useDeleteContractor,
} from '@/hooks/api/useContractors'
import { useBranches } from '@/hooks/api/useBranches'
import { ContractorAvatar } from '@/components/security-contractors/ContractorAvatar'
import { PsiraGradeBadge } from '@/components/security-contractors/PsiraGradeBadge'
import { CertificationIcons } from '@/components/security-contractors/CertificationIcons'
import { ContractorForm } from '@/components/security-contractors/ContractorForm'
import { ContractorStatusBadge } from '@/components/security-contractors/ContractorStatusBadge'
import { AssignmentListItem } from '@/components/security-contractors/AssignmentListItem'
import { RecruitmentHistorySection } from '@/components/security-contractors/RecruitmentHistorySection'
import { ComplianceSection, type ComplianceRow } from '@/components/compliance/ComplianceSection'
import { headerBadge, worstStatus, statusFromDays } from '@/lib/compliance'
import { analyticsKeys } from '@/hooks/api/useAnalytics'
import { useQueryClient } from '@tanstack/react-query'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useTenantLabels } from '@/hooks/useTenantLabels'

const HISTORY_PAGE_SIZE = 20

export default function ContractorDetail() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyPage, setHistoryPage] = useState(1)

  const { contractorLabel, contractorLabelCap, contractorLabelPlural } = useTenantLabels()
  const { data: contractor, isLoading } = useContractor(id)
  useDocumentTitle(
    contractor ? `${contractor.firstName} ${contractor.lastName}` : contractorLabelCap
  )
  // Status query is separate from the full contractor row so it can refresh
  // independently — e.g. when an assignment elsewhere flips someone on_site.
  const { data: liveStatus } = useContractorStatus(id)
  const { data: assignments, isLoading: assignmentsLoading } = useContractorAssignments(id, {
    page: historyPage,
    limit: HISTORY_PAGE_SIZE,
  })

  const { data: branchPage } = useBranches({ limit: 50 })
  const branches = useMemo(
    () => (branchPage?.data ?? []).map((b) => ({ id: b.id, name: b.name })),
    [branchPage]
  )

  const update = useUpdateContractor()
  const remove = useDeleteContractor()
  const queryClient = useQueryClient()

  if (isLoading || !contractor) return <PageLoader />

  const fullName = `${contractor.firstName} ${contractor.lastName}`
  const complianceRows: ComplianceRow[] = [
    { key: 'psiraExpiryAt', label: 'PSIRA', expiryAt: contractor.psiraExpiryAt },
    { key: 'firearmCompetencyExpiryAt', label: 'Firearm Competency', expiryAt: contractor.firearmCompetencyExpiryAt },
    { key: 'firstAidExpiryAt', label: 'First Aid', expiryAt: contractor.firstAidExpiryAt },
    { key: 'medicalExpiryAt', label: 'Medical', expiryAt: contractor.medicalExpiryAt },
    { key: 'idDocumentExpiryAt', label: 'ID Document', expiryAt: contractor.idDocumentExpiryAt },
    { key: 'driversLicenseExpiryAt', label: "Driver's Licence", expiryAt: contractor.driversLicenseExpiryAt },
  ]
  const daysUntil = (iso: string | null) => (iso ? Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000) : null)
  const compBadge = headerBadge(worstStatus(complianceRows.map((r) => statusFromDays(daysUntil(r.expiryAt)))))
  const handleComplianceSave = (key: string, iso: string | null) => {
    update.mutate(
      { id: contractor.id, data: { [key]: iso } },
      {
        onSuccess: () => {
          toast.success('Compliance updated')
          queryClient.invalidateQueries({ queryKey: analyticsKeys.all })
        },
        onError: (e) => toast.error(getApiErrorMessage(e, 'Update failed')),
      }
    )
  }
  // Prefer the dedicated status query (fresher); fall back to the value baked
  // into the contractor row.
  const status = liveStatus ?? contractor.status

  return (
    <PageContainer className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild className="w-fit">
          <Link to="/security/contractors">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to {contractorLabelPlural.toLowerCase()}
          </Link>
        </Button>
        <ContractorStatusBadge status={status.status} size="md" />
      </div>

      <PageTitle
        title={fullName}
        description={
          status.status === 'on_duty' && status.currentAssignment
            ? `On duty at ${status.currentAssignment.dealName}`
            : status.status === 'booked' && status.totalUpcoming > 0
              ? `${status.totalUpcoming} upcoming assignment${status.totalUpcoming === 1 ? '' : 's'}`
              : status.status === 'off_roster'
                ? 'Off roster — inactive'
                : 'Available — no current or upcoming work'
        }
        actions={
          editing ? null : (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                <Pencil className="mr-1.5 h-4 w-4" /> Edit
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="text-destructive">
                    <Trash2 className="mr-1.5 h-4 w-4" /> Delete
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Remove {fullName} from roster?</AlertDialogTitle>
                    <AlertDialogDescription>
                      The {contractorLabel} will be soft-deleted — historical assignments and audit data are
                      retained, but they will no longer appear in the active roster.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        remove.mutate(contractor.id, {
                          onSuccess: () => {
                            toast.success(`${fullName} removed from roster`)
                            navigate('/security/contractors')
                          },
                          onError: (err) =>
                            toast.error(getApiErrorMessage(err, `Failed to remove ${contractorLabel}`)),
                        })
                      }}
                    >
                      Remove
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )
        }
      />

      {editing ? (
        <div className="rounded-lg border bg-card p-6">
          <ContractorForm
            initial={contractor}
            branches={branches}
            submitting={update.isPending}
            submitLabel="Save changes"
            onCancel={() => setEditing(false)}
            onSubmit={(data) => {
              update.mutate(
                { id: contractor.id, data },
                {
                  onSuccess: () => {
                    toast.success(`${contractorLabelCap} updated`)
                    setEditing(false)
                  },
                  onError: (err) =>
                    toast.error(getApiErrorMessage(err, `Failed to update ${contractorLabel}`)),
                }
              )
            }}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
          <aside className="space-y-4 rounded-lg border bg-card p-4">
            <div className="flex flex-col items-center gap-2 text-center">
              <ContractorAvatar
                firstName={contractor.firstName}
                lastName={contractor.lastName}
                size="lg"
                active={contractor.active}
              />
              <div>
                <p className="text-sm font-semibold">{fullName}</p>
                {contractor.psiraNumber && (
                  <p className="text-xs text-muted-foreground">PSIRA #{contractor.psiraNumber}</p>
                )}
              </div>
              <PsiraGradeBadge grade={contractor.psiraGrade} size="md" />
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${compBadge.bg} ${compBadge.text}`}>
                Compliance: {compBadge.label}
              </span>
            </div>

            <div className="space-y-2 border-t pt-3">
              <div className="flex items-center gap-2 text-sm">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                <span className="truncate text-muted-foreground">{contractor.email ?? '—'}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                <span className="truncate text-muted-foreground">{contractor.phone ?? '—'}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Smartphone className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                <span className="truncate text-muted-foreground">{contractor.mobile ?? '—'}</span>
              </div>
              {contractor.primaryBranch && (
                <div className="flex items-center gap-2 text-sm">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                  <span className="truncate text-muted-foreground">{contractor.primaryBranch.name}</span>
                </div>
              )}
            </div>

            <div className="space-y-2 border-t pt-3">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Certifications
              </h4>
              <div className="flex items-center gap-2">
                <CertificationIcons
                  firearmCompetent={contractor.firearmCompetent}
                  firstAidCertified={contractor.firstAidCertified}
                  defensiveDriving={contractor.defensiveDriving}
                  size="md"
                />
              </div>
              <ul className="space-y-0.5 text-xs">
                <li className={contractor.firearmCompetent ? '' : 'text-muted-foreground'}>
                  Firearm competent: {contractor.firearmCompetent ? 'Yes' : 'No'}
                </li>
                <li className={contractor.firstAidCertified ? '' : 'text-muted-foreground'}>
                  First aid: {contractor.firstAidCertified ? 'Yes' : 'No'}
                </li>
                <li className={contractor.defensiveDriving ? '' : 'text-muted-foreground'}>
                  Defensive driving: {contractor.defensiveDriving ? 'Yes' : 'No'}
                </li>
              </ul>
            </div>

            {contractor.notes && (
              <div className="space-y-1 border-t pt-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Notes
                </h4>
                <p className="whitespace-pre-wrap text-xs text-muted-foreground">{contractor.notes}</p>
              </div>
            )}

            {contractor.documents.length > 0 && (
              <div className="space-y-1 border-t pt-3">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Documents
                </h4>
                <ul className="space-y-1 text-xs">
                  {contractor.documents.map((doc, i) => (
                    <li key={`${doc.label}-${i}`}>
                      <a href={doc.url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                        {doc.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>

          <main className="space-y-4">
            {/* Compliance (R.13) --------------------------------------- */}
            <ComplianceSection rows={complianceRows} onSave={handleComplianceSave} saving={update.isPending} />

            {/* Current ------------------------------------------------- */}
            <section className="rounded-lg border bg-card p-4">
              <header className="mb-3 flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-muted-foreground" aria-hidden />
                <h3 className="text-sm font-semibold">Current</h3>
                <span className="text-xs text-muted-foreground">
                  {assignments?.current.length ?? 0}
                </span>
              </header>
              {assignmentsLoading ? (
                <p className="text-xs text-muted-foreground">Loading…</p>
              ) : assignments && assignments.current.length > 0 ? (
                <div className="space-y-2">
                  {assignments.current.map((a) => (
                    <AssignmentListItem key={a.id} assignment={a} />
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No active deployments right now.
                </p>
              )}
            </section>

            {/* Upcoming ------------------------------------------------ */}
            <section className="rounded-lg border bg-card p-4">
              <header className="mb-3 flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-muted-foreground" aria-hidden />
                <h3 className="text-sm font-semibold">Upcoming</h3>
                <span className="text-xs text-muted-foreground">
                  {assignments?.upcoming.length ?? 0}
                </span>
              </header>
              {assignmentsLoading ? (
                <p className="text-xs text-muted-foreground">Loading…</p>
              ) : assignments && assignments.upcoming.length > 0 ? (
                <div className="space-y-2">
                  {assignments.upcoming.map((a) => (
                    <AssignmentListItem key={a.id} assignment={a} />
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No scheduled assignments.</p>
              )}
            </section>

            {/* Recruitment History (R.6) — only rendered when this
                contractor was promoted from a passed_assessment candidate. */}
            {contractor.recruitmentSource && (
              <RecruitmentHistorySection source={contractor.recruitmentSource} />
            )}

            {/* History (collapsed-by-default) -------------------------- */}
            <section className="rounded-lg border bg-card">
              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                className="flex w-full items-center gap-2 px-4 py-3 text-left hover:bg-accent/30"
                aria-expanded={historyOpen}
              >
                <History className="h-4 w-4 text-muted-foreground" aria-hidden />
                <h3 className="text-sm font-semibold">Job history</h3>
                <span className="text-xs text-muted-foreground">
                  {assignments?.history.total ?? 0}
                </span>
                <span className="ml-auto text-muted-foreground">
                  {historyOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </span>
              </button>
              {historyOpen && (
                <div className="border-t p-4">
                  {assignmentsLoading ? (
                    <p className="text-xs text-muted-foreground">Loading…</p>
                  ) : assignments && assignments.history.items.length > 0 ? (
                    <>
                      <div className="space-y-2">
                        {assignments.history.items.map((a) => (
                          <AssignmentListItem key={a.id} assignment={a} />
                        ))}
                      </div>
                      {assignments.history.total > HISTORY_PAGE_SIZE && (
                        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                          <span>
                            Showing {(historyPage - 1) * HISTORY_PAGE_SIZE + 1}–
                            {Math.min(historyPage * HISTORY_PAGE_SIZE, assignments.history.total)} of{' '}
                            {assignments.history.total}
                          </span>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={historyPage === 1}
                              onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                            >
                              Prev
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={historyPage * HISTORY_PAGE_SIZE >= assignments.history.total}
                              onClick={() => setHistoryPage((p) => p + 1)}
                            >
                              Next
                            </Button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-muted-foreground">No past assignments yet.</p>
                  )}
                </div>
              )}
            </section>
          </main>
        </div>
      )}
    </PageContainer>
  )
}
