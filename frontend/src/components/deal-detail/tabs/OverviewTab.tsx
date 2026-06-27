import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Car,
  Plus,
  ChevronDown,
  ChevronRight,
  Loader2,
  ArrowDownRight,
  ShieldCheck,
  Sparkles,
  Banknote,
  FileText,
  Percent,
  X,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { formatCurrency } from '@/utils/format'
import { VehiclePicker } from '@/components/deals/VehiclePicker'
import { TradeInPicker } from '@/components/deals/TradeInPicker'
import { FinanceApplicationDialog } from '@/components/deals/FinanceApplicationDialog'
import { useLinkVehicle, useUnlinkVehicle, useLinkTradeIn, useUnlinkTradeIn } from '@/hooks/api/useDeals'
import { useDealFinanceApplications } from '@/hooks/api/useFinanceApplications'
import { useDealFIMenu } from '@/hooks/api/useFI'
import { FIProductPicker } from '@/components/deals/FIProductPicker'
import { FI_PRODUCT_TYPE_CONFIG } from '@/types/fi'
import type { Deal, DealTradeIn } from '@/types/api'

interface OverviewTabProps {
  deal: Deal
}

type AddItemType = 'vehicle' | 'trade-in' | 'finance' | 'addon' | 'warranty' | 'fee' | 'discount'

const ADD_ITEM_CONFIG: Record<
  AddItemType,
  { label: string; description: string; icon: React.ElementType; color: string }
> = {
  vehicle: { label: 'Vehicle', description: 'Add inventory vehicle', icon: Car, color: 'text-blue-600' },
  'trade-in': {
    label: 'Trade-In',
    description: 'Add trade-in allowance',
    icon: ArrowDownRight,
    color: 'text-green-600',
  },
  finance: {
    label: 'Finance Application',
    description: 'Add F&I application',
    icon: Banknote,
    color: 'text-amber-600',
  },
  addon: { label: 'Add-on / Accessory', description: 'Accessories, extras', icon: Sparkles, color: 'text-purple-600' },
  warranty: {
    label: 'F&I Product',
    description: 'Warranty, GAP, service plans',
    icon: ShieldCheck,
    color: 'text-teal-600',
  },
  fee: { label: 'Fee', description: 'Admin, delivery, etc.', icon: FileText, color: 'text-gray-600' },
  discount: { label: 'Discount', description: 'Apply discount', icon: Percent, color: 'text-red-600' },
}

