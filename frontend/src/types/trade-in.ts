// Match backend Prisma enum order
export type TradeInStatus =
  | 'PENDING'
  | 'APPRAISED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'CANCELLED'

export type ConditionRating = 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR'

// Settlement method enum (Phase 1)
export type TradeInSettlementMethod = 'BANK_TRANSFER' | 'CHEQUE' | 'CASH' | 'OFFSET_AGAINST_PURCHASE'

// Clearance status enum (Phase 1)
export type TradeInClearanceStatus = 'NOT_REQUIRED' | 'PENDING_REQUEST' | 'REQUESTED' | 'RECEIVED' | 'CLEARED'

// Activity type enum (Phase 2)
export type TradeInActivityType =
  | 'CREATED'
  | 'UPDATED'
  | 'STATUS_CHANGED'
  | 'APPRAISED'
  | 'APPROVAL_REQUESTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'CONVERTED'
  | 'COMMENT'
  | 'DOCUMENT_UPLOADED'
  | 'CLEARANCE_REQUESTED'
  | 'CLEARANCE_RECEIVED'
  | 'SETTLEMENT_UPDATED'
  | 'FINANCE_UPDATED'

// Activity item (Phase 2)
export interface TradeInActivity {
  id: string
  type: TradeInActivityType
  description: string
  metadata?: Record<string, unknown>
  userId?: string
  userName?: string
  createdAt: string
}

export interface TradeInContact {
  id: string
  contactId: string
  contact: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
  }
  role: string | null
  isPrimary: boolean
}

export interface TradeIn {
  id: string
  branchId: string
  branch: {
    id: string
    name: string
    code: string
  }

  // Vehicle details
  vin: string | null
  make: string
  model: string
  variant: string | null
  year: number
  bodyType: string | null
  engineSize: string | null
  fuelType: string | null
  transmission: string | null
  drivetrain: string | null
  mileage: number
  mileageUnit: string
  exteriorColor: string | null
  interiorColor: string | null
  registrationNo: string | null

  // Condition
  exteriorCondition: ConditionRating | null
  interiorCondition: ConditionRating | null
  mechanicalCondition: ConditionRating | null
  overallCondition: ConditionRating | null
  hasServiceHistory: boolean
  hasDamage: boolean
  damageDescription: string | null

  // Valuation
  marketValue: number | null
  offeredValue: number | null
  acceptedValue: number | null
  currency: string

  // Status
  status: TradeInStatus
  appraisedAt: string | null
  appraisedBy: string | null

  // Notes
  customerNotes: string | null
  appraisalNotes: string | null
  internalNotes: string | null

  // Finance/Settlement (Phase 1)
  hasOutstandingFinance: boolean
  outstandingFinanceAmount: number | null
  lienHolderName: string | null
  lienHolderPhone: string | null
  lienHolderAccountNo: string | null
  lienHolderEmail: string | null
  settlementAmount: number | null
  settlementDate: string | null
  settlementMethod: TradeInSettlementMethod | null
  settlementReference: string | null
  settlementNotes: string | null
  clearanceStatus: TradeInClearanceStatus
  clearanceRequestedAt: string | null
  clearanceReceivedAt: string | null
  clearanceDocumentUrl: string | null

  // Conversion
  convertedVehicleId: string | null
  convertedVehicle: {
    id: string
    stockNumber: string
  } | null

  // Contacts
  contacts: TradeInContact[]

  // Activities (Phase 2)
  activities: TradeInActivity[]

  // Primary image for list view
  primaryImage?: {
    id: string
    url: string
    thumbnailUrl: string | null
  } | null

  // Audit
  createdAt: string
  updatedAt: string
}

