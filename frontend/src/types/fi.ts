/* eslint-disable @typescript-eslint/no-empty-object-type -- Semantic Partial<T> aliases for Update operations */
/**
 * F&I (Finance & Insurance) Types
 *
 * Types for F&I products, providers, categories, and deal attachments.
 * Mirrors backend types from backend/src/modules/automotive/fi/
 */

// ============================================================================
// Enums (matching Prisma schema)
// ============================================================================

export type FIProductType =
  | 'SERVICE_CONTRACT'
  | 'GAP'
  | 'TYRE_WHEEL'
  | 'PAINT_FABRIC'
  | 'SCRATCH_DENT'
  | 'TRACKER'
  | 'CREDIT_LIFE'
  | 'MECHANICAL_BREAKDOWN'
  | 'PREPAID_MAINTENANCE'
  | 'THEFT_PROTECTION'
  | 'OTHER'

export type FIPricingType = 'FIXED' | 'RANGE' | 'RATE_TABLE' | 'MANUAL'

export type FIProductStatus =
  | 'QUOTED'
  | 'SOLD'
  | 'FUNDED'
  | 'ACTIVE'
  | 'CANCELLED'
  | 'CHARGEBACK'
  | 'EXPIRED'
  | 'CLAIMED'

export type FICommissionStatus = 'PENDING' | 'EARNED' | 'PAID' | 'CLAWED_BACK'

// ============================================================================
// Config - Labels and Colors
// ============================================================================

export const FI_PRODUCT_TYPE_CONFIG: Record<
  FIProductType,
  { label: string; color: string; bgColor: string; description: string }
> = {
  SERVICE_CONTRACT: {
    label: 'Service Contract',
    color: 'text-blue-700 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
    description: 'Extended warranty/service contract coverage',
  },
  GAP: {
    label: 'GAP Insurance',
    color: 'text-green-700 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
    description: 'Guaranteed Asset Protection',
  },
  TYRE_WHEEL: {
    label: 'Tyre & Wheel',
    color: 'text-slate-700 dark:text-slate-400',
    bgColor: 'bg-slate-100 dark:bg-slate-900/30',
    description: 'Tyre and wheel protection',
  },
  PAINT_FABRIC: {
    label: 'Paint & Fabric',
    color: 'text-purple-700 dark:text-purple-400',
    bgColor: 'bg-purple-100 dark:bg-purple-900/30',
    description: 'Paint protection and fabric treatment',
  },
  SCRATCH_DENT: {
    label: 'Scratch & Dent',
    color: 'text-amber-700 dark:text-amber-400',
    bgColor: 'bg-amber-100 dark:bg-amber-900/30',
    description: 'Minor scratch and dent repair coverage',
  },
  TRACKER: {
    label: 'Tracker',
    color: 'text-cyan-700 dark:text-cyan-400',
    bgColor: 'bg-cyan-100 dark:bg-cyan-900/30',
    description: 'Vehicle tracking system',
  },
  CREDIT_LIFE: {
    label: 'Credit Life',
    color: 'text-pink-700 dark:text-pink-400',
    bgColor: 'bg-pink-100 dark:bg-pink-900/30',
    description: 'Credit life insurance coverage',
  },
  MECHANICAL_BREAKDOWN: {
    label: 'Mechanical Breakdown',
    color: 'text-indigo-700 dark:text-indigo-400',
    bgColor: 'bg-indigo-100 dark:bg-indigo-900/30',
    description: 'Mechanical breakdown insurance',
  },
  PREPAID_MAINTENANCE: {
    label: 'Prepaid Maintenance',
    color: 'text-orange-700 dark:text-orange-400',
    bgColor: 'bg-orange-100 dark:bg-orange-900/30',
    description: 'Prepaid service/maintenance plans',
  },
  THEFT_PROTECTION: {
    label: 'Theft Protection',
    color: 'text-red-700 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    description: 'Vehicle theft protection',
  },
  OTHER: {
    label: 'Other',
    color: 'text-gray-700 dark:text-gray-400',
    bgColor: 'bg-gray-100 dark:bg-gray-900/30',
    description: 'Other F&I products',
  },
}

