/* eslint-disable @typescript-eslint/no-explicit-any -- Test mocks use partial implementations */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '../utils/render'

// Mock the hooks module before importing the component
vi.mock('@/hooks/api/useBranches', () => ({
  useBranches: vi.fn(),
  useDeleteBranch: vi.fn(),
  useBranch: vi.fn(),
  useCreateBranch: vi.fn(),
  useUpdateBranch: vi.fn(),
}))

vi.mock('@/hooks/useBranchAccess', () => ({
  useBranchAccess: vi.fn(() => ({
    canManageBranches: true,
    isCorporateUser: true,
    userBranches: [],
  })),
}))

import Branches from '@/pages/Branches'
import * as useBranchesHook from '@/hooks/api/useBranches'

// Default mutation mock for create/update
const mockMutation = {
  mutateAsync: vi.fn(),
  isPending: false,
  isError: false,
  error: null,
  reset: vi.fn(),
}

describe('Branches', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Set default mocks for create and update branches
    vi.mocked(useBranchesHook.useCreateBranch).mockReturnValue(mockMutation as any)
    vi.mocked(useBranchesHook.useUpdateBranch).mockReturnValue(mockMutation as any)
  })

  it('renders loading state', () => {
    vi.mocked(useBranchesHook.useBranches).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
      refetch: vi.fn(),
    } as any)

    vi.mocked(useBranchesHook.useDeleteBranch).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any)

    const { container } = render(<Branches />)
    // PageLoader renders a minimal background div during loading
    // It doesn't show a spinner to avoid UI flash for fast loads
    expect(container.querySelector('.bg-background')).toBeInTheDocument()
    // Should not render the page title during loading
    expect(screen.queryByText('Branches')).not.toBeInTheDocument()
  })

  it('renders empty state when no branches', async () => {
    vi.mocked(useBranchesHook.useBranches).mockReturnValue({
      data: {
        data: [],
        pagination: {
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPrevPage: false,
        },
      },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any)

    vi.mocked(useBranchesHook.useDeleteBranch).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any)

    render(<Branches />)

    await waitFor(() => {
      expect(screen.getByText(/no branches found/i)).toBeInTheDocument()
    })
  })

  it('renders branch list with data', async () => {
    const mockBranches = [
      {
        id: 'branch-1',
        tenantId: 'tenant-1',
        name: 'Test Branch',
        code: 'TB',
        description: 'Test Description',
        address: '123 Main St',
        city: 'Test City',
        province: 'Test Province',
        postalCode: '12345',
        country: 'Test Country',
        latitude: null,
        longitude: null,
        phone: '+27 11 123 4567',
        email: 'test@example.com',
        brands: [],
        businessHours: {},
        timezone: null,
        managerId: null,
        manager: null,
        isActive: true,
        isHeadquarters: false,
        settings: {},
        staffCount: 5,
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
      },
    ]

    vi.mocked(useBranchesHook.useBranches).mockReturnValue({
      data: {
        data: mockBranches,
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any)

    vi.mocked(useBranchesHook.useDeleteBranch).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any)

    render(<Branches />)

    await waitFor(() => {
      expect(screen.getByText('Test Branch')).toBeInTheDocument()
      expect(screen.getByText('TB')).toBeInTheDocument()
      expect(screen.getByText('Test City, Test Province')).toBeInTheDocument()
      expect(screen.getByText('5')).toBeInTheDocument()
    })
  })

  it('renders add branch button in header', () => {
    vi.mocked(useBranchesHook.useBranches).mockReturnValue({
      data: {
        data: [],
        pagination: {
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPrevPage: false,
        },
      },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    } as any)

    vi.mocked(useBranchesHook.useDeleteBranch).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any)

    render(<Branches />)

    // When empty, there are two "Add Branch" buttons: one in header, one in empty state
    const addButtons = screen.getAllByRole('button', { name: /add branch/i })
    expect(addButtons.length).toBeGreaterThanOrEqual(1)
  })
})
