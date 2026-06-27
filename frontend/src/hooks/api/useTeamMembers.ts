/**
 * Team Members API Hooks
 *
 * Provides React Query hooks for managing team members.
 * Types match backend TenantMemberResponse exactly.
 *
 * IMPORTANT: The useTeamMembers hook only executes when the user is authenticated.
 * This prevents 401 errors on public pages (login, register, etc.) which would
 * trigger the axios interceptor's redirect-to-login logic and cause infinite loops.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { useAuthStore } from '@/store/auth'

/**
 * User data within a team member - matches backend structure
 */
export interface TeamMemberUser {
  id: string
  email: string
  firstName: string
  lastName: string
  avatar: string | null
  isActive: boolean
  lastLoginAt: string | null
}

/**
 * Role data - matches backend RoleResponse
 */
export interface TeamMemberRole {
  id: string
  name: string
  description?: string | null
  isSystem?: boolean
}

/**
 * Team member - matches backend TenantMemberResponse
 */
export interface TeamMember {
  id: string // tenantUser.id
  user: TeamMemberUser
  role: TeamMemberRole
  isOwner: boolean
  joinedAt: string
}

/**
 * Input for inviting a member - matches backend inviteUserSchema
 */
export interface InviteMemberInput {
  email: string
  firstName: string
  lastName: string
  roleId: string
}

/**
 * Input for updating a member's role - uses tenantUser.id
 */
export interface UpdateMemberRoleInput {
  memberId: string // tenantUser.id
  roleId: string
}

/**
 * Response from GET /tenants/current/members
 */
export interface TeamMembersResponse {
  members: TeamMember[]
  roles: TeamMemberRole[]
}

// Query keys for cache management
export const teamKeys = {
  all: ['team'] as const,
  members: () => [...teamKeys.all, 'members'] as const,
}

interface UseTeamMembersOptions {
  enabled?: boolean
}

/**
 * Fetch team members and available roles
 *
 * This hook automatically checks authentication state and only executes the
 * query when the user is authenticated. This prevents 401 errors on public
 * pages which would trigger redirect loops via the axios interceptor.
 *
 * @param options - Optional query options
 * @param options.enabled - Override enabled state (still requires authentication)
 * @returns React Query result with team members data, or undefined when not authenticated
 */
export function useTeamMembers(options: UseTeamMembersOptions = {}) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const { enabled = true } = options

  return useQuery({
    queryKey: teamKeys.members(),
    queryFn: async (): Promise<TeamMembersResponse> => {
      const response = await api.get<{ success: boolean; data: TeamMembersResponse }>('/tenants/current/members')
      return response.data.data
    },
    // Only fetch team members when user is authenticated AND enabled
    // This prevents 401 errors on login/register pages
    enabled: isAuthenticated && enabled,
  })
}

/**
 * Invite a new member to the team
 */
export function useInviteMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: InviteMemberInput): Promise<TeamMember> => {
      const response = await api.post<{ success: boolean; data: { member: TeamMember } }>(
        '/tenants/current/invite',
        data
      )
      return response.data.data.member
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.members() })
    },
  })
}

/**
 * Update a member's role
 */
export function useUpdateMemberRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ memberId, roleId }: UpdateMemberRoleInput): Promise<TeamMember> => {
      const response = await api.patch<{ success: boolean; data: { member: TeamMember } }>(
        `/tenants/current/members/${memberId}`,
        { roleId }
      )
      return response.data.data.member
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.members() })
    },
  })
}

/**
 * Remove a member from the team
 */
export function useRemoveMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (memberId: string): Promise<void> => {
      await api.delete(`/tenants/current/members/${memberId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teamKeys.members() })
    },
  })
}