export const FI_PRICING_TYPE_CONFIG: Record<FIPricingType, { label: string; description: string }> = {
  FIXED: { label: 'Fixed Price', description: 'Single fixed retail price' },
  MANUAL: { label: 'Manual', description: 'Price entered manually at point of sale' },
  RANGE: { label: 'Price Range', description: 'Price within min/max range' },
  RATE_TABLE: { label: 'Rate Table', description: 'Price based on term/coverage table' },
}

export const FI_PRODUCT_STATUS_CONFIG: Record<FIProductStatus, { label: string; color: string; bgColor: string }> = {
  QUOTED: {
    label: 'Quoted',
    color: 'text-gray-700 dark:text-gray-400',
    bgColor: 'bg-gray-100 dark:bg-gray-900/30',
  },
  SOLD: {
    label: 'Sold',
    color: 'text-blue-700 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
  },
  FUNDED: {
    label: 'Funded',
    color: 'text-purple-700 dark:text-purple-400',
    bgColor: 'bg-purple-100 dark:bg-purple-900/30',
  },
  ACTIVE: {
    label: 'Active',
    color: 'text-green-700 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
  },
  CANCELLED: {
    label: 'Cancelled',
    color: 'text-red-700 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
  },
  CHARGEBACK: {
    label: 'Charged Back',
    color: 'text-orange-700 dark:text-orange-400',
    bgColor: 'bg-orange-100 dark:bg-orange-900/30',
  },
  EXPIRED: {
    label: 'Expired',
    color: 'text-slate-700 dark:text-slate-400',
    bgColor: 'bg-slate-100 dark:bg-slate-900/30',
  },
  CLAIMED: {
    label: 'Claimed',
    color: 'text-amber-700 dark:text-amber-400',
    bgColor: 'bg-amber-100 dark:bg-amber-900/30',
  },
}

// ============================================================================
// FI Provider Types
// ============================================================================

export interface FIProvider {
  id: string
  tenantId: string
  name: string
  code: string | null
  contactName: string | null
  contactEmail: string | null
  contactPhone: string | null
  website: string | null
  notes: string | null
  chargebackWindowDays: number
  isActive: boolean
  createdAt: string
  updatedAt: string
  _count?: {
    products: number
  }
}

export interface CreateFIProviderData {
  name: string
  code?: string | null
  contactName?: string | null
  contactEmail?: string | null
  contactPhone?: string | null
  website?: string | null
  notes?: string | null
  chargebackWindowDays?: number
  isActive?: boolean
}

export interface UpdateFIProviderData extends Partial<CreateFIProviderData> {}

export interface FIProviderListParams {
  page?: number
  limit?: number
  search?: string
  isActive?: boolean
  sortBy?: 'name' | 'code' | 'createdAt'
  sortOrder?: 'asc' | 'desc'
}

// ============================================================================
// FI Product Category Types
// ============================================================================

export interface FIProductCategory {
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

export interface CreateFIProductCategoryData {
  name: string
  code?: string | null
  description?: string | null
  type: FIProductType
  sortOrder?: number
  icon?: string | null
  color?: string | null
  isActive?: boolean
}

export interface UpdateFIProductCategoryData extends Partial<CreateFIProductCategoryData> {}

export interface FIProductCategoryListParams {
  page?: number
  limit?: number
  search?: string
  type?: FIProductType
  isActive?: boolean
  sortBy?: 'name' | 'sortOrder' | 'createdAt'
  sortOrder?: 'asc' | 'desc'
}

// ============================================================================
// FI Product Types
// ============================================================================

export interface FIProduct {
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

