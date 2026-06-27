import type { VehicleStatus, FuelType, TransmissionType, DrivetrainType } from '../../../generated/prisma/client.js'

// Accessories structure for vehicles
export interface VehicleAccessories {
  exterior?: string[]
  interior?: string[]
}

export interface VehicleResponse {
  id: string
  tenantId: string
  branchId: string

  // Identification
  vin: string | null
  stockNumber: string
  registrationNo: string | null

  // Vehicle details
  make: string
  model: string
  variant: string | null
  year: number
  bodyType: string | null

  // Specs
  engineSize: string | null
  engineCode: string | null
  fuelType: FuelType | null
  transmission: TransmissionType | null
  drivetrain: DrivetrainType | null
  seats: number | null
  doors: number | null
  mileage: number
  mileageUnit: string

  // Colors
  exteriorColor: string | null
  interiorColor: string | null

  // Pricing
  costPrice: number | null
  listPrice: number | null
  salePrice: number | null
  currency: string

  // Status
  status: VehicleStatus
  condition: string | null

  // Features and accessories
  features: string[]
  accessories: VehicleAccessories
  description: string | null

  // Service history
  hasServiceHistory: boolean

  // Dates
  purchaseDate: string | null
  soldDate: string | null
  arrivalDate: string | null

  // Source
  source: string | null
  sourceId: string | null

  // Relations (optional includes)
  branch?: {
    id: string
    name: string
    code: string
  }
  sourceTradeIn?: {
    id: string
    make: string
    model: string
    year: number
    acceptedValue: number | null
  }
  primaryImage?: {
    id: string
    url: string
    thumbnailUrl: string | null
  } | null

  // Audit
  createdAt: string
  updatedAt: string
}

// Note: CreateVehicleInput, UpdateVehicleInput, and ListVehicleQuery
// are exported from vehicle.schema.ts (generated from Zod schemas)
