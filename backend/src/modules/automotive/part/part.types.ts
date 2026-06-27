import type { PartClassification, PartStatus } from '../../../generated/prisma/client.js'

export interface PartResponse {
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
  quantityAvailable: number // Computed: onHand - reserved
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

export interface PartListSummary {
  totalParts: number
  totalValue: number
  belowReorderPoint: number
  outOfStock: number
}
