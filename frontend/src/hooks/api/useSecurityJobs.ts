// Phase 8.3 — atomic job-creation hook backing the multi-step form.

import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { dealKeys } from './useDeals'
import { contractorKeys } from './useContractors'

export type ContractorRole =
  | 'armed_guard'
  | 'unarmed_guard'
  | 'close_protection'
  | 'tactical'
  | 'driver'
  | 'escort'

export interface CreateJobPersonnel {
  role: ContractorRole
  count: number
}

export interface CreateJobAssignment {
  role: ContractorRole
  slotIndex: number
  contractorId: string
  overrideReason?: string
}

export interface CreateJobInlineClient {
  firstName: string
  lastName?: string | null
  email?: string | null
  phone?: string | null
}

export interface CreateJobInput {
  clientContactId?: string
  inlineClient?: CreateJobInlineClient
  title: string
  siteLocation: string
  startAt: string
  endAt: string
  personnel: CreateJobPersonnel[]
  hoursOverride?: (number | null)[]
  estimatedValue?: number | null
  notes?: string | null
  assignments: CreateJobAssignment[]
}

export interface CreateJobPricingLineItem {
  description: string
  quantity: number
  unitPrice: number
  taxRate: number
}

export interface CreateJobResponse {
  dealId: string
  stageId: string
  stageName: string
  staffingRequirementIds: string[]
  assignmentIds: string[]
  slotsRequired: number
  slotsFilled: number
  pricing: {
    subtotal: number
    vatAmount: number
    total: number
    currency: 'ZAR'
    lineItems: CreateJobPricingLineItem[]
    notes: string[]
  }
}

interface CreateJobEnvelope {
  success: boolean
  data: CreateJobResponse
}

export function useCreateSecurityJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateJobInput) => {
      const response = await api.post<CreateJobEnvelope>('/security/jobs', input)
      return response.data.data
    },
    onSuccess: () => {
      // Invalidate the deal-board caches that show this new deal, and the
      // contractor list (since utilisation counts may shift).
      queryClient.invalidateQueries({ queryKey: dealKeys.all })
      queryClient.invalidateQueries({ queryKey: contractorKeys.lists() })
    },
  })
}
