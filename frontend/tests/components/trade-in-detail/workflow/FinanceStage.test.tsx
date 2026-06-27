import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { FinanceStage } from '@/components/trade-in-detail/workflow/FinanceStage'
import { DEFAULT_TRADE_IN_SETTINGS } from '@/types/tenant-settings'
import type { TradeIn, TradeInClearanceStatus, TradeInMediaItem } from '@/types/trade-in'
import type { StageInfo } from '@/hooks/useTradeInWorkflow'

// Factory for stage info
function createStageInfo(overrides: Partial<StageInfo> = {}): StageInfo {
  return {
    id: 'finance',
    label: 'Finance',
    number: 4,
    isActive: true,
    isComplete: false,
    isLocked: false,
    lockReason: undefined,
    requirements: [],
    completedCount: 0,
    totalCount: 3,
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
    acceptedValue: 138000,
    currency: 'ZAR',
    status: 'APPROVED',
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

// Factory for media items
function createMockMediaItem(overrides: Partial<TradeInMediaItem> = {}): TradeInMediaItem {
  return {
    id: 'media-1',
    tradeInId: 'trade-in-123',
    type: 'DOCUMENT',
    filename: 'document.pdf',
    url: 'https://example.com/document.pdf',
    thumbnailUrl: null,
    mimeType: 'application/pdf',
    fileSize: 12345,
    isPrimary: false,
    sortOrder: 0,
    altText: null,
    caption: null,
    category: 'roadworthy_certificate',
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('FinanceStage', () => {
  const defaultProps = {
    tradeIn: createMockTradeIn(),
    stage: createStageInfo(),
    settings: DEFAULT_TRADE_IN_SETTINGS,
    onFieldChange: vi.fn(),
    mediaItems: [] as TradeInMediaItem[],
    onDocumentUpload: vi.fn(),
    onDocumentDelete: vi.fn(),
  }

  it('renders stage section with label', () => {
    render(<FinanceStage {...defaultProps} />)

    expect(screen.getByRole('region', { name: 'Stage 4: Finance' })).toBeInTheDocument()
  })

  it('renders finance toggle checkbox', () => {
    render(<FinanceStage {...defaultProps} />)

    expect(screen.getByLabelText('Vehicle has outstanding finance')).toBeInTheDocument()
  })

  describe('when no outstanding finance', () => {
    it('shows "No Finance" badge', () => {
      render(<FinanceStage {...defaultProps} />)

      expect(screen.getByText('No Finance')).toBeInTheDocument()
    })

    it('does not show lien holder fields', () => {
      render(<FinanceStage {...defaultProps} />)

      expect(screen.queryByLabelText('Finance Company')).not.toBeInTheDocument()
      expect(screen.queryByLabelText('Outstanding Amount')).not.toBeInTheDocument()
    })
  })

  describe('when has outstanding finance', () => {
    const financeProps = {
      ...defaultProps,
      tradeIn: createMockTradeIn({
        hasOutstandingFinance: true,
        lienHolderName: 'WesBank',
        lienHolderAccountNo: '123456',
        lienHolderPhone: '+27 11 123 4567',
        lienHolderEmail: 'settlements@wesbank.co.za',
        outstandingFinanceAmount: 50000,
        settlementAmount: 48000,
      }),
    }

    it('shows lien holder details section', () => {
      render(<FinanceStage {...financeProps} />)

      expect(screen.getByText('Lien Holder Details')).toBeInTheDocument()
    })

    it('displays lien holder input fields', () => {
      render(<FinanceStage {...financeProps} />)

      expect(screen.getByLabelText('Finance Company')).toHaveValue('WesBank')
      expect(screen.getByLabelText('Account Number')).toHaveValue('123456')
      expect(screen.getByLabelText('Phone')).toHaveValue('+27 11 123 4567')
      expect(screen.getByLabelText('Email')).toHaveValue('settlements@wesbank.co.za')
    })

    it('shows settlement section', () => {
      render(<FinanceStage {...financeProps} />)

      expect(screen.getByText('Settlement')).toBeInTheDocument()
      expect(screen.getByLabelText('Outstanding Amount')).toBeInTheDocument()
      expect(screen.getByLabelText('Settlement Amount')).toBeInTheDocument()
    })

    it('displays settlement summary with equity calculation', () => {
      render(<FinanceStage {...financeProps} />)

      // Accepted value: 138000, Outstanding: 50000, Equity: 88000
      expect(screen.getByText('Customer Equity')).toBeInTheDocument()
      expect(screen.getByText('ZAR 88,000.00')).toBeInTheDocument()
    })

    it('shows negative equity warning when applicable', () => {
      render(
        <FinanceStage
          {...financeProps}
          tradeIn={createMockTradeIn({
            hasOutstandingFinance: true,
            acceptedValue: 50000,
            outstandingFinanceAmount: 80000,
          })}
        />
      )

      expect(screen.getByText(/negative equity/i)).toBeInTheDocument()
    })

    it('calls onFieldChange when fields change', () => {
      const onFieldChange = vi.fn()
      render(<FinanceStage {...financeProps} onFieldChange={onFieldChange} />)

      const amountInput = screen.getByLabelText('Outstanding Amount')
      fireEvent.change(amountInput, { target: { value: '55000' } })
      fireEvent.blur(amountInput)

      expect(onFieldChange).toHaveBeenCalledWith('outstandingFinanceAmount', 55000)
    })
  })

  describe('finance toggle behavior', () => {
    it('calls onFieldChange when toggle changes', () => {
      const onFieldChange = vi.fn()
      render(<FinanceStage {...defaultProps} onFieldChange={onFieldChange} />)

      fireEvent.click(screen.getByLabelText('Vehicle has outstanding finance'))

      expect(onFieldChange).toHaveBeenCalledWith('hasOutstandingFinance', true)
    })

    it('shows finance fields after toggle', () => {
      render(<FinanceStage {...defaultProps} />)

      // Initially no finance fields
      expect(screen.queryByText('Lien Holder Details')).not.toBeInTheDocument()

      // Toggle on
      fireEvent.click(screen.getByLabelText('Vehicle has outstanding finance'))

      // Finance fields should appear
      expect(screen.getByText('Lien Holder Details')).toBeInTheDocument()
    })
  })

  describe('clearance status', () => {
    const clearanceSettings = { ...DEFAULT_TRADE_IN_SETTINGS, requireFinanceClearance: true }

    it('shows clearance section when setting enabled', () => {
      render(
        <FinanceStage
          {...defaultProps}
          settings={clearanceSettings}
          tradeIn={createMockTradeIn({ hasOutstandingFinance: true })}
        />
      )

      // There are two Finance Clearance texts - one section header and one document type
      // Check for the clearance status indicator instead
      expect(screen.getByText('Not Required')).toBeInTheDocument()
    })

    it('displays clearance status correctly', () => {
      render(
        <FinanceStage
          {...defaultProps}
          settings={clearanceSettings}
          tradeIn={createMockTradeIn({
            hasOutstandingFinance: true,
            clearanceStatus: 'REQUESTED' as TradeInClearanceStatus,
          })}
        />
      )

      expect(screen.getByText('Requested')).toBeInTheDocument()
    })

    it('shows cleared badge when cleared', () => {
      render(
        <FinanceStage
          {...defaultProps}
          settings={clearanceSettings}
          tradeIn={createMockTradeIn({
            hasOutstandingFinance: true,
            clearanceStatus: 'CLEARED' as TradeInClearanceStatus,
          })}
        />
      )

      expect(screen.getByText('Complete')).toBeInTheDocument()
    })

    it('shows pending warning when clearance not complete', () => {
      render(
        <FinanceStage
          {...defaultProps}
          settings={clearanceSettings}
          tradeIn={createMockTradeIn({
            hasOutstandingFinance: true,
            clearanceStatus: 'REQUESTED' as TradeInClearanceStatus,
          })}
        />
      )

      expect(screen.getByText(/finance clearance must be received/i)).toBeInTheDocument()
    })

    it('shows document link when available', () => {
      render(
        <FinanceStage
          {...defaultProps}
          settings={clearanceSettings}
          tradeIn={createMockTradeIn({
            hasOutstandingFinance: true,
            clearanceStatus: 'RECEIVED' as TradeInClearanceStatus,
            clearanceDocumentUrl: 'https://example.com/document.pdf',
          })}
        />
      )

      const link = screen.getByRole('link', { name: /view clearance document/i })
      expect(link).toHaveAttribute('href', 'https://example.com/document.pdf')
    })
  })

  describe('compliance documents section', () => {
    it('renders compliance documents section', () => {
      render(<FinanceStage {...defaultProps} />)

      expect(screen.getByText('Compliance Documents')).toBeInTheDocument()
      expect(screen.getByText(/upload required documents/i)).toBeInTheDocument()
    })

    it('displays document count when documents exist', () => {
      const mediaItems = [
        createMockMediaItem({ category: 'roadworthy_certificate' }),
        createMockMediaItem({ id: 'media-2', category: 'finance_clearance_letter' }),
      ]

      render(<FinanceStage {...defaultProps} mediaItems={mediaItems} />)

      expect(screen.getByText(/2 of/i)).toBeInTheDocument()
    })

    it('renders stage section even when locked', () => {
      render(
        <FinanceStage
          {...defaultProps}
          stage={createStageInfo({ isLocked: true })}
        />
      )

      // The stage section is rendered even when locked
      expect(screen.getByRole('region', { name: 'Stage 4: Finance' })).toBeInTheDocument()
    })
  })
})