  // Relations (included when fetching)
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

export interface FIProductWithBranchPricing extends FIProduct {
  branchOverride?: {
    isActive: boolean | null
    retailPrice: number | null
    minPrice: number | null
    maxPrice: number | null
    costPrice: number | null
    commissionValue: number | null
  }
  effectiveRetailPrice: number | null
  effectiveMinPrice: number | null
  effectiveMaxPrice: number | null
  effectiveCostPrice: number | null
  effectiveCommissionValue: number | null
  effectiveIsActive: boolean
}

export interface CreateFIProductData {
  categoryId: string
  providerId?: string | null
  name: string
  code?: string | null
  description?: string | null
  type: FIProductType
  pricingType?: FIPricingType
  retailPrice?: number | null
  minPrice?: number | null
  maxPrice?: number | null
  costPrice?: number | null
  rateTable?: unknown[]
  taxable?: boolean
  vatInclusive?: boolean
  termMonthsOptions?: number[]
  coverageKmOptions?: number[]
  maxVehicleAge?: number | null
  maxVehicleMileage?: number | null
  newVehiclesOnly?: boolean
  usedVehiclesOnly?: boolean
  eligibleMakes?: string[]
  excludedMakes?: string[]
  eligibilityRules?: Record<string, unknown>
  commissionable?: boolean
  commissionType?: string | null
  commissionValue?: number | null
  commissionRules?: Record<string, unknown>
  glRevenueAccount?: string | null
  glCostAccount?: string | null
  sortOrder?: number
  isActive?: boolean
  isFeatured?: boolean
}

export interface UpdateFIProductData extends Partial<CreateFIProductData> {}

export interface FIProductListParams {
  page?: number
  limit?: number
  search?: string
  categoryId?: string
  providerId?: string
  type?: FIProductType
  pricingType?: FIPricingType
  isActive?: boolean
  isFeatured?: boolean
  commissionable?: boolean
  branchId?: string // For branch-specific pricing
  sortBy?: 'name' | 'code' | 'retailPrice' | 'sortOrder' | 'createdAt' | 'updatedAt'
  sortOrder?: 'asc' | 'desc'
}

// ============================================================================
// Branch Override Types
// ============================================================================

export interface FIProductBranchOverride {
  id: string
  fiProductId: string
  branchId: string
  isActive: boolean | null
  retailPrice: number | null
  minPrice: number | null
  maxPrice: number | null
  costPrice: number | null
  commissionValue: number | null
  createdAt: string
  updatedAt: string
  branch?: {
    id: string
    name: string
    code: string
  }
}

export interface CreateBranchOverrideData {
  branchId: string
  isActive?: boolean | null
  retailPrice?: number | null
  minPrice?: number | null
  maxPrice?: number | null
  costPrice?: number | null
  commissionValue?: number | null
}

export interface UpdateBranchOverrideData extends Omit<Partial<CreateBranchOverrideData>, 'branchId'> {}

// ============================================================================
// Deal F&I Product Types
// ============================================================================

export interface DealFIProduct {
  id: string
  tenantId: string
  dealId: string
  fiProductId: string
  branchId: string

  // Snapshot
  productName: string
  productCode: string | null
  productType: FIProductType
  categoryName: string | null
  providerName: string | null

  // Pricing
  sellPrice: number
  costPrice: number
  grossProfit: number
  vatAmount: number

  // Contract Details
  termMonths: number | null
  coverageKm: number | null
  contractNumber: string | null
  policyNumber: string | null
  contractStartDate: string | null
  contractEndDate: string | null

  // Status
  status: FIProductStatus
  quotedAt: string
  soldAt: string | null
  fundedAt: string | null
  activatedAt: string | null

  // Cancellation
  cancelledAt: string | null
  cancelReason: string | null
  cancelledBy: string | null
  refundAmount: number | null
  refundDate: string | null

  // Chargeback
  chargebackAt: string | null
  chargebackAmount: number | null
  chargebackReason: string | null

  // Claims
  claimCount: number
  totalClaimAmount: number
  lastClaimDate: string | null

  // Attribution
  soldByUserId: string

  // Commission
  commissionAmount: number
  commissionStatus: FICommissionStatus
  commissionPaidAt: string | null
  commissionClawedAt: string | null
  commissionClawedAmount: number | null

  // Notes
  notes: string | null

  // Audit
  createdBy: string
  createdAt: string
  updatedAt: string

