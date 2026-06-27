import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Plus, Car } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { formatCurrency } from '@/utils/format'
import { useAvailableTradeIns } from '@/hooks/api/useTradeIns'
import { cn } from '@/utils/cn'

interface TradeInPickerProps {
  dealId: string
  linkedTradeInIds: string[]
  onLink: (tradeInId: string) => void
  disabled?: boolean
  contactId?: string
  triggerClassName?: string
  /** Control open state externally */
  open?: boolean
  /** Callback when open state changes (for external control) */
  onOpenChange?: (open: boolean) => void
  /** Hide trigger button when using external control */
  hideTrigger?: boolean
}

export function TradeInPicker({
  dealId,
  linkedTradeInIds,
  onLink,
  disabled,
  contactId,
  triggerClassName,
  open: controlledOpen,
  onOpenChange,
  hideTrigger,
}: TradeInPickerProps): React.ReactElement {
  const [internalOpen, setInternalOpen] = useState(false)
  const [search, setSearch] = useState('')

  // Support both controlled and uncontrolled modes
  const isControlled = controlledOpen !== undefined
  const open = isControlled ? controlledOpen : internalOpen
  const setOpen = (value: boolean) => {
    if (onOpenChange) onOpenChange(value)
    if (!isControlled) setInternalOpen(value)
  }

  const { data: tradeIns, isLoading } = useAvailableTradeIns({
    search: search || undefined,
    contactId,
    excludeDealId: dealId,
    enabled: open,
  })

  function handleLink(tradeInId: string): void {
    onLink(tradeInId)
    setOpen(false)
    setSearch('')
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" className={cn('h-7 text-xs', triggerClassName)} disabled={disabled}>
            <Plus className="mr-1.5 h-3 w-3" />
            Add
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-sm">Add Trade-In</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search by VIN, registration, make..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-xs"
            />
          </div>

          <ScrollArea className="h-[300px]">
            {isLoading ? (
              <div className="text-center py-4 text-xs text-muted-foreground">Loading trade-ins...</div>
            ) : !tradeIns?.length ? (
              <div className="text-center py-8 text-xs text-muted-foreground">
                <Car className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No trade-ins found</p>
                <p className="mt-1">Create a new one to get started</p>
              </div>
            ) : (
              <div className="space-y-1.5">
                {tradeIns.map((tradeIn) => {
                  const isLinked = linkedTradeInIds.includes(tradeIn.id)
                  const isPending = !tradeIn.acceptedValue && !tradeIn.offeredValue
                  return (
                    <button
                      key={tradeIn.id}
                      onClick={() => !isLinked && handleLink(tradeIn.id)}
                      disabled={isLinked}
                      className={cn(
                        'w-full p-2.5 rounded-lg border text-left transition-colors',
                        'hover:bg-accent hover:border-accent-foreground/20',
                        isLinked && 'opacity-50 cursor-not-allowed'
                      )}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="text-xs font-medium">
                            {tradeIn.year} {tradeIn.make} {tradeIn.model}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {tradeIn.registrationNo || tradeIn.vin || 'No VIN/Reg'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-semibold">
                            {isPending ? (
                              <span className="text-muted-foreground">Pending valuation</span>
                            ) : (
                              formatCurrency(tradeIn.acceptedValue || tradeIn.offeredValue || 0)
                            )}
                          </div>
                          <Badge
                            variant={
                              tradeIn.status === 'APPROVED' || tradeIn.status === 'COMPLETED' ? 'default' : 'secondary'
                            }
                            className="text-[10px] px-1.5 py-0"
                          >
                            {tradeIn.status}
                          </Badge>
                        </div>
                      </div>
                      {isLinked && <Badge className="mt-1.5 text-[10px]">Already linked</Badge>}
                    </button>
                  )
                })}
              </div>
            )}
          </ScrollArea>

          {/* Create New Trade-In Link */}
          <Separator />
          <Button variant="outline" size="sm" className="w-full h-8 text-xs" asChild>
            <Link to={`/trade-ins/new?dealId=${dealId}`}>
              <Plus className="mr-1.5 h-3 w-3" />
              Create New Trade-In
            </Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
