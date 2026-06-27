/**
 * POPIAComplianceDashboard.tsx - POPIA Compliance Analytics Dashboard
 *
 * Comprehensive dashboard for POPIA (Protection of Personal Information Act)
 * compliance monitoring. Designed for South African automotive dealerships.
 *
 * Features:
 * - Overall compliance score with breakdown
 * - Consent analytics with traffic light indicators
 * - Data quality metrics
 * - Retention compliance tracking
 * - Special personal information exposure
 * - Branch-level comparison (corporate view)
 * - Review queues for non-compliant records with actions
 * - Data Subject Request summary
 * - Export functionality
 */

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Shield,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Users,
  Mail,
  Phone,
  Clock,
  FileText,
  Eye,
  ChevronRight,
  AlertCircle,
  Database,
  Lock,
  Building2,
  Loader2,
  Download,
  ExternalLink,
  UserX,
  Trash2,
  History,
  TrendingUp,
} from 'lucide-react'
import { Card, ProgressBar, type Color } from '@tremor/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
import { KPICard, TremorDonutChart, TremorBarList, ScoreCard, StatGrid } from '@/components/dashboard'
import { toast } from 'sonner'
import {
  usePOPIADashboard,
  useReviewContacts,
  useDSRMetrics,
  useRecentDSRs,
  useBulkConsent,
  useBulkAnonymize,
  useExportComplianceReport,
  useAuditLogs,
  type POPIADashboardResponse,
  type ConsentMetrics,
  type DataQualityMetrics,
  type RetentionMetrics,
  type SpecialPIMetrics,
  type ReviewContact,
  type ComplianceActionLog,
} from '@/hooks/api/usePOPIACompliance'
import { useBranches } from '@/hooks/api/useBranches'
import { useBranchAccess } from '@/hooks/useBranchAccess'
import { formatDistanceToNow } from 'date-fns'

interface POPIAComplianceDashboardProps {
  initialBranchId?: string
}

// Score color helpers
function getScoreColor(score: number): Color {
  if (score >= 80) return 'emerald'
  if (score >= 60) return 'amber'
  return 'red'
}

function getScoreBadgeVariant(score: number): 'default' | 'secondary' | 'destructive' {
  if (score >= 80) return 'default'
  if (score >= 60) return 'secondary'
  return 'destructive'
}

function getScoreLabel(score: number): string {
  if (score >= 80) return 'Compliant'
  if (score >= 60) return 'Needs Review'
  return 'At Risk'
}

