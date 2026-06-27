import { useState } from 'react'
import {
  Plus,
  Banknote,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Loader2,
  FileText,
  Percent,
  Calendar,
} from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/utils/format'
import { useDealFinanceApplications } from '@/hooks/api/useFinanceApplications'
import { FinanceApplicationDialog } from '@/components/deals/FinanceApplicationDialog'
import type { FinanceApplicationStatus } from '@/types/finance-application'
import { FINANCE_TYPE_LABELS, FINANCE_STATUS_LABELS } from '@/types/finance-application'
import { cn } from '@/utils/cn'

interface FinanceApplicationsTabProps {
  dealId: string
  dealValue: number
  isWon?: boolean
  isLost?: boolean
}

const STATUS_VARIANTS: Record<FinanceApplicationStatus, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  DRAFT: 'outline',
  SUBMITTED: 'secondary',
  APPROVED: 'default',
  DECLINED: 'destructive',
  SELECTED: 'default',
  CANCELLED: 'outline',
}

const STATUS_COLORS: Record<FinanceApplicationStatus, string> = {
  DRAFT: 'text-muted-foreground',
  SUBMITTED: 'text-blue-600',
  APPROVED: 'text-green-600',
  DECLINED: 'text-red-600',
  SELECTED: 'text-green-600',
  CANCELLED: 'text-muted-foreground',
}

const STATUS_ICONS: Record<FinanceApplicationStatus, React.ElementType> = {
  DRAFT: FileText,
  SUBMITTED: Clock,
  APPROVED: CheckCircle2,
  DECLINED: XCircle,
  SELECTED: CheckCircle2,
  CANCELLED: AlertCircle,
}

export function FinanceApplicationsTab({ dealId, dealValue, isWon, isLost }: FinanceApplicationsTabProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedApplication, setSelectedApplication] = useState<string | null>(null)

  const { data: applications, isLoading } = useDealFinanceApplications(dealId)

  const isClosed = isWon || isLost

  function handleOpenNew(): void {
    setSelectedApplication(null)
    setDialogOpen(true)
  }

  function handleOpenEdit(id: string): void {
    setSelectedApplication(id)
    setDialogOpen(true)
  }

  // Group applications by status
  const selectedApp = applications?.find((a) => a.status === 'SELECTED')
  const approvedApps = applications?.filter((a) => a.status === 'APPROVED') || []
  const pendingApps = applications?.filter((a) => ['DRAFT', 'SUBMITTED'].includes(a.status)) || []
  const otherApps = applications?.filter((a) => ['DECLINED', 'CANCELLED'].includes(a.status)) || []

  // Summary stats
  const approvedCount = approvedApps.length
  const pendingCount = pendingApps.length
  const totalCount = applications?.length || 0

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">Finance Applications</h2>
          <p className="text-xs text-muted-foreground">
            {totalCount} application{totalCount !== 1 ? 's' : ''}
            {approvedCount > 0 && ` · ${approvedCount} approved`}
            {pendingCount > 0 && ` · ${pendingCount} pending`}
          </p>
        </div>
        {!isClosed && (
          <Button size="sm" onClick={handleOpenNew}>
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            New Application
          </Button>
        )}
      </div>

      {/* Empty State */}
      {(!applications || applications.length === 0) && (
        <div className="flex flex-col items-center justify-center py-12 text-center border rounded-lg">
          <Banknote className="h-10 w-10 text-muted-foreground mb-3" />
          <h3 className="text-sm font-medium">No Finance Applications</h3>
          <p className="text-xs text-muted-foreground mt-1 mb-4">
            Add finance applications to track customer financing options.
          </p>
          {!isClosed && (
            <Button size="sm" onClick={handleOpenNew}>
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              Add Application
            </Button>
          )}
        </div>
      )}

      {/* Selected Application - Highlighted */}
      {selectedApp && (
        <div
          className="rounded-lg border-2 border-green-500 bg-green-50 dark:bg-green-900/20 p-4 cursor-pointer hover:bg-green-100 dark:hover:bg-green-900/30 transition-colors"
          onClick={() => handleOpenEdit(selectedApp.id)}
        >
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="h-4 w-4 text-green-600" />
            <span className="text-xs font-medium text-green-600 uppercase tracking-wider">Selected Finance</span>
          </div>
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-base font-semibold text-green-700 dark:text-green-400">{selectedApp.provider}</h3>
              <p className="text-sm text-green-600 dark:text-green-400">
                {FINANCE_TYPE_LABELS[selectedApp.financeType]}
              </p>
            </div>
            {selectedApp.monthlyPayment && (
              <div className="text-right">
                <p className="text-lg font-bold text-green-700 dark:text-green-400">
                  {formatCurrency(selectedApp.monthlyPayment)}/mo
                </p>
                {selectedApp.loanTermMonths && (
                  <p className="text-xs text-green-600 dark:text-green-400">{selectedApp.loanTermMonths} months</p>
                )}
              </div>
            )}
          </div>
          {/* Details Grid */}
          {selectedApp.interestRate && (
            <div className="flex items-center gap-4 mt-4 pt-4 border-t border-green-200 dark:border-green-800">
              <div className="flex items-center gap-2">
                <Percent className="h-3.5 w-3.5 text-green-600" />
                <div>
                  <p className="text-xs text-green-600">Interest Rate</p>
                  <p className="text-sm font-medium text-green-700 dark:text-green-400">{selectedApp.interestRate}%</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Approved Applications */}
      {approvedApps.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Approved ({approvedApps.length})
          </h3>
          <div className="space-y-2">
            {approvedApps.map((app) => (
              <ApplicationCard key={app.id} application={app} onClick={() => handleOpenEdit(app.id)} />
            ))}
          </div>
        </div>
      )}

      {/* Pending Applications */}
      {pendingApps.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Pending ({pendingApps.length})
          </h3>
          <div className="space-y-2">
            {pendingApps.map((app) => (
              <ApplicationCard key={app.id} application={app} onClick={() => handleOpenEdit(app.id)} />
            ))}
          </div>
        </div>
      )}

      {/* Other Applications */}
      {otherApps.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Declined / Cancelled ({otherApps.length})
          </h3>
          <div className="space-y-2">
            {otherApps.map((app) => (
              <ApplicationCard key={app.id} application={app} onClick={() => handleOpenEdit(app.id)} />
            ))}
          </div>
        </div>
      )}

      {/* Dialog */}
      <FinanceApplicationDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        dealId={dealId}
        applicationId={selectedApplication}
        vehiclePrice={dealValue}
      />
    </div>
  )
}

