/**
 * useContacts.ts - Contact Data Fetching and Mutations
 *
 * This module provides React Query hooks for all contact-related API operations.
 * It follows the standard pattern for CRM data hooks with query key management,
 * caching, and automatic cache invalidation on mutations.
 *
 * Features:
 * - List contacts with pagination and filtering
 * - Fetch single contact details
 * - Create, update, and delete contacts
 * - Bulk contact creation (for imports)
 * - Tag management (add/remove tags)
 * - Contact tags autocomplete
 * - Customer context for automotive dealerships
 *
 * Query Key Structure:
 * - ['contacts'] - All contact-related queries
 * - ['contacts', 'list', params] - Contact list with specific filters
 * - ['contacts', 'detail', id] - Single contact detail
 * - ['contacts', 'tags'] - Unique tags across all contacts
 *
 * Cache Invalidation Strategy:
 * - On create: Invalidate all list queries
 * - On update: Invalidate lists and the specific detail
 * - On delete: Invalidate all list queries
 * - Related company caches are also invalidated when contacts change
 *
 * @module useContacts
 */

import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  Contact,
  CreateContactData,
  UpdateContactData,
  ContactListParams,
  PaginatedResponse,
  ApiResponse,
} from '@/types/api'

// Re-export Contact type for convenience
// Components can import Contact from this file instead of types/api
export type { Contact }

// =============================================================================
// QUERY KEYS
// =============================================================================

/**
 * Query key factory for contacts
 *
 * Generates consistent query keys for React Query caching.
 * Keys are structured hierarchically for granular cache invalidation:
 * - lists() invalidates all list queries regardless of params
 * - detail(id) targets a specific contact
 *
 * @example
 * // Invalidate all contact lists (after create)
 * queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
 *
 * // Invalidate a specific contact (after update)
 * queryClient.invalidateQueries({ queryKey: contactKeys.detail(id) })
 */
export const contactKeys = {
  all: ['contacts'] as const,
  lists: () => [...contactKeys.all, 'list'] as const,
  list: (params: ContactListParams) => [...contactKeys.lists(), params] as const,
  details: () => [...contactKeys.all, 'detail'] as const,
  detail: (id: string) => [...contactKeys.details(), id] as const,
}

// =============================================================================
// RESPONSE TYPES
// =============================================================================

/**
 * Backend response shape for contacts list
 *
 * The backend uses a paginated() helper that returns data in this structure.
 * The `meta` object contains pagination info used by the UI for navigation.
 */
interface ContactsListResponse {
  success: boolean
  data: Contact[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

/**
 * Options for useContacts hook
 * @property enabled - Whether to fetch (useful for conditional queries)
 */
interface UseContactsOptions {
  enabled?: boolean
}

// =============================================================================
// LIST QUERIES
// =============================================================================

/**
 * useContacts - Fetch paginated list of contacts
 *
 * Retrieves contacts with support for:
 * - Pagination (page, limit)
 * - Sorting (sortBy, sortOrder)
 * - Filtering (search, tags, lifecycle stage, etc.)
 * - Group filtering (groupId)
 *
 * The response is transformed to match the PaginatedResponse type
 * used by the UI table components.
 *
 * @param params - Filter and pagination parameters
 * @param options - Query options (enabled)
 * @returns Query result with paginated contact data
 *
 * @example
 * const { data, isLoading } = useContacts({
 *   page: 1,
 *   limit: 20,
 *   search: 'john',
 *   lifecycleStage: 'lead'
 * })
 */
export function useContacts(params?: ContactListParams, options: UseContactsOptions = {}) {
  const { enabled = true } = options

  return useQuery({
    queryKey: contactKeys.list(params || {}),
    queryFn: () => fetchContacts(params),
    enabled,
  })
}

/**
 * Fetch contacts data (shared between query and prefetch)
 */
async function fetchContacts(params?: ContactListParams): Promise<PaginatedResponse<Contact>> {
  const response = await api.get<ContactsListResponse>('/contacts', { params })
  return {
    success: response.data.success,
    data: response.data.data,
    pagination: response.data.meta,
  } as PaginatedResponse<Contact>
}

/**
 * prefetchContacts - Prefetch contacts list for smoother pagination
 *
 * Call this to prefetch the next page of contacts before the user navigates.
 * Typically used on hover/focus of pagination buttons.
 *
 * @param queryClient - React Query client instance
 * @param params - Same parameters as useContacts
 *
 * @example
 * const queryClient = useQueryClient()
 * // On pagination button hover:
 * prefetchContacts(queryClient, { ...currentParams, page: nextPage })
 */
export async function prefetchContacts(queryClient: QueryClient, params?: ContactListParams): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: contactKeys.list(params || {}),
    queryFn: () => fetchContacts(params),
  })
}

