import { vi } from 'vitest'

// Mock API query responses with full React Query types
export function mockApiResponse<T>(data: T) {
  return {
    data,
    isLoading: false,
    isPending: false,
    isError: false,
    isSuccess: true,
    isLoadingError: false,
    isRefetchError: false,
    isStale: false,
    isFetched: true,
    isFetchedAfterMount: true,
    isFetching: false,
    isRefetching: false,
    isPaused: false,
    isPlaceholderData: false,
    isInitialLoading: false,
    isEnabled: true,
    error: null,
    errorUpdatedAt: 0,
    dataUpdatedAt: Date.now(),
    status: 'success' as const,
    fetchStatus: 'idle' as const,
    failureCount: 0,
    failureReason: null,
    errorUpdateCount: 0,
    refetch: vi.fn(),
    promise: Promise.resolve(data),
  }
}

// Mock loading query state
export function mockLoadingResponse() {
  return {
    data: undefined,
    isLoading: true,
    isPending: true,
    isError: false,
    isSuccess: false,
    isLoadingError: false,
    isRefetchError: false,
    isStale: false,
    isFetched: false,
    isFetchedAfterMount: false,
    isFetching: true,
    isRefetching: false,
    isPaused: false,
    isPlaceholderData: false,
    isInitialLoading: true,
    isEnabled: true,
    error: null,
    errorUpdatedAt: 0,
    dataUpdatedAt: 0,
    status: 'pending' as const,
    fetchStatus: 'fetching' as const,
    failureCount: 0,
    failureReason: null,
    errorUpdateCount: 0,
    refetch: vi.fn(),
    promise: Promise.resolve(undefined),
  }
}

// Mock error query state
export function mockErrorResponse(error: Error) {
  return {
    data: undefined,
    isLoading: false,
    isPending: false,
    isError: true,
    isSuccess: false,
    isLoadingError: true,
    isRefetchError: false,
    isStale: false,
    isFetched: true,
    isFetchedAfterMount: true,
    isFetching: false,
    isRefetching: false,
    isPaused: false,
    isPlaceholderData: false,
    isInitialLoading: false,
    isEnabled: true,
    error,
    errorUpdatedAt: Date.now(),
    dataUpdatedAt: 0,
    status: 'error' as const,
    fetchStatus: 'idle' as const,
    failureCount: 1,
    failureReason: error,
    errorUpdateCount: 1,
    refetch: vi.fn(),
    promise: Promise.resolve(undefined),
  }
}

// Mock mutation result with full React Query types
export function mockMutationResult() {
  return {
    mutate: vi.fn(),
    mutateAsync: vi.fn().mockResolvedValue(undefined),
    isPending: false,
    isIdle: true,
    isError: false,
    isSuccess: false,
    error: null,
    data: undefined,
    reset: vi.fn(),
    status: 'idle' as const,
    variables: undefined,
    context: undefined,
    failureCount: 0,
    failureReason: null,
    isPaused: false,
    submittedAt: 0,
  }
}

// Mock user for auth tests
export const mockUser = {
  id: 'user-123',
  email: 'test@example.com',
  firstName: 'Test',
  lastName: 'User',
  tenantId: 'tenant-123',
}

// Mock contact
export const mockContact = {
  id: 'contact-123',
  firstName: 'John',
  lastName: 'Doe',
  email: 'john@example.com',
  phone: '+1234567890',
  tenantId: 'tenant-123',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

// Mock conversation
export const mockConversation = {
  id: 'conv-123',
  subject: 'Test Subject',
  channel: 'email',
  status: 'open',
  contactId: 'contact-123',
  tenantId: 'tenant-123',
  messages: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}
