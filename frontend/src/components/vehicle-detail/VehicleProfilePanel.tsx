import { Link } from 'react-router-dom'
import {
  Calendar,
  Car,
  Clock,
  Hash,
  MapPin,
  Package,
  Tag,
  FileText,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ImageOff,
  ChevronRight,
} from 'lucide-react'
import { differenceInDays, parseISO } from 'date-fns'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { CollapsibleProfileSection, ProfileField } from '@/components/contact-detail/CollapsibleProfileSection'
import { VehicleStatusBadge } from '@/components/vehicles/VehicleStatusBadge'
import { formatCurrency } from '@/lib/currency'
import { formatDate } from '@/utils/format'
import type { Vehicle } from '@/types/vehicle'

interface VehicleProfilePanelProps {
  vehicle: Vehicle
  heroImageUrl: string | null
  onEdit: () => void
  onViewGallery: () => void
  className?: string
}

/**
 * VehicleProfilePanel
 *
 * Left-side panel displaying vehicle profile information with collapsible sections.
 * Follows the ContactProfilePanel pattern for consistency.
 */
export function VehicleProfilePanel({
  vehicle,
  heroImageUrl,
  onEdit,
  onViewGallery,
  className,
}: VehicleProfilePanelProps) {
  // Calculate days in stock
  const daysInStock = vehicle.arrivalDate
    ? differenceInDays(new Date(), parseISO(vehicle.arrivalDate))
    : vehicle.createdAt
      ? differenceInDays(new Date(), parseISO(vehicle.createdAt))
      : null

  // Calculate margin if cost and list prices are available
  const margin = vehicle.listPrice && vehicle.costPrice ? vehicle.listPrice - vehicle.costPrice : null
  const marginPercent = margin && vehicle.costPrice ? ((margin / vehicle.costPrice) * 100).toFixed(1) : null

  return (
    <div className={cn('flex flex-col', className)}>
      {/* Header: Hero Image Thumbnail + Title */}
      <div className="flex flex-col items-center text-center pb-4 border-b">
        {/* Hero Image Thumbnail */}
        <button
          onClick={onViewGallery}
          className="relative w-full aspect-video rounded-lg overflow-hidden bg-muted mb-3 group cursor-pointer"
        >
          {heroImageUrl ? (
            <img
              src={heroImageUrl}
              alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
              className="w-full h-full object-cover transition-transform group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground">
              <ImageOff className="h-8 w-8 mb-1" />
              <span className="text-xs">No image</span>
            </div>
          )}
          {/* Hover overlay */}
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <span className="text-white text-xs font-medium flex items-center gap-1">
              View Gallery
              <ChevronRight className="h-3 w-3" />
            </span>
          </div>
          {/* Condition badge */}
          {vehicle.condition && (
            <Badge variant="secondary" className="absolute top-2 left-2 text-[10px]">
              {vehicle.condition}
            </Badge>
          )}
        </button>

        {/* Vehicle Title */}
        <h2 className="text-base font-semibold">
          {vehicle.year} {vehicle.make} {vehicle.model}
        </h2>
        {vehicle.variant && <p className="text-xs text-muted-foreground mt-0.5">{vehicle.variant}</p>}

        {/* Status Badge */}
        <div className="mt-3">
          <VehicleStatusBadge vehicleId={vehicle.id} status={vehicle.status} editable />
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto py-2">
        {/* Quick Stats */}
        <CollapsibleProfileSection title="Quick Stats" onEdit={onEdit} defaultOpen={true}>
          <div className="space-y-2 pl-6">
            {daysInStock !== null && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Days in Stock</span>
                <span
                  className={cn(
                    'text-xs font-medium',
                    daysInStock > 90 && 'text-destructive',
                    daysInStock > 60 && daysInStock <= 90 && 'text-orange-500'
                  )}
                >
                  {daysInStock}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Mileage</span>
              <span className="text-xs font-medium">
                {vehicle.mileage.toLocaleString()} {vehicle.mileageUnit}
              </span>
            </div>
            {vehicle.hasServiceHistory && (
              <div className="flex items-center gap-1.5 text-xs text-green-600">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Service History Available</span>
              </div>
            )}
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Pricing */}
        <CollapsibleProfileSection title="Pricing" icon={Tag} defaultOpen={true}>
          <div className="space-y-2 pl-6">
            {vehicle.listPrice && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">List Price</span>
                <span className="text-sm font-semibold text-primary">
                  {formatCurrency(vehicle.listPrice, vehicle.currency)}
                </span>
              </div>
            )}
            {vehicle.salePrice && vehicle.salePrice !== vehicle.listPrice && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Sale Price</span>
                <span className="text-xs font-medium">{formatCurrency(vehicle.salePrice, vehicle.currency)}</span>
              </div>
            )}
            {vehicle.costPrice && (
              <>
                <Separator className="my-2" />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Cost Price</span>
                  <span className="text-xs text-muted-foreground">
                    {formatCurrency(vehicle.costPrice, vehicle.currency)}
                  </span>
                </div>
                {margin !== null && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Margin</span>
                    <span className={cn('text-xs font-medium', margin > 0 ? 'text-green-600' : 'text-destructive')}>
                      {formatCurrency(margin, vehicle.currency)}
                      {marginPercent && ` (${marginPercent}%)`}
                    </span>
                  </div>
                )}
              </>
            )}
            {!vehicle.listPrice && !vehicle.salePrice && !vehicle.costPrice && (
              <p className="text-xs text-muted-foreground">No pricing set</p>
            )}
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Identifiers */}
        <CollapsibleProfileSection title="Identifiers" icon={Hash} defaultOpen={true}>
          <div className="space-y-3 pl-6">
            <ProfileField
              label="Stock #"
              value={<span className="font-mono">{vehicle.stockNumber}</span>}
              icon={Hash}
            />
            {vehicle.vin && (
              <ProfileField
                label="VIN"
                value={<span className="font-mono text-[10px] break-all">{vehicle.vin}</span>}
                icon={Car}
              />
            )}
            {vehicle.registrationNo && (
              <ProfileField label="Registration" value={vehicle.registrationNo} icon={FileText} />
            )}
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Timeline */}
        <CollapsibleProfileSection title="Timeline" icon={Calendar} defaultOpen={false}>
          <div className="space-y-3 pl-6">
            {vehicle.purchaseDate && (
              <ProfileField label="Purchased" value={formatDate(vehicle.purchaseDate)} icon={Calendar} />
            )}
            {vehicle.arrivalDate && (
              <ProfileField label="Arrived" value={formatDate(vehicle.arrivalDate)} icon={Clock} />
            )}
            {vehicle.soldDate && <ProfileField label="Sold" value={formatDate(vehicle.soldDate)} icon={CheckCircle2} />}
            <Separator className="my-2" />
            <ProfileField label="Added to System" value={formatDate(vehicle.createdAt)} icon={Calendar} />
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Branch */}
        {vehicle.branch && (
          <>
            <CollapsibleProfileSection title="Branch" icon={MapPin} defaultOpen={false}>
              <div className="pl-6">
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <span className="text-sm">{vehicle.branch.name}</span>
                </div>
                {vehicle.branch.code && (
                  <p className="text-xs text-muted-foreground mt-1 ml-5">Code: {vehicle.branch.code}</p>
                )}
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Source */}
        {(vehicle.source || vehicle.sourceTradeIn) && (
          <>
            <CollapsibleProfileSection title="Source" icon={Package} defaultOpen={false}>
              <div className="space-y-3 pl-6">
                {vehicle.source && <ProfileField label="Type" value={vehicle.source} icon={Package} />}
                {vehicle.sourceTradeIn && (
                  <div className="flex items-start gap-3">
                    <Car className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted-foreground">Trade-In</p>
                      <Link
                        to={`/trade-ins/${vehicle.sourceTradeIn.id}`}
                        className="text-sm text-primary hover:underline inline-flex items-center gap-1"
                      >
                        {vehicle.sourceTradeIn.year} {vehicle.sourceTradeIn.make} {vehicle.sourceTradeIn.model}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                      {vehicle.sourceTradeIn.acceptedValue && (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Accepted: {formatCurrency(vehicle.sourceTradeIn.acceptedValue, vehicle.currency)}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Service History */}
        <CollapsibleProfileSection title="Service History" icon={FileText} defaultOpen={false}>
          <div className="pl-6">
            <div className="flex items-center gap-2">
              {vehicle.hasServiceHistory ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <span className="text-sm">Available</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Not available</span>
                </>
              )}
            </div>
          </div>
        </CollapsibleProfileSection>
      </div>
    </div>
  )
}