/**
 * Backend response shape for contact detail
 *
 * Includes the contact data and recent activities for the overview tab.
 */
interface ContactDetailResponse {
  success: boolean
  data: {
    contact: Contact
    recentActivities: unknown[]
  }
}

// =============================================================================
// DETAIL QUERIES
// =============================================================================

/**
 * useContact - Fetch a single contact by ID
 *
 * Retrieves full contact details including company relationship,
 * tags, groups, and other extended information.
 *
 * The query is disabled when no ID is provided (enabled: !!id).
 * Limited to 1 retry to fail fast on 404s.
 *
 * @param id - The contact's UUID
 * @returns Query result with contact data
 *
 * @example
 * const { data: contact, isLoading } = useContact(contactId)
 */
export function useContact(id: string) {
  return useQuery({
    queryKey: contactKeys.detail(id),
    queryFn: async () => {
      const response = await api.get<ContactDetailResponse>(`/contacts/${id}`)
      return response.data.data.contact
    },
    enabled: !!id,
    retry: 1,
  })
}

// =============================================================================
// MUTATIONS - CREATE, UPDATE, DELETE
// =============================================================================

/**
 * useCreateContact - Create a new contact
 *
 * Creates a contact with the provided data and invalidates relevant caches.
 * If the contact is linked to a company, also invalidates that company's
 * contacts list and detail to keep related views in sync.
 *
 * @returns Mutation function and state
 *
 * @example
 * const createContact = useCreateContact()
 * await createContact.mutateAsync({
 *   firstName: 'John',
 *   lastName: 'Doe',
 *   email: 'john@example.com'
 * })
 */
export function useCreateContact() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (data: CreateContactData) => {
      const response = await api.post<ApiResponse<Contact>>('/contacts', data)
      return response.data.data
    },
    onSuccess: () => {
      // Invalidate contact queries
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
    },
  })
}

/**
 * useUpdateContact - Update an existing contact
 *
 * Updates contact fields and invalidates the specific contact detail
 * cache as well as all list caches (since displayed data may change).
 *
 * @returns Mutation function and state
 *
 * @example
 * const updateContact = useUpdateContact()
 * await updateContact.mutateAsync({
 *   id: contactId,
 *   data: { lifecycleStage: 'customer' }
 * })
 */
export function useUpdateContact() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateContactData }) => {
      const response = await api.patch<ApiResponse<Contact>>(`/contacts/${id}`, data)
      return response.data.data
    },
    onSuccess: (_contact, { id }) => {
      // Invalidate contact queries
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
      queryClient.invalidateQueries({ queryKey: contactKeys.detail(id) })
    },
  })
}

/**
 * useDeleteContact - Delete a contact
 *
 * Permanently removes a contact. Invalidates all list caches
 * since pagination may shift after deletion.
 *
 * Note: This is a hard delete. Consider soft delete for audit trails.
 *
 * @returns Mutation function and state
 */
export function useDeleteContact() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/contacts/${id}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
    },
  })
}

// =============================================================================
// BULK OPERATIONS
// =============================================================================

/**
 * useBulkCreateContacts - Create multiple contacts at once
 *
 * Used primarily for CSV/Excel imports. The backend processes
 * contacts and returns both successfully created records and
 * any errors that occurred.
 *
 * @returns Mutation function and state
 *
 * @example
 * const bulkCreate = useBulkCreateContacts()
 * const result = await bulkCreate.mutateAsync(contactsArray)
 * console.log(`Created ${result.created.length}, errors: ${result.errors.length}`)
 */