  // Relations
  deal?: {
    id: string
    dealNumber: string
    contactName: string
  }
  branch?: {
    id: string
    name: string
    code: string
  }
  soldByUser?: {
    id: string
    name: string
  }
  cancelledByUser?: {
    id: string
    name: string
  }
}

export interface DealFISummary {
  totalProducts: number
  totalSellPrice: number
  totalCostPrice: number
  totalGrossProfit: number
  totalCommission: number
  productsByType: Record<FIProductType, number>
  productsByStatus: Record<FIProductStatus, number>
}

export interface FIMenuResponse {
  dealId: string
  products: DealFIProduct[]
  summary: DealFISummary
}

export interface CreateDealFIProductData {
  dealId: string
  fiProductId: string
  branchId: string
  sellPrice: number
  costPrice?: number
  termMonths?: number | null
  coverageKm?: number | null
  notes?: string | null
}

export interface DealFIProductListParams {
  page?: number
  limit?: number
  dealId?: string
  branchId?: string
  status?: FIProductStatus
  productType?: FIProductType
  soldByUserId?: string
  sortBy?: 'createdAt' | 'sellPrice' | 'status'
  sortOrder?: 'asc' | 'desc'
}

// ============================================================================
// F&I Dashboard/Reporting Types (matches backend fi-reporting.types.ts)
// ============================================================================

export interface FIPerformanceMetrics {
  // Core Metrics
  pvr: number // Profit Per Vehicle Retailed
  ppd: number // Products Per Deal
  penetrationRate: number // % of deals with F&I products

  // Volume
  totalDeals: number
  dealsWithFI: number
  totalProducts: number

  // Revenue
  totalSellPrice: number
  totalCostPrice: number
  totalGrossProfit: number
  averageProductValue: number

