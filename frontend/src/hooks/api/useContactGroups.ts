/**
 * useContactGroups.ts - Contact Group Data Fetching and Mutations
 *
 * This module provides React Query hooks for managing contact groups.
 * Contact groups allow users to organize contacts into named collections
 * for segmentation, targeting, and bulk operations.
 *
 * Group Types:
 * - Static Groups: Manual membership - contacts are explicitly added/removed
 * - Smart Groups: Dynamic membership - based on filter criteria (auto-updated)
 *
 * Features:
 * - List all groups with member counts
 * - Fetch single group with paginated members
 * - Create, update, and delete groups
 * - Reorder groups (for sidebar display)
 * - Add/remove contacts from groups
 * - Export group members to CSV
 * - Get groups for a specific contact
 *
 * Query Key Structure:
 * - ['contact-groups'] - All group-related queries
 * - ['contact-groups', 'list'] - All groups list
 * - ['contact-groups', 'detail', id] - Single group
 * - ['contact-groups', 'detail', id, 'members', params] - Group members
 * - ['contact-groups', 'contact', contactId] - Groups for a contact
 *
 * @module useContactGroups
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  ContactGroup,
  ContactGroupWithMembers,
  CreateContactGroupData,
  UpdateContactGroupData,
  ApiResponse,
} from '@/types/api'
import { contactKeys } from './useContacts'

// =============================================================================
// QUERY KEYS
// =============================================================================

/**
 * Query key factory for contact groups
 *
 * Provides consistent keys for caching and invalidation.
 * The structure allows for granular cache control:
 * - lists() - All group lists
 * - detail(id) - Specific group metadata
 * - members(id, params) - Paginated members for a group
 * - forContact(contactId) - Groups a specific contact belongs to
 */
export const contactGroupKeys = {
  all: ['contact-groups'] as const,
  lists: () => [...contactGroupKeys.all, 'list'] as const,
  list: () => [...contactGroupKeys.lists()] as const,
  details: () => [...contactGroupKeys.all, 'detail'] as const,
  detail: (id: string) => [...contactGroupKeys.details(), id] as const,
  members: (id: string, params: { page?: number; limit?: number }) =>
    [...contactGroupKeys.detail(id), 'members', params] as const,
  forContact: (contactId: string) => [...contactGroupKeys.all, 'contact', contactId] as const,
}

// =============================================================================
// RESPONSE TYPES
// =============================================================================

/**
 * Backend response for groups list
 */
interface ContactGroupsListResponse {
  success: boolean
  data: {
    groups: ContactGroup[]
  }
}

/**
 * Backend response for group detail (includes paginated members)
 */
interface ContactGroupDetailResponse {
  success: boolean
  data: {
    group: ContactGroupWithMembers
  }
}

/**
 * Response when adding contacts to a group
 * Shows how many were added vs already in the group
 */
interface AddContactsResponse {
  success: boolean
  data: {
    added: number
    alreadyInGroup: number
  }
}

/**
 * Response when removing contacts from a group
 */
interface RemoveContactsResponse {
  success: boolean
  data: {
    removed: number
  }
}

/**
 * Options for useContactGroups hook
 */
interface UseContactGroupsOptions {
  enabled?: boolean
}

// =============================================================================
// LIST QUERIES
// =============================================================================

/**
 * useContactGroups - Fetch all contact groups
 *
 * Retrieves the list of all contact groups with member counts.
 * Groups are returned in their display order (as set by reordering).
 *
 * Used in:
 * - Sidebar navigation
 * - Group selection dropdowns
 * - Contact group assignment UI
 *
 * @param options - Query options (enabled)
 * @returns Query result with array of groups
 *
 * @example
 * const { data: groups } = useContactGroups()
 * groups?.map(g => console.log(g.name, g.memberCount))
 */
export function useContactGroups(options: UseContactGroupsOptions = {}) {
  const { enabled = true } = options

  return useQuery({
    queryKey: contactGroupKeys.list(),
    queryFn: async () => {
      const response = await api.get<ContactGroupsListResponse>('/contact-groups', {
        params: { includeCount: true },
      })
      return response.data.data.groups
    },
    enabled,
  })
}

// =============================================================================
// DETAIL QUERIES
// =============================================================================

/**
 * useContactGroup - Fetch a single group with paginated members
 *
 * Retrieves group details including paginated member list.
 * Used on the group detail page to show group info and members table.
 *
 * The members are paginated separately from the group metadata to
 * allow efficient browsing of large groups.
 *
 * @param id - The group's UUID
 * @param options - Pagination options (page, limit)
 * @returns Query result with group and members
 *
 * @example
 * const { data: group } = useContactGroup(groupId, { page: 1, limit: 20 })
 */
export function useContactGroup(id: string, options?: { page?: number; limit?: number }) {
  const { page = 1, limit = 20 } = options || {}

  return useQuery({
    queryKey: contactGroupKeys.members(id, { page, limit }),
    queryFn: async () => {
      const response = await api.get<ContactGroupDetailResponse>(`/contact-groups/${id}`, {
        params: { page, limit },
      })
      return response.data.data.group
    },
    enabled: !!id,
  })
}

/**
 * useContactGroupsForContact - Get groups a contact belongs to
 *
 * Retrieves all groups that contain a specific contact.
 * Used in the contact profile panel to show group memberships.
 *
 * @param contactId - The contact's UUID
 * @returns Query result with array of groups
 *
 * @example
 * const { data: groups } = useContactGroupsForContact(contact.id)
 */
