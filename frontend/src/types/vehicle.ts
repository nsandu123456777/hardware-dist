/* eslint-disable @typescript-eslint/no-empty-object-type -- Semantic Partial<T> aliases for Update operations */
// Match backend Prisma enum order
export type VehicleStatus = 'IN_STOCK' | 'RESERVED' | 'SOLD' | 'IN_TRANSIT' | 'IN_WORKSHOP'
export type FuelType = 'PETROL' | 'DIESEL' | 'HYBRID' | 'ELECTRIC' | 'PLUGIN_HYBRID' | 'OTHER'
export type TransmissionType = 'MANUAL' | 'AUTOMATIC' | 'CVT' | 'DCT' | 'OTHER'
export type DrivetrainType = 'FWD' | 'RWD' | 'AWD' | 'FOUR_WD'

// Accessories structure
export interface VehicleAccessories {
  exterior?: string[]
  interior?: string[]
}

export interface Vehicle {
  id: string
  tenantId: string
  branchId: string
  vin: string | null
  stockNumber: string
  registrationNo: string | null
  make: string
  model: string
  variant: string | null
  year: number
  bodyType: string | null
  engineSize: string | null
  engineCode: string | null
  fuelType: FuelType | null
  transmission: TransmissionType | null
  drivetrain: DrivetrainType | null
  seats: number | null
  doors: number | null
  mileage: number
  mileageUnit: string
  exteriorColor: string | null
  interiorColor: string | null
  costPrice: number | null
  listPrice: number | null
  salePrice: number | null
  currency: string
  status: VehicleStatus
  condition: string | null
  features: string[]
  accessories: VehicleAccessories
  description: string | null
  notes: string | null
  hasServiceHistory: boolean
  purchaseDate: string | null
  soldDate: string | null
  arrivalDate: string | null
  source: string | null
  sourceId: string | null

  // Audit fields
  createdBy: string
  updatedBy: string | null
  deletedAt: string | null

  createdAt: string
  updatedAt: string

  // Ownership tracking
  soldToContactId: string | null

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
  } | null
  primaryImage?: {
    id: string
    url: string
    thumbnailUrl: string | null
  } | null
  soldToContact?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
  } | null
}

export interface VehicleListParams {
  page?: number
  limit?: number
  search?: string
  branchId?: string
  status?: VehicleStatus | VehicleStatus[]
  make?: string
  model?: string
  year?: number
  minYear?: number
  maxYear?: number
  minPrice?: number
  maxPrice?: number
  condition?: string
  fuelType?: FuelType
  transmission?: TransmissionType
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface CreateVehicleInput {
  branchId: string
  vin?: string
  make: string
  model: string
  variant?: string
  year: number
  bodyType?: string
  engineSize?: string
  engineCode?: string
  fuelType?: FuelType
  transmission?: TransmissionType
  drivetrain?: DrivetrainType
  seats?: number
  doors?: number
  mileage?: number
  exteriorColor?: string
  interiorColor?: string
  costPrice?: number
  listPrice?: number
  salePrice?: number
  status?: VehicleStatus
  condition?: string
  features?: string[]
  accessories?: VehicleAccessories
  description?: string
  notes?: string
  hasServiceHistory?: boolean
  source?: string
  sourceId?: string
}

export interface UpdateVehicleInput extends Partial<CreateVehicleInput> {}

export type VehicleMediaType = 'PHOTO' | 'VIDEO' | 'TOUR_360' | 'DOCUMENT'

export interface VehicleMediaItem {
  id: string
  vehicleId: string
  type: VehicleMediaType
  url: string
  thumbnailUrl: string | null
  title: string | null
  description: string | null
  altText: string | null
  sortOrder: number
  isPrimary: boolean
  fileSize: number | null
  mimeType: string | null
  width: number | null
  height: number | null
  duration: number | null // For videos
  uploadedBy: string
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

// API response types
export interface UploadMediaResponse {
  media: VehicleMediaItem
}

export interface VehicleMediaListResponse {
  media: VehicleMediaItem[]
}