  // Commission
  totalCommission: number
  pendingCommission: number
  payableCommission: number
  paidCommission: number
  clawedBackCommission: number
}

export interface FIProductTypeMetrics {
  type: FIProductType
  count: number
  totalSellPrice: number
  totalGrossProfit: number
  penetrationRate: number
}

export interface FICategoryMetrics {
  categoryId: string
  categoryName: string
  count: number
  totalSellPrice: number
  totalGrossProfit: number
  penetrationRate: number
}

export interface FIProviderMetrics {
  providerId: string
  providerName: string
  productCount: number
  totalSellPrice: number
  totalGrossProfit: number
  claimCount: number
  totalClaimAmount: number
}

export interface FIUserPerformance {
  userId: string
  userName: string
  dealCount: number
  productCount: number
  pvr: number
  ppd: number
  totalGrossProfit: number
  totalCommission: number
}

export interface FIBranchPerformance {
  branchId: string
  branchName: string
  branchCode: string
  dealCount: number
  productCount: number
  pvr: number
  ppd: number
  penetrationRate: number
  totalGrossProfit: number
  totalCommission: number
}

export interface FIStatusBreakdown {
  status: FIProductStatus
  count: number
  totalSellPrice: number
  totalGrossProfit: number
}

export interface FICommissionBreakdown {
  status: FICommissionStatus
  count: number
  totalAmount: number
}

export interface FIDashboardData {
  period: {
    from: string
    to: string
  }
  metrics: FIPerformanceMetrics
  byProductType: FIProductTypeMetrics[]
  byCategory: FICategoryMetrics[]
  byProvider: FIProviderMetrics[]
  byBranch: FIBranchPerformance[]
  topPerformers: FIUserPerformance[]
  statusBreakdown: FIStatusBreakdown[]
  commissionBreakdown: FICommissionBreakdown[]
  trends: {
    daily: Array<{
      date: string
      productCount: number
      grossProfit: number
      pvr: number
    }>
  }
}

export interface FIReportQuery {
  fromDate?: string
  toDate?: string
  branchId?: string
  userId?: string
  productType?: FIProductType
  categoryId?: string
  providerId?: string
}

// Legacy dashboard interface (deprecated - use FIDashboardData)
export interface FIDashboardMetrics {
  pvr: {
    current: number
    previous: number
    change: number
  }
  ppd: {
    current: number
    previous: number
    change: number
  }
  penetrationRates: Record<FIProductType, number>
  revenue: {
    totalGross: number
    totalCost: number
    totalProfit: number
    totalCommission: number
  }
  topProducts: Array<{
    id: string
    name: string
    type: FIProductType
    unitsSold: number
    revenue: number
    profit: number
  }>
  byBranch?: Array<{
    branchId: string
    branchName: string
    pvr: number
    ppd: number
    totalRevenue: number
    totalProfit: number
  }>
}

export interface FIDashboardParams {
  branchId?: string
  startDate?: string
  endDate?: string
  period?: 'today' | 'week' | 'month' | 'quarter' | 'year'
}

// ============================================================================
// F&I Claims V2 Types (Standalone/Flexible Claims)
// ============================================================================

export type FIClaimV2Status = 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'DENIED' | 'PAID' | 'CLOSED'

export type FIClaimType = 'ACCIDENT' | 'THEFT' | 'PROPERTY_DAMAGE' | 'FIRE' | 'WARRANTY' | 'MECHANICAL' | 'OTHER'

export type FIClaimDocumentCategory =
  | 'DRIVER_LICENSE'
  | 'THIRD_PARTY_LICENSE'
  | 'LICENSE_DISK'
  | 'LICENSE_DISK_THIRD_PARTY'
  | 'CLAIM_FORM'
  | 'POLICE_REPORT'
  | 'ACCIDENT_PHOTOS'
  | 'DAMAGE_PHOTOS'
  | 'VEHICLE_DOCUMENTS'
  | 'PURCHASE_INVOICE'
  | 'STOCK_LIST'
  | 'OTHER'

export const FI_CLAIM_V2_STATUS_CONFIG: Record<FIClaimV2Status, { label: string; color: string; bgColor: string }> = {
  DRAFT: {
    label: 'Draft',
    color: 'text-gray-700 dark:text-gray-400',
    bgColor: 'bg-gray-100 dark:bg-gray-900/30',
  },
  SUBMITTED: {
    label: 'Submitted',
    color: 'text-blue-700 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    color: 'text-yellow-700 dark:text-yellow-400',
    bgColor: 'bg-yellow-100 dark:bg-yellow-900/30',
  },
  APPROVED: {
    label: 'Approved',
    color: 'text-green-700 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
  },
  DENIED: {
    label: 'Denied',
    color: 'text-red-700 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
  },
  PAID: {
    label: 'Paid',
    color: 'text-emerald-700 dark:text-emerald-400',
    bgColor: 'bg-emerald-100 dark:bg-emerald-900/30',
  },
  CLOSED: {
    label: 'Closed',
    color: 'text-slate-700 dark:text-slate-400',
    bgColor: 'bg-slate-100 dark:bg-slate-900/30',
  },
}

export const FI_CLAIM_TYPE_CONFIG: Record<
  FIClaimType,
  { label: string; color: string; bgColor: string; icon: string }
> = {
  ACCIDENT: {
    label: 'Accident',
    color: 'text-orange-700 dark:text-orange-400',
    bgColor: 'bg-orange-100 dark:bg-orange-900/30',
    icon: 'car-crash',
  },
  THEFT: {
    label: 'Theft',
    color: 'text-red-700 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    icon: 'shield-alert',
  },
  PROPERTY_DAMAGE: {
    label: 'Property Damage',
    color: 'text-amber-700 dark:text-amber-400',
    bgColor: 'bg-amber-100 dark:bg-amber-900/30',
    icon: 'home-damage',
  },
  FIRE: {
    label: 'Fire',
    color: 'text-rose-700 dark:text-rose-400',
    bgColor: 'bg-rose-100 dark:bg-rose-900/30',
    icon: 'flame',
  },
  WARRANTY: {
    label: 'Warranty',
    color: 'text-blue-700 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
    icon: 'shield-check',
  },
  MECHANICAL: {
    label: 'Mechanical',
    color: 'text-indigo-700 dark:text-indigo-400',
    bgColor: 'bg-indigo-100 dark:bg-indigo-900/30',
    icon: 'cog',
  },
  OTHER: {
    label: 'Other',
    color: 'text-gray-700 dark:text-gray-400',
    bgColor: 'bg-gray-100 dark:bg-gray-900/30',
    icon: 'file-question',
  },
}

export const FI_CLAIM_DOCUMENT_CATEGORY_CONFIG: Record<
  FIClaimDocumentCategory,
  { label: string; description: string }
> = {
  DRIVER_LICENSE: {
    label: "Driver's License",
    description: "Copy of driver's license",
  },
  THIRD_PARTY_LICENSE: {
    label: 'Third Party License',
    description: "Other party's driver license",
  },
  LICENSE_DISK: {
    label: 'License Disk',
    description: 'License disk of the vehicle',
  },
  LICENSE_DISK_THIRD_PARTY: {
    label: 'Third Party License Disk',
    description: "License disk of third party's vehicle",
  },
  CLAIM_FORM: {
    label: 'Claim Form',
    description: 'Signed claim form documentation',
  },
  POLICE_REPORT: {
    label: 'SAPS Report',
    description: 'SAPS accident report or case number',
  },
  ACCIDENT_PHOTOS: {
    label: 'Accident Photos',
    description: 'Photos of the accident damage',
  },
  DAMAGE_PHOTOS: {
    label: 'Damage Photos',
    description: 'Photos of the damage',
  },
  VEHICLE_DOCUMENTS: {
    label: 'Natis Papers',
    description: 'Vehicle registration documents (for new vehicles)',
  },
  PURCHASE_INVOICE: {
    label: 'Purchase Invoice',
    description: 'Vehicle purchase invoice (for new vehicles)',
  },
  STOCK_LIST: {
    label: 'Stock List',
    description: 'Stock list image (for theft/robbery)',
  },
  OTHER: {
    label: 'Other Documents',
    description: 'Other supporting documents',
  },
}

// Document requirements per claim type
export interface DocumentRequirement {
  category: FIClaimDocumentCategory
  required: boolean
  label: string
  description: string
  condition?: 'new_vehicle' | 'third_party_involved' // Optional condition for when this applies
}

export const CLAIM_TYPE_DOCUMENT_REQUIREMENTS: Record<FIClaimType, DocumentRequirement[]> = {
  ACCIDENT: [
    {
      category: 'DRIVER_LICENSE',
      required: true,
      label: "Driver's License",
      description: 'Upload a clear photo of driver license',
    },
    {
      category: 'LICENSE_DISK',
      required: true,
      label: 'Vehicle License Disk',
      description: 'License disk of the vehicle',
    },
    {
      category: 'LICENSE_DISK_THIRD_PARTY',
      required: false,
      label: 'Third Party License Disk',
      description: 'License disk of the other vehicle (if applicable)',
      condition: 'third_party_involved',
    },
    {
      category: 'THIRD_PARTY_LICENSE',
      required: false,
      label: "Third Party Driver's License",
      description: "Other driver's license (if applicable)",
      condition: 'third_party_involved',
    },
    {
      category: 'CLAIM_FORM',
      required: true,
      label: 'Signed Claim Form',
      description: 'Complete and sign the claim form',
    },
    {
      category: 'POLICE_REPORT',
      required: false,
      label: 'SAPS Accident Report',
      description: 'Police report if available',
    },
    {
      category: 'ACCIDENT_PHOTOS',
      required: true,
      label: 'Photos of Accident Damage',
      description: 'Clear photos showing all damage',
    },
    {
      category: 'VEHICLE_DOCUMENTS',
      required: false,
      label: 'Natis Papers',
      description: 'Required for new/recently purchased vehicles',
      condition: 'new_vehicle',
    },
    {
      category: 'PURCHASE_INVOICE',
      required: false,
      label: 'Purchase Invoice',
      description: 'Required for new/recently purchased vehicles',
      condition: 'new_vehicle',
    },
  ],
  THEFT: [
    {
      category: 'DRIVER_LICENSE',
      required: true,
      label: "Driver's License",
      description: 'Upload a clear photo of driver license',
    },
    {
      category: 'POLICE_REPORT',
      required: true,
      label: 'SAPS Case Number/Report',
      description: 'Police report is required for theft claims',
    },
    { category: 'STOCK_LIST', required: true, label: 'Stock List', description: 'Image of stock/inventory list' },
    {
      category: 'DAMAGE_PHOTOS',
      required: false,
      label: 'Photos of Any Damage',
      description: 'Photos if there was any damage',
    },
    {
      category: 'VEHICLE_DOCUMENTS',
      required: false,
      label: 'Natis Papers',
      description: 'Vehicle registration documents',
    },
  ],
  PROPERTY_DAMAGE: [
    {
      category: 'DRIVER_LICENSE',
      required: true,
      label: "Driver's License",
      description: 'Upload a clear photo of driver license',
    },
    {
      category: 'DAMAGE_PHOTOS',
      required: true,
      label: 'Photos of Property Damage',
      description: 'Clear photos showing all damage',
    },
    { category: 'POLICE_REPORT', required: false, label: 'SAPS Report', description: 'Police report if applicable' },
    {
      category: 'CLAIM_FORM',
      required: true,
      label: 'Signed Claim Form',
      description: 'Complete and sign the claim form',
    },
  ],
  FIRE: [
    {
      category: 'DRIVER_LICENSE',
      required: true,
      label: "Driver's License",
      description: 'Upload a clear photo of driver license',
    },
    {
      category: 'DAMAGE_PHOTOS',
      required: true,
      label: 'Photos of Fire Damage',
      description: 'Clear photos showing all damage',
    },
    {
      category: 'POLICE_REPORT',
      required: false,
      label: 'SAPS Report',
      description: 'Police or fire department report',
    },
    {
      category: 'CLAIM_FORM',
      required: true,
      label: 'Signed Claim Form',
      description: 'Complete and sign the claim form',
    },
    { category: 'STOCK_LIST', required: false, label: 'Stock List', description: 'If inventory was affected' },
  ],
  WARRANTY: [
    {
      category: 'DRIVER_LICENSE',
      required: true,
      label: "Driver's License",
      description: 'Upload a clear photo of driver license',
    },
    {
      category: 'CLAIM_FORM',
      required: true,
      label: 'Warranty Claim Form',
      description: 'Complete the warranty claim form',
    },
    {
      category: 'VEHICLE_DOCUMENTS',
      required: false,
      label: 'Vehicle Documents',
      description: 'Service history or related documents',
    },
    { category: 'DAMAGE_PHOTOS', required: false, label: 'Photos of Issue', description: 'Photos showing the problem' },
  ],
  MECHANICAL: [
    {
      category: 'DRIVER_LICENSE',
      required: true,
      label: "Driver's License",
      description: 'Upload a clear photo of driver license',
    },
    { category: 'CLAIM_FORM', required: true, label: 'Claim Form', description: 'Complete and sign the claim form' },
    {
      category: 'VEHICLE_DOCUMENTS',
      required: false,
      label: 'Service History',
      description: 'Vehicle service records',
    },
    {
      category: 'DAMAGE_PHOTOS',
      required: false,
      label: 'Photos of Issue',
      description: 'Photos showing the mechanical problem',
    },
  ],
  OTHER: [
    {
      category: 'DRIVER_LICENSE',
      required: true,
      label: "Driver's License",
      description: 'Upload a clear photo of driver license',
    },
    { category: 'CLAIM_FORM', required: false, label: 'Claim Form', description: 'Any relevant claim documentation' },
    { category: 'DAMAGE_PHOTOS', required: false, label: 'Supporting Photos', description: 'Any relevant photos' },
    { category: 'OTHER', required: false, label: 'Other Documents', description: 'Any other supporting documents' },
  ],
}

export interface FIClaimV2 {
  id: string
  tenantId: string
  branchId: string | null

