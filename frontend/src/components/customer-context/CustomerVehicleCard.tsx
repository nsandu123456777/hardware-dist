/**
 * CustomerVehicleCard
 *
 * Displays a customer's current vehicle information.
 * Used on Contact Detail and Claims Detail pages.
 */

import { Link } from 'react-router-dom'
import { Car, ArrowUpRight, Calendar, Gauge } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

export interface CustomerVehicle {
  id: string
  make: string
  model: string
  variant: string | null
  year: number
  registrationNo: string | null
  mileage: number
  mileageUnit: string
  exteriorColor: string | null
  purchaseDate: string | null
  primaryImage: {
    url: string
    thumbnailUrl: string | null
  } | null
}

interface CustomerVehicleCardProps {
  vehicle: CustomerVehicle | null
  showHeader?: boolean
  showLink?: boolean
  compact?: boolean
}

export function CustomerVehicleCard({
  vehicle,
  showHeader = true,
  showLink = true,
  compact = false,
}: CustomerVehicleCardProps): React.ReactNode {
  if (!vehicle) {
    return (
      <Card>
        <CardContent className={compact ? 'p-4' : 'p-6'}>
          <div className="text-center text-muted-foreground">
            <Car className="mx-auto h-8 w-8 opacity-50 mb-2" />
            <p className="text-sm">No current vehicle on record</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div>
      {showHeader && (
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold flex items-center gap-2">
            <Car className="h-5 w-5 text-primary" />
            Current Vehicle
          </h3>
          {showLink && (
            <Link
              to={`/vehicles/${vehicle.id}`}
              className="text-xs text-primary hover:underline flex items-center gap-1"
            >
              View details
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      )}

      <Card>
        <CardContent className={compact ? 'p-3' : 'p-4'}>
          <div className="flex gap-4">
            {/* Vehicle Image */}
            <div className={`${compact ? 'w-24 h-18' : 'w-32 h-24'} rounded-lg overflow-hidden bg-muted flex-shrink-0`}>
              {vehicle.primaryImage ? (
                <img
                  src={vehicle.primaryImage.thumbnailUrl || vehicle.primaryImage.url}
                  alt={`${vehicle.make} ${vehicle.model}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Car className="h-8 w-8 text-muted-foreground/50" />
                </div>
              )}
            </div>

            {/* Vehicle Info */}
            <div className="flex-1 min-w-0">
              <h4 className={`font-semibold ${compact ? 'text-sm' : ''}`}>
                {vehicle.year} {vehicle.make} {vehicle.model}
              </h4>
              {vehicle.variant && (
                <p className={`text-muted-foreground ${compact ? 'text-xs' : 'text-sm'}`}>{vehicle.variant}</p>
              )}

              <div className={`flex flex-wrap gap-x-4 gap-y-1 mt-2 ${compact ? 'text-xs' : 'text-sm'}`}>
                {vehicle.registrationNo && (
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Badge variant="outline" className="font-mono text-xs">
                      {vehicle.registrationNo}
                    </Badge>
                  </span>
                )}
                {vehicle.mileage !== null && vehicle.mileage !== undefined && (
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Gauge className="h-3.5 w-3.5" />
                    {vehicle.mileage.toLocaleString()} {vehicle.mileageUnit}
                  </span>
                )}
                {vehicle.purchaseDate && (
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" />
                    Purchased {format(parseISO(vehicle.purchaseDate), 'MMM d, yyyy')}
                  </span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
