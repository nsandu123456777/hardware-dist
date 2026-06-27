// Recruitment TanStack Query hooks — Phase R.4.
//
// Mirrors hooks/api/useQuoteRequests.ts conventions: typed key factory, narrow
// envelopes, list/detail/history/email queries, mutation hooks invalidate the
// right slices.

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  CandidateListParams,
  ParseCandidateResult,
  RecruitmentCandidate,
  RecruitmentCandidateStatus,
  RecruitmentEmail,
  RecruitmentStatusHistoryEntry,
} from '@/types/recruitment'

export const recruitmentKeys = {
  all: ['recruitment'] as const,
  candidateLists: () => [...recruitmentKeys.all, 'candidate-list'] as const,
  candidateList: (params: CandidateListParams) => [...recruitmentKeys.candidateLists(), params] as const,
  candidate: (id: string) => [...recruitmentKeys.all, 'candidate', id] as const,
  history: (id: string) => [...recruitmentKeys.all, 'history', id] as const,
  emails: (id: string) => [...recruitmentKeys.all, 'emails', id] as const,
  byConversation: (conversationId: string) =>
    [...recruitmentKeys.all, 'by-conversation', conversationId] as const,
  stats: () => [...recruitmentKeys.all, 'stats'] as const,
}

interface ListEnvelope {
  success: boolean
  data: RecruitmentCandidate[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}
interface CandidateEnvelope {
  success: boolean
  data: { candidate: RecruitmentCandidate }
}
interface HistoryEnvelope {
  success: boolean
  data: { history: RecruitmentStatusHistoryEntry[] }
}
interface EmailsEnvelope {
  success: boolean
  data: { emails: RecruitmentEmail[] }
}
interface ParseEnvelope {
  success: boolean
  data: ParseCandidateResult
}

interface StatsEnvelope {
  success: boolean
  data: {
    byStatus: Record<string, number>
    total: number
  }
}

export function useCandidateStats() {
  return useQuery({
    queryKey: recruitmentKeys.stats(),
    queryFn: async () => {
      const response = await api.get<StatsEnvelope>('/recruitment/candidates/stats')
      return response.data.data
    },
  })
}

export function useCandidates(params: CandidateListParams = {}) {
  return useQuery({
    queryKey: recruitmentKeys.candidateList(params),
    queryFn: async () => {
      const response = await api.get<ListEnvelope>('/recruitment/candidates', { params })
      return {
        items: response.data.data,
        pagination: response.data.pagination,
      }
    },
  })
}

export function useCandidate(id: string) {
  return useQuery({
    queryKey: recruitmentKeys.candidate(id),
    queryFn: async () => {
      const response = await api.get<CandidateEnvelope>(`/recruitment/candidates/${id}`)
      return response.data.data.candidate
    },
    enabled: !!id,
  })
}

export function useCandidateHistory(id: string) {
  return useQuery({
    queryKey: recruitmentKeys.history(id),
    queryFn: async () => {
      const response = await api.get<HistoryEnvelope>(`/recruitment/candidates/${id}/history`)
      return response.data.data.history
    },
    enabled: !!id,
  })
}

export function useCandidateEmails(id: string) {
  return useQuery({
    queryKey: recruitmentKeys.emails(id),
    queryFn: async () => {
      const response = await api.get<EmailsEnvelope>(`/recruitment/candidates/${id}/emails`)
      return response.data.data.emails
    },
    enabled: !!id,
  })
}

/**
 * Lookup: is there already a candidate for this conversation? Drives the
 * "Parse Candidate" → "View Candidate" swap in the inbox header. Filtered
 * server-side via the new sourceConversationId query param.
 */
export function useCandidateByConversation(conversationId: string | null | undefined) {
  return useQuery({
    queryKey: recruitmentKeys.byConversation(conversationId ?? ''),
    queryFn: async () => {
      const response = await api.get<ListEnvelope>('/recruitment/candidates', {
        params: { sourceConversationId: conversationId, limit: 1 },
      })
      return response.data.data[0] ?? null
    },
    enabled: !!conversationId,
  })
}

export function useParseCandidate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { conversationId: string; cacheKey?: string }) => {
      const response = await api.post<ParseEnvelope>('/recruitment/candidates/parse', input)
      return response.data.data
    },
    onSuccess: (data, vars) => {
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.candidateLists() })
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.stats() })
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.byConversation(vars.conversationId) })
      queryClient.setQueryData(recruitmentKeys.candidate(data.candidate.id), data.candidate)
    },
  })
}

export function useTransitionCandidate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: { id: string; toStatus: RecruitmentCandidateStatus; notes?: string }) => {
      const response = await api.post<CandidateEnvelope>(
        `/recruitment/candidates/${input.id}/transition`,
        { toStatus: input.toStatus, notes: input.notes ?? null }
      )
      return response.data.data.candidate
    },
    onSuccess: (candidate) => {
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.candidateLists() })
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.stats() })
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.history(candidate.id) })
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.emails(candidate.id) })
      queryClient.setQueryData(recruitmentKeys.candidate(candidate.id), candidate)
      // R.13: transitions fire outbound emails that append to the master
      // thread + bump lastMessageAt. Invalidate the inbox conversations
      // list so the thread bubbles to the top by most-recent sort.
      queryClient.invalidateQueries({ queryKey: ['inbox', 'conversations'] })
    },
  })
}

export function useUpdateCandidate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      data: Partial<{
        rejectionReason: string | null
        doNotUseReason: string | null
      }>
    }) => {
      const response = await api.patch<CandidateEnvelope>(`/recruitment/candidates/${input.id}`, input.data)
      return response.data.data.candidate
    },
    onSuccess: (candidate) => {
      queryClient.invalidateQueries({ queryKey: recruitmentKeys.candidateLists() })
      queryClient.setQueryData(recruitmentKeys.candidate(candidate.id), candidate)
    },
  })
}
