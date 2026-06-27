// Finance application types for automotive F&I module

export type FinanceType = 'CASH' | 'INSTALMENT' | 'BALLOON' | 'GFV' | 'RENT_TO_OWN'

export type FinanceApplicationStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'DECLINED' | 'SELECTED' | 'CANCELLED'

export interface FinanceApplication {
  id: string
  dealId: string
  tenantId: string

  // Finance Type
  financeType: FinanceType

  // Provider Details
  provider: string
  applicationRef: string | null

  // Status
  status: FinanceApplicationStatus
  submittedAt: string | null
  respondedAt: string | null

  // Vehicle/Deal Amount
  vehiclePrice: number

  // Deposit
  depositAmount: number | null
  depositPercent: number | null

  // Loan Terms
  loanTermMonths: number | null
  interestRate: number | null

  // Balloon/Residual
  balloonPercent: number | null
  balloonAmount: number | null

  // Calculated Values
  monthlyPayment: number | null
  totalRepayment: number | null

  // GFV Specific
  gfvMileageLimit: number | null

  // Rent-to-Own Specific
  rtoIncludesInsurance: boolean | null
  rtoIncludesTracker: boolean | null
  rtoBuyoutAmount: number | null

  // Notes
  notes: string | null
  declineReason: string | null

  // Relations (optional includes)
  deal?: {
    id: string
    name: string
    value: number | null
  }
  createdByUser?: {
    id: string
    firstName: string
    lastName: string
  }

  // Audit
  createdBy: string
  createdAt: string
  updatedAt: string
}

// Summary for displaying in deal sidebar list
export interface FinanceApplicationSummary {
  id: string
  financeType: FinanceType
  provider: string
  status: FinanceApplicationStatus
  monthlyPayment: number | null
  interestRate: number | null
  loanTermMonths: number | null
  submittedAt: string | null
  respondedAt: string | null
}

// Create input
export interface CreateFinanceApplicationInput {
  dealId: string
  financeType: FinanceType
  provider: string
  applicationRef?: string
  vehiclePrice: number
  depositAmount?: number
  depositPercent?: number
  loanTermMonths?: number
  interestRate?: number
  balloonPercent?: number
  balloonAmount?: number
  monthlyPayment?: number
  totalRepayment?: number
  gfvMileageLimit?: number
  rtoIncludesInsurance?: boolean
  rtoIncludesTracker?: boolean
  rtoBuyoutAmount?: number
  notes?: string
}

// Update input
export interface UpdateFinanceApplicationInput {
  financeType?: FinanceType
  provider?: string
  applicationRef?: string
  vehiclePrice?: number
  depositAmount?: number
  depositPercent?: number
  loanTermMonths?: number
  interestRate?: number
  balloonPercent?: number
  balloonAmount?: number
  monthlyPayment?: number
  totalRepayment?: number
  gfvMileageLimit?: number
  rtoIncludesInsurance?: boolean
  rtoIncludesTracker?: boolean
  rtoBuyoutAmount?: number
  notes?: string
}

// Status update input
export interface UpdateFinanceApplicationStatusInput {
  status: FinanceApplicationStatus
  applicationRef?: string
  interestRate?: number
  monthlyPayment?: number
  totalRepayment?: number
  declineReason?: string
  notes?: string
}

// List query params
export interface FinanceApplicationListParams {
  page?: number
  limit?: number
  dealId?: string
  status?: FinanceApplicationStatus | FinanceApplicationStatus[]
  financeType?: FinanceType
  provider?: string
  sortBy?: 'createdAt' | 'updatedAt' | 'status' | 'monthlyPayment' | 'provider'
  sortOrder?: 'asc' | 'desc'
}

// Labels for display
export const FINANCE_TYPE_LABELS: Record<FinanceType, string> = {
  CASH: 'Cash',
  INSTALMENT: 'Instalment Sale',
  BALLOON: 'Balloon Payment',
  GFV: 'Guaranteed Future Value',
  RENT_TO_OWN: 'Rent-to-Own',
}

export const FINANCE_STATUS_LABELS: Record<FinanceApplicationStatus, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  APPROVED: 'Approved',
  DECLINED: 'Declined',
  SELECTED: 'Selected',
  CANCELLED: 'Cancelled',
}

// Common finance providers in SA
export const FINANCE_PROVIDERS = [
  'WesBank',
  'MFC',
  'Absa Vehicle Finance',
  'Standard Bank Vehicle Finance',
  'Nedbank Vehicle Finance',
  'FNB Vehicle Finance',
  'SA Taxi Finance',
  'Bidvest Bank',
  'Other',
] as const

// Standard loan terms
export const LOAN_TERMS = [12, 24, 36, 48, 54, 60, 72] as const
