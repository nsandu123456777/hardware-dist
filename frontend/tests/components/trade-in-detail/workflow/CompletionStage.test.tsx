import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { CompletionStage } from '@/components/trade-in-detail/workflow/CompletionStage'
import { DEFAULT_TRADE_IN_SETTINGS } from '@/types/tenant-settings'
import type { TradeIn, TradeInStatus, TradeInClearanceStatus } from '@/types/trade-in'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'

// Mock the convert hook
const mockConvert = vi.fn()

vi.mock('@/hooks/api/useTradeIns', () => ({
  useConvertTradeIn: () => ({
    mutateAsync: mockConvert,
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

// Mock window.confirm
const mockConfirm = vi.fn()
Object.defineProperty(window, 'confirm', {
  value: mockConfirm,
  writable: true,
})

// Factory for stage info
function createStageInfo(overrides: Partial<StageInfo> = {}): StageInfo {
  return {
    id: 'completion',
    label: 'Completion',
    number: 5,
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
    vin: 'ABC123',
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
    acceptedValue: 138000,
    currency: 'ZAR',
    status: 'APPROVED' as TradeInStatus,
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
    clearanceStatus: 'NOT_REQUIRED' as TradeInClearanceStatus,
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

// Wrapper component with router
function renderWithRouter(ui: React.ReactNode) {
  return render(<BrowserRouter>{ui}</BrowserRouter>)
}

describe('CompletionStage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockConfirm.mockReturnValue(true)
  })

  const defaultProps = {
    tradeIn: createMockTradeIn(),
    stage: createStageInfo(),
    settings: DEFAULT_TRADE_IN_SETTINGS,
  }

  it('renders stage section with label', () => {
    renderWithRouter(<CompletionStage {...defaultProps} />)

    expect(screen.getByRole('region', { name: 'Stage 5: Completion' })).toBeInTheDocument()
  })

  describe('APPROVED status - ready to complete', () => {
    it('renders ready for completion message', () => {
      renderWithRouter(<CompletionStage {...defaultProps} />)

      expect(screen.getByText('Ready for Completion')).toBeInTheDocument()
    })

    it('displays accepted value', () => {
      renderWithRouter(<CompletionStage {...defaultProps} />)

      expect(screen.getByText('Accepted Value')).toBeInTheDocument()
      expect(screen.getByText('ZAR 138,000.00')).toBeInTheDocument()
    })

    it('shows convert to inventory button', () => {
      renderWithRouter(<CompletionStage {...defaultProps} />)

      expect(screen.getByRole('button', { name: /convert to inventory/i })).toBeInTheDocument()
    })

    it('calls convert when button clicked and confirmed', async () => {
      mockConvert.mockResolvedValueOnce({ vehicle: { stockNumber: 'STK001' } })
      renderWithRouter(<CompletionStage {...defaultProps} />)

      fireEvent.click(screen.getByRole('button', { name: /convert to inventory/i }))

      await waitFor(() => {
        expect(mockConfirm).toHaveBeenCalled()
        expect(mockConvert).toHaveBeenCalledWith('trade-in-123')
      })
    })

    it('does not call convert when cancelled', async () => {
      mockConfirm.mockReturnValue(false)
      renderWithRouter(<CompletionStage {...defaultProps} />)

      fireEvent.click(screen.getByRole('button', { name: /convert to inventory/i }))

      expect(mockConvert).not.toHaveBeenCalled()
    })
  })

  describe('blocking requirements', () => {
    it('shows finance clearance requirement when applicable', () => {
      const settings = { ...DEFAULT_TRADE_IN_SETTINGS, requireFinanceClearance: true }
      renderWithRouter(
        <CompletionStage
          {...defaultProps}
          settings={settings}
          tradeIn={createMockTradeIn({
            hasOutstandingFinance: true,
            clearanceStatus: 'REQUESTED' as TradeInClearanceStatus,
          })}
        />
      )

      expect(screen.getByText('Requirements Pending')).toBeInTheDocument()
      expect(screen.getByText('• Finance clearance required')).toBeInTheDocument()
    })

    it('disables convert button when blocked', () => {
      const settings = { ...DEFAULT_TRADE_IN_SETTINGS, requireFinanceClearance: true }
      renderWithRouter(
        <CompletionStage
          {...defaultProps}
          settings={settings}
          tradeIn={createMockTradeIn({
            hasOutstandingFinance: true,
            clearanceStatus: 'REQUESTED' as TradeInClearanceStatus,
          })}
        />
      )

      expect(screen.getByRole('button', { name: /convert to inventory/i })).toBeDisabled()
    })
  })

  describe('SA Compliance checklist', () => {
    it('shows roadworthy requirement when enabled', () => {
      const settings = { ...DEFAULT_TRADE_IN_SETTINGS, requireRoadworthy: true, roadworthyValidityDays: 60 }
      renderWithRouter(<CompletionStage {...defaultProps} settings={settings} />)

      expect(screen.getByText('SA Compliance')).toBeInTheDocument()
      expect(screen.getByText(/roadworthy certificate required.*60 days/i)).toBeInTheDocument()
    })

    it('shows NaTIS deadline warning when enabled', () => {
      const settings = { ...DEFAULT_TRADE_IN_SETTINGS, enforceNatisDeadline: true }
      renderWithRouter(<CompletionStage {...defaultProps} settings={settings} />)

      expect(screen.getByText(/natis transfer within 21 days/i)).toBeInTheDocument()
    })
  })

  describe('converted to inventory', () => {
    const convertedProps = {
      ...defaultProps,
      tradeIn: createMockTradeIn({
        convertedVehicleId: 'vehicle-123',
        convertedVehicle: {
          id: 'vehicle-123',
          stockNumber: 'STK001',
        },
      }),
    }

    it('renders converted message', () => {
      renderWithRouter(<CompletionStage {...convertedProps} />)

      expect(screen.getByText('Converted to Inventory')).toBeInTheDocument()
    })

    it('shows vehicle stock number', () => {
      renderWithRouter(<CompletionStage {...convertedProps} />)

      expect(screen.getByText('Stock #STK001')).toBeInTheDocument()
    })

    it('shows link to view vehicle', () => {
      renderWithRouter(<CompletionStage {...convertedProps} />)

      const link = screen.getByRole('link', { name: /view vehicle/i })
      expect(link).toHaveAttribute('href', '/vehicles/vehicle-123')
    })

    it('shows completion reminder when not yet completed', () => {
      renderWithRouter(<CompletionStage {...convertedProps} />)

      expect(screen.getByText(/mark this trade-in as complete/i)).toBeInTheDocument()
    })
  })

  describe('COMPLETED status', () => {
    const completedProps = {
      ...defaultProps,
      tradeIn: createMockTradeIn({
        status: 'COMPLETED' as TradeInStatus,
        convertedVehicleId: 'vehicle-123',
        convertedVehicle: {
          id: 'vehicle-123',
          stockNumber: 'STK001',
        },
        activities: [
          {
            id: 'act-1',
            tradeInId: 'trade-in-123',
            type: 'STATUS_CHANGED',
            description: 'Status changed',
            metadata: { newStatus: 'COMPLETED' },
            userId: 'user-1',
            userName: 'Admin',
            createdAt: '2024-01-20T15:30:00Z',
          },
        ],
      }),
    }

    it('renders completed message', () => {
      renderWithRouter(<CompletionStage {...completedProps} />)

      expect(screen.getByText('Trade-In Completed')).toBeInTheDocument()
    })

    it('shows final value', () => {
      renderWithRouter(<CompletionStage {...completedProps} />)

      expect(screen.getByText('Final Value')).toBeInTheDocument()
      expect(screen.getByText('ZAR 138,000.00')).toBeInTheDocument()
    })

    it('shows link to converted vehicle', () => {
      renderWithRouter(<CompletionStage {...completedProps} />)

      expect(screen.getByRole('link', { name: /view vehicle.*stk001/i })).toBeInTheDocument()
    })
  })

  describe('pending completion (not ready)', () => {
    it('shows pending message for non-approved status', () => {
      renderWithRouter(<CompletionStage {...defaultProps} tradeIn={createMockTradeIn({ status: 'PENDING' as TradeInStatus })} />)

      expect(screen.getByText('Complete previous stages to unlock completion options.')).toBeInTheDocument()
    })

    it('shows rejected badge for rejected status', () => {
      renderWithRouter(
        <CompletionStage {...defaultProps} tradeIn={createMockTradeIn({ status: 'REJECTED' as TradeInStatus })} />
      )

      expect(screen.getByText('Rejected - Review Required')).toBeInTheDocument()
    })

    it('shows cancelled badge for cancelled status', () => {
      renderWithRouter(
        <CompletionStage {...defaultProps} tradeIn={createMockTradeIn({ status: 'CANCELLED' as TradeInStatus })} />
      )

      expect(screen.getByText('Cancelled')).toBeInTheDocument()
    })
  })
})
