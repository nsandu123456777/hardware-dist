import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { EmailTemplate } from '@/types/email-template'

export interface CreateEmailTemplateData {
  name: string
  subject: string
  description?: string
  html: string
  text?: string
  json?: unknown
  branding?: {
    primaryColor?: string
    accentColor?: string
    logoUrl?: string
    headerText?: string
    footerText?: string
  }
  brandOptions?: {
    includeLogo?: boolean
    includeHeader?: boolean
    includeFooter?: boolean
    useColoredLinks?: boolean
  }
  type?: string
  branchId?: string
  departmentId?: string
  brandId?: string | null
  isActive?: boolean
  isDefault?: boolean
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- Semantic Partial<T> alias for update operations
export interface UpdateEmailTemplateData extends Partial<CreateEmailTemplateData> {}

export const emailTemplateKeys = {
  all: ['emailTemplates'] as const,
  lists: () => [...emailTemplateKeys.all, 'list'] as const,
  list: () => [...emailTemplateKeys.lists()] as const,
  details: () => [...emailTemplateKeys.all, 'detail'] as const,
  detail: (id: string) => [...emailTemplateKeys.details(), id] as const,
}

interface EmailTemplatesListResponse {
  success: boolean
  data: EmailTemplate[]
}

interface EmailTemplateDetailResponse {
  success: boolean
  data: EmailTemplate
}

export function useEmailTemplates() {
  return useQuery({
    queryKey: emailTemplateKeys.list(),
    queryFn: async () => {
      const response = await api.get<EmailTemplatesListResponse>('/campaigns/templates')
      return response.data.data
    },
  })
}

export function useEmailTemplate(id: string) {
  return useQuery({
    queryKey: emailTemplateKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<EmailTemplateDetailResponse>(`/campaigns/templates/${id}`)
      return response.data.data
    },
    enabled: !!id,
  })
}

export function useCreateEmailTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateEmailTemplateData) => {
      const response = await api.post<EmailTemplateDetailResponse>('/campaigns/templates', data)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: emailTemplateKeys.lists() })
    },
  })
}

export function useUpdateEmailTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateEmailTemplateData }) => {
      const response = await api.patch<EmailTemplateDetailResponse>(`/campaigns/templates/${id}`, data)
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: emailTemplateKeys.lists() })
      queryClient.invalidateQueries({ queryKey: emailTemplateKeys.detail(id) })
    },
  })
}

export function useDeleteEmailTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/campaigns/templates/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: emailTemplateKeys.lists() })
    },
  })
}

export function useDuplicateEmailTemplate() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post<EmailTemplateDetailResponse>(`/campaigns/templates/${id}/duplicate`)
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: emailTemplateKeys.lists() })
    },
  })
}
