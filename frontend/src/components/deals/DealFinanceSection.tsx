import { useState } from 'react'
import { Plus, Banknote, CheckCircle2, XCircle, Clock, AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/utils/format'
import { useDealFinanceApplications } from '@/hooks/api/useFinanceApplications'
import { FinanceApplicationDialog } from './FinanceApplicationDialog'
import type { FinanceApplicationStatus } from '@/types/finance-application'
import { FINANCE_TYPE_LABELS, FINANCE_STATUS_LABELS } from '@/types/finance-application'
import { cn } from '@/utils/cn'

interface DealFinanceSectionProps {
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

const STATUS_ICONS: Record<FinanceApplicationStatus, React.ElementType> = {
  DRAFT: Clock,
  SUBMITTED: Clock,
  APPROVED: CheckCircle2,
  DECLINED: XCircle,
  SELECTED: CheckCircle2,
  CANCELLED: AlertCircle,
}

export function DealFinanceSection({
  dealId,
  dealValue,
  isWon,
  isLost,
}: DealFinanceSectionProps): React.ReactElement | null {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedApplication, setSelectedApplication] = useState<string | null>(null)

  const { data: applications, isLoading } = useDealFinanceApplications(dealId)

  const isClosed = isWon || isLost
  const selectedApp = applications?.find((a) => a.status === 'SELECTED')
  const approvedCount = applications?.filter((a) => a.status === 'APPROVED').length || 0
  const pendingCount = applications?.filter((a) => ['DRAFT', 'SUBMITTED'].includes(a.status)).length || 0

  function handleOpenNew(): void {
    setSelectedApplication(null)
    setDialogOpen(true)
  }

  function handleOpenEdit(id: string): void {
    setSelectedApplication(id)
    setDialogOpen(true)
  }

  // Empty state
  if (!isLoading && (!applications || applications.length === 0)) {
    return (
      <>
        <div className="rounded-lg border p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Banknote className="h-3.5 w-3.5" />
              <span className="text-xs">No finance applications</span>
            </div>
            {!isClosed && (
              <Button variant="outline" size="sm" className="h-7 text-xs" onClick={handleOpenNew}>
                <Plus className="mr-1.5 h-3 w-3" />
                Add
              </Button>
            )}
          </div>
        </div>
        <FinanceApplicationDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          dealId={dealId}
          applicationId={selectedApplication}
          vehiclePrice={dealValue}
        />
      </>
    )
  }

  return (
    <>
      <div className="rounded-lg border overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border-b">
          <div className="flex items-center gap-1.5">
            <Banknote className="h-3 w-3 text-muted-foreground" />
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Finance</span>
            {applications && applications.length > 0 && (
              <Badge variant="secondary" className="text-[10px] px-1 py-0 h-4">
                {applications.length}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            {/* Status Summary */}
            {approvedCount > 0 && <span className="text-[10px] text-green-600">{approvedCount} approved</span>}
            {pendingCount > 0 && <span className="text-[10px] text-muted-foreground">{pendingCount} pending</span>}
            {!isClosed && (
              <Button variant="outline" size="sm" className="h-6 text-[10px]" onClick={handleOpenNew}>
                <Plus className="mr-1 h-3 w-3" />
                Add
              </Button>
            )}
          </div>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="flex justify-center py-4">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="divide-y">
            {/* Selected Application - Highlighted */}
            {selectedApp && (
              <div
                className="p-2.5 bg-green-50 dark:bg-green-900/20 cursor-pointer hover:bg-green-100 dark:hover:bg-green-900/30 transition-colors"
                onClick={() => handleOpenEdit(selectedApp.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                    <div>
                      <p className="text-xs font-medium text-green-700 dark:text-green-400">{selectedApp.provider}</p>
                      <p className="text-[10px] text-green-600 dark:text-green-400">
                        {FINANCE_TYPE_LABELS[selectedApp.financeType]}
                        {selectedApp.loanTermMonths && ` · ${selectedApp.loanTermMonths}mo`}
                        {selectedApp.interestRate && ` · ${selectedApp.interestRate}%`}
                      </p>
                    </div>
                  </div>
                  {selectedApp.monthlyPayment && (
                    <p className="text-xs font-semibold text-green-700 dark:text-green-400">
                      {formatCurrency(selectedApp.monthlyPayment)}/mo
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Other Applications */}
            {applications
              ?.filter((a) => a.status !== 'SELECTED')
              .map((app) => {
                const StatusIcon = STATUS_ICONS[app.status]
                return (
                  <div
                    key={app.id}
                    className={cn(
                      'flex items-center justify-between p-2.5 cursor-pointer transition-colors',
                      'hover:bg-muted/50'
                    )}
                    onClick={() => handleOpenEdit(app.id)}
                  >
                    <div className="flex items-center gap-2">
                      <StatusIcon className="h-3.5 w-3.5 text-muted-foreground" />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-medium">{app.provider}</p>
                          <Badge variant={STATUS_VARIANTS[app.status]} className="text-[9px] px-1 py-0 h-3.5">
                            {FINANCE_STATUS_LABELS[app.status]}
                          </Badge>
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                          {FINANCE_TYPE_LABELS[app.financeType]}
                          {app.loanTermMonths && ` · ${app.loanTermMonths}mo`}
                        </p>
                      </div>
                    </div>
                    {app.monthlyPayment && (
                      <div className="text-right">
                        <p className="text-xs font-medium">{formatCurrency(app.monthlyPayment)}/mo</p>
                        {app.interestRate && (
                          <p className="text-[10px] text-muted-foreground">{app.interestRate}% APR</p>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
          </div>
        )}
      </div>

      <FinanceApplicationDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        dealId={dealId}
        applicationId={selectedApplication}
        vehiclePrice={dealValue}
      />
    </>
  )
}
