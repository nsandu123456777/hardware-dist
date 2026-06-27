import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AppraisalStage } from '@/components/trade-in-detail/workflow/AppraisalStage'
import { DEFAULT_TRADE_IN_SETTINGS } from '@/types/tenant-settings'
import type { TradeIn, TradeInMediaItem } from '@/types/trade-in'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'

// Factory for stage info
function createStageInfo(overrides: Partial<StageInfo> = {}): StageInfo {
  return {
    id: 'appraisal',
    label: 'Appraisal',
    number: 2,
    isActive: true,
    isComplete: false,
    isLocked: false,
    lockReason: undefined,
    requirements: [],
    completedCount: 0,
    totalCount: 6,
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
    mechanicalCondition: 'FAIR',
    overallCondition: 'GOOD',
    hasServiceHistory: true,
    hasDamage: false,
    damageDescription: null,
    marketValue: 150000,
    offeredValue: 140000,
    acceptedValue: null,
    currency: 'ZAR',
    status: 'PENDING',
    appraisedAt: null,
    appraisedBy: null,
    customerNotes: null,
    appraisalNotes: 'Good condition overall',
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

describe('AppraisalStage', () => {
  const defaultProps = {
    tradeIn: createMockTradeIn(),
    stage: createStageInfo(),
    settings: DEFAULT_TRADE_IN_SETTINGS,
    mediaItems: [] as TradeInMediaItem[],
    isFieldLocked: vi.fn().mockReturnValue(false),
    onFieldChange: vi.fn(),
    onPhotoUpload: vi.fn(),
    onPhotoDelete: vi.fn(),
  }

  it('renders stage section with label', () => {
    render(<AppraisalStage {...defaultProps} />)

    expect(screen.getByRole('region', { name: 'Stage 2: Appraisal' })).toBeInTheDocument()
  })

  it('renders condition assessment section', () => {
    render(<AppraisalStage {...defaultProps} />)

    expect(screen.getByText('Condition Assessment')).toBeInTheDocument()
  })

  it('renders condition dropdowns based on settings', () => {
    const settings = {
      ...DEFAULT_TRADE_IN_SETTINGS,
      requiredConditionRatings: ['exterior', 'interior', 'mechanical', 'overall'] as (
        | 'exterior'
        | 'interior'
        | 'mechanical'
        | 'overall'
      )[],
    }
    render(<AppraisalStage {...defaultProps} settings={settings} />)

    expect(screen.getByLabelText('Exterior Condition')).toBeInTheDocument()
    expect(screen.getByLabelText('Interior Condition')).toBeInTheDocument()
    expect(screen.getByLabelText('Mechanical Condition')).toBeInTheDocument()
    expect(screen.getByLabelText('Overall Condition')).toBeInTheDocument()
  })

  it('renders service history checkbox', () => {
    render(<AppraisalStage {...defaultProps} />)

    expect(screen.getByLabelText('Has service history')).toBeInTheDocument()
    expect(screen.getByLabelText('Has service history')).toBeChecked()
  })

  it('renders damage checkbox', () => {
    render(<AppraisalStage {...defaultProps} />)

    expect(screen.getByLabelText('Has damage')).toBeInTheDocument()
  })

  it('shows damage description when hasDamage is checked', () => {
    render(<AppraisalStage {...defaultProps} tradeIn={createMockTradeIn({ hasDamage: true })} />)

    expect(screen.getByText('Damage Description')).toBeInTheDocument()
  })

  it('hides damage description when hasDamage is unchecked', () => {
    render(<AppraisalStage {...defaultProps} tradeIn={createMockTradeIn({ hasDamage: false })} />)

    expect(screen.queryByText('Damage Description')).not.toBeInTheDocument()
  })

  it('renders photos section', () => {
    render(<AppraisalStage {...defaultProps} />)

    expect(screen.getByText('Vehicle Photos')).toBeInTheDocument()
  })

  it('shows damage section when hasDamage is true', () => {
    render(<AppraisalStage {...defaultProps} tradeIn={createMockTradeIn({ hasDamage: true })} />)

    // Damage section shows when hasDamage is true
    expect(screen.getByText('Damage Description')).toBeInTheDocument()
  })

  it('renders valuation section', () => {
    render(<AppraisalStage {...defaultProps} />)

    expect(screen.getByText('Valuation')).toBeInTheDocument()
    expect(screen.getByLabelText('Market Value')).toBeInTheDocument()
    expect(screen.getByLabelText('Offered Value')).toBeInTheDocument()
  })

  it('displays market and offered values', () => {
    render(<AppraisalStage {...defaultProps} />)

    // Check the value summary shows the values (using Intl.NumberFormat format)
    expect(screen.getByText('ZAR 150,000.00')).toBeInTheDocument()
    expect(screen.getByText('ZAR 140,000.00')).toBeInTheDocument()
  })

  it('displays margin calculation', () => {
    render(<AppraisalStage {...defaultProps} />)

    // Margin = 150000 - 140000 = 10000
    expect(screen.getByText('ZAR 10,000.00')).toBeInTheDocument()
  })

  it('renders appraisal notes section', () => {
    render(<AppraisalStage {...defaultProps} />)

    expect(screen.getByText('Appraisal Notes')).toBeInTheDocument()
    expect(screen.getByLabelText('Internal Appraisal Notes')).toHaveValue('Good condition overall')
  })

  it('calls onFieldChange when damage toggle changes', () => {
    const onFieldChange = vi.fn()
    render(<AppraisalStage {...defaultProps} onFieldChange={onFieldChange} />)

    fireEvent.click(screen.getByLabelText('Has damage'))

    expect(onFieldChange).toHaveBeenCalledWith('hasDamage', true)
  })

  it('disables fields when locked', () => {
    const isFieldLocked = vi.fn().mockImplementation((field: string) => field === 'exteriorCondition')
    render(<AppraisalStage {...defaultProps} isFieldLocked={isFieldLocked} />)

    expect(screen.getByLabelText('Exterior Condition')).toBeDisabled()
  })
})