export function useBulkCreateContacts() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (contacts: CreateContactData[]) => {
      const response = await api.post<ApiResponse<{ created: Contact[]; errors: unknown[] }>>('/contacts/bulk', {
        contacts,
      })
      return response.data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
    },
  })
}

// =============================================================================
// TAG MANAGEMENT
// =============================================================================

/**
 * useAddContactTags - Add tags to a contact
 *
 * Appends tags to a contact's existing tags. Duplicate tags are
 * handled by the backend (no duplicates stored).
 *
 * Invalidates both detail and list caches since tags appear in both.
 *
 * @returns Mutation function and state
 *
 * @example
 * const addTags = useAddContactTags()
 * await addTags.mutateAsync({ id: contactId, tags: ['vip', 'newsletter'] })
 */
export function useAddContactTags() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, tags }: { id: string; tags: string[] }) => {
      const response = await api.post<ApiResponse<Contact>>(`/contacts/${id}/tags`, { tags })
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: contactKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
    },
  })
}

/**
 * useRemoveContactTags - Remove tags from a contact
 *
 * Removes specific tags from a contact's tag list.
 * Non-existent tags are silently ignored.
 *
 * @returns Mutation function and state
 *
 * @example
 * const removeTags = useRemoveContactTags()
 * await removeTags.mutateAsync({ id: contactId, tags: ['old-tag'] })
 */
export function useRemoveContactTags() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, tags }: { id: string; tags: string[] }) => {
      const response = await api.delete<ApiResponse<Contact>>(`/contacts/${id}/tags`, {
        data: { tags },
      })
      return response.data.data
    },
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: contactKeys.detail(id) })
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
    },
  })
}

/**
 * useContactTags - Get all unique tags for autocomplete
 *
 * Fetches contacts and extracts unique tags for use in tag input
 * autocomplete suggestions. Tags are sorted alphabetically.
 *
 * Has a 5-minute stale time since tags don't change frequently.
 *
 * Note: This approach has a limitation - it only sees tags from
 * the first 100 contacts. For large tag sets, consider a dedicated
 * backend endpoint.
 *
 * @returns Query result with sorted array of unique tags
 */
