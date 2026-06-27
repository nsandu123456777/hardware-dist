export interface FIProviderResponse {
  id: string
  tenantId: string
  name: string
  code: string | null
  contactName: string | null
  contactEmail: string | null
  contactPhone: string | null
  website: string | null
  apiEndpoint: string | null
  apiConfig: Record<string, unknown>
  chargebackWindowDays: number
  isActive: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
  createdByUser?: {
    id: string
    name: string
  }
  _count?: {
    products: number
  }
}

export interface FIProviderListResponse {
  items: FIProviderResponse[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}
