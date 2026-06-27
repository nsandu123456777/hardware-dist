import type { FinanceType, FinanceApplicationStatus } from '../../../generated/prisma/client.js'

export interface FinanceApplicationResponse {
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

// Summary for displaying finance applications list in deal sidebar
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
