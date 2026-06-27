import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { IntakeStage } from '@/components/trade-in-detail/workflow/IntakeStage'
import type { TradeIn } from '@/types/trade-in'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'

// Factory for stage info
function createStageInfo(overrides: Partial<StageInfo> = {}): StageInfo {
  return {
    id: 'intake',
    label: 'Intake',
    number: 1,
    isActive: true,
    isComplete: false,
    isLocked: false,
    lockReason: undefined,
    requirements: [],
    completedCount: 0,
    totalCount: 5,
    ...overrides,
  }
}

// Factory for trade-in data
function createMockTradeIn(overrides: Partial<TradeIn> = {}): TradeIn {
  return {
    id: 'trade-in-123',
    branchId: 'branch-1',
    branch: { id: 'branch-1', name: 'Main Branch', code: 'MB' },
    vin: 'ABC123456789',
    make: 'Toyota',
    model: 'Corolla',
    variant: '1.8 XR',
    year: 2020,
    bodyType: 'Sedan',
    engineSize: '1.8L',
    fuelType: 'PETROL',
    transmission: 'AUTOMATIC',
    drivetrain: 'FWD',
    mileage: 50000,
    mileageUnit: 'km',
    exteriorColor: 'Silver',
    interiorColor: 'Black',
    registrationNo: 'CA 123-456',
    exteriorCondition: null,
    interiorCondition: null,
    mechanicalCondition: null,
    overallCondition: null,
    hasServiceHistory: false,
    hasDamage: false,
    damageDescription: null,
    marketValue: null,
    offeredValue: null,
    acceptedValue: null,
    currency: 'ZAR',
    status: 'PENDING',
    appraisedAt: null,
    appraisedBy: null,
    customerNotes: 'Test notes',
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
    contacts: [
      {
        id: 'tc-1',
        contactId: 'c-1',
        contact: { id: 'c-1', firstName: 'John', lastName: 'Doe', email: 'john@example.com', phone: null },
        role: null,
        isPrimary: true,
      },
    ],
    activities: [],
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('IntakeStage', () => {
  const defaultProps = {
    tradeIn: createMockTradeIn(),
    stage: createStageInfo(),
    isFieldLocked: vi.fn().mockReturnValue(false),
    isFieldRequired: vi.fn().mockReturnValue(false),
    onFieldChange: vi.fn(),
  }

  it('renders stage section with label', () => {
    render(<IntakeStage {...defaultProps} />)

    expect(screen.getByRole('region', { name: 'Stage 1: Intake' })).toBeInTheDocument()
  })

  it('renders vehicle identification section', () => {
    render(<IntakeStage {...defaultProps} />)

    expect(screen.getByText('Vehicle Identification')).toBeInTheDocument()
    expect(screen.getByLabelText('VIN')).toBeInTheDocument()
    expect(screen.getByLabelText('Registration')).toBeInTheDocument()
  })

  it('renders vehicle details section', () => {
    render(<IntakeStage {...defaultProps} />)

    expect(screen.getByText('Vehicle Details')).toBeInTheDocument()
    expect(screen.getByLabelText('Make')).toBeInTheDocument()
    expect(screen.getByLabelText('Model')).toBeInTheDocument()
    expect(screen.getByLabelText('Year')).toBeInTheDocument()
  })

  it('renders technical specifications section', () => {
    render(<IntakeStage {...defaultProps} />)

    expect(screen.getByText('Technical Specifications')).toBeInTheDocument()
  })

  it('displays trade-in values in inputs', () => {
    render(<IntakeStage {...defaultProps} />)

    expect(screen.getByLabelText('VIN')).toHaveValue('ABC123456789')
    expect(screen.getByLabelText('Make')).toHaveValue('Toyota')
    expect(screen.getByLabelText('Model')).toHaveValue('Corolla')
  })

  it('calls onFieldChange on input blur', () => {
    const onFieldChange = vi.fn()
    render(<IntakeStage {...defaultProps} onFieldChange={onFieldChange} />)

    const makeInput = screen.getByLabelText('Make')
    fireEvent.change(makeInput, { target: { value: 'Honda' } })
    fireEvent.blur(makeInput)

    expect(onFieldChange).toHaveBeenCalledWith('make', 'Honda')
  })

  it('shows required indicator when field is required', () => {
    const isFieldRequired = vi.fn().mockImplementation((field: string) => field === 'make')
    render(<IntakeStage {...defaultProps} isFieldRequired={isFieldRequired} tradeIn={createMockTradeIn({ make: '' })} />)

    // The required asterisk should appear for make field
    const labels = screen.getAllByText('*')
    expect(labels.length).toBeGreaterThan(0)
  })

  it('disables inputs when field is locked', () => {
    const isFieldLocked = vi.fn().mockImplementation((field: string) => field === 'vin')
    render(<IntakeStage {...defaultProps} isFieldLocked={isFieldLocked} />)

    expect(screen.getByLabelText('VIN')).toBeDisabled()
    expect(screen.getByLabelText('Make')).not.toBeDisabled()
  })

  it('displays contact information', () => {
    render(<IntakeStage {...defaultProps} />)

    expect(screen.getByText('Contact')).toBeInTheDocument()
    expect(screen.getByText('John Doe')).toBeInTheDocument()
    expect(screen.getByText('Primary')).toBeInTheDocument()
  })

  it('does not display contact section when no contacts', () => {
    render(<IntakeStage {...defaultProps} tradeIn={createMockTradeIn({ contacts: [] })} />)

    expect(screen.queryByText('Contact')).not.toBeInTheDocument()
  })

  it('displays customer notes', () => {
    render(<IntakeStage {...defaultProps} />)

    expect(screen.getByLabelText('Customer Notes')).toHaveValue('Test notes')
  })
})
