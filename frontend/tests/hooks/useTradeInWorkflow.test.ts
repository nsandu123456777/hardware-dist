import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useTradeInWorkflow, WORKFLOW_STAGES } from '@/hooks/useTradeInWorkflow'
import { DEFAULT_TRADE_IN_SETTINGS } from '@/types/tenant-settings'
import type { TradeIn } from '@/types/trade-in'

// Mock dependencies
vi.mock('@/hooks/useTradeInSettings', () => ({
  useTradeInSettings: () => ({
    settings: DEFAULT_TRADE_IN_SETTINGS,
    isLoading: false,
    error: null,
  }),
}))

vi.mock('@/hooks/api/useTradeInMedia', () => ({
  useTradeInMedia: () => ({
    data: [],
    isLoading: false,
  }),
}))

// Factory for creating test trade-in data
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
    contacts: [{ id: 'tc-1', contactId: 'c-1', contact: { id: 'c-1', firstName: 'John', lastName: 'Doe', email: 'john@example.com', phone: null }, role: null, isPrimary: true }],
    activities: [],
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('useTradeInWorkflow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('WORKFLOW_STAGES constant', () => {
    it('has 5 stages in correct order', () => {
      expect(WORKFLOW_STAGES).toHaveLength(5)
      expect(WORKFLOW_STAGES.map(s => s.id)).toEqual([
        'intake',
        'appraisal',
        'approval',
        'finance',
        'completion',
      ])
    })

    it('has correct stage numbers', () => {
      WORKFLOW_STAGES.forEach((stage, index) => {
        expect(stage.number).toBe(index + 1)
      })
    })
  })

  describe('currentStage determination', () => {
    it('returns "intake" for PENDING status', () => {
      const tradeIn = createMockTradeIn({ status: 'PENDING' })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      expect(result.current.currentStage).toBe('intake')
      expect(result.current.currentStageNumber).toBe(1)
    })

    it('returns "appraisal" for APPRAISED status', () => {
      const tradeIn = createMockTradeIn({ status: 'APPRAISED' })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      expect(result.current.currentStage).toBe('appraisal')
      expect(result.current.currentStageNumber).toBe(2)
    })

    it('returns "approval" for PENDING_APPROVAL status', () => {
      const tradeIn = createMockTradeIn({ status: 'PENDING_APPROVAL' })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      expect(result.current.currentStage).toBe('approval')
      expect(result.current.currentStageNumber).toBe(3)
    })

    it('returns "finance" for APPROVED status with outstanding finance', () => {
      const tradeIn = createMockTradeIn({
        status: 'APPROVED',
        hasOutstandingFinance: true,
      })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      expect(result.current.currentStage).toBe('finance')
      expect(result.current.currentStageNumber).toBe(4)
    })

    it('returns "completion" for APPROVED status without finance', () => {
      const tradeIn = createMockTradeIn({
        status: 'APPROVED',
        hasOutstandingFinance: false,
      })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      expect(result.current.currentStage).toBe('completion')
      expect(result.current.currentStageNumber).toBe(5)
    })

    it('returns "completion" for COMPLETED status', () => {
      const tradeIn = createMockTradeIn({ status: 'COMPLETED' })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      expect(result.current.currentStage).toBe('completion')
      expect(result.current.currentStageNumber).toBe(5)
    })
  })

  describe('intake stage requirements', () => {
    it('marks intake complete when all required fields present', () => {
      const tradeIn = createMockTradeIn({
        make: 'Toyota',
        model: 'Corolla',
        year: 2020,
        mileage: 50000,
        contacts: [{ id: 'tc-1', contactId: 'c-1', contact: { id: 'c-1', firstName: 'John', lastName: 'Doe', email: null, phone: null }, role: null, isPrimary: true }],
      })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      const intakeStage = result.current.getStage('intake')
      expect(intakeStage?.isComplete).toBe(true)
    })

    it('marks intake incomplete when required fields missing', () => {
      const tradeIn = createMockTradeIn({
        make: '',
        model: '',
        year: 0,
        mileage: 0,
        contacts: [],
      })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      const intakeStage = result.current.getStage('intake')
      expect(intakeStage?.isComplete).toBe(false)
    })
  })

  describe('appraisal stage requirements', () => {
    it('marks appraisal incomplete without condition ratings', () => {
      const tradeIn = createMockTradeIn({ status: 'PENDING' })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      const appraisalStage = result.current.getStage('appraisal')
      expect(appraisalStage?.isComplete).toBe(false)
    })

    it('requires offeredValue for appraisal completion', () => {
      const tradeIn = createMockTradeIn({
        exteriorCondition: 'GOOD',
        interiorCondition: 'GOOD',
        mechanicalCondition: 'GOOD',
        overallCondition: 'GOOD',
        offeredValue: null,
      })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      const appraisalStage = result.current.getStage('appraisal')
      expect(appraisalStage?.isComplete).toBe(false)
    })

    it('requires damage description when hasDamage is true', () => {
      const tradeIn = createMockTradeIn({
        hasDamage: true,
        damageDescription: null,
      })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      const appraisalStage = result.current.getStage('appraisal')
      const damageReq = appraisalStage?.requirements.find(r => r.field === 'damageDescription')
      expect(damageReq?.met).toBe(false)
    })
  })

  describe('field locking', () => {
    it('locks vehicle fields after appraisal when setting enabled', () => {
      const tradeIn = createMockTradeIn({ status: 'APPRAISED' })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      // Default settings have lockVehicleAfterAppraisal: true
      expect(result.current.isFieldLocked('make')).toBe(true)
      expect(result.current.isFieldLocked('model')).toBe(true)
      expect(result.current.isFieldLocked('vin')).toBe(true)
    })

    it('does not lock vehicle fields in PENDING status', () => {
      const tradeIn = createMockTradeIn({ status: 'PENDING' })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      expect(result.current.isFieldLocked('make')).toBe(false)
      expect(result.current.isFieldLocked('model')).toBe(false)
    })

    it('locks condition fields after approval when setting enabled', () => {
      const tradeIn = createMockTradeIn({ status: 'APPROVED' })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      // Default settings have lockConditionAfterApproval: true
      expect(result.current.isFieldLocked('exteriorCondition')).toBe(true)
      expect(result.current.isFieldLocked('interiorCondition')).toBe(true)
    })

    it('locks all fields for COMPLETED status', () => {
      const tradeIn = createMockTradeIn({ status: 'COMPLETED' })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      expect(result.current.isFieldLocked('make')).toBe(true)
      expect(result.current.isFieldLocked('exteriorCondition')).toBe(true)
      expect(result.current.isFieldLocked('offeredValue')).toBe(true)
    })
  })

  describe('field requirements', () => {
    it('marks make, model, year, mileage as always required', () => {
      const tradeIn = createMockTradeIn()
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      expect(result.current.isFieldRequired('make')).toBe(true)
      expect(result.current.isFieldRequired('model')).toBe(true)
      expect(result.current.isFieldRequired('year')).toBe(true)
      expect(result.current.isFieldRequired('mileage')).toBe(true)
    })

    it('marks offeredValue as required', () => {
      const tradeIn = createMockTradeIn()
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      expect(result.current.isFieldRequired('offeredValue')).toBe(true)
    })

    it('marks VIN as required when setting enabled', () => {
      const tradeIn = createMockTradeIn()
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      // Default settings have requireVinBeforeAppraisal: true
      expect(result.current.isFieldRequired('vin')).toBe(true)
    })
  })

  describe('progress calculation', () => {
    it('calculates progress based on completed requirements', () => {
      const tradeIn = createMockTradeIn({
        make: 'Toyota',
        model: 'Corolla',
        year: 2020,
        mileage: 50000,
      })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      // Progress should be > 0 since intake fields are filled
      expect(result.current.progressPercent).toBeGreaterThan(0)
      expect(result.current.progressPercent).toBeLessThanOrEqual(100)
    })

    it('returns low progress for empty trade-in', () => {
      const tradeIn = createMockTradeIn({
        make: '',
        model: '',
        year: 0,
        mileage: 0,
        contacts: [],
      })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      // Progress should be very low but may not be exactly 0 due to how requirements are calculated
      expect(result.current.progressPercent).toBeLessThan(20)
    })
  })

  describe('stage locking', () => {
    it('locks approval stage when not in appraisal', () => {
      const tradeIn = createMockTradeIn({ status: 'PENDING' })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      const approvalStage = result.current.getStage('approval')
      expect(approvalStage?.isLocked).toBe(true)
    })

    it('locks finance stage until approved', () => {
      const tradeIn = createMockTradeIn({ status: 'PENDING' })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      const financeStage = result.current.getStage('finance')
      expect(financeStage?.isLocked).toBe(true)
    })

    it('unlocks finance stage when approved with finance', () => {
      const tradeIn = createMockTradeIn({
        status: 'APPROVED',
        hasOutstandingFinance: true,
      })
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      const financeStage = result.current.getStage('finance')
      expect(financeStage?.isLocked).toBe(false)
    })
  })

  describe('getStage helper', () => {
    it('returns stage info for valid stage ID', () => {
      const tradeIn = createMockTradeIn()
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      const stage = result.current.getStage('intake')
      expect(stage).toBeDefined()
      expect(stage?.id).toBe('intake')
      expect(stage?.label).toBe('Intake')
      expect(stage?.number).toBe(1)
    })

    it('returns undefined for invalid stage ID', () => {
      const tradeIn = createMockTradeIn()
      const { result } = renderHook(() => useTradeInWorkflow(tradeIn))

      // @ts-expect-error Testing invalid input
      const stage = result.current.getStage('invalid')
      expect(stage).toBeUndefined()
    })
  })
})
