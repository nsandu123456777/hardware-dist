/**
 * FIProductPicker
 *
 * A dialog for selecting and adding F&I products to a deal.
 * Features:
 * - Search through available F&I products at the deal's branch
 * - Shows product info with branch pricing
 * - Adds the product to the deal via the API
 *
 * Used in Deal OverviewTab for adding F&I products.
 */

import { useState } from 'react'
import { ShieldCheck, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { FIProductCombobox, type FIProductSelection } from '@/components/automotive/FIProductCombobox'
import { useCreateDealFIProduct } from '@/hooks/api/useFI'
import { formatCurrency } from '@/utils/format'

interface FIProductPickerProps {
  /** The deal ID to add products to */
  dealId: string
  /** The branch ID for the deal */
  branchId: string
  /** Whether the dialog is open */
  open: boolean
  /** Callback to control dialog visibility */
  onOpenChange: (open: boolean) => void
  /** Whether to hide the trigger button (for external control) */
  hideTrigger?: boolean
}

export function FIProductPicker({
  dealId,
  branchId,
  open,
  onOpenChange,
  hideTrigger = false,
}: FIProductPickerProps): JSX.Element {
  const [selectedFIProductId, setSelectedFIProductId] = useState<string | null>(null)
  const [fiProductSelection, setFIProductSelection] = useState<FIProductSelection | null>(null)

  const createDealFIProduct = useCreateDealFIProduct()

  function handleClose(): void {
    setSelectedFIProductId(null)
    setFIProductSelection(null)
    onOpenChange(false)
  }

  async function handleAddFIProduct(): Promise<void> {
    if (!fiProductSelection) return

    try {
      await createDealFIProduct.mutateAsync({
        dealId,
        fiProductId: fiProductSelection.product.id,
        branchId,
        sellPrice: fiProductSelection.sellPrice,
        costPrice: fiProductSelection.costPrice,
      })
      toast.success('F&I product added to deal')
      handleClose()
    } catch (error: unknown) {
      const err = error as { response?: { data?: { message?: string } } }
      toast.error(err.response?.data?.message || 'Failed to add F&I product')
    }
  }

  return (
    <>
      {!hideTrigger && (
        <Button variant="outline" size="sm" onClick={() => onOpenChange(true)}>
          <ShieldCheck className="mr-2 h-4 w-4" />
          Add F&I Product
        </Button>
      )}

      <Dialog open={open} onOpenChange={onOpenChange}>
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
                branchId={branchId}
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
                <div className="flex items-center justify-between mt-2">
                  <div className="text-sm font-semibold">{formatCurrency(fiProductSelection.sellPrice)}</div>
                  {fiProductSelection.costPrice > 0 && (
                    <div className="text-xs text-muted-foreground">
                      GP: {formatCurrency(fiProductSelection.sellPrice - fiProductSelection.costPrice)}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button onClick={handleAddFIProduct} disabled={!fiProductSelection || createDealFIProduct.isPending}>
              {createDealFIProduct.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add F&I Product
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