  // Optional links
  dealFIProductId: string | null
  contactId: string | null

  // Claim details
  claimNumber: string | null
  claimType: FIClaimType
  claimDate: string
  description: string | null
  estimatedAmount: number | null
  approvedAmount: number | null
  status: FIClaimV2Status
  currency: string

  // Customer details
  customerFirstName: string | null
  customerLastName: string | null
  customerEmail: string | null
  customerPhone: string | null
  customerName: string // Computed from contact or customer details

  // Public submission
  claimToken: string | null
  submittedViaPublic: boolean

  // Resolution
  resolvedAt: string | null
  resolvedBy: string | null
  resolutionNotes: string | null

  // Payment
  paidAmount: number | null
  paidAt: string | null
  paidBy: string | null

  // Audit
  createdBy: string
  createdAt: string
  updatedAt: string

  // Relations
  branch?: {
    id: string
    name: string
    code: string
  }
  contact?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
  }
  dealFIProduct?: {
    id: string
    productName: string
    productType: FIProductType
    dealId: string
    deal?: {
      dealNumber: string
      contactName: string
    }
  }
  createdByUser?: {
    id: string
    name: string
  }
  resolvedByUser?: {
    id: string
    name: string
  }
  paidByUser?: {
    id: string
    name: string
  }
  documentCount: number
}

export interface FIClaimV2Document {
  id: string
  tenantId: string
  claimId: string
  category: FIClaimDocumentCategory
  filename: string
  url: string // Signed URL
  thumbnailUrl: string | null
  mimeType: string
  size: number
  width: number | null
  height: number | null
  description: string | null
  sortOrder: number
  uploadedBy: string | null
  uploadedAt: string
}

export interface FIClaimV2Summary {
  totalClaims: number
  totalEstimatedAmount: number
  draftClaims: number
  submittedClaims: number
  submittedAmount: number
  underReviewClaims: number
  underReviewAmount: number
  approvedClaims: number
  approvedAmount: number
  deniedClaims: number
  paidClaims: number
  paidAmount: number
  byType: Partial<Record<FIClaimType, { count: number; amount: number }>>
}

export interface CreateFIClaimV2Data {
  branchId: string
  claimType: FIClaimType
  claimDate: string
  description?: string | null
  estimatedAmount?: number | null