export function useContactTags() {
  return useQuery({
    queryKey: [...contactKeys.all, 'tags'],
    queryFn: async () => {
      // Fetch contacts to get a sample of tags (backend max is 100 per request)
      const response = await api.get<ContactsListResponse>('/contacts', {
        params: { limit: 100 },
      })
      const allTags = new Set<string>()
      // response.data.data is the contacts array (paginated() helper response)
      response.data.data.forEach((contact) => {
        contact.tags?.forEach((tag) => allTags.add(tag))
      })
      return Array.from(allTags).sort()
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

// ============================================================================
// Customer Context (Automotive)
// ============================================================================

/**
 * Customer context for automotive contacts.
 * Includes current vehicle, F&I products, trade-in history, and claims.
 */
export interface CustomerContext {
  // Customer status
  isCustomer: boolean
  customerSince: string | null

  // Current vehicle
  currentVehicle: {
    id: string
    make: string
    model: string
    variant: string | null
    year: number
    registrationNo: string | null
    mileage: number
    mileageUnit: string
    exteriorColor: string | null
    purchaseDate: string | null
    primaryImage: {
      url: string
      thumbnailUrl: string | null
    } | null
  } | null

  // F&I products purchased (from all deals)
  fiProducts: Array<{
    id: string
    productName: string
    productType: string
    providerName: string | null
    status: string
    termMonths: number | null
    coverageKm: number | null
    contractStartDate: string | null
    contractEndDate: string | null
    sellPrice: number
    isExpired: boolean
    isActive: boolean
    dealId: string
    dealName: string
    claimCount: number
  }>

  // Trade-in history
  tradeIns: Array<{
    id: string
    make: string
    model: string
    year: number
    registrationNo: string | null
    tradedDate: string
    acceptedValue: number | null
  }>

  // Claims history
  claims: Array<{
    id: string
    claimNumber: string
    claimType: string
    status: string
    claimDate: string
    estimatedAmount: number | null
    approvedAmount: number | null
    paidAmount: number | null
  }>

  // Summary stats
  stats: {
    totalVehiclesPurchased: number
    totalTradeIns: number
    activeFIProducts: number
    expiredFIProducts: number
    totalClaims: number
    pendingClaims: number
  }
}

interface CustomerContextResponse {
  success: boolean
  data: CustomerContext
}

export const customerContextKeys = {
  all: ['customer-context'] as const,
  detail: (contactId: string) => [...customerContextKeys.all, contactId] as const,
}

/**
 * Fetch customer context for a contact (automotive).
 * Returns vehicle ownership, F&I products, trade-ins, and claims.
 */
export function useCustomerContext(contactId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: customerContextKeys.detail(contactId),
    queryFn: async () => {
      const response = await api.get<CustomerContextResponse>(`/contacts/${contactId}/customer-context`)
      return response.data.data
    },
    enabled: options?.enabled !== false && !!contactId,
    staleTime: 2 * 60 * 1000, // 2 minutes
  })
}

// ============================================================================
// Lead Score (Automated Algorithm)
// ============================================================================

import type { LeadScoreBreakdown } from '@/types/api'

/**
 * Response from lead score endpoint
 */
interface LeadScoreResponse {
  success: boolean
  data: {
    contact: {
      id: string
      name: string
      email: string | null
      lifecycleStage: string
    }
    score: number
    classification: {
      label: string
      color: string
      priority: 'immediate' | 'high' | 'medium' | 'low' | 'minimal'
    }
    breakdown: LeadScoreBreakdown | null
    updatedAt: string | null
  }
}

/**
 * Response from lead score refresh endpoint
 */
interface LeadScoreRefreshResponse {
  success: boolean
  data: {
    message: string
    score: number
    classification: {
      label: string
      color: string
      priority: 'immediate' | 'high' | 'medium' | 'low' | 'minimal'
    }
    breakdown: LeadScoreBreakdown
  }
}

export const leadScoreKeys = {
  all: ['lead-score'] as const,
  detail: (contactId: string) => [...leadScoreKeys.all, contactId] as const,
}

/**
 * useLeadScore - Fetch detailed lead score for a contact
 *
 * Returns the current lead score with breakdown by category (intent, engagement, etc.)
 * and the classification label (Hot, Qualified, Warm, Cold, Inactive).
 *
 * @param contactId - The contact ID
 * @param options - Query options
 * @returns Query result with lead score details
 */
export function useLeadScore(contactId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: leadScoreKeys.detail(contactId),
    queryFn: async () => {
      const response = await api.get<LeadScoreResponse>(`/contacts/${contactId}/lead-score`)
      return response.data.data
    },
    enabled: options?.enabled !== false && !!contactId,
    staleTime: 60 * 1000, // 1 minute
  })
}

/**
 * useRefreshLeadScore - Force recalculation of a contact's lead score
 *
 * Triggers the backend to recompute the lead score based on current data.
 * The score considers: test drives, trade-ins, quotes, deals, activities,
 * campaign engagement, and more.
 *
 * @returns Mutation function and state
 *
 * @example
 * const refreshScore = useRefreshLeadScore()
 * await refreshScore.mutateAsync(contactId)
 */
export function useRefreshLeadScore() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (contactId: string) => {
      const response = await api.post<LeadScoreRefreshResponse>(`/contacts/${contactId}/lead-score/refresh`)
      return response.data.data
    },
    onSuccess: (_, contactId) => {
      // Invalidate both lead score and contact detail caches
      queryClient.invalidateQueries({ queryKey: leadScoreKeys.detail(contactId) })
      queryClient.invalidateQueries({ queryKey: contactKeys.detail(contactId) })
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() })
    },
  })
}
