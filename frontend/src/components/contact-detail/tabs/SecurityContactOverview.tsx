/**
 * SecurityContactOverview.tsx - Security/Manpower Client Profile Tab
 *
 * The security-tenant replacement for the automotive CustomerOverviewTab.
 * A contact here is a client (the person/company that hires NSA manpower),
 * not a vehicle buyer — so this tab shows a job & commercial snapshot rather
 * than vehicle / F&I / claims / trade-in data.
 *
 * Sections:
 * - Headline stats: total jobs, active jobs, total job value
 * - Client details: company, role, contact methods, address, account owner
 * - Jobs: the contact's recent jobs (deals) with stage + value, linking out
 *
 * All data comes from props already fetched by the parent ContactDetail page
 * (contact + deals), so this tab adds no extra network calls.
 *
 * @module SecurityContactOverview
 */

import { Link } from 'react-router-dom'
import { Briefcase, Building2, Mail, Phone, MapPin, User, ShieldCheck, Loader2, ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency } from '@/utils/format'
import type { Contact, Deal } from '@/types/api'

interface SecurityContactOverviewProps {
  contact: Contact
  deals: Deal[]
  dealsLoading: boolean
}

/** A deal is "active" while it has neither been won (completed) nor lost (cancelled). */
function isActiveDeal(deal: Deal): boolean {
  return !deal.isWon && !deal.isLost
}

function StatCard({ label, value }: { label: string; value: string }): React.ReactNode {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  )
}

function DetailRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium break-words">{value}</p>
      </div>
    </div>
  )
}

export function SecurityContactOverview({ contact, deals, dealsLoading }: SecurityContactOverviewProps): React.ReactNode {
  const activeJobs = deals.filter(isActiveDeal)
  const totalValue = deals.reduce((sum, d) => sum + (d.value || 0), 0)

  const addressParts = [contact.addressLine1, contact.city, contact.state, contact.postalCode].filter(Boolean)
  const address = addressParts.length > 0 ? addressParts.join(', ') : null

  // Recent jobs first; cap the inline list and link to the full Deals tab.
  const recentJobs = [...deals]
    .sort((a, b) => (b.expectedCloseDate || b.createdAt || '').localeCompare(a.expectedCloseDate || a.createdAt || ''))
    .slice(0, 5)

  return (
    <div className="space-y-6 p-6">
      {/* Headline stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total Jobs" value={String(deals.length)} />
        <StatCard label="Active Jobs" value={String(activeJobs.length)} />
        <StatCard label="Total Job Value" value={formatCurrency(totalValue)} />
      </div>

      {/* Client details */}
      <section>
        <h3 className="mb-4 flex items-center gap-2 text-base font-semibold">
          <ShieldCheck className="h-5 w-5 text-primary" />
          Client Details
        </h3>
        <Card>
          <CardContent className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
            {contact.company?.name && (
              <DetailRow
                icon={Building2}
                label="Company"
                value={
                  <Link to={`/companies/${contact.company.id}`} className="hover:text-primary hover:underline">
                    {contact.company.name}
                  </Link>
                }
              />
            )}
            {(contact.jobTitle || contact.department) && (
              <DetailRow
                icon={User}
                label="Role"
                value={[contact.jobTitle, contact.department].filter(Boolean).join(' · ')}
              />
            )}
            {contact.email && (
              <DetailRow
                icon={Mail}
                label="Email"
                value={
                  <a href={`mailto:${contact.email}`} className="hover:text-primary hover:underline">
                    {contact.email}
                  </a>
                }
              />
            )}
            {(contact.phone || contact.mobile) && (
              <DetailRow icon={Phone} label="Phone" value={contact.phone || contact.mobile} />
            )}
            {address && <DetailRow icon={MapPin} label="Address" value={address} />}
            <DetailRow
              icon={User}
              label="Account Owner"
              value={`${contact.owner.firstName} ${contact.owner.lastName}`}
            />
          </CardContent>
        </Card>
      </section>

      {/* Jobs */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <Briefcase className="h-5 w-5 text-primary" />
            Jobs
          </h3>
          <Button variant="outline" size="sm" asChild>
            <Link to={`/deals/new?contactId=${contact.id}`}>New Job</Link>
          </Button>
        </div>

        {dealsLoading ? (
          <div className="flex h-24 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : recentJobs.length > 0 ? (
          <div className="space-y-2">
            {recentJobs.map((deal) => (
              <Link key={deal.id} to={`/deals/${deal.id}`} className="block">
                <Card className="transition-colors hover:bg-muted/30">
                  <CardContent className="flex items-center justify-between p-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10">
                        <Briefcase className="h-5 w-5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{deal.name}</p>
                        <div className="mt-0.5 flex items-center gap-2">
                          {deal.stage && (
                            <Badge
                              variant="outline"
                              className="text-[10px]"
                              style={{ borderColor: deal.stage.color || undefined, color: deal.stage.color || undefined }}
                            >
                              {deal.stage.name}
                            </Badge>
                          )}
                          {deal.isWon && <Badge className="bg-green-600 text-[10px]">Completed</Badge>}
                          {deal.isLost && (
                            <Badge variant="destructive" className="text-[10px]">
                              Cancelled
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{formatCurrency(deal.value)}</span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="p-6 text-center text-muted-foreground">
              <Briefcase className="mx-auto mb-2 h-8 w-8 opacity-50" />
              <p className="text-sm">No jobs yet</p>
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  )
}