  // Optional links
  dealFIProductId?: string | null
  contactId?: string | null

  // Customer details (if no contactId)
  customerFirstName?: string | null
  customerLastName?: string | null
  customerEmail?: string | null
  customerPhone?: string | null
}

export interface UpdateFIClaimV2Data {
  claimType?: FIClaimType
  claimDate?: string
  description?: string | null
  estimatedAmount?: number | null
  dealFIProductId?: string | null
  contactId?: string | null
  customerFirstName?: string | null
  customerLastName?: string | null
  customerEmail?: string | null
  customerPhone?: string | null
}

export interface ResolveFIClaimV2Data {
  status: 'APPROVED' | 'DENIED'
  resolutionNotes?: string | null
  approvedAmount?: number | null
}

export interface MarkFIClaimV2PaidData {
  paidAmount: number
  paidAt?: string
}

export interface FIClaimV2ListParams {
  page?: number
  limit?: number
  branchId?: string
  contactId?: string
  dealFIProductId?: string
  claimType?: FIClaimType | FIClaimType[]
  status?: FIClaimV2Status | FIClaimV2Status[]
  fromDate?: string
  toDate?: string
  search?: string
  sortBy?: 'claimDate' | 'estimatedAmount' | 'createdAt' | 'resolvedAt' | 'claimNumber'
  sortOrder?: 'asc' | 'desc'
}

export interface GenerateFIClaimLinkResponse {
  claim: FIClaimV2
  publicUrl: string
  claimToken: string
}

// Send claim form types
export interface SendClaimFormData {
  to: string[]
  cc?: string[]
  bcc?: string[]
  subject?: string
  greeting?: string
  message?: string
  signoff?: string
}

export interface SendClaimFormResponse {
  claim: FIClaimV2
  emailSent: boolean
  publicUrl: string
  emailLogId?: string
}

// Document upload types
export interface UploadFIClaimDocumentData {
  filename: string
  contentType: string
  category: FIClaimDocumentCategory
}

export interface UploadFIClaimDocumentResponse {
  uploadUrl: string
  key: string
}

export interface ConfirmFIClaimDocumentData {
  key: string
  filename: string
  contentType: string
  size: number
  category: FIClaimDocumentCategory
  width?: number
  height?: number
  description?: string | null
}

// Public claim types (for customer-facing pages)
export interface PublicFIClaimUpdateData {
  branchId?: string
  claimType?: FIClaimType
  claimDate?: string
  description?: string | null
  estimatedAmount?: number | null
  customerFirstName?: string | null
  customerLastName?: string | null
  customerEmail?: string | null
  customerPhone?: string | null
}
