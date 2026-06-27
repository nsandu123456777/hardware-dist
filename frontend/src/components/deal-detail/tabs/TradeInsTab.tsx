import { Link } from 'react-router-dom'
import { ArrowDownRight, Car, ChevronRight, Loader2, Trash2, CheckCircle2, Clock, FileText, Gauge } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/utils/format'
import { TradeInPicker } from '@/components/deals/TradeInPicker'
import { useLinkTradeIn, useUnlinkTradeIn } from '@/hooks/api/useDeals'
import { cn } from '@/utils/cn'
import type { DealTradeIn } from '@/types/api'

interface TradeInsTabProps {
  dealId: string
  tradeIns: DealTradeIn[]
  tradeInTotal: number
  netDealValue: number
  dealValue: number
  contactId?: string
  isWon?: boolean
  isLost?: boolean
}

export function TradeInsTab({
  dealId,
  tradeIns,
  tradeInTotal,
  netDealValue,
  dealValue,
  contactId,
  isWon,
  isLost,
}: TradeInsTabProps) {
  const linkTradeIn = useLinkTradeIn()
  const unlinkTradeIn = useUnlinkTradeIn()

  const isClosed = isWon || isLost
  const isLoading = linkTradeIn.isPending || unlinkTradeIn.isPending

  async function handleLink(tradeInId: string): Promise<void> {
    try {
      await linkTradeIn.mutateAsync({ dealId, tradeInId })
      toast.success('Trade-in added to deal')
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } }
      toast.error(err.response?.data?.message || 'Failed to add trade-in')
    }
  }

  async function handleUnlink(e: React.MouseEvent, tradeInId: string): Promise<void> {
    e.preventDefault()
    e.stopPropagation()
    try {
      await unlinkTradeIn.mutateAsync({ dealId, tradeInId })
      toast.success('Trade-in removed from deal')
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } }
      toast.error(err.response?.data?.message || 'Failed to remove trade-in')
    }
  }

  const linkedIds = tradeIns.map((ti) => ti.tradeInId)

  // Calculate totals
  const pendingValuation = tradeIns.filter((ti) => !ti.tradeIn.acceptedValue).length
  const valuedCount = tradeIns.filter((ti) => ti.tradeIn.acceptedValue).length

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">Trade-Ins</h2>
          <p className="text-xs text-muted-foreground">
            {tradeIns.length} trade-in{tradeIns.length !== 1 ? 's' : ''}
            {valuedCount > 0 && ` · ${valuedCount} valued`}
            {pendingValuation > 0 && ` · ${pendingValuation} pending`}
          </p>
        </div>
        {!isClosed && (
          <TradeInPicker
            dealId={dealId}
            linkedTradeInIds={linkedIds}
            onLink={handleLink}
            contactId={contactId}
            disabled={isLoading}
          />
        )}
      </div>

      {/* Summary Card */}
      {tradeIns.length > 0 && (
        <div className="rounded-lg border bg-muted/30 p-4">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Vehicle Price</p>
              <p className="text-sm font-semibold">{formatCurrency(dealValue)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Trade-In Value</p>
              <p className="text-sm font-semibold text-green-600">-{formatCurrency(tradeInTotal)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Net Amount</p>
              <p className="text-sm font-bold">{formatCurrency(netDealValue)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {tradeIns.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-center border rounded-lg">
          <ArrowDownRight className="h-10 w-10 text-muted-foreground mb-3" />
          <h3 className="text-sm font-medium">No Trade-Ins</h3>
          <p className="text-xs text-muted-foreground mt-1 mb-4">Add trade-in vehicles to this deal.</p>
          {!isClosed && (
            <TradeInPicker
              dealId={dealId}
              linkedTradeInIds={linkedIds}
              onLink={handleLink}
              contactId={contactId}
              disabled={isLoading}
            />
          )}
        </div>
      )}

      {/* Trade-In List */}
      {tradeIns.length > 0 && (
        <div className="space-y-3">
          {tradeIns.map((ti) => {
            const hasAcceptedValue = ti.tradeIn.acceptedValue !== null && ti.tradeIn.acceptedValue > 0
            const value = ti.tradeIn.acceptedValue || ti.tradeIn.offeredValue || 0

            return (
              <Link
                key={ti.id}
                to={`/trade-ins/${ti.tradeInId}`}
                className={cn(
                  'block rounded-lg border p-4 transition-colors hover:bg-muted/50',
                  hasAcceptedValue && 'border-green-200 dark:border-green-800'
                )}
              >
                <div className="flex items-start justify-between">
                  {/* Vehicle Info */}
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        'h-10 w-10 rounded-lg flex items-center justify-center',
                        hasAcceptedValue ? 'bg-green-100 dark:bg-green-900/30' : 'bg-muted'
                      )}
                    >
                      <Car className={cn('h-5 w-5', hasAcceptedValue ? 'text-green-600' : 'text-muted-foreground')} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-medium">
                          {ti.tradeIn.year} {ti.tradeIn.make} {ti.tradeIn.model}
                        </h4>
                        {ti.isPrimary && (
                          <Badge variant="outline" className="text-[9px] px-1.5 py-0">
                            Primary
                          </Badge>
                        )}
                        {hasAcceptedValue ? (
                          <Badge variant="default" className="text-[9px] px-1.5 py-0 bg-green-600">
                            <CheckCircle2 className="h-2.5 w-2.5 mr-0.5" />
                            Valued
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[9px] px-1.5 py-0">
                            <Clock className="h-2.5 w-2.5 mr-0.5" />
                            Pending
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                        {ti.tradeIn.registrationNo && (
                          <span className="flex items-center gap-1">
                            <FileText className="h-3 w-3" />
                            {ti.tradeIn.registrationNo}
                          </span>
                        )}
                        {ti.tradeIn.mileage && (
                          <span className="flex items-center gap-1">
                            <Gauge className="h-3 w-3" />
                            {ti.tradeIn.mileage.toLocaleString()} km
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Value & Actions */}
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p
                        className={cn(
                          'text-sm font-semibold',
                          hasAcceptedValue ? 'text-green-600' : 'text-muted-foreground'
                        )}
                      >
                        -{formatCurrency(value)}
                      </p>
                      {ti.tradeIn.offeredValue &&
                        ti.tradeIn.acceptedValue &&
                        ti.tradeIn.offeredValue !== ti.tradeIn.acceptedValue && (
                          <p className="text-[10px] text-muted-foreground line-through">
                            {formatCurrency(ti.tradeIn.offeredValue)}
                          </p>
                        )}
                    </div>
                    {!isClosed && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={(e) => handleUnlink(e, ti.tradeInId)}
                        disabled={unlinkTradeIn.isPending}
                      >
                        {unlinkTradeIn.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                        )}
                      </Button>
                    )}
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>

                {/* Additional Details */}
                {ti.tradeIn.vin && (
                  <div className="mt-3 pt-3 border-t">
                    <p className="text-[10px] text-muted-foreground">VIN</p>
                    <p className="text-xs font-mono truncate">{ti.tradeIn.vin}</p>
                  </div>
                )}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
