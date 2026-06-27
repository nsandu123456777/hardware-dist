/**
 * FinanceStage Component
 *
 * Stage 4: Outstanding finance and clearance handling.
 * Includes document uploads for compliance documents.
 */

import { useState } from 'react'
import { CheckCircle, AlertTriangle, Clock, FileText, ExternalLink } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { WorkflowField, WorkflowFieldGrid } from './WorkflowField'
import { StageSection } from './StageSection'
import { DocumentSlotsGrid } from './DocumentSlotsGrid'
import { formatCurrency } from '@/lib/currency'
import { formatDate } from '@/utils/format'
import type { TradeIn, TradeInClearanceStatus, TradeInMediaItem } from '@/types/trade-in'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'
import type { TradeInSettings } from '@/types/tenant-settings'
import type { TradeInDocumentType } from '@/types/trade-in-media'

const CLEARANCE_STATUS_CONFIG: Record<TradeInClearanceStatus, { label: string; color: string; icon: typeof Clock }> = {
  NOT_REQUIRED: { label: 'Not Required', color: 'text-muted-foreground', icon: CheckCircle },
  PENDING_REQUEST: { label: 'Pending Request', color: 'text-amber-600', icon: Clock },
  REQUESTED: { label: 'Requested', color: 'text-blue-600', icon: Clock },
  RECEIVED: { label: 'Received', color: 'text-green-600', icon: FileText },
  CLEARED: { label: 'Cleared', color: 'text-green-600', icon: CheckCircle },
}

interface FinanceStageProps {
  tradeIn: TradeIn
  stage: StageInfo
  settings: TradeInSettings
  onFieldChange: (field: string, value: unknown) => void
  mediaItems: TradeInMediaItem[]
  onDocumentUpload: (file: File, documentType: TradeInDocumentType) => Promise<void>
  onDocumentDelete: (mediaItem: TradeInMediaItem) => Promise<void>
}

export function FinanceStage({
  tradeIn,
  stage,
  settings,
  onFieldChange,
  mediaItems,
  onDocumentUpload,
  onDocumentDelete,
}: FinanceStageProps) {
  const [hasFinance, setHasFinance] = useState(tradeIn.hasOutstandingFinance)

  const handleFinanceToggle = (checked: boolean) => {
    setHasFinance(checked)
    onFieldChange('hasOutstandingFinance', checked)
  }

  const handleBlur = (field: string) => (e: React.FocusEvent<HTMLInputElement>) => {
    onFieldChange(field, e.target.value || null)
  }

  const handleNumberBlur = (field: string) => (e: React.FocusEvent<HTMLInputElement>) => {
    onFieldChange(field, e.target.value ? parseFloat(e.target.value) : null)
  }

  return (
    <StageSection stage={stage}>
      {/* Finance Toggle */}
      <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
        <Checkbox id="hasOutstandingFinance" checked={hasFinance} onCheckedChange={handleFinanceToggle} />
        <Label htmlFor="hasOutstandingFinance" className="text-sm font-medium cursor-pointer flex-1">
          Vehicle has outstanding finance
        </Label>
        {!hasFinance && (
          <Badge variant="outline" className="text-green-600 border-green-600">
            <CheckCircle className="h-3 w-3 mr-1" />
            No Finance
          </Badge>
        )}
      </div>

      {hasFinance && (
        <>
          {/* Lien Holder Details */}
          <div className="space-y-4 mt-6">
            <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Lien Holder Details</h4>

            <WorkflowFieldGrid>
              <WorkflowField
                label="Finance Company"
                htmlFor="lienHolderName"
                required={hasFinance}
                complete={!!tradeIn.lienHolderName}
              >
                <Input
                  id="lienHolderName"
                  defaultValue={tradeIn.lienHolderName || ''}
                  onBlur={handleBlur('lienHolderName')}
                  placeholder="e.g., WesBank, MFC"
                />
              </WorkflowField>

              <WorkflowField
                label="Account Number"
                htmlFor="lienHolderAccountNo"
                complete={!!tradeIn.lienHolderAccountNo}
              >
                <Input
                  id="lienHolderAccountNo"
                  defaultValue={tradeIn.lienHolderAccountNo || ''}
                  onBlur={handleBlur('lienHolderAccountNo')}
                  placeholder="Finance account number"
                />
              </WorkflowField>

              <WorkflowField label="Phone" htmlFor="lienHolderPhone" complete={!!tradeIn.lienHolderPhone}>
                <Input
                  id="lienHolderPhone"
                  type="tel"
                  defaultValue={tradeIn.lienHolderPhone || ''}
                  onBlur={handleBlur('lienHolderPhone')}
                  placeholder="+27 XX XXX XXXX"
                />
              </WorkflowField>

              <WorkflowField label="Email" htmlFor="lienHolderEmail" complete={!!tradeIn.lienHolderEmail}>
                <Input
                  id="lienHolderEmail"
                  type="email"
                  defaultValue={tradeIn.lienHolderEmail || ''}
                  onBlur={handleBlur('lienHolderEmail')}
                  placeholder="settlements@bank.co.za"
                />
              </WorkflowField>
            </WorkflowFieldGrid>
          </div>

          {/* Outstanding Amount */}
          <div className="space-y-4 mt-6">
            <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Settlement</h4>

            <WorkflowFieldGrid>
              <WorkflowField
                label="Outstanding Amount"
                htmlFor="outstandingFinanceAmount"
                required={hasFinance}
                complete={tradeIn.outstandingFinanceAmount !== null}
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">R</span>
                  <Input
                    id="outstandingFinanceAmount"
                    type="number"
                    defaultValue={tradeIn.outstandingFinanceAmount || ''}
                    onBlur={handleNumberBlur('outstandingFinanceAmount')}
                    placeholder="0"
                  />
                </div>
              </WorkflowField>

              <WorkflowField
                label="Settlement Amount"
                htmlFor="settlementAmount"
                complete={tradeIn.settlementAmount !== null}
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">R</span>
                  <Input
                    id="settlementAmount"
                    type="number"
                    defaultValue={tradeIn.settlementAmount || ''}
                    onBlur={handleNumberBlur('settlementAmount')}
                    placeholder="0"
                  />
                </div>
              </WorkflowField>
            </WorkflowFieldGrid>

            {/* Settlement vs Accepted Value Comparison */}
            {tradeIn.acceptedValue && tradeIn.outstandingFinanceAmount && <SettlementSummary tradeIn={tradeIn} />}
          </div>

          {/* Clearance Status */}
          {settings.requireFinanceClearance && (
            <div className="space-y-4 mt-6">
              <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Finance Clearance</h4>

              <ClearanceStatusCard tradeIn={tradeIn} />
            </div>
          )}
        </>
      )}

      {/* Compliance Documents Section - always shown */}
      <div className="space-y-4 mt-6">
        <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Compliance Documents</h4>
        <p className="text-xs text-muted-foreground">
          Upload required documents for this trade-in. Documents can be viewed in the Documents tab.
        </p>
        <DocumentSlotsGrid
          mediaItems={mediaItems}
          onUpload={onDocumentUpload}
          onDelete={onDocumentDelete}
          disabled={stage.isLocked}
          financeOnly
        />
      </div>
    </StageSection>
  )
}

