import { useQuery } from '@tanstack/react-query'
import { api } from '@/services/api'
import { useAuthStore } from '@/store/auth'

export interface TeamMemberUser {
  id: string
  email: string
  firstName: string
  lastName: string
  avatar: string | null
  isActive: boolean
  lastLoginAt: string | null
}

export interface TeamMemberRole {
  id: string
  name: string
  description?: string | null
  isSystem?: boolean
}

export interface TeamMember {
  id: string
  user: TeamMemberUser
  role: TeamMemberRole
  isOwner: boolean
  joinedAt: string
}

export interface TeamMembersResponse {
  members: TeamMember[]
  roles: TeamMemberRole[]
}

export const teamKeys = {
  all: ['team'] as const,
  members: () => [...teamKeys.all, 'members'] as const,
}

export function useTeamMembers() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)

  return useQuery({
    queryKey: teamKeys.members(),
    queryFn: async (): Promise<TeamMembersResponse> => {
      const response = await api.get<{ success: boolean; data: TeamMembersResponse }>('/tenants/current/members')
      return response.data.data
    },
    enabled: isAuthenticated,
  })
}
