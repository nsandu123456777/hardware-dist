import { Link } from 'react-router-dom'
import { Car, MapPin, Gauge } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/lib/currency'
import type { Vehicle } from '@/types/vehicle'

// =============================================================================
// COMPACT STYLING APPLIED - To revert, change these values back:
// - Image: aspect-[4/3] → aspect-[16/10] (current)
// - Placeholder icon: h-16 w-16 → h-8 w-8 (current)
// - CardContent padding: p-4 → p-3 (current)
// - Title: text-lg → text-sm (current)
// - Variant: text-sm → text-xs (current)
// - Details row: text-sm → text-xs (current)
// - Contact row: text-sm → text-xs (current)
// - Price: text-lg → text-sm (current)
// =============================================================================

const STATUS_COLORS: Record<string, string> = {
  IN_STOCK: 'bg-green-500',
  RESERVED: 'bg-yellow-500',
  SOLD: 'bg-gray-500',
  IN_TRANSIT: 'bg-blue-500',
  IN_WORKSHOP: 'bg-orange-500',
}

const STATUS_LABELS: Record<string, string> = {
  IN_STOCK: 'In Stock',
  RESERVED: 'Reserved',
  SOLD: 'Sold',
  IN_TRANSIT: 'In Transit',
  IN_WORKSHOP: 'In Workshop',
}

interface VehicleCardProps {
  vehicle: Vehicle
}

export function VehicleCard({ vehicle }: VehicleCardProps) {
  const imageUrl = vehicle.primaryImage?.thumbnailUrl || vehicle.primaryImage?.url

  return (
    <Link to={`/vehicles/${vehicle.id}`}>
      <Card className="overflow-hidden hover:shadow-lg transition-shadow">
        {/* Image - ORIGINAL: aspect-[4/3], icon h-16 w-16 */}
        <div className="aspect-[16/10] bg-muted relative">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Car className="h-8 w-8 text-muted-foreground/50" />
            </div>
          )}
          <Badge className={`absolute top-2 right-2 ${STATUS_COLORS[vehicle.status]}`}>
            {STATUS_LABELS[vehicle.status]}
          </Badge>
          {vehicle.condition && (
            <Badge variant="secondary" className="absolute top-2 left-2">
              {vehicle.condition}
            </Badge>
          )}
        </div>

        {/* ORIGINAL: p-4 */}
        <CardContent className="p-3">
          {/* Title - ORIGINAL: text-lg */}
          <h3 className="font-semibold text-sm truncate">
            {vehicle.year} {vehicle.make} {vehicle.model}
          </h3>
          {/* ORIGINAL: text-sm */}
          {vehicle.variant && <p className="text-xs text-muted-foreground truncate">{vehicle.variant}</p>}

          {/* Stock Number */}
          <p className="text-xs text-muted-foreground mt-1">Stock #: {vehicle.stockNumber}</p>

          {/* Details - ORIGINAL: mt-3 text-sm */}
          <div className="flex flex-wrap gap-2 mt-2 text-xs text-muted-foreground">
            {vehicle.mileage > 0 && (
              <span className="flex items-center gap-1">
                <Gauge className="h-3 w-3" />
                {vehicle.mileage.toLocaleString()} {vehicle.mileageUnit}
              </span>
            )}
            {vehicle.branch && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {vehicle.branch.code}
              </span>
            )}
          </div>

          {/* Price - ORIGINAL: mt-3 pt-3, text-lg */}
          <div className="mt-2 pt-2 border-t">
            {vehicle.listPrice ? (
              <span className="text-sm font-bold">{formatCurrency(vehicle.listPrice, vehicle.currency)}</span>
            ) : (
              <span className="text-xs text-muted-foreground">Price on request</span>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