// Application Card Component
interface ApplicationCardProps {
  application: {
    id: string
    provider: string
    financeType: string
    status: FinanceApplicationStatus
    loanTermMonths?: number | null
    interestRate?: number | null
    monthlyPayment?: number | null
    submittedAt?: string | null
    respondedAt?: string | null
  }
  onClick: () => void
}

function ApplicationCard({ application, onClick }: ApplicationCardProps) {
  const StatusIcon = STATUS_ICONS[application.status]

  return (
    <div className="rounded-lg border p-3 cursor-pointer hover:bg-muted/50 transition-colors" onClick={onClick}>
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              'h-8 w-8 rounded-full flex items-center justify-center',
              application.status === 'APPROVED' && 'bg-green-100 dark:bg-green-900/30',
              application.status === 'DECLINED' && 'bg-red-100 dark:bg-red-900/30',
              ['DRAFT', 'SUBMITTED'].includes(application.status) && 'bg-blue-100 dark:bg-blue-900/30',
              application.status === 'CANCELLED' && 'bg-muted'
            )}
          >
            <StatusIcon className={cn('h-4 w-4', STATUS_COLORS[application.status])} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-medium">{application.provider}</h4>
              <Badge variant={STATUS_VARIANTS[application.status]} className="text-[10px] px-1.5 py-0">
                {FINANCE_STATUS_LABELS[application.status]}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {FINANCE_TYPE_LABELS[application.financeType as keyof typeof FINANCE_TYPE_LABELS]}
              {application.loanTermMonths && ` · ${application.loanTermMonths} months`}
              {application.interestRate && ` · ${application.interestRate}% APR`}
            </p>
          </div>
        </div>
        {application.monthlyPayment && (
          <div className="text-right">
            <p className="text-sm font-semibold">{formatCurrency(application.monthlyPayment)}/mo</p>
            {application.interestRate && (
              <p className="text-[10px] text-muted-foreground">{application.interestRate}% APR</p>
            )}
          </div>
        )}
      </div>
      {/* Timeline */}
      {(application.submittedAt || application.respondedAt) && (
        <div className="flex items-center gap-4 mt-2 pt-2 border-t">
          {application.submittedAt && (
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <Calendar className="h-3 w-3" />
              <span>Submitted {format(parseISO(application.submittedAt), 'MMM d')}</span>
            </div>
          )}
          {application.respondedAt && application.status === 'APPROVED' && (
            <div className="flex items-center gap-1.5 text-[10px] text-green-600">
              <CheckCircle2 className="h-3 w-3" />
              <span>Approved {format(parseISO(application.respondedAt), 'MMM d')}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