export function OverviewTab({ deal }: OverviewTabProps) {
  const [vehiclePickerOpen, setVehiclePickerOpen] = useState(false)
  const [tradeInPickerOpen, setTradeInPickerOpen] = useState(false)
  const [financeDialogOpen, setFinanceDialogOpen] = useState(false)
  const [fiProductPickerOpen, setFIProductPickerOpen] = useState(false)

  // Hooks
  const linkVehicle = useLinkVehicle()
  const unlinkVehicle = useUnlinkVehicle()
  const linkTradeIn = useLinkTradeIn()
  const unlinkTradeIn = useUnlinkTradeIn()
  const { data: financeApplications } = useDealFinanceApplications(deal.id)
  const { data: fiMenu } = useDealFIMenu(deal.id)

  const isClosed = deal.isWon || deal.isLost
  const linkedTradeInIds = deal.tradeIns?.map((ti) => ti.tradeInId) || []

  // Handlers
  async function handleLinkVehicle(vehicleId: string | null): Promise<void> {
    if (!vehicleId) return
    try {
      await linkVehicle.mutateAsync({ dealId: deal.id, vehicleId })
      toast.success('Vehicle added to deal')
      setVehiclePickerOpen(false)
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } }
      toast.error(err.response?.data?.message || 'Failed to add vehicle')
    }
  }

  async function handleUnlinkVehicle(): Promise<void> {
    try {
      await unlinkVehicle.mutateAsync(deal.id)
      toast.success('Vehicle removed from deal')
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } }
      toast.error(err.response?.data?.message || 'Failed to remove vehicle')
    }
  }

  async function handleLinkTradeIn(tradeInId: string): Promise<void> {
    try {
      await linkTradeIn.mutateAsync({ dealId: deal.id, tradeInId })
      toast.success('Trade-in added to deal')
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } }
      toast.error(err.response?.data?.message || 'Failed to add trade-in')
    }
  }

  async function handleUnlinkTradeIn(tradeInId: string): Promise<void> {
    try {
      await unlinkTradeIn.mutateAsync({ dealId: deal.id, tradeInId })
      toast.success('Trade-in removed from deal')
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } }
      toast.error(err.response?.data?.message || 'Failed to remove trade-in')
    }
  }

  function handleAddItem(type: AddItemType): void {
    switch (type) {
      case 'vehicle':
        setVehiclePickerOpen(true)
        break
      case 'trade-in':
        setTradeInPickerOpen(true)
        break
      case 'finance':
        setFinanceDialogOpen(true)
        break
      case 'warranty':
        setFIProductPickerOpen(true)
        break
      case 'addon':
      case 'fee':
      case 'discount':
        toast.info(`${ADD_ITEM_CONFIG[type].label} - Coming soon`)
        break
    }
  }

  // Calculate totals
  const vehicleTotal = deal.vehicle?.listPrice || 0
  const tradeInTotal = deal.tradeInTotal || 0
  const fiProductsTotal = fiMenu?.summary?.totalSellPrice || 0
  const subtotal = vehicleTotal + fiProductsTotal
  const netTotal = subtotal - tradeInTotal

  // Get selected finance
  const selectedFinance = financeApplications?.find((f) => f.status === 'SELECTED')

  return (
    <div className="p-4 space-y-4">
      {/* Header with Add Item */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Deal Contents</h2>
        {!isClosed && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Plus className="mr-2 h-3.5 w-3.5" />
                Add Item
                <ChevronDown className="ml-2 h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {/* Vehicle & Trade-In */}
              {!deal.vehicle && (
                <DropdownMenuItem onClick={() => handleAddItem('vehicle')}>
                  <Car className="mr-2 h-4 w-4 text-blue-600" />
                  <div className="flex flex-col">
                    <span className="font-medium">Vehicle</span>
                    <span className="text-xs text-muted-foreground">Add inventory vehicle</span>
                  </div>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => handleAddItem('trade-in')}>
                <ArrowDownRight className="mr-2 h-4 w-4 text-green-600" />
                <div className="flex flex-col">
                  <span className="font-medium">Trade-In</span>
                  <span className="text-xs text-muted-foreground">Add trade-in allowance</span>
                </div>
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              {/* F&I */}
              <DropdownMenuItem onClick={() => handleAddItem('finance')}>
                <Banknote className="mr-2 h-4 w-4 text-amber-600" />
                <div className="flex flex-col">
                  <span className="font-medium">Finance Application</span>
                  <span className="text-xs text-muted-foreground">Add F&I application</span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleAddItem('warranty')}>
                <ShieldCheck className="mr-2 h-4 w-4 text-teal-600" />
                <div className="flex flex-col">
                  <span className="font-medium">Warranty / Service Plan</span>
                  <span className="text-xs text-muted-foreground">Extended warranty, service</span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleAddItem('addon')}>
                <Sparkles className="mr-2 h-4 w-4 text-purple-600" />
                <div className="flex flex-col">
                  <span className="font-medium">Add-on / Accessory</span>
                  <span className="text-xs text-muted-foreground">Accessories, extras</span>
                </div>
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              {/* Fees & Discounts */}
              <DropdownMenuItem onClick={() => handleAddItem('fee')}>
                <FileText className="mr-2 h-4 w-4 text-gray-600" />
                <div className="flex flex-col">
                  <span className="font-medium">Fee</span>
                  <span className="text-xs text-muted-foreground">Admin, delivery, etc.</span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleAddItem('discount')}>
                <Percent className="mr-2 h-4 w-4 text-red-600" />
                <div className="flex flex-col">
                  <span className="font-medium">Discount</span>
                  <span className="text-xs text-muted-foreground">Apply discount</span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Deal Items */}
      <div className="rounded-lg border divide-y">
        {/* Vehicle Section */}
        <div className="p-3">
          <div className="flex items-center gap-2 mb-2">
            <Car className="h-4 w-4 text-blue-600" />
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Vehicle</span>
          </div>

          {deal.vehicle ? (
            <div className="flex items-center justify-between">
              <Link
                to={`/vehicles/${deal.vehicle.id}`}
                className="flex-1 flex items-center gap-3 p-2 -m-2 rounded-md hover:bg-muted/50 transition-colors"
              >
                <div className="h-10 w-10 rounded-md bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <Car className="h-5 w-5 text-blue-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {deal.vehicle.year} {deal.vehicle.make} {deal.vehicle.model}
                  </p>
                  <p className="text-xs text-muted-foreground">Stock: {deal.vehicle.stockNumber}</p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
              <div className="flex items-center gap-3 ml-3">
                <span className="text-sm font-semibold">{formatCurrency(deal.vehicle.listPrice)}</span>
                {!isClosed && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={handleUnlinkVehicle}
                    disabled={unlinkVehicle.isPending}
                  >
                    {unlinkVehicle.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <X className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                    )}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between py-2 text-muted-foreground">
              <span className="text-sm">No vehicle linked</span>
              {!isClosed && (
                <Button variant="outline" size="sm" onClick={() => setVehiclePickerOpen(true)}>
                  <Plus className="h-3.5 w-3.5 mr-1.5" />
                  Add Vehicle
                </Button>
              )}
            </div>
          )}
        </div>

        {/* F&I Products Section */}
        {fiMenu?.products && fiMenu.products.length > 0 && (
          <div className="p-3">
            <div className="flex items-center gap-2 mb-2">
              <ShieldCheck className="h-4 w-4 text-teal-600" />
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">F&I Products</span>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {fiMenu.products.length}
              </Badge>
            </div>

            <div className="space-y-2">
              {fiMenu.products.map((product) => {
                const typeConfig = FI_PRODUCT_TYPE_CONFIG[product.productType]
                return (
                  <div key={product.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1">
                      <div
                        className={`h-10 w-10 rounded-md flex items-center justify-center ${typeConfig?.bgColor || 'bg-teal-100 dark:bg-teal-900/30'}`}
                      >
                        <ShieldCheck className={`h-5 w-5 ${typeConfig?.color || 'text-teal-600'}`} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{product.productName}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Badge variant="outline" className={`text-[10px] h-4 px-1 ${typeConfig?.color}`}>
                            {typeConfig?.label || product.productType}
                          </Badge>
                          {product.providerName && (
                            <>
                              <span className="text-muted-foreground/50">•</span>
                              <span>{product.providerName}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 ml-3">
                      <span className="text-sm font-semibold">{formatCurrency(product.sellPrice)}</span>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          product.status === 'QUOTED'
                            ? 'text-gray-600'
                            : product.status === 'SOLD'
                              ? 'text-blue-600'
                              : product.status === 'ACTIVE'
                                ? 'text-green-600'
                                : 'text-muted-foreground'
                        }`}
                      >
                        {product.status}
                      </Badge>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Finance Application Section */}
        {financeApplications && financeApplications.length > 0 && (
          <div className="p-3">
            <div className="flex items-center gap-2 mb-2">
              <Banknote className="h-4 w-4 text-amber-600" />
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Finance</span>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {financeApplications.length}
              </Badge>
            </div>

            {selectedFinance ? (
              <div className="flex items-center justify-between p-2 -mx-2 rounded-md bg-green-50 dark:bg-green-900/20">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-md bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                    <Banknote className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-green-700 dark:text-green-400">{selectedFinance.provider}</p>
                    <p className="text-xs text-green-600 dark:text-green-400">
                      {selectedFinance.loanTermMonths}mo @ {selectedFinance.interestRate}%
                    </p>
                  </div>
                </div>
                {selectedFinance.monthlyPayment && (
                  <span className="text-sm font-semibold text-green-700 dark:text-green-400">
                    {formatCurrency(selectedFinance.monthlyPayment)}/mo
                  </span>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-2">
                {financeApplications.filter((f) => f.status === 'APPROVED').length} approved - select one to proceed
              </p>
            )}
          </div>
        )}

        {/* Trade-Ins Section */}
        {deal.tradeIns && deal.tradeIns.length > 0 && (
          <div className="p-3">
            <div className="flex items-center gap-2 mb-2">
              <ArrowDownRight className="h-4 w-4 text-green-600" />
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Trade-In Allowance
              </span>
            </div>

            <div className="space-y-2">
              {deal.tradeIns.map((ti: DealTradeIn) => {
                const value = ti.tradeIn.acceptedValue || ti.tradeIn.offeredValue || 0
                return (
                  <div key={ti.id} className="flex items-center justify-between">
                    <Link
                      to={`/trade-ins/${ti.tradeInId}`}
                      className="flex-1 flex items-center gap-3 p-2 -m-2 rounded-md hover:bg-muted/50 transition-colors"
                    >
                      <div className="h-10 w-10 rounded-md bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                        <ArrowDownRight className="h-5 w-5 text-green-600" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">
                          {ti.tradeIn.year} {ti.tradeIn.make} {ti.tradeIn.model}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {ti.tradeIn.registrationNo || ti.tradeIn.vin || 'No Reg/VIN'}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </Link>
                    <div className="flex items-center gap-3 ml-3">
                      <span className="text-sm font-semibold text-green-600">-{formatCurrency(value)}</span>
                      {!isClosed && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => handleUnlinkTradeIn(ti.tradeInId)}
                          disabled={unlinkTradeIn.isPending}
                        >
                          {unlinkTradeIn.isPending ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Deal Summary */}
      <div className="rounded-lg border bg-muted/30 p-4">
        <div className="space-y-2">
          {deal.vehicle && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Vehicle</span>
              <span>{formatCurrency(vehicleTotal)}</span>
            </div>
          )}

          {fiProductsTotal > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">F&I Products</span>
              <span>{formatCurrency(fiProductsTotal)}</span>
            </div>
          )}

          {tradeInTotal > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Trade-In Allowance</span>
              <span className="text-green-600">-{formatCurrency(tradeInTotal)}</span>
            </div>
          )}

          <Separator className="my-2" />

          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Deal Total</span>
            <span className="text-lg font-bold">{formatCurrency(netTotal)}</span>
          </div>

          {selectedFinance?.monthlyPayment && (
            <div className="flex items-center justify-between text-sm pt-1 border-t">
              <span className="text-muted-foreground">Monthly Payment</span>
              <span className="font-medium">{formatCurrency(selectedFinance.monthlyPayment)}/mo</span>
            </div>
          )}
        </div>
      </div>

      {/* Vehicle Picker Dialog */}
      <VehiclePicker
        selectedVehicleId={deal.vehicle?.id}
        onSelect={handleLinkVehicle}
        open={vehiclePickerOpen}
        onOpenChange={setVehiclePickerOpen}
        disabled={linkVehicle.isPending}
        hideTrigger
      />

      {/* Trade-In Picker Dialog */}
      <TradeInPicker
        dealId={deal.id}
        linkedTradeInIds={linkedTradeInIds}
        onLink={handleLinkTradeIn}
        contactId={deal.contactId || undefined}
        open={tradeInPickerOpen}
        onOpenChange={setTradeInPickerOpen}
        disabled={linkTradeIn.isPending}
        hideTrigger
      />

      {/* Finance Application Dialog */}
      <FinanceApplicationDialog
        open={financeDialogOpen}
        onOpenChange={setFinanceDialogOpen}
        dealId={deal.id}
        applicationId={null}
        vehiclePrice={deal.value}
      />

      {/* F&I Product Picker Dialog */}
      <FIProductPicker
        dealId={deal.id}
        branchId={deal.branchId || ''}
        open={fiProductPickerOpen}
        onOpenChange={setFIProductPickerOpen}
        hideTrigger
      />
    </div>
  )
}
