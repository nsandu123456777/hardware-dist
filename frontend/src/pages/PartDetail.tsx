import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Edit,
  Hash,
  Loader2,
  MapPin,
  MoreHorizontal,
  Package,
  Trash2,
  AlertTriangle,
  TrendingDown,
  Barcode,
} from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { PageLoader } from '@/components/ui/page-loader'
import { DataList, DataListItem } from '@/components/ui/data-list'
import { usePart, useDeletePart } from '@/hooks/api/useParts'
import { PartLiveCommitments } from '@/components/parts/PartLiveCommitments'
import { PartStatusBadge } from '@/components/parts/PartStatusBadge'
import { EditPartDialog } from '@/components/parts/EditPartDialog'
import { PART_CLASSIFICATION_LABELS } from '@/types/part'
import { formatCurrency } from '@/lib/currency'
import { formatDate } from '@/utils/format'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'

export default function PartDetail(): React.ReactElement {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const { data: part, isLoading, error } = usePart(id!)
  const deleteMutation = useDeletePart()

  const isLowStock = part && part.quantityAvailable > 0 && part.quantityAvailable <= part.minStockLevel
  const isOutOfStock = part && part.quantityAvailable <= 0

  async function handleDelete(): Promise<void> {
    if (!part) return

    try {
      await deleteMutation.mutateAsync(part.id)
      toast.success('Part deleted')
      navigate('/parts')
    } catch {
      toast.error('Failed to delete part')
    }
  }

  if (isLoading) return <PageLoader />

  if (error || !part) {
    return (
      <PageContainer>
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground">Part not found</p>
          <Button variant="link" size="sm" asChild className="mt-2">
            <Link to="/parts">Back to parts</Link>
          </Button>
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" asChild className="h-7 w-7 shrink-0">
            <Link to="/parts">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold">{part.partName}</h1>
            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
              <span className="font-mono">{part.partNumber}</span>
              <span>·</span>
              <span>{part.brand}</span>
              {part.branch && (
                <>
                  <span>·</span>
                  <span>{part.branch.name}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <PartStatusBadge partId={part.id} status={part.status} editable />
          <Button variant="outline" size="sm" onClick={() => setEditDialogOpen(true)}>
            <Edit className="h-3.5 w-3.5 mr-1.5" />
            Edit
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-7 w-7">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditDialogOpen(true)}>
                <Edit className="h-3.5 w-3.5 mr-2" />
                Edit Part
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setDeleteDialogOpen(true)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5 mr-2" />
                Delete Part
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column - Main Details */}
        <div className="lg:col-span-2 space-y-4">
          {/* Stock Alert */}
          {(isLowStock || isOutOfStock) && (
            <div
              className={cn(
                'rounded-lg border p-4 flex items-center gap-3',
                isOutOfStock && 'border-destructive/50 bg-destructive/5',
                isLowStock && !isOutOfStock && 'border-amber-500/50 bg-amber-50'
              )}
            >
              {isOutOfStock ? (
                <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
              ) : (
                <TrendingDown className="h-5 w-5 text-amber-600 shrink-0" />
              )}
              <div>
                <p
                  className={cn(
                    'text-sm font-medium',
                    isOutOfStock && 'text-destructive',
                    isLowStock && !isOutOfStock && 'text-amber-700'
                  )}
                >
                  {isOutOfStock ? 'Out of Stock' : 'Low Stock Warning'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isOutOfStock
                    ? 'This part is currently out of stock and needs to be reordered.'
                    : `Current stock (${part.quantityAvailable}) is at or below the reorder point (${part.minStockLevel}).`}
                </p>
              </div>
            </div>
          )}

          {/* Part Image Placeholder */}
          <div className="relative aspect-video rounded-lg overflow-hidden bg-muted">
            <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground">
              <Package className="h-10 w-10 mb-2" />
              <span className="text-xs">No image available</span>
            </div>
            {/* Price overlay */}
            <div className="absolute bottom-3 right-3 bg-background/90 backdrop-blur-sm rounded-md px-2.5 py-1">
              <span className="text-sm font-semibold">{formatCurrency(part.retailPrice, 'ZAR')}</span>
            </div>
          </div>

          {/* Classification & Compatibility */}
          <div className="rounded-lg border p-4 space-y-4">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Classification & Compatibility
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2">
              <DataListItem label="Part Type" value={part.partType} />
              <DataListItem label="Classification" value={PART_CLASSIFICATION_LABELS[part.partClassification]} />
              {part.oemPartNumber && (
                <DataListItem
                  label="OEM Part #"
                  value={<span className="font-mono text-xs">{part.oemPartNumber}</span>}
                />
              )}
            </div>
            {part.compatibleModels.length > 0 && (
              <div className="pt-2">
                <p className="text-xs text-muted-foreground mb-2">Compatible Models</p>
                <div className="flex flex-wrap gap-1.5">
                  {part.compatibleModels.map((model, index) => (
                    <Badge key={index} variant="secondary" className="text-xs">
                      {model}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Fitment Information */}
          {(part.yearFrom || part.yearTo || part.engineType || part.variants.length > 0) && (
            <div className="rounded-lg border p-4 space-y-4">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Fitment Information
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2">
                {(part.yearFrom || part.yearTo) && (
                  <DataListItem label="Year Range" value={`${part.yearFrom || '—'} - ${part.yearTo || 'Present'}`} />
                )}
                {part.engineType && <DataListItem label="Engine Type" value={part.engineType} />}
              </div>
              {part.variants.length > 0 && (
                <div className="pt-2">
                  <p className="text-xs text-muted-foreground mb-2">Vehicle Variants</p>
                  <div className="flex flex-wrap gap-1.5">
                    {part.variants.map((variant, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {variant}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {part.fitmentNotes && (
                <div className="pt-2">
                  <p className="text-xs text-muted-foreground mb-1">Fitment Notes</p>
                  <p className="text-xs whitespace-pre-wrap">{part.fitmentNotes}</p>
                </div>
              )}
            </div>
          )}

          {/* Description */}
          {part.description && (
            <div className="rounded-lg border p-4 space-y-2">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Description</h3>
              <p className="text-xs whitespace-pre-wrap">{part.description}</p>
            </div>
          )}

          {/* Physical Dimensions */}
          {(part.weight || part.length || part.width || part.height) && (
            <div className="rounded-lg border p-4 space-y-3">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Physical Dimensions
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2">
                {part.weight && <DataListItem label="Weight" value={`${part.weight} kg`} />}
                {part.length && <DataListItem label="Length" value={`${part.length} cm`} />}
                {part.width && <DataListItem label="Width" value={`${part.width} cm`} />}
                {part.height && <DataListItem label="Height" value={`${part.height} cm`} />}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <div className="space-y-4">
          {/* Inventory */}
          <div className="rounded-lg border p-4 space-y-3">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Inventory</h3>
            <DataList>
              <DataListItem
                label="Available"
                value={
                  <span
                    className={cn(
                      'text-sm font-semibold',
                      isOutOfStock && 'text-destructive',
                      isLowStock && !isOutOfStock && 'text-amber-600'
                    )}
                  >
                    {part.quantityAvailable}
                  </span>
                }
              />
              <DataListItem label="On Hand" value={part.quantityOnHand} />
              <DataListItem label="Reserved" value={part.quantityReserved} />
              <DataListItem label="On Order" value={part.quantityOnOrder} />
              <Separator className="my-2" />
              <DataListItem label="Min Stock" value={part.minStockLevel} />
              {part.maxStockLevel && <DataListItem label="Max Stock" value={part.maxStockLevel} />}
              {part.reorderQuantity && <DataListItem label="Reorder Qty" value={part.reorderQuantity} />}
              <DataListItem label="Auto Reorder" value={part.autoReorder ? 'Yes' : 'No'} />
            </DataList>
          </div>

          {/* Pricing */}
          <div className="rounded-lg border p-4 space-y-3">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Pricing</h3>
            <DataList>
              <DataListItem
                label="Retail Price"
                value={
                  <span className="text-sm font-semibold text-primary">{formatCurrency(part.retailPrice, 'ZAR')}</span>
                }
              />
              {part.tradePrice && <DataListItem label="Trade Price" value={formatCurrency(part.tradePrice, 'ZAR')} />}
              {part.wholesalePrice && (
                <DataListItem label="Wholesale" value={formatCurrency(part.wholesalePrice, 'ZAR')} />
              )}
              {part.costPrice && (
                <>
                  <Separator className="my-2" />
                  <DataListItem
                    label="Cost Price"
                    value={formatCurrency(part.costPrice, 'ZAR')}
                    valueClassName="text-muted-foreground"
                  />
                </>
              )}
              {part.isCorePart && part.coreCharge && (
                <DataListItem label="Core Charge" value={formatCurrency(part.coreCharge, 'ZAR')} />
              )}
            </DataList>
          </div>

          {/* Identifiers */}
          <div className="rounded-lg border p-4 space-y-3">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Identifiers</h3>
            <DataList>
              <DataListItem
                label="Part #"
                value={<span className="font-mono">{part.partNumber}</span>}
                icon={<Hash className="h-3.5 w-3.5" />}
              />
              {part.oemPartNumber && (
                <DataListItem label="OEM #" value={<span className="font-mono text-xs">{part.oemPartNumber}</span>} />
              )}
              {part.barcode && (
                <DataListItem
                  label="Barcode"
                  value={<span className="font-mono text-xs">{part.barcode}</span>}
                  icon={<Barcode className="h-3.5 w-3.5" />}
                />
              )}
              {part.binLocation && <DataListItem label="Bin Location" value={part.binLocation} />}
            </DataList>
          </div>

          {/* Branch */}
          {part.branch && (
            <div className="rounded-lg border p-4 space-y-3">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Branch</h3>
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="text-xs">{part.branch.name}</span>
              </div>
            </div>
          )}

          {/* Supplier */}
          {part.primarySupplier && (
            <div className="rounded-lg border p-4 space-y-3">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Supplier</h3>
              <DataList>
                <DataListItem label="Name" value={part.primarySupplier.name} />
                {part.supplierPartNumber && <DataListItem label="Supplier Part #" value={part.supplierPartNumber} />}
                {part.leadTimeDays && <DataListItem label="Lead Time" value={`${part.leadTimeDays} days`} />}
              </DataList>
            </div>
          )}

          {/* Timeline */}
          <div className="rounded-lg border p-4 space-y-3">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Timeline</h3>
            <DataList>
              <DataListItem label="Added" value={formatDate(part.createdAt)} valueClassName="text-muted-foreground" />
              <DataListItem label="Updated" value={formatDate(part.updatedAt)} valueClassName="text-muted-foreground" />
              {part.lastCostUpdate && (
                <DataListItem
                  label="Cost Updated"
                  value={formatDate(part.lastCostUpdate)}
                  valueClassName="text-muted-foreground"
                />
              )}
            </DataList>
          </div>
        </div>
      </div>

      {/* Edit Dialog */}
      {editDialogOpen && <EditPartDialog part={part} open={editDialogOpen} onOpenChange={setEditDialogOpen} />}

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Part</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this part? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">{part.partName}</p>
            <p className="font-mono text-xs">{part.partNumber}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PartLiveCommitments partId={id!} />
    </PageContainer>
  )
}
