import { VehicleTestDrives } from '@/components/test-drive/VehicleTestDrives'
import type { Vehicle } from '@/types/vehicle'

interface TestDrivesTabProps {
  vehicle: Vehicle
}

/**
 * TestDrivesTab
 *
 * Displays test drives for this vehicle.
 * Wraps the existing VehicleTestDrives component which includes:
 * - Upcoming test drives
 * - Test drive history
 * - Book test drive button
 * - Complete/No-show/Cancel actions
 */
export function TestDrivesTab({ vehicle }: TestDrivesTabProps) {
  // Build the vehicle prop expected by VehicleTestDrives
  const vehicleForTestDrives = {
    id: vehicle.id,
    stockNumber: vehicle.stockNumber,
    make: vehicle.make,
    model: vehicle.model,
    year: vehicle.year,
    variant: vehicle.variant,
    branch: vehicle.branch,
  }

  return (
    <div className="p-6">
      <VehicleTestDrives vehicle={vehicleForTestDrives} className="border-0 p-0" />
    </div>
  )
}
