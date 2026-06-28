import { Link } from 'react-router-dom'
import { Package } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { PartStatusBadge } from './PartStatusBadge'
import { formatCurrency } from '@/lib/currency'
import { PART_CLASSIFICATION_LABELS, type Part } from '@/types/part'
import { cn } from '@/utils/cn'

interface PartCardProps {
  part: Part
}

export function PartCard({ part }: PartCardProps): React.ReactElement {
  const stockLevel = part.quantityAvailable
  const isLowStock = stockLevel > 0 && stockLevel <= part.minStockLevel
  const isOutOfStock = stockLevel <= 0

  return (
    <Link
      to={`/parts/${part.id}`}
      className="group block rounded-lg border bg-card p-4 hover:border-primary/50 hover:shadow-sm transition-all"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="h-8 w-8 bg-muted rounded flex items-center justify-center shrink-0">
            <Package className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-mono text-muted-foreground truncate">{part.partNumber}</p>
            <h3 className="text-sm font-medium truncate" title={part.partName}>{part.partName}</h3>
          </div>
        </div>
        <PartStatusBadge partId={part.id} status={part.status} className="shrink-0" />
      </div>

      {/* Brand & Model */}
      <div className="mb-3">
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{part.brand}</span>
          {part.compatibleModels.length > 0 && (
            <>
              {' · '}
              {part.compatibleModels.slice(0, 2).join(', ')}
              {part.compatibleModels.length > 2 && ` +${part.compatibleModels.length - 2}`}
            </>
          )}
        </p>
      </div>

      {/* Type & Classification */}
      <div className="flex flex-wrap gap-1 mb-3">
        <Badge variant="outline" className="text-[10px]">
          {part.partType}
        </Badge>
        <Badge variant="outline" className="text-[10px]">
          {PART_CLASSIFICATION_LABELS[part.partClassification]}
        </Badge>
      </div>

      {/* Stock & Price */}
      <div className="flex items-center justify-between">
        <div>
          <span
            className={cn(
              'text-xs font-medium',
              isOutOfStock && 'text-destructive',
              isLowStock && 'text-amber-600',
              !isLowStock && !isOutOfStock && 'text-muted-foreground'
            )}
          >
            {getStockLabel(isOutOfStock, isLowStock, stockLevel)}
          </span>
        </div>
        <span className="text-sm font-semibold">{formatCurrency(part.retailPrice, 'ZAR')}</span>
      </div>

      {/* Branch */}
      {part.branch && (
        <div className="mt-2 pt-2 border-t">
          <p className="text-[10px] text-muted-foreground truncate">{part.branch.name}</p>
        </div>
      )}
    </Link>
  )
}

function getStockLabel(isOutOfStock: boolean, isLowStock: boolean, stockLevel: number): string {
  if (isOutOfStock) return 'Out of stock'
  if (isLowStock) return `Low stock: ${stockLevel}`
  return `In stock: ${stockLevel}`
}
