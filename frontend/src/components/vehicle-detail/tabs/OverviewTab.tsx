import { Badge } from '@/components/ui/badge'
import { DataListItem } from '@/components/ui/data-list'
import type { Vehicle, FuelType, TransmissionType, DrivetrainType } from '@/types/vehicle'

const FUEL_LABELS: Record<FuelType, string> = {
  PETROL: 'Petrol',
  DIESEL: 'Diesel',
  HYBRID: 'Hybrid',
  ELECTRIC: 'Electric',
  PLUGIN_HYBRID: 'Plug-in Hybrid',
  OTHER: 'Other',
}

const TRANSMISSION_LABELS: Record<TransmissionType, string> = {
  MANUAL: 'Manual',
  AUTOMATIC: 'Automatic',
  CVT: 'CVT',
  DCT: 'DCT',
  OTHER: 'Other',
}

const DRIVETRAIN_LABELS: Record<DrivetrainType, string> = {
  FWD: 'Front-Wheel Drive',
  RWD: 'Rear-Wheel Drive',
  AWD: 'All-Wheel Drive',
  FOUR_WD: '4x4',
}

interface OverviewTabProps {
  vehicle: Vehicle
}

/**
 * OverviewTab
 *
 * Displays vehicle specifications, features, accessories, and notes.
 * Contains all the detailed information about the vehicle.
 */
export function OverviewTab({ vehicle }: OverviewTabProps) {
  const hasAccessories =
    (vehicle.accessories?.exterior && vehicle.accessories.exterior.length > 0) ||
    (vehicle.accessories?.interior && vehicle.accessories.interior.length > 0)

  return (
    <div className="p-6 space-y-6">
      {/* Specifications Grid */}
      <section>
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">Specifications</h3>
        <div className="rounded-lg border p-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-3">
            {/* Year, Make, Model always shown */}
            <DataListItem label="Year" value={vehicle.year} orientation="vertical" />
            <DataListItem label="Make" value={vehicle.make} orientation="vertical" />
            <DataListItem label="Model" value={vehicle.model} orientation="vertical" />
            {vehicle.variant && <DataListItem label="Variant" value={vehicle.variant} orientation="vertical" />}
            {vehicle.bodyType && <DataListItem label="Body Type" value={vehicle.bodyType} orientation="vertical" />}
            {vehicle.engineSize && (
              <DataListItem label="Engine Size" value={vehicle.engineSize} orientation="vertical" />
            )}
            {vehicle.engineCode && (
              <DataListItem label="Engine Code" value={vehicle.engineCode} orientation="vertical" />
            )}
            {vehicle.fuelType && (
              <DataListItem label="Fuel Type" value={FUEL_LABELS[vehicle.fuelType]} orientation="vertical" />
            )}
            {vehicle.transmission && (
              <DataListItem
                label="Transmission"
                value={TRANSMISSION_LABELS[vehicle.transmission]}
                orientation="vertical"
              />
            )}
            {vehicle.drivetrain && (
              <DataListItem label="Drivetrain" value={DRIVETRAIN_LABELS[vehicle.drivetrain]} orientation="vertical" />
            )}
            <DataListItem
              label="Mileage"
              value={`${vehicle.mileage.toLocaleString()} ${vehicle.mileageUnit}`}
              orientation="vertical"
            />
            {vehicle.seats && <DataListItem label="Seats" value={vehicle.seats} orientation="vertical" />}
            {vehicle.doors && <DataListItem label="Doors" value={vehicle.doors} orientation="vertical" />}
            {vehicle.exteriorColor && (
              <DataListItem label="Exterior Color" value={vehicle.exteriorColor} orientation="vertical" />
            )}
            {vehicle.interiorColor && (
              <DataListItem label="Interior Color" value={vehicle.interiorColor} orientation="vertical" />
            )}
          </div>
        </div>
      </section>

      {/* Features */}
      {vehicle.features && vehicle.features.length > 0 && (
        <section>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">Features</h3>
          <div className="rounded-lg border p-4">
            <div className="flex flex-wrap gap-1.5">
              {vehicle.features.map((feature, index) => (
                <Badge key={index} variant="secondary" className="text-xs">
                  {feature}
                </Badge>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Accessories */}
      {hasAccessories && (
        <section>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">Accessories</h3>
          <div className="rounded-lg border p-4 space-y-4">
            {vehicle.accessories?.exterior && vehicle.accessories.exterior.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground mb-2">Exterior</p>
                <div className="flex flex-wrap gap-1.5">
                  {vehicle.accessories.exterior.map((acc, index) => (
                    <Badge key={index} variant="outline" className="text-xs">
                      {acc}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            {vehicle.accessories?.interior && vehicle.accessories.interior.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground mb-2">Interior</p>
                <div className="flex flex-wrap gap-1.5">
                  {vehicle.accessories.interior.map((acc, index) => (
                    <Badge key={index} variant="outline" className="text-xs">
                      {acc}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Description */}
      {vehicle.description && (
        <section>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">Description</h3>
          <div className="rounded-lg border p-4">
            <p className="text-sm whitespace-pre-wrap">{vehicle.description}</p>
          </div>
        </section>
      )}

      {/* Internal Notes */}
      {vehicle.notes && (
        <section>
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">Internal Notes</h3>
          <div className="rounded-lg border border-dashed p-4 bg-muted/30">
            <p className="text-sm whitespace-pre-wrap text-muted-foreground">{vehicle.notes}</p>
          </div>
        </section>
      )}

      {/* Empty state if no additional info */}
      {!vehicle.features?.length && !hasAccessories && !vehicle.description && !vehicle.notes && (
        <div className="text-center py-12 text-muted-foreground">
          <p className="text-sm">No additional details available</p>
          <p className="text-xs mt-1">Add features, accessories, or a description to show more information here.</p>
        </div>
      )}
    </div>
  )
}
