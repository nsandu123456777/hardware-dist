/* eslint-disable @typescript-eslint/no-empty-object-type -- Semantic Partial<T> aliases for Update operations */
export type PartClassification =
  | 'GENUINE_OEM'
  | 'AFTERMARKET_BRANDED'
  | 'AFTERMARKET_GENERIC'
  | 'REMANUFACTURED'
  | 'USED'
export type PartStatus = 'ACTIVE' | 'DISCONTINUED' | 'PENDING_DISCONTINUATION' | 'SUPERSEDED' | 'OUT_OF_STOCK'

export interface Part {
  id: string
  tenantId: string
  branchId: string

  // Identification
  brand: string
  compatibleModels: string[]
  partName: string
  partNumber: string
  oemPartNumber: string | null
  barcode: string | null

  // Classification
  partType: string
  partClassification: PartClassification
  description: string | null

  // Fitment
  yearFrom: number | null
  yearTo: number | null
  engineType: string | null
  variants: string[]
  fitmentNotes: string | null

  // Pricing
  costPrice: number | null
  retailPrice: number
  tradePrice: number | null
  wholesalePrice: number | null
  coreCharge: number | null
  isCorePart: boolean

  // Inventory
  quantityOnHand: number
  quantityReserved: number
  quantityOnOrder: number
  quantityAvailable: number
  minStockLevel: number
  maxStockLevel: number | null
  reorderQuantity: number | null
  autoReorder: boolean
  binLocation: string | null

  // Physical
  weight: number | null
  length: number | null
  width: number | null
  height: number | null
  unitOfMeasure: string

  // Supplier
  primarySupplierId: string | null
  supplierPartNumber: string | null
  leadTimeDays: number | null
  minOrderQuantity: number | null
  lastCostUpdate: string | null

  // Supersession
  supersedesPartId: string | null
  supersededByPartId: string | null

  // Media
  images: string[]

  // Status
  status: PartStatus

  // Relations (optional includes)
  branch?: {
    id: string
    name: string
    code: string
  }
  primarySupplier?: {
    id: string
    name: string
    code: string | null
  }
  supersedesPart?: {
    id: string
    partNumber: string
    partName: string
  }

  // Audit
  createdAt: string
  updatedAt: string
}

export interface PartListParams {
  page?: number
  limit?: number
  search?: string
  branchId?: string
  brand?: string
  compatibleModel?: string
  partType?: string
  partClassification?: PartClassification
  status?: PartStatus | PartStatus[]
  supplierId?: string
  minPrice?: number
  maxPrice?: number
  stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock' | 'on_order'
  binLocation?: string
  sortBy?: 'createdAt' | 'updatedAt' | 'partName' | 'partNumber' | 'brand' | 'retailPrice' | 'quantityOnHand'
  sortOrder?: 'asc' | 'desc'
}

export interface CreatePartInput {
  branchId: string
  brand: string
  compatibleModels: string[]
  partName: string
  partNumber?: string
  oemPartNumber?: string
  barcode?: string
  partType: string
  partClassification?: PartClassification
  description?: string
  yearFrom?: number
  yearTo?: number
  engineType?: string
  variants?: string[]
  fitmentNotes?: string
  costPrice?: number
  retailPrice: number
  tradePrice?: number
  wholesalePrice?: number
  coreCharge?: number
  isCorePart?: boolean
  quantityOnHand?: number
  minStockLevel?: number
  maxStockLevel?: number
  reorderQuantity?: number
  autoReorder?: boolean
  binLocation?: string
  weight?: number
  length?: number
  width?: number
  height?: number
  unitOfMeasure?: string
  primarySupplierId?: string
  supplierPartNumber?: string
  leadTimeDays?: number
  minOrderQuantity?: number
  supersedesPartId?: string
  images?: string[]
  status?: PartStatus
}

export interface UpdatePartInput extends Partial<Omit<CreatePartInput, 'partNumber'>> {}

export interface AdjustStockInput {
  quantity: number
  reason: string
  referenceType?: string
  referenceId?: string
}

export interface PartListSummary {
  totalParts: number
  totalValue: number
  belowReorderPoint: number
  outOfStock: number
}

export const PART_TYPE_CATEGORIES = [
  'Brakes',
  'Engine',
  'Transmission',
  'Electrical',
  'Suspension',
  'Steering',
  'Cooling',
  'Exhaust',
  'Body',
  'Interior',
  'Filters',
  'Fluids',
  'Accessories',
  'Service Kits',
  'Other',
] as const

export const PART_CLASSIFICATION_LABELS: Record<PartClassification, string> = {
  GENUINE_OEM: 'Genuine OEM',
  AFTERMARKET_BRANDED: 'Aftermarket (Branded)',
  AFTERMARKET_GENERIC: 'Aftermarket (Generic)',
  REMANUFACTURED: 'Remanufactured',
  USED: 'Used',
}

export const PART_STATUS_LABELS: Record<PartStatus, string> = {
  ACTIVE: 'Active',
  DISCONTINUED: 'Discontinued',
  PENDING_DISCONTINUATION: 'Pending Discontinuation',
  SUPERSEDED: 'Superseded',
  OUT_OF_STOCK: 'Out of Stock',
}
