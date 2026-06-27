import { Link } from 'react-router-dom'
import { ArrowDownRight, ChevronRight, Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/utils/format'
import { TradeInPicker } from './TradeInPicker'
import { useLinkTradeIn, useUnlinkTradeIn } from '@/hooks/api/useDeals'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'
import type { DealTradeIn } from '@/types/api'

interface DealTradeInSectionProps {
  dealId: string
  tradeIns: DealTradeIn[]
  tradeInTotal: number
  netDealValue: number
  dealValue: number
  contactId?: string
  isWon?: boolean
  isLost?: boolean
}

export function DealTradeInSection({
  dealId,
  tradeIns,
  tradeInTotal,
  netDealValue,
  dealValue,
  contactId,
  isWon,
  isLost,
}: DealTradeInSectionProps): React.ReactElement {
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

  // Empty state
  if (tradeIns.length === 0) {
    return (
      <div className="rounded-lg border p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ArrowDownRight className="h-3.5 w-3.5" />
            <span className="text-xs">No trade-ins</span>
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
      </div>
    )
  }

  return (
    <div className="rounded-lg border overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border-b">
        <div className="flex items-center gap-1.5">
          <ArrowDownRight className="h-3 w-3 text-muted-foreground" />
          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Trade-Ins</span>
          <Badge variant="secondary" className="text-[10px] px-1 py-0 h-4">
            {tradeIns.length}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-green-600">-{formatCurrency(tradeInTotal)}</span>
          {!isClosed && (
            <TradeInPicker
              dealId={dealId}
              linkedTradeInIds={linkedIds}
              onLink={handleLink}
              contactId={contactId}
              disabled={isLoading}
              triggerClassName="h-6 text-[10px]"
            />
          )}
        </div>
      </div>

      {/* Trade-In List */}
      <div className="divide-y">
        {tradeIns.map((ti) => {
          const value = ti.tradeIn.acceptedValue || ti.tradeIn.offeredValue || 0
          return (
            <Link
              key={ti.id}
              to={`/trade-ins/${ti.tradeInId}`}
              className={cn('flex items-center justify-between p-2.5 transition-colors', 'hover:bg-muted/50')}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-medium">
                    {ti.tradeIn.year} {ti.tradeIn.make} {ti.tradeIn.model}
                  </p>
                  {ti.isPrimary && (
                    <Badge variant="outline" className="text-[9px] px-1 py-0 h-3.5">
                      Primary
                    </Badge>
                  )}
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {ti.tradeIn.registrationNo || ti.tradeIn.vin || 'No Reg/VIN'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-green-600">-{formatCurrency(value)}</span>
                {!isClosed && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={(e) => handleUnlink(e, ti.tradeInId)}
                    disabled={unlinkTradeIn.isPending}
                  >
                    {unlinkTradeIn.isPending ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Trash2 className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                    )}
                  </Button>
                )}
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
              </div>
            </Link>
          )
        })}
      </div>

      {/* Net Value Summary */}
      <div className="px-3 py-2 bg-muted/30 border-t">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
            <span>Vehicle: {formatCurrency(dealValue)}</span>
            <span>−</span>
            <span className="text-green-600">Trade: {formatCurrency(tradeInTotal)}</span>
          </div>
          <div className="text-xs font-semibold">Net: {formatCurrency(netDealValue)}</div>
        </div>
      </div>
    </div>
  )
}
