// Assessment-group TanStack Query hooks — Phase R.5.
//
// Mirrors hooks/api/useRecruitment.ts conventions: typed key factory, narrow
// envelopes per endpoint, mutation onSuccess handlers invalidate the lists +
// the affected detail so the UI doesn't render stale group state after a
// transition.

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { recruitmentKeys } from './useRecruitment'
import type {
  AssessmentGroup,
  AssessmentGroupListParams,
  OutcomeInput,
  OutcomeRecordingResult,
} from '@/types/assessment-groups'

export const assessmentGroupKeys = {
  all: ['assessment-groups'] as const,
  lists: () => [...assessmentGroupKeys.all, 'list'] as const,
  list: (params: AssessmentGroupListParams) => [...assessmentGroupKeys.lists(), params] as const,
  detail: (id: string) => [...assessmentGroupKeys.all, 'detail', id] as const,
  rangeConversation: (id: string) => [...assessmentGroupKeys.all, 'range-conversation', id] as const,
  autoFormSuggestion: () => [...assessmentGroupKeys.all, 'auto-form-suggestion'] as const,
}

export interface AutoFormSuggestion {
  eligible: boolean
  awaitingCount: number
  groupSize: number
  candidateIds: string[]
  nextGroupNumber: number
  suggestedRange: { id: string; name: string } | null
}

export interface RangeConversationMessage {
  id: string
  direction: 'inbound' | 'outbound'
  content: string
  createdAt: string
  templateKey: string | null
  parsedDates: string[] | null
  subject: string | null
}

export interface RangeConversation {
  groupId: string
  groupNumber: number
  conversationId: string | null
  conversationSubject: string | null
  rangeEmail: string | null
  rangeName: string | null
  messages: RangeConversationMessage[]
}

interface ListEnvelope {
  success: boolean
  data: AssessmentGroup[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

interface DetailEnvelope {
  success: boolean
  data: { group: AssessmentGroup }
}

interface OutcomesEnvelope {
  success: boolean
  data: OutcomeRecordingResult
}

// R.12: optional `poll` to refetch every 2.5s while mounted. Used by the
// Forming tab so the operator sees groups grow as candidates accrue without
// hitting refresh.
export function useAssessmentGroups(
  params: AssessmentGroupListParams = {},
  options: { poll?: boolean } = {}
) {
  return useQuery({
    queryKey: assessmentGroupKeys.list(params),
    queryFn: async () => {
      const response = await api.get<ListEnvelope>('/recruitment/groups', { params })
      return {
        items: response.data.data,
        pagination: response.data.meta,
      }
    },
    refetchInterval: options.poll ? 2500 : false,
  })
}

// R.12: poll the detail every 2.5s. The range auto-response setTimeout
// writes back ~2s after sendToRange fires; without polling the operator
// has to hard-refresh to see the reply.
export function useAssessmentGroup(id: string) {
  return useQuery({
    queryKey: assessmentGroupKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<DetailEnvelope>(`/recruitment/groups/${id}`)
      return response.data.data.group
    },
    enabled: !!id,
    refetchInterval: 2500,
  })
}

interface RangeConversationEnvelope {
  success: boolean
  data: { conversation: RangeConversation }
}

interface AutoFormSuggestionEnvelope {
  success: boolean
  data: { suggestion: AutoFormSuggestion }
}

export function useAutoFormSuggestion() {
  return useQuery({
    queryKey: assessmentGroupKeys.autoFormSuggestion(),
    queryFn: async () => {
      const response = await api.get<AutoFormSuggestionEnvelope>('/recruitment/groups/auto-form-suggestion')
      return response.data.data.suggestion
    },
    staleTime: 30_000,
  })
}

export function useGroupRangeConversation(id: string) {
  return useQuery({
    queryKey: assessmentGroupKeys.rangeConversation(id),
    queryFn: async () => {
      const response = await api.get<RangeConversationEnvelope>(`/recruitment/groups/${id}/range-conversation`)
      return response.data.data.conversation
    },
    enabled: !!id,
    refetchInterval: 2500,
  })
}

// R.12: Operator-triggered send. Fires the range booking email and starts
// the demo-mode auto-response; flips group from 'forming' → 'range_contacted'.
export function useSendToRange() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<DetailEnvelope>(`/recruitment/groups/${id}/send-to-range`)
      return response.data.data.group
    },
    onSuccess: (group) => {
      queryClient.invalidateQueries({ queryKey: assessmentGroupKeys.lists() })
      queryClient.setQueryData(assessmentGroupKeys.detail(group.id), group)
      queryClient.invalidateQueries({ queryKey: assessmentGroupKeys.rangeConversation(group.id) })
      // R.14: send-to-range posts the range booking email immediately.
      // Refresh inbox so the range thread shows up at the top.
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
    },
  })
}

