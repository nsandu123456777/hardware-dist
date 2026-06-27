/**
 * SecurityJobOverview.tsx - Security "Job Contents" overview tab
 *
 * The security-pipeline replacement for the automotive OverviewTab
 * ("Deal Contents"). A security job has no vehicle / F&I / trade-in content;
 * instead the operator wants:
 *  - a job summary (value, client, site/schedule, stage)
 *  - the commercial chain back to the source invoice (and, via it, the quote)
 *  - staffing: who is assigned and which firearms they're carrying
 *
 * Staffing reuses AssignmentsSection so firearm allocation/return and the
 * firearm badges live in exactly one place.
 *
 * @module SecurityJobOverview
 */

import { Link } from 'react-router-dom'
import { Briefcase, Building2, User, CalendarClock, Banknote, FileText, Target, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency } from '@/utils/format'
import { ContractorAvatar } from '@/components/security-contractors/ContractorAvatar'
import { PsiraGradeBadge } from '@/components/security-contractors/PsiraGradeBadge'
import { AssignmentStatusBadge } from '@/components/security-assignments/AssignmentStatusBadge'
import { useDealAssignments } from '@/hooks/api/useAssignments'
import { ARMED_ROLES, CONTRACTOR_ROLE_LABELS } from '@/types/assignment'
import type { Deal } from '@/types/api'

interface SecurityJobOverviewProps {
  deal: Deal
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function SummaryItem({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10">
        <Icon className="h-4 w-4 text-primary" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium break-words">{value}</p>
      </div>
    </div>
  )
}

export function SecurityJobOverview({ deal }: SecurityJobOverviewProps): React.ReactNode {
  const { data: assignments } = useDealAssignments(deal.id)

  const active = (assignments ?? []).filter(
    (a) => a.status === 'assigned' || a.status === 'confirmed' || a.status === 'on_site'
  )
  const armedDeployed = active.filter((a) => ARMED_ROLES.includes(a.role)).length
  const firearmsAllocated = active.filter((a) => a.firearm).length

  const clientName = deal.contact ? `${deal.contact.firstName} ${deal.contact.lastName}` : null

  return (
    <div className="space-y-4 p-4">
      {/* Job summary */}
      <Card>
        <CardContent className="p-4">
          <div className="mb-4 flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Job Summary</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <SummaryItem icon={Banknote} label="Job Value" value={formatCurrency(deal.value)} />
            {clientName && (
              <SummaryItem
                icon={User}
                label="Client"
                value={
                  deal.contactId ? (
                    <Link to={`/contacts/${deal.contactId}`} className="hover:text-primary hover:underline">
                      {clientName}
                    </Link>
                  ) : (
                    clientName
                  )
                }
              />
            )}
            {deal.company?.name && (
              <SummaryItem
                icon={Building2}
                label="Company"
                value={
                  <Link to={`/companies/${deal.company.id}`} className="hover:text-primary hover:underline">
                    {deal.company.name}
                  </Link>
                }
              />
            )}
            <SummaryItem icon={CalendarClock} label="Scheduled" value={formatDate(deal.expectedCloseDate)} />
            {deal.stage && (
              <SummaryItem
                icon={Briefcase}
                label="Stage"
                value={
                  <Badge
                    variant="outline"
                    className="text-[10px]"
                    style={{ borderColor: deal.stage.color || undefined, color: deal.stage.color || undefined }}
                  >
                    {deal.stage.name}
                  </Badge>
                }
              />
            )}
            <SummaryItem
              icon={Target}
              label="Staffing"
              value={
                <span>
                  {active.length} on duty
                  {armedDeployed > 0 && (
                    <span className="text-muted-foreground">
                      {' · '}
                      {firearmsAllocated}/{armedDeployed} armed equipped
                    </span>
                  )}
                </span>
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Commercial chain — link back to the invoice whose payment created this job. */}
      {deal.sourceInvoice && (
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-amber-100 dark:bg-amber-900/30">
                <FileText className="h-4 w-4 text-amber-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Created from</p>
                <p className="text-sm font-medium">Invoice {deal.sourceInvoice.invoiceNumber}</p>
              </div>
            </div>
            <Link
              to={`/billing/invoices/${deal.sourceInvoice.id}`}
              className="text-sm font-medium text-primary hover:underline"
            >
              View invoice →
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Staffing & firearms — read-only roster; full management lives in the
          Assignments tab. This showcases the firearm allocated to each armed
          contractor right on the job overview. */}
      <Card>
        <CardContent className="p-0">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">Staffing &amp; Firearms</h3>
            </div>
            <Link
              to={`/deals/${deal.id}?tab=assignments`}
              className="text-xs font-medium text-primary hover:underline"
            >
              Manage in Assignments →
            </Link>
          </div>

          {active.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">No contractors assigned yet.</p>
          ) : (
            <ul className="divide-y">
              {active.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-4 py-2.5">
                  {a.contractor && (
                    <>
                      <ContractorAvatar
                        firstName={a.contractor.firstName}
                        lastName={a.contractor.lastName}
                        size="sm"
                        active={a.contractor.active}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {a.contractor.firstName} {a.contractor.lastName}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <PsiraGradeBadge grade={a.contractor.psiraGrade} />
                          <span className="text-xs text-muted-foreground">{CONTRACTOR_ROLE_LABELS[a.role]}</span>
                        </div>
                      </div>
                    </>
                  )}
                  <div className="ml-auto flex items-center gap-2">
                    {ARMED_ROLES.includes(a.role) &&
                      (a.firearm ? (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                          <Target className="h-3 w-3" aria-hidden />
                          {a.firearm.make} {a.firearm.model}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                          <Target className="h-3 w-3" aria-hidden />
                          No firearm
                        </span>
                      ))}
                    <AssignmentStatusBadge status={a.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