export function useContactGroupsForContact(contactId: string) {
  return useQuery({
    queryKey: contactGroupKeys.forContact(contactId),
    queryFn: async () => {
      const response = await api.get<{ success: boolean; data: { groups: ContactGroup[] } }>(
        `/contacts/${contactId}/groups`
      )
      return response.data.data.groups
    },
    enabled: !!contactId,
  })
}

// =============================================================================
// MUTATIONS - CREATE, UPDATE, DELETE
// =============================================================================

/**
 * useCreateContactGroup - Create a new contact group
 *
 * Creates a group with the specified name, color, and type.
 * For smart groups, also accepts filter criteria.
 *
 * @returns Mutation function and state
 *
 * @example
 * const createGroup = useCreateContactGroup()
 * await createGroup.mutateAsync({
 *   name: 'VIP Customers',
 *   color: '#3B82F6',
 *   type: 'static'
 * })
 */
export function useCreateContactGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateContactGroupData) => {
      const response = await api.post<ApiResponse<{ group: ContactGroup }>>('/contact-groups', data)
      return response.data.data.group
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.lists() })
    },
  })
}

/**
 * useUpdateContactGroup - Update group properties
 *
 * Updates group name, color, or filter criteria.
 * Invalidates both list and detail caches.
 *
 * @returns Mutation function and state
 */
export function useUpdateContactGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateContactGroupData }) => {
      const response = await api.patch<ApiResponse<{ group: ContactGroup }>>(`/contact-groups/${id}`, data)
      return response.data.data.group
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.lists() })
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.detail(id) })
    },
  })
}

/**
 * useDeleteContactGroup - Delete a contact group
 *
 * Removes the group. Contacts remain but lose their
 * group membership. This is a soft delete in most cases.
 *
 * @returns Mutation function and state
 */
export function useDeleteContactGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/contact-groups/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.lists() })
    },
  })
}

// =============================================================================
// REORDERING
// =============================================================================

/**
 * useReorderContactGroups - Change group display order
 *
 * Updates the order in which groups appear in the sidebar.
 * Accepts an array of group IDs in the desired order.
 *
 * Used with drag-and-drop in the groups sidebar.
 *
 * @returns Mutation function and state
 *
 * @example
 * const reorder = useReorderContactGroups()
 * await reorder.mutateAsync([groupId3, groupId1, groupId2])
 */
export function useReorderContactGroups() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (groupIds: string[]) => {
      const response = await api.put<ContactGroupsListResponse>('/contact-groups/reorder', { groupIds })
      return response.data.data.groups
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.lists() })
    },
  })
}

// =============================================================================
// MEMBERSHIP MANAGEMENT
// =============================================================================

/**
 * useAddContactsToGroup - Add contacts to a static group
 *
 * Adds one or more contacts to a group. Returns counts of
 * how many were added vs already members (for user feedback).
 *
 * Invalidates multiple caches:
 * - Group lists (member counts change)
 * - Specific group detail
 * - Contact lists (group filter may apply)
 * - Each contact's group membership list
 *
 * @returns Mutation function and state
 *
 * @example
 * const addToGroup = useAddContactsToGroup()
 * const result = await addToGroup.mutateAsync({
 *   groupId: 'group-uuid',
 *   contactIds: ['contact-1', 'contact-2']
 * })
 * console.log(`Added ${result.added}, already in group: ${result.alreadyInGroup}`)
 */
export function useAddContactsToGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, contactIds }: { groupId: string; contactIds: string[] }) => {
      const response = await api.post<AddContactsResponse>(`/contact-groups/${groupId}/contacts`, { contactIds })
      return response.data.data
    },
    onSuccess: (_, { groupId, contactIds }) => {
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.lists() })
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.detail(groupId) })
      // Invalidate contact lists as group membership may affect filters
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
      // Invalidate groups for each contact that was added
      contactIds.forEach((contactId) => {
        queryClient.invalidateQueries({ queryKey: contactGroupKeys.forContact(contactId) })
      })
    },
  })
}

/**
 * useRemoveContactsFromGroup - Remove contacts from a group
 *
 * Removes one or more contacts from a group's membership.
 * Used for both single contact removal and bulk operations.
 *
 * Note: For smart groups, manual removal may not work as
 * contacts matching the criteria will be re-added automatically.
 *
 * @returns Mutation function and state
 */
export function useRemoveContactsFromGroup() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ groupId, contactIds }: { groupId: string; contactIds: string[] }) => {
      const response = await api.delete<RemoveContactsResponse>(`/contact-groups/${groupId}/contacts`, {
        data: { contactIds },
      })
      return response.data.data
    },
    onSuccess: (_, { groupId, contactIds }) => {
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.lists() })
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.detail(groupId) })
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
      // Invalidate groups for each contact that was removed
      contactIds.forEach((contactId) => {
        queryClient.invalidateQueries({ queryKey: contactGroupKeys.forContact(contactId) })
      })
    },
  })
}

// =============================================================================
// EXPORT
// =============================================================================

/**
 * useExportContactGroupMembers - Export group members to CSV
 *
 * Triggers a CSV download of all contacts in a group.
 * Returns the raw response which should be converted to a blob
 * for download.
 *
 * @returns Mutation function and state
 *
 * @example
 * const exportMembers = useExportContactGroupMembers()
 * const response = await exportMembers.mutateAsync(groupId)
 * // Handle blob download
 */
export function useExportContactGroupMembers() {
  return useMutation({
    mutationFn: async (groupId: string) => {
      const response = await api.get(`/contact-groups/${groupId}/export`, {
        responseType: 'blob',
      })
      return response
    },
  })
}