// Forming a group transitions 6 candidates to 'grouped' and sends the
// range_booking_request email — so the candidates list + stats + emails for
// every member must invalidate. We don't have per-candidate IDs in the
// mutation input ergonomic, but recruitmentKeys.candidateLists() covers the
// list page and statuses; individual candidate detail pages re-fetch on
// navigation anyway.
export function useFormGroup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { candidateIds: string[]; shootingRangeId?: string }) => {
      const response = await api.post<DetailEnvelope>('/recruitment/groups', input)
      return response.data.data.group
    },
    onSuccess: (group) => {
      queryClient.invalidateQueries({ queryKey: assessmentGroupKeys.lists() })
      queryClient.setQueryData(assessmentGroupKeys.detail(group.id), group)
      queryClient.invalidateQueries({ queryKey: assessmentGroupKeys.autoFormSuggestion() })
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.candidateLists() })
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.stats() })
      // R.14: members transition to 'grouped' → chip filter changes; refresh inbox.
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
    },
  })
}

export function useRecordRangeResponse() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; proposedDates: string[] }) => {
      const response = await api.post<DetailEnvelope>(`/recruitment/groups/${input.id}/record-range-response`, {
        proposedDates: input.proposedDates,
      })
      return response.data.data.group
    },
    onSuccess: (group) => {
      queryClient.invalidateQueries({ queryKey: assessmentGroupKeys.lists() })
      queryClient.setQueryData(assessmentGroupKeys.detail(group.id), group)
      queryClient.invalidateQueries({ queryKey: assessmentGroupKeys.rangeConversation(group.id) })
      // R.14: range thread updated — refresh inbox so it bubbles up.
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
    },
  })
}

// Selecting a date triggers 7 emails (1 to the range, 6 to candidates) and
// flips every member to 'assessment_booked'. Same invalidation pattern as
// formGroup: lists + stats + per-candidate state is downstream-affected.
export function useSelectDate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; selectedDate: string }) => {
      const response = await api.post<DetailEnvelope>(`/recruitment/groups/${input.id}/select-date`, {
        selectedDate: input.selectedDate,
      })
      return response.data.data.group
    },
    onSuccess: (group) => {
      queryClient.invalidateQueries({ queryKey: assessmentGroupKeys.lists() })
      queryClient.setQueryData(assessmentGroupKeys.detail(group.id), group)
      queryClient.invalidateQueries({ queryKey: assessmentGroupKeys.rangeConversation(group.id) })
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.candidateLists() })
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.stats() })
      // Member candidates may have status history / emails the operator's
      // already paged into. Re-fetch them so the assessment_booked transition
      // shows up immediately.
      for (const m of group.members) {
        queryClient.invalidateQueries({ queryKey: recruitmentKeys.candidate(m.candidateId) })
        queryClient.invalidateQueries({ queryKey: recruitmentKeys.history(m.candidateId) })
        queryClient.invalidateQueries({ queryKey: recruitmentKeys.emails(m.candidateId) })
      }
      // R.14: selectDate fires 7 emails (1 to range, 6 to candidates).
      // Refresh inbox so all those threads re-sort.
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
    },
  })
}

// Outcomes promote passing candidates to ContractorProfile (R.6 preview path
// already wired via R.2 service) and move failing ones to do_not_use. The
// response carries the full group + per-member promotion result so the UI can
// link to created contractor records immediately.
export function useRecordOutcomes() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; outcomes: OutcomeInput[] }) => {
      const response = await api.post<OutcomesEnvelope>(`/recruitment/groups/${input.id}/record-outcomes`, {
        outcomes: input.outcomes,
      })
      return response.data.data
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: assessmentGroupKeys.lists() })
      queryClient.setQueryData(assessmentGroupKeys.detail(result.group.id), result.group)
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.candidateLists() })
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.stats() })
      for (const m of result.group.members) {
        queryClient.invalidateQueries({ queryKey: recruitmentKeys.candidate(m.candidateId) })
        queryClient.invalidateQueries({ queryKey: recruitmentKeys.history(m.candidateId) })
      }
      // R.14: outcomes fire welcome-to-manpower emails for passed members.
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
    },
  })
}

export function useCancelGroup() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; reason?: string }) => {
      const response = await api.post<DetailEnvelope>(`/recruitment/groups/${input.id}/cancel`, {
        reason: input.reason,
      })
      return response.data.data.group
    },
    onSuccess: (group) => {
      queryClient.invalidateQueries({ queryKey: assessmentGroupKeys.lists() })
      queryClient.setQueryData(assessmentGroupKeys.detail(group.id), group)
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.candidateLists() })
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.stats() })
      for (const m of group.members) {
        queryClient.invalidateQueries({ queryKey: recruitmentKeys.candidate(m.candidateId) })
        queryClient.invalidateQueries({ queryKey: recruitmentKeys.history(m.candidateId) })
      }
    },
  })
}
