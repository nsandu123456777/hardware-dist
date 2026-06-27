import type { FIProductType, FIPricingType } from '../../../generated/prisma/client.js'

// ============================================================================
// FI Product Category Types
// ============================================================================

export interface FIProductCategoryResponse {
  id: string
  tenantId: string
  name: string
  code: string | null
  description: string | null
  type: FIProductType
  sortOrder: number
  icon: string | null
  color: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
  _count?: {
    products: number
  }
}

// ============================================================================
// FI Product Types
// ============================================================================

export interface FIProductResponse {
  id: string
  tenantId: string
  categoryId: string
  providerId: string | null
  name: string
  code: string | null
  description: string | null
  type: FIProductType

  // Pricing
  pricingType: FIPricingType
  retailPrice: number | null
  minPrice: number | null
  maxPrice: number | null
  costPrice: number | null
  rateTable: unknown[]

  // Tax
  taxable: boolean
  vatInclusive: boolean

  // Contract Terms
  termMonthsOptions: number[]
  coverageKmOptions: number[]
  maxVehicleAge: number | null
  maxVehicleMileage: number | null

  // Eligibility
  newVehiclesOnly: boolean
  usedVehiclesOnly: boolean
  eligibleMakes: string[]
  excludedMakes: string[]
  eligibilityRules: Record<string, unknown>

  // Commission
  commissionable: boolean
  commissionType: string | null
  commissionValue: number | null
  commissionRules: Record<string, unknown>

  // Accounting
  glRevenueAccount: string | null
  glCostAccount: string | null

  // Display
  sortOrder: number
  isActive: boolean
  isFeatured: boolean

  // Audit
  createdBy: string
  createdAt: string
  updatedAt: string

  // Relations
  category?: {
    id: string
    name: string
    type: FIProductType
  }
  provider?: {
    id: string
    name: string
    code: string | null
    chargebackWindowDays: number
  }
  createdByUser?: {
    id: string
    name: string
  }
}

export interface FIProductWithBranchPricing extends FIProductResponse {
  // Branch-specific overrides applied
  branchOverride?: {
    isActive: boolean | null
    retailPrice: number | null
    minPrice: number | null
    maxPrice: number | null
    costPrice: number | null
    commissionValue: number | null
  }
  // Effective values after applying overrides
  effectiveRetailPrice: number | null
  effectiveMinPrice: number | null
  effectiveMaxPrice: number | null
  effectiveCostPrice: number | null
  effectiveCommissionValue: number | null
  effectiveIsActive: boolean
}

export interface FIProductListResponse {
  items: FIProductResponse[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