export interface TradeInListParams {
  page?: number
  limit?: number
  search?: string
  branchId?: string
  status?: TradeInStatus | TradeInStatus[]
  make?: string
  model?: string
  contactId?: string
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

export interface CreateTradeInInput {
  branchId: string
  contactId?: string
  contacts?: { contactId: string; role?: string; isPrimary?: boolean }[]
  vin?: string | null
  make: string
  model: string
  variant?: string | null
  year: number
  bodyType?: string | null
  engineSize?: string | null
  fuelType?: string | null
  transmission?: string | null
  drivetrain?: string | null
  mileage?: number
  mileageUnit?: string
  exteriorColor?: string | null
  interiorColor?: string | null
  registrationNo?: string | null
  customerNotes?: string | null
}

export interface UpdateTradeInInput extends Partial<CreateTradeInInput> {
  appraisalNotes?: string | null
  internalNotes?: string | null
  acceptedValue?: number | null
  // Condition fields
  exteriorCondition?: ConditionRating | null
  interiorCondition?: ConditionRating | null
  mechanicalCondition?: ConditionRating | null
  overallCondition?: ConditionRating | null
  hasServiceHistory?: boolean
  hasDamage?: boolean
  damageDescription?: string | null
  // Valuation
  marketValue?: number | null
  offeredValue?: number | null
}

// Finance/Settlement Input Types (Phase 1)
export interface UpdateFinanceInfoInput {
  hasOutstandingFinance: boolean
  outstandingFinanceAmount?: number | null
  lienHolderName?: string | null
  lienHolderPhone?: string | null
  lienHolderAccountNo?: string | null
  lienHolderEmail?: string | null
}

export interface UpdateSettlementInfoInput {
  settlementAmount?: number | null
  settlementDate?: string | null
  settlementMethod?: TradeInSettlementMethod | null
  settlementReference?: string | null
  settlementNotes?: string | null
}

export interface RequestClearanceInput {
  notes?: string
}

export interface ReceiveClearanceInput {
  clearanceDocumentUrl?: string
  notes?: string
}

export type TradeInMediaType = 'PHOTO' | 'VIDEO' | 'DOCUMENT'

/**
 * Base media categories (legacy compatibility)
 */
export type TradeInMediaCategoryBase = 'exterior' | 'interior' | 'damage' | 'documents'

/**
 * Extended media category including photo slot types and document types
 * This is the full union of all possible category values
 */
export type TradeInMediaCategory =
  | TradeInMediaCategoryBase
  // Extended photo types (appraisal slots)
  | 'front_left'
  | 'front_right'
  | 'rear_left'
  | 'rear_right'
  | 'vin_plate'
  | 'odometer'
  | 'dashboard'
  | 'interior_front'
  | 'interior_rear'
  | 'front_direct'
  | 'rear_direct'
  | 'driver_side'
  | 'passenger_side'
  | 'engine_bay'
  | 'cargo'
  | 'tire_front_left'
  | 'tire_front_right'
  | 'tire_rear_left'
  | 'tire_rear_right'
  // Document types
  | 'roadworthy_certificate'
  | 'finance_clearance_letter'
  | 'natis_document'
  | 'registration_document'
  | 'service_history'
  | 'purchase_agreement'
  | 'settlement_letter'
  | 'other'

export interface TradeInMediaItem {
  id: string
  tradeInId: string
  type: 'PHOTO' | 'VIDEO' | 'DOCUMENT'
  filename: string
  url: string
  thumbnailUrl: string | null
  mimeType: string
  size: number
  sortOrder: number
  isPrimary: boolean
  caption: string | null
  altText: string | null
  category: TradeInMediaCategory | null
  width: number | null
  height: number | null
  createdAt: string
}

// Overview types for action-based dashboard
export interface TradeInWithAction extends TradeIn {
  photoCount: number
  daysSinceCreated: number
  daysSinceUpdated: number
  suggestedAction?: 'auto_approve' | 'submit_for_approval' | 'convert_to_inventory'
  canAutoApprove?: boolean
}

export interface TradeInWithBlockers extends TradeIn {
  photoCount: number
  daysSinceCreated: number
  daysSinceUpdated: number
  blockers: string[]
}

export interface TradeInWithIssues extends TradeIn {
  photoCount: number
  daysSinceCreated: number
  daysSinceUpdated: number
  issues: string[]
}

export interface TradeInOverviewStats {
  needsAttention: number
  pendingApproval: number
  pendingApprovalValue: number
  readyToProgress: number
  blocked: number
  thisWeek: {
    new: number
    completed: number
    rejected: number
  }
}

export interface TradeInOverviewResponse {
  stats: TradeInOverviewStats
  readyToProgress: TradeInWithAction[]
  pendingApproval: TradeInWithAction[]
  blocked: TradeInWithBlockers[]
  needsAttention: TradeInWithIssues[]
}
