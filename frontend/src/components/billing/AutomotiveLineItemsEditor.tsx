/**
 * AutomotiveLineItemsEditor
 *
 * Shared line items editor for automotive quotes and invoices.
 * Supports automotive-specific line item types:
 * - Vehicle (from inventory)
 * - Part (with cross-branch sourcing)
 * - Trade-In Allowance (negative value)
 * - Service/Labor (hours × rate)
 * - Fee (doc fees, delivery, etc.)
 * - Addon (accessories, products)
 * - Warranty (F&I products)
 * - Sublet (third-party work)
 * - Discount
 */

import { useState } from 'react'
import {
  Plus,
  Trash2,
  Car,
  Package,
  ArrowLeftRight,
  Wrench,
  FileText,
  Sparkles,
  ShieldCheck,
  Users,
  Percent,
  ChevronDown,
  MapPin,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { formatCurrency } from '@/utils/format'
import { cn } from '@/utils/cn'
import type { LineItemState } from '@/hooks/useQuoteLineItems'
import type { LineItemType } from '@/types/api'
import { LINE_ITEM_TYPE_CONFIG, FULFILLMENT_STATUS_CONFIG } from '@/types/api'
import type { Vehicle } from '@/types/vehicle'
import { VehicleCombobox } from '@/components/deals/VehicleCombobox'
import { PartCombobox, type PartSelection } from '@/components/invoices/builder/PartCombobox'
import { FIProductCombobox, type FIProductSelection } from '@/components/automotive/FIProductCombobox'
import { LineItemTypeIcon } from '@/components/invoices/LineItemTypeIcon'

// Dialog type for add item modals
type AddItemDialogType =
  | 'vehicle'
  | 'part'
  | 'service'
  | 'fee'
  | 'addon'
  | 'fi_product'
  | 'sublet'
  | 'discount'
  | 'trade_in'
  | null

// Menu item configuration
interface MenuItemConfig {
  type: Exclude<AddItemDialogType, null>
  label: string
  icon: typeof Car
  description: string
}

// Shared menu items configuration
const MENU_ITEMS: MenuItemConfig[] = [
  { type: 'vehicle', label: 'Vehicle', icon: Car, description: 'Add vehicle from inventory' },
  { type: 'part', label: 'Part', icon: Package, description: 'Add part with branch tracking' },
  { type: 'trade_in', label: 'Trade-In Allowance', icon: ArrowLeftRight, description: 'Credit for trade-in vehicle' },
  { type: 'service', label: 'Service/Labor', icon: Wrench, description: 'Add labor hours' },
  { type: 'fee', label: 'Fee', icon: FileText, description: 'Doc fee, delivery, etc.' },
  { type: 'addon', label: 'Add-on', icon: Sparkles, description: 'Accessories, protection' },
  { type: 'fi_product', label: 'F&I Product', icon: ShieldCheck, description: 'Warranty, GAP, service plans' },
  { type: 'sublet', label: 'Sublet', icon: Users, description: 'Third-party work' },
  { type: 'discount', label: 'Discount', icon: Percent, description: 'Line item discount' },
]

// Dialog type to LineItemType mapping
const DIALOG_TO_LINE_ITEM_TYPE: Record<string, LineItemType> = {
  addon: 'addon',
  sublet: 'sublet',
  discount: 'discount',
  trade_in: 'trade_in_allowance',
}

// Generic dialog types (addon, sublet, discount, trade_in)
const GENERIC_DIALOG_TYPES = ['addon', 'sublet', 'discount', 'trade_in'] as const

function getDialogLabel(type: AddItemDialogType): string {
  switch (type) {
    case 'addon':
      return 'Add-on'
    case 'trade_in':
      return 'Trade-In Allowance'
    case 'fi_product':
      return 'F&I Product'
    case 'sublet':
      return 'Sublet'
    case 'discount':
      return 'Discount'
    default:
      return 'Item'
  }
}

function getPlaceholderForDialogType(type: AddItemDialogType): string {
  switch (type) {
    case 'addon':
      return 'e.g., Tow bar installation'
    case 'sublet':
      return 'e.g., Windscreen replacement'
    case 'discount':
      return 'e.g., Loyalty discount'
    case 'trade_in':
      return 'e.g., 2019 VW Polo 1.4 TSI'
    default:
      return 'Description'
  }
}

function getIconForDialogType(type: AddItemDialogType): JSX.Element | null {
  switch (type) {
    case 'addon':
      return <Sparkles className="h-5 w-5 text-purple-600" />
    case 'sublet':
      return <Users className="h-5 w-5 text-pink-600" />
    case 'discount':
      return <Percent className="h-5 w-5 text-red-600" />
    case 'trade_in':
      return <ArrowLeftRight className="h-5 w-5 text-green-600" />
    default:
      return null
  }
}

function getLineItemTypeColor(type: AddItemDialogType): string | undefined {
  if (!type) return undefined
  const mappedType =
    type === 'trade_in' ? 'trade_in_allowance' : type === 'fi_product' ? 'warranty' : (type as LineItemType)
  return LINE_ITEM_TYPE_CONFIG[mappedType]?.color
}

export interface AutomotiveLineItemsEditorProps {
  lineItems: LineItemState[]
  updateLineItem: (id: string, updates: Partial<LineItemState>) => void
  removeLineItem: (id: string) => void
  addLineItem: (item: LineItemState) => void
  calculateLineTotal: (item: LineItemState) => number
  defaultTaxRate: number
}

export function AutomotiveLineItemsEditor({
  lineItems,
  updateLineItem,
  removeLineItem,
  addLineItem,
  calculateLineTotal,
  defaultTaxRate,
}: AutomotiveLineItemsEditorProps): JSX.Element {
  const [dialogType, setDialogType] = useState<AddItemDialogType>(null)

  // Vehicle selection state
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null)
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null)

  // Part selection state
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null)
  const [partSelection, setPartSelection] = useState<PartSelection | null>(null)

  // Service/Labor state
  const [laborDescription, setLaborDescription] = useState('')
  const [laborHours, setLaborHours] = useState<number>(1)
  const [laborRate, setLaborRate] = useState<number>(650)

  // Fee state
  const [feeDescription, setFeeDescription] = useState('')
  const [feeAmount, setFeeAmount] = useState<number>(0)

  // F&I Product selection state
  const [selectedFIProductId, setSelectedFIProductId] = useState<string | null>(null)
  const [fiProductSelection, setFIProductSelection] = useState<FIProductSelection | null>(null)

  // Generic item state (addon, sublet, discount, trade-in)
  const [itemDescription, setItemDescription] = useState('')
  const [itemAmount, setItemAmount] = useState<number>(0)

  function resetDialogState(): void {
    setSelectedVehicleId(null)
    setSelectedVehicle(null)
    setSelectedPartId(null)
    setPartSelection(null)
    setSelectedFIProductId(null)
    setFIProductSelection(null)
    setLaborDescription('')
    setLaborHours(1)
    setLaborRate(650)
    setFeeDescription('')
    setFeeAmount(0)
    setItemDescription('')
    setItemAmount(0)
  }

  function handleCloseDialog(): void {
    setDialogType(null)
    resetDialogState()
  }

  function handleAddVehicle(): void {
    if (!selectedVehicle) return
    const item: LineItemState = {
      id: crypto.randomUUID(),
      productName: `${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model}`,
      description:
        `${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model} ${selectedVehicle.variant || ''}`.trim(),
      quantity: 1,
      unitPrice: selectedVehicle.listPrice || 0,
      discount: 0,
      taxRate: defaultTaxRate,
      itemType: 'vehicle',
      vehicleId: selectedVehicle.id,
    }
    addLineItem(item)
    handleCloseDialog()
  }

  function handleAddPart(): void {
    if (!partSelection) return
    const { part, sourceBranchId, sourceBranchName, requiresTransfer } = partSelection
    const item: LineItemState = {
      id: crypto.randomUUID(),
      productName: part.partName,
      description: `${part.partName} (${part.partNumber})`,
      quantity: 1,
      unitPrice: part.retailPrice,
      discount: 0,
      taxRate: defaultTaxRate,
      itemType: 'part',
      partId: part.id,
      sourceBranchId,
      sourceBranchName,
      fulfillmentStatus: requiresTransfer ? 'pending_transfer' : 'available',
    }
    addLineItem(item)
    handleCloseDialog()
  }

  function handleAddService(): void {
    if (!laborDescription || laborHours <= 0) return
    const item: LineItemState = {
      id: crypto.randomUUID(),
      productName: laborDescription,
      description: laborDescription,
      quantity: laborHours,
      unitPrice: laborRate,
      discount: 0,
      taxRate: defaultTaxRate,
      itemType: 'service',
      laborHours,
      laborRate,
    }
    addLineItem(item)
    handleCloseDialog()
  }

  function handleAddFee(): void {
    if (!feeDescription) return
    const item: LineItemState = {
      id: crypto.randomUUID(),
      productName: feeDescription,
      description: feeDescription,
      quantity: 1,
      unitPrice: feeAmount,
      discount: 0,
      taxRate: defaultTaxRate,
      itemType: 'fee',
    }
    addLineItem(item)
    handleCloseDialog()
  }

  function handleAddFIProduct(): void {
    if (!fiProductSelection) return
    const { product, sellPrice } = fiProductSelection
    const item: LineItemState = {
      id: crypto.randomUUID(),
      productName: product.name,
      description: `${product.name}${product.provider ? ` (${product.provider.name})` : ''}`,
      quantity: 1,
      unitPrice: sellPrice,
      discount: 0,
      taxRate: product.taxable ? defaultTaxRate : 0,
      itemType: 'warranty',
      fiProductId: product.id,
      fiProductType: product.type,
    }
    addLineItem(item)
    handleCloseDialog()
  }

  function handleAddGenericItem(type: LineItemType): void {
    if (!itemDescription) return
    const isNegative = type === 'trade_in_allowance' || type === 'discount'
    const item: LineItemState = {
      id: crypto.randomUUID(),
      productName: itemDescription,
      description: itemDescription,
      quantity: 1,
      unitPrice: isNegative ? -Math.abs(itemAmount) : itemAmount,
      discount: 0,
      taxRate: type === 'discount' ? 0 : defaultTaxRate,
      itemType: type,
    }
    addLineItem(item)
    handleCloseDialog()
  }

  const isGenericDialogOpen = GENERIC_DIALOG_TYPES.some((t) => t === dialogType)
  const isCreditType = dialogType === 'trade_in' || dialogType === 'discount'

  return (
    <>
      <div className="space-y-4">
        {/* Add Item Button */}
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Plus className="mr-2 h-4 w-4" />
                Add Item
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              {MENU_ITEMS.map((item, index) => (
                <div key={item.type}>
                  {index === 3 && <DropdownMenuSeparator />}
                  {index === 5 && <DropdownMenuSeparator />}
                  <DropdownMenuItem onClick={() => setDialogType(item.type)}>
                    <item.icon className={cn('mr-2 h-4 w-4', getLineItemTypeColor(item.type))} />
                    <div className="flex flex-col">
                      <span>{item.label}</span>
                      <span className="text-xs text-muted-foreground">{item.description}</span>
                    </div>
                  </DropdownMenuItem>
                </div>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Line Items Table */}
        {lineItems.length === 0 ? (
          <div className="flex h-32 flex-col items-center justify-center text-muted-foreground">
            <p>No line items yet</p>
            <p className="text-sm">Click "Add Item" to add vehicles, parts, services, and more</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8"></TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-[100px]">Qty</TableHead>
                <TableHead className="w-[120px]">Price</TableHead>
                <TableHead className="w-[80px]">Tax %</TableHead>
                <TableHead className="w-[120px] text-right">Total</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lineItems.map((item) => {
                const lineTotal = calculateLineTotal(item)
                const fulfillmentConfig = item.fulfillmentStatus
                  ? FULFILLMENT_STATUS_CONFIG[item.fulfillmentStatus]
                  : null

                return (
                  <TableRow key={item.id}>
                    <TableCell className="pr-0">{item.itemType && <LineItemTypeIcon type={item.itemType} />}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <Input
                          value={item.description}
                          onChange={(e) => updateLineItem(item.id, { description: e.target.value })}
                          placeholder="Description"
                          className={cn('h-8', item.itemType === 'vehicle' && 'font-medium')}
                        />
                        {item.sourceBranchName && (
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            From: {item.sourceBranchName}
                          </span>
                        )}
                        {item.laborHours && item.laborRate && (
                          <span className="text-xs text-muted-foreground">
                            {item.laborHours}h × {formatCurrency(item.laborRate)}/h
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {fulfillmentConfig && (
                        <Badge variant="outline" className={cn('text-xs', fulfillmentConfig.color)}>
                          {fulfillmentConfig.label}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min={item.itemType === 'service' ? 0.5 : 1}
                        step={item.itemType === 'service' ? 0.5 : 1}
                        value={item.quantity}
                        onChange={(e) => {
                          const qty = parseFloat(e.target.value) || 1
                          updateLineItem(item.id, {
                            quantity: qty,
                            laborHours: item.itemType === 'service' ? qty : item.laborHours,
                          })
                        }}
                        className="h-8"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) => updateLineItem(item.id, { unitPrice: parseFloat(e.target.value) || 0 })}
                        className="h-8"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="0.5"
                        value={item.taxRate}
                        onChange={(e) => updateLineItem(item.id, { taxRate: parseFloat(e.target.value) || 0 })}
                        className="h-8"
                      />
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      <span className={cn(item.unitPrice < 0 && 'text-green-600')}>{formatCurrency(lineTotal)}</span>
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeLineItem(item.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Vehicle Dialog */}
      <Dialog open={dialogType === 'vehicle'} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Car className="h-5 w-5 text-blue-600" />
              Add Vehicle
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Select Vehicle</Label>
              <VehicleCombobox
                value={selectedVehicleId}
                onChange={(id, vehicle) => {
                  setSelectedVehicleId(id)
                  setSelectedVehicle(vehicle || null)
                }}
              />
            </div>
            {selectedVehicle && (
              <div className="rounded-lg border p-3 bg-muted/50">
                <div className="text-sm font-medium">
                  {selectedVehicle.year} {selectedVehicle.make} {selectedVehicle.model}
                </div>
                <div className="text-xs text-muted-foreground">Stock: {selectedVehicle.stockNumber}</div>
                <div className="text-sm font-semibold mt-1">{formatCurrency(selectedVehicle.listPrice || 0)}</div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button onClick={handleAddVehicle} disabled={!selectedVehicle}>
              Add Vehicle
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Part Dialog */}
      <Dialog open={dialogType === 'part'} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-indigo-600" />
              Add Part
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Select Part</Label>
              <PartCombobox
                value={selectedPartId}
                onChange={(selection) => {
                  setSelectedPartId(selection?.part.id || null)
                  setPartSelection(selection)
                }}
              />
            </div>
            {partSelection && (
              <div className="rounded-lg border p-3 bg-muted/50">
                <div className="text-sm font-medium">{partSelection.part.partName}</div>
                <div className="text-xs text-muted-foreground">
                  {partSelection.part.partNumber} | {partSelection.part.brand}
                </div>
                <div className="flex items-center justify-between mt-1">
                  <div className="text-sm font-semibold">{formatCurrency(partSelection.part.retailPrice)}</div>
                  {partSelection.requiresTransfer && (
                    <Badge variant="outline" className="text-amber-600">
                      Transfer from {partSelection.sourceBranchName}
                    </Badge>
                  )}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button onClick={handleAddPart} disabled={!partSelection}>
              Add Part
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Service/Labor Dialog */}
      <Dialog open={dialogType === 'service'} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-orange-600" />
              Add Service/Labor
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={laborDescription}
                onChange={(e) => setLaborDescription(e.target.value)}
                placeholder="e.g., 45,000km Major Service"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Hours</Label>
                <Input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={laborHours}
                  onChange={(e) => setLaborHours(parseFloat(e.target.value) || 1)}
                />
              </div>
              <div className="space-y-2">
                <Label>Rate (per hour)</Label>
                <Input
                  type="number"
                  step={50}
                  value={laborRate}
                  onChange={(e) => setLaborRate(parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>
            <div className="rounded-lg border p-3 bg-muted/50">
              <div className="text-sm text-muted-foreground">Total</div>
              <div className="text-lg font-semibold">{formatCurrency(laborHours * laborRate)}</div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button onClick={handleAddService} disabled={!laborDescription || laborHours <= 0}>
              Add Service
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Fee Dialog */}
      <Dialog open={dialogType === 'fee'} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-gray-600" />
              Add Fee
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={feeDescription}
                onChange={(e) => setFeeDescription(e.target.value)}
                placeholder="e.g., Documentation Fee"
              />
            </div>
            <div className="space-y-2">
              <Label>Amount</Label>
              <Input
                type="number"
                step={100}
                value={feeAmount}
                onChange={(e) => setFeeAmount(parseFloat(e.target.value) || 0)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button onClick={handleAddFee} disabled={!feeDescription}>
              Add Fee
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* F&I Product Dialog */}
      <Dialog open={dialogType === 'fi_product'} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-teal-600" />
              Add F&I Product
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Select Product</Label>
              <FIProductCombobox
                value={selectedFIProductId}
                onChange={(selection) => {
                  setSelectedFIProductId(selection?.product.id || null)
                  setFIProductSelection(selection)
                }}
              />
            </div>
            {fiProductSelection && (
              <div className="rounded-lg border p-3 bg-muted/50">
                <div className="text-sm font-medium">{fiProductSelection.product.name}</div>
                <div className="text-xs text-muted-foreground flex items-center gap-2">
                  {fiProductSelection.product.category?.name}
                  {fiProductSelection.product.provider && (
                    <>
                      <span className="text-muted-foreground/50">•</span>
                      <span>{fiProductSelection.product.provider.name}</span>
                    </>
                  )}
                </div>
                <div className="text-sm font-semibold mt-1">{formatCurrency(fiProductSelection.sellPrice)}</div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button onClick={handleAddFIProduct} disabled={!fiProductSelection}>
              Add F&I Product
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Generic Item Dialog (Addon, Sublet, Discount, Trade-In) */}
      <Dialog open={isGenericDialogOpen} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {getIconForDialogType(dialogType)}
              Add {getDialogLabel(dialogType)}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={itemDescription}
                onChange={(e) => setItemDescription(e.target.value)}
                placeholder={getPlaceholderForDialogType(dialogType)}
              />
            </div>
            <div className="space-y-2">
              <Label>{isCreditType ? 'Credit Amount' : 'Amount'}</Label>
              <Input
                type="number"
                step={dialogType === 'trade_in' ? 1000 : 100}
                value={itemAmount}
                onChange={(e) => setItemAmount(parseFloat(e.target.value) || 0)}
              />
              {isCreditType && (
                <p className="text-xs text-muted-foreground">This will appear as a negative amount (credit)</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog}>
              Cancel
            </Button>
            <Button
              onClick={() => handleAddGenericItem(DIALOG_TO_LINE_ITEM_TYPE[dialogType || 'addon'])}
              disabled={!itemDescription}
            >
              Add {getDialogLabel(dialogType)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
