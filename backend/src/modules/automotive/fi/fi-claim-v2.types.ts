import type { FIClaimStatus, FIClaimType, FIProductType } from '../../../generated/prisma/client.js'

export interface FIClaimV2Response {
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
  status: FIClaimStatus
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

export interface FIClaimDocumentResponse {
  id: string
  tenantId: string
  claimId: string
  category: string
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

export interface GenerateClaimLinkResponse {
  claim: FIClaimV2Response
  publicUrl: string
  claimToken: string
}