// DSR Summary Component
function DSRSummaryCard() {
  const navigate = useNavigate()
  const { data: metrics } = useDSRMetrics()
  const { data: recentDSRs } = useRecentDSRs(5)

  if (!metrics) return null

  return (
    <div className="rounded-lg border bg-card">
      <div className="border-b p-4 flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2">
          <FileText className="h-4 w-4" />
          Data Subject Requests
        </h3>
        <Button variant="outline" size="sm" onClick={() => navigate('/settings/compliance/dsr')}>
          View All
          <ExternalLink className="h-3 w-3 ml-1" />
        </Button>
      </div>
      <div className="p-4 space-y-4">
        {/* Metrics Row */}
        <StatGrid
          columns={4}
          items={[
            { label: 'Pending', value: metrics.pending, color: 'text-yellow-600' },
            { label: 'Overdue', value: metrics.overdue, color: 'text-red-600' },
            { label: 'Completed (30d)', value: metrics.completedLast30Days, color: 'text-green-600' },
            { label: 'Avg Days', value: metrics.avgResponseDays.toFixed(1) },
          ]}
        />

        {/* Recent Requests */}
        {recentDSRs && recentDSRs.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Recent Requests</p>
            <div className="space-y-1">
              {recentDSRs.map((dsr) => (
                <div
                  key={dsr.id}
                  className="flex items-center justify-between py-2 px-2 rounded hover:bg-muted/50 cursor-pointer"
                  onClick={() => navigate(`/settings/compliance/dsr/${dsr.id}`)}
                >
                  <div className="flex items-center gap-2">
                    <Badge variant={dsr.isOverdue ? 'destructive' : 'secondary'} className="text-xs">
                      {dsr.requestType}
                    </Badge>
                    <span className="text-sm truncate max-w-[150px]">{dsr.contactName}</span>
                  </div>
                  <Badge variant={dsr.status === 'completed' ? 'default' : 'outline'} className="text-xs">
                    {dsr.status}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// Review Table with Actions
function ReviewTable({
  type,
  title,
  onBulkAction,
}: {
  type: 'stale' | 'no_consent' | 'duplicates' | 'bounced'
  title: string
  onBulkAction?: (contactIds: string[], action: string) => void
}) {
  const navigate = useNavigate()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const { data, isLoading } = useReviewContacts({ type, limit: 10 })

  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedIds(newSelected)
  }

  const toggleSelectAll = () => {
    if (data && selectedIds.size === data.data.length) {
      setSelectedIds(new Set())
    } else if (data) {
      setSelectedIds(new Set(data.data.map((c) => c.id)))
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!data || data.data.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <CheckCircle className="h-8 w-8 mx-auto mb-2 text-green-500" />
        <p>No {title.toLowerCase()} found</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && onBulkAction && (
        <div className="flex items-center gap-2 p-2 bg-muted rounded-lg">
          <span className="text-sm font-medium">{selectedIds.size} selected</span>
          <div className="flex-1" />
          {type === 'no_consent' && (
            <Button size="sm" variant="outline" onClick={() => onBulkAction(Array.from(selectedIds), 'grant_consent')}>
              <CheckCircle className="h-3 w-3 mr-1" />
              Grant Consent
            </Button>
          )}
          {(type === 'stale' || type === 'bounced') && (
            <>
              <Button size="sm" variant="outline" onClick={() => onBulkAction(Array.from(selectedIds), 'anonymize')}>
                <UserX className="h-3 w-3 mr-1" />
                Anonymize
              </Button>
              <Button size="sm" variant="destructive" onClick={() => onBulkAction(Array.from(selectedIds), 'delete')}>
                <Trash2 className="h-3 w-3 mr-1" />
                Delete
              </Button>
            </>
          )}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-3 py-2 text-left">
                <input
                  type="checkbox"
                  checked={data && selectedIds.size === data.data.length && data.data.length > 0}
                  onChange={toggleSelectAll}
                  className="rounded"
                />
              </th>
              <th className="px-3 py-2 text-left text-sm font-medium">Name</th>
              <th className="px-3 py-2 text-left text-sm font-medium">Email</th>
              <th className="px-3 py-2 text-left text-sm font-medium">Status</th>
              <th className="px-3 py-2 text-left text-sm font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {data.data.map((contact: ReviewContact) => (
              <tr key={contact.id} className="border-b hover:bg-muted/30">
                <td className="px-3 py-2">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(contact.id)}
                    onChange={() => toggleSelect(contact.id)}
                    className="rounded"
                  />
                </td>
                <td className="px-3 py-2">
                  <button
                    className="font-medium text-sm hover:text-primary hover:underline text-left"
                    onClick={() => navigate(`/contacts/${contact.id}`)}
                  >
                    {contact.name}
                  </button>
                </td>
                <td className="px-3 py-2 text-sm text-muted-foreground">{contact.email || '-'}</td>
                <td className="px-3 py-2">
                  {type === 'no_consent' && (
                    <Badge variant="destructive" className="text-xs">
                      No Consent
                    </Badge>
                  )}
                  {type === 'stale' && (
                    <Badge variant="secondary" className="text-xs">
                      Inactive
                    </Badge>
                  )}
                  {type === 'bounced' && (
                    <Badge variant="destructive" className="text-xs">
                      Bounced ({contact.bounceCount})
                    </Badge>
                  )}
                  {type === 'duplicates' && (
                    <Badge variant="outline" className="text-xs">
                      Duplicate
                    </Badge>
                  )}
                </td>
                <td className="px-3 py-2">
                  <Button variant="ghost" size="sm" onClick={() => navigate(`/contacts/${contact.id}`)}>
                    View
                    <ChevronRight className="h-3 w-3 ml-1" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.meta.total > 10 && (
        <div className="text-center">
          <Button variant="link" size="sm">
            View all {data.meta.total} records
            <ChevronRight className="h-3 w-3 ml-1" />
          </Button>
        </div>
      )}
    </div>
  )
}

// Overview Tab Component
function OverviewTab({ data }: { data: POPIADashboardResponse }) {
  const { overview, branchComparison } = data

  return (
    <div className="space-y-6">
      {/* Main Compliance Score */}
      <div className="rounded-lg border bg-gradient-to-r from-primary/5 to-primary/10 p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">POPIA Readiness Score</p>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-5xl font-bold">{overview.complianceScore}%</span>
              <Badge variant={getScoreBadgeVariant(overview.complianceScore)} className="text-sm">
                {getScoreLabel(overview.complianceScore)}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              Based on {overview.totalContacts.toLocaleString()} contacts
            </p>
          </div>
          <div className="p-4 rounded-full bg-primary/10">
            <Shield className="h-12 w-12 text-primary" />
          </div>
        </div>
      </div>

      {/* Score Breakdown */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ScoreCard title="Consent" score={overview.consentScore} description="Email consent rate" icon={Mail} />
        <ScoreCard
          title="Data Quality"
          score={overview.dataQualityScore}
          description="Contact completeness"
          icon={Database}
        />
        <ScoreCard title="Retention" score={overview.retentionScore} description="Active records" icon={Clock} />
        <ScoreCard title="Security" score={overview.securityScore} description="Access hygiene" icon={Lock} />
      </div>

      {/* DSR Summary */}
      <DSRSummaryCard />

      {/* Branch Comparison (if available) */}
      {branchComparison && branchComparison.branches.length > 0 && (
        <div className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-medium text-muted-foreground mb-4">Dealership Compliance Comparison</h3>
          <div className="space-y-3">
            {branchComparison.branches.slice(0, 5).map((branch, index) => (
              <div key={branch.id} className="flex items-center gap-4">
                <div className="w-6 text-center">
                  <span
                    className={cn(
                      'text-xs font-bold',
                      index === 0 && 'text-green-600',
                      index === branchComparison.branches.length - 1 &&
                        branchComparison.branches.length > 1 &&
                        'text-red-500'
                    )}
                  >
                    #{index + 1}
                  </span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium">{branch.name}</span>
                    <span className="text-sm font-bold">{branch.overallScore}%</span>
                  </div>
                  <ProgressBar value={branch.overallScore} color={getScoreColor(branch.overallScore)} showAnimation />
                </div>
                <Badge variant={getScoreBadgeVariant(branch.overallScore)} className="text-xs">
                  {branch.totalContacts.toLocaleString()} contacts
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// Consent Tab Component
function ConsentTab({
  data,
  onBulkAction,
}: {
  data: ConsentMetrics
  onBulkAction: (ids: string[], action: string) => void
}) {
  const consentChartData = [
    { name: 'With Consent', value: data.withEmailConsent },
    { name: 'Without Consent', value: data.withoutEmailConsent },
  ]

  const consentAgeData = [
    { name: '< 1 Year', value: data.consentAgeBreakdown.lessThan1Year },
    { name: '1-2 Years', value: data.consentAgeBreakdown.oneToTwoYears },
    { name: '2-3 Years', value: data.consentAgeBreakdown.twoToThreeYears },
    { name: '3+ Years', value: data.consentAgeBreakdown.moreThan3Years },
    { name: 'No Date', value: data.consentAgeBreakdown.noConsentDate },
  ].filter((d) => d.value > 0)

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Email Consent Rate"
          value={`${data.emailConsentRate}%`}
          subtitle={`${data.withEmailConsent.toLocaleString()} of ${data.totalContacts.toLocaleString()}`}
          icon={Mail}
          iconColor={data.emailConsentRate >= 70 ? 'text-green-600' : 'text-yellow-600'}
        />
        <KPICard
          title="Do Not Email"
          value={data.doNotEmail.toLocaleString()}
          subtitle="Suppressed contacts"
          icon={XCircle}
          iconColor="text-red-600"
        />
        <KPICard
          title="Do Not Call"
          value={data.doNotCall.toLocaleString()}
          subtitle="Call-suppressed contacts"
          icon={Phone}
          iconColor="text-orange-600"
        />
        <KPICard
          title="Unsubscribed"
          value={data.unsubscribed.toLocaleString()}
          subtitle="Active unsubscribes"
          icon={AlertCircle}
          iconColor="text-purple-600"
        />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <TremorDonutChart
          title="Consent Status Distribution"
          data={consentChartData}
          colors={['emerald', 'red']}
          valueFormatter={(v) => `${v.toLocaleString()} contacts`}
        />
        <TremorBarList
          title="Consent Age (Freshness)"
          data={consentAgeData}
          color="indigo"
          valueFormatter={(v) => `${v.toLocaleString()} contacts`}
        />
      </div>

      {/* Contacts Without Consent */}
      <div className="rounded-lg border bg-card">
        <div className="border-b p-4">
          <h3 className="font-semibold">Contacts Without Consent</h3>
          <p className="text-sm text-muted-foreground">Select contacts to grant consent or take other actions</p>
        </div>
        <div className="p-4">
          <ReviewTable type="no_consent" title="Contacts without consent" onBulkAction={onBulkAction} />
        </div>
      </div>

      {/* Recent Consent Changes */}
      {data.recentConsentChanges.length > 0 && (
        <div className="rounded-lg border bg-card">
          <div className="border-b p-4">
            <h3 className="font-semibold">Recent Consent Changes</h3>
          </div>
          <div className="divide-y">
            {data.recentConsentChanges.slice(0, 5).map((change) => (
              <div key={change.id} className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  {change.action === 'granted' ? (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  ) : (
                    <XCircle className="h-4 w-4 text-red-500" />
                  )}
                  <div>
                    <p className="text-sm font-medium">{change.contactName}</p>
                    <p className="text-xs text-muted-foreground">
                      {change.action === 'granted' ? 'Granted' : 'Revoked'} {change.consentType} consent via{' '}
                      {change.source}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">{new Date(change.createdAt).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// Data Quality Tab Component
function DataQualityTab({ data }: { data: DataQualityMetrics }) {
  const fieldCompletionData = [
    { name: 'Email', value: data.fieldCompletionRates.email },
    { name: 'Phone', value: data.fieldCompletionRates.phone },
    { name: 'Mobile', value: data.fieldCompletionRates.mobile },
    { name: 'Address', value: data.fieldCompletionRates.address },
    { name: 'Company', value: data.fieldCompletionRates.company },
  ]

  const contactActivityData = [
    { name: 'Last 30 Days', value: data.contactedLast30Days },
    { name: '30-90 Days', value: data.contactedLast90Days },
    { name: 'Never Contacted', value: data.neverContacted },
  ]

  return (
    <div className="space-y-6">
      {/* Completeness Score */}
      <div className="rounded-lg border bg-card p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Data Completeness Score</p>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-4xl font-bold">{data.completenessScore}%</span>
              <Badge variant={getScoreBadgeVariant(data.completenessScore)}>
                {getScoreLabel(data.completenessScore)}
              </Badge>
            </div>
          </div>
          <Database className="h-10 w-10 text-muted-foreground" />
        </div>
        <ProgressBar value={data.completenessScore} color={getScoreColor(data.completenessScore)} className="mt-4" />
      </div>

      {/* Missing Fields KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Missing Email"
          value={data.missingEmail.toLocaleString()}
          subtitle={`${Math.round((data.missingEmail / data.totalContacts) * 100)}% of contacts`}
          icon={Mail}
          iconColor="text-red-600"
        />
        <KPICard
          title="Missing Phone"
          value={data.missingPhone.toLocaleString()}
          subtitle={`${Math.round((data.missingPhone / data.totalContacts) * 100)}% of contacts`}
          icon={Phone}
          iconColor="text-orange-600"
        />
        <KPICard
          title="Bounced Emails"
          value={data.bouncedEmails.toLocaleString()}
          subtitle="Invalid/bounced addresses"
          icon={AlertTriangle}
          iconColor="text-yellow-600"
        />
        <KPICard
          title="Duplicates"
          value={(data.duplicateEmails + data.duplicatePhones).toLocaleString()}
          subtitle="Duplicate emails/phones"
          icon={Users}
          iconColor="text-purple-600"
        />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="ring-0 bg-card p-4">
          <h3 className="font-semibold mb-4">Field Completion Rates</h3>
          <div className="space-y-4">
            {fieldCompletionData.map((field) => (
              <div key={field.name} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>{field.name}</span>
                  <span className="font-medium">{field.value}%</span>
                </div>
                <ProgressBar value={field.value} color={getScoreColor(field.value)} showAnimation />
              </div>
            ))}
          </div>
        </Card>

        <TremorDonutChart
          title="Contact Activity"
          data={contactActivityData}
          colors={['emerald', 'amber', 'red']}
          valueFormatter={(v) => `${v.toLocaleString()} contacts`}
        />
      </div>

      {/* Bounced Contacts */}
      <div className="rounded-lg border bg-card">
        <div className="border-b p-4">
          <h3 className="font-semibold">Bounced Email Contacts</h3>
        </div>
        <div className="p-4">
          <ReviewTable type="bounced" title="Bounced contacts" />
        </div>
      </div>
    </div>
  )
}

// Retention Tab Component
function RetentionTab({
  data,
  onBulkAction,
}: {
  data: RetentionMetrics
  onBulkAction: (ids: string[], action: string) => void
}) {
  const activityData = [
    { name: 'Active (Last Month)', value: data.activeLastMonth },
    { name: 'Inactive 6+ Months', value: data.inactiveSixMonths },
    { name: 'Inactive 1+ Year', value: data.inactiveOneYear },
    { name: 'Inactive 2+ Years', value: data.inactiveTwoYears },
  ]

  const lifecycleData = data.byLifecycleStage.map((stage) => ({
    name: stage.stage.charAt(0).toUpperCase() + stage.stage.slice(1),
    value: stage.count,
  }))

  return (
    <div className="space-y-6">
      {/* Alert Banner */}
      {data.suggestedForAnonymization > 0 && (
        <div className="rounded-lg border border-yellow-500/50 bg-yellow-500/10 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" />
          <div>
            <p className="font-medium text-yellow-800 dark:text-yellow-200">Retention Review Recommended</p>
            <p className="text-sm text-yellow-700 dark:text-yellow-300 mt-1">
              {data.suggestedForAnonymization.toLocaleString()} records have been inactive for 2+ years and may be
              candidates for anonymization under POPIA retention requirements.
            </p>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Active Last Month"
          value={data.activeLastMonth.toLocaleString()}
          subtitle={`${Math.round((data.activeLastMonth / data.totalContacts) * 100)}% of contacts`}
          icon={CheckCircle}
          iconColor="text-green-600"
        />
        <KPICard
          title="Inactive 6+ Months"
          value={data.inactiveSixMonths.toLocaleString()}
          subtitle="May need re-engagement"
          icon={Clock}
          iconColor="text-yellow-600"
        />
        <KPICard
          title="Zombie Records"
          value={data.zombieRecords.toLocaleString()}
          subtitle="No activity, no purpose"
          icon={AlertCircle}
          iconColor="text-red-600"
        />
        <KPICard
          title="Suggested for Review"
          value={data.suggestedForReview.toLocaleString()}
          subtitle="Requires compliance review"
          icon={Eye}
          iconColor="text-purple-600"
        />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <TremorBarList
          title="Activity Status"
          data={activityData}
          color="indigo"
          valueFormatter={(v) => `${v.toLocaleString()} contacts`}
        />
        <TremorDonutChart
          title="By Lifecycle Stage"
          data={lifecycleData}
          colors={['indigo', 'emerald', 'amber', 'violet', 'cyan', 'rose', 'gray']}
          valueFormatter={(v) => `${v.toLocaleString()} contacts`}
        />
      </div>

      {/* Stale Records */}
      <div className="rounded-lg border bg-card">
        <div className="border-b p-4">
          <h3 className="font-semibold">Stale Records</h3>
          <p className="text-sm text-muted-foreground">Select records to anonymize or delete</p>
        </div>
        <div className="p-4">
          <ReviewTable type="stale" title="Stale records" onBulkAction={onBulkAction} />
        </div>
      </div>
    </div>
  )
}

// Special PI Tab Component
function SpecialPITab({ data }: { data: SpecialPIMetrics }) {
  const sensitiveDataBreakdown = [
    { name: 'ID Documents', value: data.withIdNumber },
    { name: 'Finance Applications', value: data.withFinanceData },
    { name: 'License Data', value: data.withLicenseData },
    { name: 'Bank Details', value: data.withBankDetails },
  ].filter((d) => d.value > 0)

  const financeDocsData = [
    { name: 'ID Documents', value: data.financeApplications.withIdDocuments },
    { name: 'Bank Statements', value: data.financeApplications.withBankStatements },
    { name: 'Payslips', value: data.financeApplications.withPayslips },
  ].filter((d) => d.value > 0)

  return (
    <div className="space-y-6">
      {/* Warning Banner */}
      <div className="rounded-lg border border-purple-500/50 bg-purple-500/10 p-4 flex items-start gap-3">
        <Lock className="h-5 w-5 text-purple-600 mt-0.5" />
        <div>
          <p className="font-medium text-purple-800 dark:text-purple-200">Special Personal Information Detected</p>
          <p className="text-sm text-purple-700 dark:text-purple-300 mt-1">
            POPIA requires extra care for special personal information including ID numbers, financial data, and
            biometric data. Ensure appropriate security measures are in place.
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Total with Special PI"
          value={data.totalWithSpecialPI.toLocaleString()}
          subtitle={`${data.specialPIRate}% of contacts`}
          icon={Shield}
          iconColor="text-purple-600"
        />
        <KPICard
          title="Finance Applications"
          value={data.financeApplications.total.toLocaleString()}
          subtitle="With sensitive documents"
          icon={FileText}
          iconColor="text-blue-600"
        />
        <KPICard
          title="Test Drives"
          value={data.testDrivesWithLicenseData.toLocaleString()}
          subtitle="With license data captured"
          icon={Eye}
          iconColor="text-orange-600"
        />
        <KPICard
          title="Trade-Ins"
          value={data.tradeInsWithFinanceInfo.toLocaleString()}
          subtitle="With finance information"
          icon={Building2}
          iconColor="text-green-600"
        />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <TremorDonutChart
          title="Special PI by Type"
          data={sensitiveDataBreakdown}
          colors={['violet', 'indigo', 'amber', 'emerald']}
          valueFormatter={(v) => `${v.toLocaleString()} records`}
        />
        <TremorBarList
          title="Finance Application Documents"
          data={financeDocsData}
          color="violet"
          valueFormatter={(v) => `${v.toLocaleString()} documents`}
        />
      </div>

      {/* Best Practices Card */}
      <div className="rounded-lg border bg-card p-4">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <CheckCircle className="h-4 w-4 text-green-500" />
          Special PI Best Practices
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className="text-sm font-medium">ID Numbers & Finance Data</p>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li className="flex items-center gap-2">
                <ChevronRight className="h-3 w-3" /> Encrypt at rest and in transit
              </li>
              <li className="flex items-center gap-2">
                <ChevronRight className="h-3 w-3" /> Limit access to authorized staff
              </li>
              <li className="flex items-center gap-2">
                <ChevronRight className="h-3 w-3" /> Audit access regularly
              </li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">License & Test Drive Data</p>
            <ul className="text-sm text-muted-foreground space-y-1">
              <li className="flex items-center gap-2">
                <ChevronRight className="h-3 w-3" /> Delete after legal retention period
              </li>
              <li className="flex items-center gap-2">
                <ChevronRight className="h-3 w-3" /> Obtain explicit consent at capture
              </li>
              <li className="flex items-center gap-2">
                <ChevronRight className="h-3 w-3" /> Secure document storage
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}

// Audit Log Tab Component
function AuditLogTab() {
  const { data: auditData, isLoading } = useAuditLogs({ limit: 50 })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!auditData?.data || auditData.data.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-8 text-center">
        <History className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
        <h3 className="text-sm font-medium">No audit logs yet</h3>
        <p className="text-sm text-muted-foreground mt-1">Compliance actions will be logged here</p>
      </div>
    )
  }

  const getActionIcon = (actionType: string) => {
    if (actionType.includes('consent')) return <Mail className="h-4 w-4" />
    if (actionType.includes('delete') || actionType.includes('anonymize')) return <Trash2 className="h-4 w-4" />
    if (actionType.includes('dsr')) return <FileText className="h-4 w-4" />
    if (actionType.includes('export')) return <Download className="h-4 w-4" />
    return <History className="h-4 w-4" />
  }

  const getActionColor = (actionType: string) => {
    if (actionType.includes('delete') || actionType.includes('reject')) return 'text-red-500'
    if (actionType.includes('grant') || actionType.includes('complete')) return 'text-green-500'
    if (actionType.includes('anonymize')) return 'text-amber-500'
    return 'text-blue-500'
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-card">
        <div className="border-b p-4">
          <h3 className="font-semibold flex items-center gap-2">
            <History className="h-4 w-4" />
            Compliance Audit Trail
          </h3>
          <p className="text-sm text-muted-foreground">All POPIA-related actions are logged for compliance purposes</p>
        </div>
        <div className="divide-y">
          {auditData.data.map((log: ComplianceActionLog) => (
            <div key={log.id} className="flex items-start gap-4 p-4">
              <div className={cn('mt-0.5', getActionColor(log.actionType))}>{getActionIcon(log.actionType)}</div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">
                  {log.actionType.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {log.entityType && <span className="capitalize">{log.entityType}</span>}
                  {log.affectedCount && log.affectedCount > 1 && <span> • {log.affectedCount} records affected</span>}
                </p>
                {log.user && (
                  <p className="text-xs text-muted-foreground mt-1">
                    By {log.user.firstName} {log.user.lastName}
                  </p>
                )}
              </div>
              <div className="text-xs text-muted-foreground whitespace-nowrap">
                {formatDistanceToNow(new Date(log.performedAt), { addSuffix: true })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Quick Actions Component
function QuickActionsBar() {
  const navigate = useNavigate()

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" asChild>
        <Link to="/settings/compliance/dsr">
          <FileText className="h-4 w-4 mr-2" />
          Manage DSRs
        </Link>
      </Button>
      <Button variant="outline" size="sm" asChild>
        <Link to="/contacts?filter=no_consent">
          <Users className="h-4 w-4 mr-2" />
          Review Consent
        </Link>
      </Button>
      <Button variant="outline" size="sm" asChild>
        <Link to="/contacts?filter=stale">
          <Clock className="h-4 w-4 mr-2" />
          Stale Records
        </Link>
      </Button>
      <Button variant="outline" size="sm" onClick={() => navigate('/reports')}>
        <TrendingUp className="h-4 w-4 mr-2" />
        All Reports
      </Button>
    </div>
  )
}

// Main Dashboard Component
export function POPIAComplianceDashboard({ initialBranchId }: POPIAComplianceDashboardProps) {
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedBranchId, setSelectedBranchId] = useState<string>(initialBranchId || 'all')
  const [exportFormat, setExportFormat] = useState<'json' | 'csv'>('json')
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean
    action: string
    contactIds: string[]
  }>({ open: false, action: '', contactIds: [] })

  // Branch access for corporate filtering
  const { canViewAllBranches } = useBranchAccess()
  const { data: branchesResponse } = useBranches({}, { enabled: canViewAllBranches })
  const branches = branchesResponse?.data || []

  // Determine effective branch ID for API calls
  const effectiveBranchId = selectedBranchId === 'all' ? undefined : selectedBranchId

  const { data, isLoading, error } = usePOPIADashboard({ branchId: effectiveBranchId })
  const bulkConsentMutation = useBulkConsent()
  const bulkAnonymizeMutation = useBulkAnonymize()
  const exportReportMutation = useExportComplianceReport()

  const handleBulkAction = (contactIds: string[], action: string) => {
    setConfirmDialog({ open: true, action, contactIds })
  }

  const executeBulkAction = async () => {
    const { action, contactIds } = confirmDialog

    try {
      if (action === 'grant_consent') {
        await bulkConsentMutation.mutateAsync({
          contactIds,
          action: 'grant',
          consentType: 'email',
          source: 'admin_dashboard',
        })
        toast.success(`Consent granted for ${contactIds.length} contacts`)
      } else if (action === 'anonymize') {
        await bulkAnonymizeMutation.mutateAsync({
          contactIds,
          preserveDeals: true,
          reason: 'POPIA compliance - user requested anonymization',
        })
        toast.success(`${contactIds.length} contacts anonymized`)
      } else if (action === 'delete') {
        await bulkAnonymizeMutation.mutateAsync({
          contactIds,
          preserveDeals: false,
          reason: 'POPIA compliance - user requested deletion',
        })
        toast.success(`${contactIds.length} contacts deleted`)
      }
    } catch {
      toast.error('Operation failed. Please try again.')
    }

    setConfirmDialog({ open: false, action: '', contactIds: [] })
  }

  const handleExport = async (format: 'json' | 'csv' = exportFormat) => {
    try {
      const result = await exportReportMutation.mutateAsync({
        includeConsent: true,
        includeDataQuality: true,
        includeRetention: true,
        includeSpecialPI: true,
        branchId: effectiveBranchId,
        format,
      })

      // Download the report
      if (format === 'csv' && 'csv' in result) {
        const blob = new Blob([result.csv as string], { type: 'text/csv' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `popia-compliance-report-${new Date().toISOString().split('T')[0]}.csv`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      } else {
        const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `popia-compliance-report-${new Date().toISOString().split('T')[0]}.json`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      }

      toast.success('Report exported successfully')
    } catch {
      toast.error('Failed to export report')
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold">Unable to load compliance data</h3>
        <p className="text-sm text-muted-foreground mt-1">Please try again later or contact support.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header with Branch Filter and Export */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Branch Filter - only show for corporate users */}
        {canViewAllBranches && branches.length > 1 && (
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <Select value={selectedBranchId} onValueChange={setSelectedBranchId}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="All Dealerships" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Dealerships</SelectItem>
                {branches.map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Export Controls */}
        <div className="flex items-center gap-2">
          <Select value={exportFormat} onValueChange={(v) => setExportFormat(v as 'json' | 'csv')}>
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="json">JSON</SelectItem>
              <SelectItem value="csv">CSV</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => handleExport()} disabled={exportReportMutation.isPending}>
            {exportReportMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-2" />
            )}
            Export Report
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview" className="gap-2">
            <Shield className="h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="consent" className="gap-2">
            <Mail className="h-4 w-4" />
            Consent
          </TabsTrigger>
          <TabsTrigger value="data-quality" className="gap-2">
            <Database className="h-4 w-4" />
            Data Quality
          </TabsTrigger>
          <TabsTrigger value="retention" className="gap-2">
            <Clock className="h-4 w-4" />
            Retention
          </TabsTrigger>
          <TabsTrigger value="special-pi" className="gap-2">
            <Lock className="h-4 w-4" />
            Special PI
          </TabsTrigger>
          <TabsTrigger value="audit-log" className="gap-2">
            <History className="h-4 w-4" />
            Audit Log
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <OverviewTab data={data} />
        </TabsContent>

        <TabsContent value="consent" className="mt-6">
          <ConsentTab data={data.consent} onBulkAction={handleBulkAction} />
        </TabsContent>

        <TabsContent value="data-quality" className="mt-6">
          <DataQualityTab data={data.dataQuality} />
        </TabsContent>

        <TabsContent value="retention" className="mt-6">
          <RetentionTab data={data.retention} onBulkAction={handleBulkAction} />
        </TabsContent>

        <TabsContent value="special-pi" className="mt-6">
          <SpecialPITab data={data.specialPI} />
        </TabsContent>

        <TabsContent value="audit-log" className="mt-6">
          <AuditLogTab />
        </TabsContent>
      </Tabs>

      {/* Quick Actions */}
      <QuickActionsBar />

      {/* Confirmation Dialog */}
      <AlertDialog
        open={confirmDialog.open}
        onOpenChange={(open) => !open && setConfirmDialog({ open: false, action: '', contactIds: [] })}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmDialog.action === 'grant_consent' && 'Grant Consent'}
              {confirmDialog.action === 'anonymize' && 'Anonymize Contacts'}
              {confirmDialog.action === 'delete' && 'Delete Contacts'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDialog.action === 'grant_consent' &&
                `This will grant email consent for ${confirmDialog.contactIds.length} contact(s). They will be able to receive marketing emails.`}
              {confirmDialog.action === 'anonymize' &&
                `This will anonymize ${confirmDialog.contactIds.length} contact(s). Their personal data will be removed but deal history will be preserved.`}
              {confirmDialog.action === 'delete' &&
                `This will permanently delete ${confirmDialog.contactIds.length} contact(s) and all associated data. This action cannot be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeBulkAction}
              className={
                confirmDialog.action === 'delete'
                  ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                  : ''
              }
            >
              {confirmDialog.action === 'grant_consent' && 'Grant Consent'}
              {confirmDialog.action === 'anonymize' && 'Anonymize'}
              {confirmDialog.action === 'delete' && 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default POPIAComplianceDashboard
