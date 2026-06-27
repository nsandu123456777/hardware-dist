import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ApprovalStage } from '@/components/trade-in-detail/workflow/ApprovalStage'
import { DEFAULT_TRADE_IN_SETTINGS } from '@/types/tenant-settings'
import type { TradeIn, TradeInStatus } from '@/types/trade-in'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'

// Mock the API hooks
const mockRequestApproval = vi.fn()
const mockApprove = vi.fn()
const mockReject = vi.fn()

vi.mock('@/hooks/api/useTradeIns', () => ({
  useRequestApproval: () => ({
    mutateAsync: mockRequestApproval,
    isPending: false,
  }),
  useApproveTradeIn: () => ({
    mutateAsync: mockApprove,
    isPending: false,
  }),
  useRejectTradeIn: () => ({
    mutateAsync: mockReject,
    isPending: false,
  }),
}))

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

// Factory for stage info
function createStageInfo(overrides: Partial<StageInfo> = {}): StageInfo {
  return {
    id: 'approval',
    label: 'Approval',
    number: 3,
    isActive: true,
    isComplete: false,
    isLocked: false,
    lockReason: undefined,
    requirements: [],
    completedCount: 0,
    totalCount: 1,
    ...overrides,
  }
}

// Factory for trade-in data
function createMockTradeIn(overrides: Partial<TradeIn> = {}): TradeIn {
  return {
    id: 'trade-in-123',
    branchId: 'branch-1',
    branch: { id: 'branch-1', name: 'Main Branch', code: 'MB' },
    vin: null,
    make: 'Toyota',
    model: 'Corolla',
    variant: null,
    year: 2020,
    bodyType: null,
    engineSize: null,
    fuelType: null,
    transmission: null,
    drivetrain: null,
    mileage: 50000,
    mileageUnit: 'km',
    exteriorColor: null,
    interiorColor: null,
    registrationNo: null,
    exteriorCondition: 'GOOD',
    interiorCondition: 'GOOD',
    mechanicalCondition: 'GOOD',
    overallCondition: 'GOOD',
    hasServiceHistory: false,
    hasDamage: false,
    damageDescription: null,
    marketValue: 150000,
    offeredValue: 140000,
    acceptedValue: null,
    currency: 'ZAR',
    status: 'APPRAISED' as TradeInStatus,
    appraisedAt: null,
    appraisedBy: null,
    customerNotes: null,
    appraisalNotes: null,
    internalNotes: null,
    hasOutstandingFinance: false,
    outstandingFinanceAmount: null,
    lienHolderName: null,
    lienHolderPhone: null,
    lienHolderAccountNo: null,
    lienHolderEmail: null,
    settlementAmount: null,
    settlementDate: null,
    settlementMethod: null,
    settlementReference: null,
    settlementNotes: null,
    clearanceStatus: 'NOT_REQUIRED',
    clearanceRequestedAt: null,
    clearanceReceivedAt: null,
    clearanceDocumentUrl: null,
    convertedVehicleId: null,
    convertedVehicle: null,
    contacts: [],
    activities: [],
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('ApprovalStage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const defaultProps = {
    tradeIn: createMockTradeIn(),
    stage: createStageInfo(),
    settings: DEFAULT_TRADE_IN_SETTINGS,
    onFieldChange: vi.fn(),
  }

  describe('APPRAISED status (Ready for approval)', () => {
    it('renders ready for approval message', () => {
      render(<ApprovalStage {...defaultProps} />)

      expect(screen.getByText('Ready for Approval')).toBeInTheDocument()
    })

    it('displays offered value', () => {
      render(<ApprovalStage {...defaultProps} />)

      expect(screen.getByText('Offered Value')).toBeInTheDocument()
      expect(screen.getByText('ZAR 140,000.00')).toBeInTheDocument()
    })

    it('shows auto-approve threshold from settings', () => {
      const settings = { ...DEFAULT_TRADE_IN_SETTINGS, approvalThreshold: 100000 }
      render(<ApprovalStage {...defaultProps} settings={settings} />)

      expect(screen.getByText('Auto-approve threshold')).toBeInTheDocument()
      expect(screen.getByText('ZAR 100,000.00')).toBeInTheDocument()
    })

    it('shows auto-approve message when below threshold', () => {
      const settings = { ...DEFAULT_TRADE_IN_SETTINGS, approvalThreshold: 200000 }
      render(<ApprovalStage {...defaultProps} settings={settings} />)

      expect(screen.getByText('Below threshold - will be auto-approved')).toBeInTheDocument()
    })

    it('calls requestApproval when button clicked', async () => {
      mockRequestApproval.mockResolvedValueOnce({ autoApproved: false })
      render(<ApprovalStage {...defaultProps} />)

      const button = screen.getByRole('button', { name: /request manager approval|submit/i })
      fireEvent.click(button)

      await waitFor(() => {
        expect(mockRequestApproval).toHaveBeenCalledWith('trade-in-123')
      })
    })
  })

  describe('PENDING_APPROVAL status (Awaiting approval)', () => {
    const pendingProps = {
      ...defaultProps,
      tradeIn: createMockTradeIn({ status: 'PENDING_APPROVAL' as TradeInStatus }),
    }

    it('renders awaiting approval message', () => {
      render(<ApprovalStage {...pendingProps} />)

      expect(screen.getByText('Awaiting Manager Approval')).toBeInTheDocument()
    })

    it('shows approve and reject buttons', () => {
      render(<ApprovalStage {...pendingProps} />)

      expect(screen.getByRole('button', { name: /approve/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /reject/i })).toBeInTheDocument()
    })

    it('calls approve mutation when approve clicked', async () => {
      mockApprove.mockResolvedValueOnce({})
      render(<ApprovalStage {...pendingProps} />)

      fireEvent.click(screen.getByRole('button', { name: /approve/i }))

      await waitFor(() => {
        expect(mockApprove).toHaveBeenCalledWith({ id: 'trade-in-123' })
      })
    })
  })

  describe('APPROVED status', () => {
    const approvedProps = {
      ...defaultProps,
      tradeIn: createMockTradeIn({ status: 'APPROVED' as TradeInStatus }),
    }

    it('renders approved message', () => {
      render(<ApprovalStage {...approvedProps} />)

      expect(screen.getByText('Approved')).toBeInTheDocument()
    })

    it('shows accepted value input', () => {
      render(<ApprovalStage {...approvedProps} />)

      expect(screen.getByText('Accepted Value')).toBeInTheDocument()
    })

    it('pre-fills accepted value with offered value', () => {
      render(<ApprovalStage {...approvedProps} />)

      // Find the input by its id instead of label
      const input = screen.getByRole('spinbutton')
      expect(input).toHaveValue(140000)
    })

    it('calls onFieldChange when accepted value changes', () => {
      const onFieldChange = vi.fn()
      render(<ApprovalStage {...approvedProps} onFieldChange={onFieldChange} />)

      const input = screen.getByRole('spinbutton')
      fireEvent.change(input, { target: { value: '135000' } })
      fireEvent.blur(input)

      expect(onFieldChange).toHaveBeenCalledWith('acceptedValue', 135000)
    })

    it('displays final value badge when accepted value set', () => {
      render(
        <ApprovalStage
          {...approvedProps}
          tradeIn={createMockTradeIn({ status: 'APPROVED' as TradeInStatus, acceptedValue: 138000 })}
        />
      )

      expect(screen.getByText(/Final Value.*ZAR 138,000.00/)).toBeInTheDocument()
    })
  })

  describe('REJECTED status', () => {
    const rejectedProps = {
      ...defaultProps,
      tradeIn: createMockTradeIn({
        status: 'REJECTED' as TradeInStatus,
        activities: [
          {
            id: 'act-1',
            tradeInId: 'trade-in-123',
            type: 'REJECTED',
            description: 'Trade-in rejected',
            metadata: { reason: 'Value too high' },
            userId: 'user-1',
            userName: 'Manager',
            createdAt: '2024-01-15T10:00:00Z',
          },
        ],
      }),
    }

    it('renders rejected message', () => {
      render(<ApprovalStage {...rejectedProps} />)

      expect(screen.getByText('Rejected')).toBeInTheDocument()
    })

    it('shows rejection reason', () => {
      render(<ApprovalStage {...rejectedProps} />)

      expect(screen.getByText('Value too high')).toBeInTheDocument()
    })

    it('shows review warning', () => {
      render(<ApprovalStage {...rejectedProps} />)

      expect(screen.getByText(/review the appraisal and resubmit/i)).toBeInTheDocument()
    })
  })
})