function SettlementSummary({ tradeIn }: { tradeIn: TradeIn }) {
  const acceptedValue = tradeIn.acceptedValue || 0
  const outstandingAmount = tradeIn.outstandingFinanceAmount || 0
  const equity = acceptedValue - outstandingAmount

  return (
    <div className="rounded-lg bg-muted/30 p-4 space-y-2">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">Accepted Value</span>
        <span>{formatCurrency(acceptedValue, tradeIn.currency)}</span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">Outstanding Finance</span>
        <span className="text-destructive">-{formatCurrency(outstandingAmount, tradeIn.currency)}</span>
      </div>
      <div className="flex justify-between text-sm pt-2 border-t font-medium">
        <span>Customer Equity</span>
        <span className={equity >= 0 ? 'text-green-600' : 'text-destructive'}>
          {formatCurrency(equity, tradeIn.currency)}
        </span>
      </div>
      {equity < 0 && (
        <div className="flex items-center gap-2 text-xs text-destructive mt-2">
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>Negative equity - customer owes {formatCurrency(Math.abs(equity), tradeIn.currency)}</span>
        </div>
      )}
    </div>
  )
}

function ClearanceStatusCard({ tradeIn }: { tradeIn: TradeIn }) {
  const status = tradeIn.clearanceStatus
  const config = CLEARANCE_STATUS_CONFIG[status]
  const Icon = config.icon

  return (
    <div className="rounded-lg border p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon className={`h-4 w-4 ${config.color}`} />
          <span className={`text-sm font-medium ${config.color}`}>{config.label}</span>
        </div>

        {status === 'CLEARED' && <Badge className="bg-green-600">Complete</Badge>}
      </div>

      {/* Timeline */}
      <div className="mt-4 space-y-2 text-xs">
        {tradeIn.clearanceRequestedAt && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-3 w-3" />
            <span>Requested: {formatDate(tradeIn.clearanceRequestedAt)}</span>
          </div>
        )}
        {tradeIn.clearanceReceivedAt && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <FileText className="h-3 w-3" />
            <span>Received: {formatDate(tradeIn.clearanceReceivedAt)}</span>
          </div>
        )}
      </div>

      {/* Document Link */}
      {tradeIn.clearanceDocumentUrl && (
        <Button variant="outline" size="sm" className="mt-3 w-full" asChild>
          <a href={tradeIn.clearanceDocumentUrl} target="_blank" rel="noopener noreferrer">
            <FileText className="h-3.5 w-3.5 mr-1.5" />
            View Clearance Document
            <ExternalLink className="h-3 w-3 ml-1.5" />
          </a>
        </Button>
      )}

      {/* Pending Warning */}
      {['PENDING_REQUEST', 'REQUESTED'].includes(status) && (
        <div className="mt-3 rounded bg-amber-50 dark:bg-amber-900/20 p-2 flex items-start gap-2">
          <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700 dark:text-amber-300">
            Finance clearance must be received before completing this trade-in.
          </p>
        </div>
      )}
    </div>
  )
}
