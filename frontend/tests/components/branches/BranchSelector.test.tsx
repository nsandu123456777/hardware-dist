import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '../../utils/render'
import { BranchSelector } from '@/components/branches/BranchSelector'
import * as BranchContext from '@/contexts/BranchContext'

const mockPosition = {
  id: 'pos-1',
  code: 'GENERAL_MANAGER',
  name: 'General Manager',
  level: 3,
  department: {
    id: 'dept-1',
    code: 'ADMIN',
    name: 'Administration',
  },
}

describe('BranchSelector', () => {
  it('renders corporate badge when user has no branches', () => {
    vi.spyOn(BranchContext, 'useBranchContext').mockReturnValue({
      branches: [],
      activeBranch: null,
      setActiveBranch: vi.fn(),
      isLoading: false,
      isCorporateUser: true,
    })

    render(<BranchSelector />)
    expect(screen.getByText('Corporate')).toBeInTheDocument()
  })

  it('renders static badge for single branch user', () => {
    const mockBranch = {
      id: '1',
      branchId: 'branch-1',
      isPrimary: true,
      positionId: 'pos-1',
      position: mockPosition,
      branch: {
        id: 'branch-1',
        name: 'Test Branch',
        code: 'TB',
        city: 'Test City',
        isActive: true,
      },
    }

    vi.spyOn(BranchContext, 'useBranchContext').mockReturnValue({
      branches: [mockBranch],
      activeBranch: mockBranch,
      setActiveBranch: vi.fn(),
      isLoading: false,
      isCorporateUser: false,
    })

    render(<BranchSelector />)
    expect(screen.getByText('Test Branch')).toBeInTheDocument()
  })

  it('renders combobox for multi-branch user', () => {
    const mockBranches = [
      {
        id: '1',
        branchId: 'branch-1',
        isPrimary: true,
        positionId: 'pos-1',
        position: mockPosition,
        branch: {
          id: 'branch-1',
          name: 'Branch 1',
          code: 'B1',
          city: 'City 1',
          isActive: true,
        },
      },
      {
        id: '2',
        branchId: 'branch-2',
        isPrimary: false,
        positionId: 'pos-1',
        position: mockPosition,
        branch: {
          id: 'branch-2',
          name: 'Branch 2',
          code: 'B2',
          city: 'City 2',
          isActive: true,
        },
      },
    ]

    vi.spyOn(BranchContext, 'useBranchContext').mockReturnValue({
      branches: mockBranches,
      activeBranch: mockBranches[0],
      setActiveBranch: vi.fn(),
      isLoading: false,
      isCorporateUser: false,
    })

    render(<BranchSelector />)
    expect(screen.getByRole('combobox')).toBeInTheDocument()
    expect(screen.getByText('Branch 1')).toBeInTheDocument()
  })
})
