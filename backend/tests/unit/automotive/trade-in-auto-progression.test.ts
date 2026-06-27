import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockDeep, mockReset } from 'vitest-mock-extended'
import type { PrismaClient } from '../../../src/generated/prisma/client.js'

// Mock prisma before importing functions
vi.mock('../../../src/config/index.js', () => ({
  prisma: mockDeep<PrismaClient>(),
}))

import { prisma } from '../../../src/config/index.js'
import {
  checkTradeInAutoProgression,
  getTradeInSettings,
  executeAutoProgression,
  DEFAULT_TRADE_IN_SETTINGS,
} from '../../../src/modules/automotive/trade-in/trade-in-auto-progression.js'

const mockPrisma = prisma as unknown as ReturnType<typeof mockDeep<PrismaClient>>

// Helper to create a complete trade-in fixture
function createTradeIn(overrides: Partial<any> = {}) {
  return {
    id: 'trade-in-1',
    tenantId: 'tenant-1',
    status: 'PENDING',
    make: 'Toyota',
    model: 'Camry',
    year: 2020,
    mileage: 50000,
    branchId: 'branch-1',
    vin: 'JT2BF22K123456789',
    offeredValue: 100000,
    exteriorCondition: 4,
    interiorCondition: 4,
    mechanicalCondition: 4,
    overallCondition: 4,
    hasDamage: false,
    damageDescription: null,
    internalNotes: null,
    ...overrides,
  }
}

describe('Trade-In Auto-Progression', () => {
  beforeEach(() => {
    mockReset(mockPrisma)
  })

  describe('getTradeInSettings', () => {
    it('returns default settings when tenant has no trade-in settings', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue({
        id: 'tenant-1',
        settings: {},
      } as any)

      const settings = await getTradeInSettings('tenant-1')

      expect(settings).toEqual(DEFAULT_TRADE_IN_SETTINGS)
    })

    it('returns default settings when tenant settings is null', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue({
        id: 'tenant-1',
        settings: null,
      } as any)

      const settings = await getTradeInSettings('tenant-1')

      expect(settings).toEqual(DEFAULT_TRADE_IN_SETTINGS)
    })

    it('merges tenant settings with defaults', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue({
        id: 'tenant-1',
        settings: {
          tradeIn: {
            minPhotosRequired: 10,
            approvalThreshold: 200000,
          },
        },
      } as any)

      const settings = await getTradeInSettings('tenant-1')

      expect(settings.minPhotosRequired).toBe(10)
      expect(settings.approvalThreshold).toBe(200000)
      expect(settings.requireDamagePhotos).toBe(DEFAULT_TRADE_IN_SETTINGS.requireDamagePhotos)
    })

    it('allows null approval threshold', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue({
        id: 'tenant-1',
        settings: {
          tradeIn: {
            approvalThreshold: null,
          },
        },
      } as any)

      const settings = await getTradeInSettings('tenant-1')

      expect(settings.approvalThreshold).toBeNull()
    })
  })

  describe('checkTradeInAutoProgression', () => {
    beforeEach(() => {
      // Default mock for tenant settings
      mockPrisma.tenant.findUnique.mockResolvedValue({
        id: 'tenant-1',
        settings: {},
      } as any)
    })

    it('returns shouldProgress false when status is not PENDING', async () => {
      const tradeIn = createTradeIn({ status: 'APPROVED' })

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.newStatus).toBeNull()
    })

    it('returns shouldProgress false when make is missing', async () => {
      const tradeIn = createTradeIn({ make: null })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing vehicle details')
    })

    it('returns shouldProgress false when model is missing', async () => {
      const tradeIn = createTradeIn({ model: null })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing vehicle details')
    })

    it('returns shouldProgress false when year is missing', async () => {
      const tradeIn = createTradeIn({ year: null })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing vehicle details')
    })

    it('returns shouldProgress false when mileage is missing', async () => {
      const tradeIn = createTradeIn({ mileage: null })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing mileage')
    })

    it('returns shouldProgress false when mileage is zero', async () => {
      const tradeIn = createTradeIn({ mileage: 0 })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing mileage')
    })

    it('returns shouldProgress false when branchId is missing', async () => {
      const tradeIn = createTradeIn({ branchId: null })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing branch')
    })

    it('returns shouldProgress false when contact is missing', async () => {
      const tradeIn = createTradeIn()
      mockPrisma.tradeInContact.count.mockResolvedValue(0)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing contact')
    })

    it('returns shouldProgress false when VIN is missing (when required)', async () => {
      const tradeIn = createTradeIn({ vin: null })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing VIN')
    })

    it('allows missing VIN when requireVinBeforeAppraisal is false', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue({
        id: 'tenant-1',
        settings: {
          tradeIn: { requireVinBeforeAppraisal: false },
        },
      } as any)
      const tradeIn = createTradeIn({ vin: null })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.reason).not.toBe('Missing VIN')
    })

    it('returns shouldProgress false when offeredValue is missing', async () => {
      const tradeIn = createTradeIn({ offeredValue: null })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing offered value')
    })

    it('returns shouldProgress false when offeredValue is undefined', async () => {
      const tradeIn = createTradeIn({ offeredValue: undefined })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing offered value')
    })

    it('returns shouldProgress false when exterior condition is missing', async () => {
      const tradeIn = createTradeIn({ exteriorCondition: null })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing exterior condition')
    })

    it('returns shouldProgress false when interior condition is missing', async () => {
      const tradeIn = createTradeIn({ interiorCondition: null })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing interior condition')
    })

    it('returns shouldProgress false when mechanical condition is missing', async () => {
      const tradeIn = createTradeIn({ mechanicalCondition: null })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing mechanical condition')
    })

    it('returns shouldProgress false when overall condition is missing', async () => {
      const tradeIn = createTradeIn({ overallCondition: null })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing overall condition')
    })

    it('returns shouldProgress false when not enough photos', async () => {
      const tradeIn = createTradeIn()
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(3) // Less than 6 required

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Need 6 photos, have 3')
    })

    it('respects custom minPhotosRequired setting', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue({
        id: 'tenant-1',
        settings: {
          tradeIn: { minPhotosRequired: 10 },
        },
      } as any)
      const tradeIn = createTradeIn()
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count
        .mockResolvedValueOnce(8) // photo count
        .mockResolvedValueOnce(0) // damage photo count

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Need 10 photos, have 8')
    })

    it('returns shouldProgress false when hasDamage but no description', async () => {
      const tradeIn = createTradeIn({
        hasDamage: true,
        damageDescription: null,
      })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing damage description')
    })

    it('returns shouldProgress false when hasDamage but no damage photos', async () => {
      const tradeIn = createTradeIn({
        hasDamage: true,
        damageDescription: 'Scratches on front bumper',
      })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count
        .mockResolvedValueOnce(6) // photo count
        .mockResolvedValueOnce(0) // damage photo count

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(false)
      expect(result.reason).toBe('Missing damage photos')
    })

    it('allows no damage photos when requireDamagePhotos is false', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue({
        id: 'tenant-1',
        settings: {
          tradeIn: { requireDamagePhotos: false },
        },
      } as any)
      const tradeIn = createTradeIn({
        hasDamage: true,
        damageDescription: 'Scratches on front bumper',
      })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValueOnce(6).mockResolvedValueOnce(0)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(true)
    })

    it('auto-approves when value is below approval threshold', async () => {
      const tradeIn = createTradeIn({ offeredValue: 100000 }) // Below R150,000
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(true)
      expect(result.newStatus).toBe('APPROVED')
      expect(result.reason).toContain('Auto-approved')
      // Number-formatting separator depends on OS locale (en-US: "150,000",
      // en-ZA: "150 000"). Accept either comma, NBSP, or regular space.
      expect(result.reason).toMatch(/150[,\s ]000/)
    })

    it('requires manager approval when value is at or above threshold', async () => {
      const tradeIn = createTradeIn({ offeredValue: 150000 }) // At R150,000 threshold
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(true)
      expect(result.newStatus).toBe('PENDING_APPROVAL')
      expect(result.reason).toBe('All appraisal requirements complete')
    })

    it('requires manager approval when value is above threshold', async () => {
      const tradeIn = createTradeIn({ offeredValue: 200000 }) // Above R150,000
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(true)
      expect(result.newStatus).toBe('PENDING_APPROVAL')
    })

    it('always requires approval when approvalThreshold is null', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue({
        id: 'tenant-1',
        settings: {
          tradeIn: { approvalThreshold: null },
        },
      } as any)
      const tradeIn = createTradeIn({ offeredValue: 1000 }) // Very low value
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(true)
      expect(result.newStatus).toBe('PENDING_APPROVAL')
    })

    it('respects custom approval threshold', async () => {
      mockPrisma.tenant.findUnique.mockResolvedValue({
        id: 'tenant-1',
        settings: {
          tradeIn: { approvalThreshold: 50000 },
        },
      } as any)
      const tradeIn = createTradeIn({ offeredValue: 60000 }) // Above custom threshold
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(true)
      expect(result.newStatus).toBe('PENDING_APPROVAL')
    })

    it('accepts offered value of 0', async () => {
      const tradeIn = createTradeIn({ offeredValue: 0 })
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)

      const result = await checkTradeInAutoProgression(tradeIn, 'tenant-1')

      expect(result.shouldProgress).toBe(true)
      expect(result.newStatus).toBe('APPROVED')
    })
  })

  describe('executeAutoProgression', () => {
    beforeEach(() => {
      mockPrisma.tenant.findUnique.mockResolvedValue({
        id: 'tenant-1',
        settings: {},
      } as any)
    })

    it('returns not found when trade-in does not exist', async () => {
      mockPrisma.tradeIn.findFirst.mockResolvedValue(null)

      const result = await executeAutoProgression('trade-in-1', 'tenant-1', 'user-1')

      expect(result.progressed).toBe(false)
      expect(result.reason).toBe('Trade-in not found')
      expect(result.tradeIn).toBeNull()
    })

    it('returns not progressed when requirements not met', async () => {
      const tradeIn = createTradeIn({ offeredValue: null })
      mockPrisma.tradeIn.findFirst.mockResolvedValue(tradeIn as any)
      mockPrisma.tradeInContact.count.mockResolvedValue(1)

      const result = await executeAutoProgression('trade-in-1', 'tenant-1', 'user-1')

      expect(result.progressed).toBe(false)
      expect(result.reason).toBe('Missing offered value')
      expect(result.tradeIn).toBeTruthy()
    })

    it('updates trade-in status when progression occurs', async () => {
      const tradeIn = createTradeIn({ offeredValue: 100000 })
      mockPrisma.tradeIn.findFirst.mockResolvedValue(tradeIn as any)
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)
      mockPrisma.tradeIn.update.mockResolvedValue({
        ...tradeIn,
        status: 'APPROVED',
      } as any)

      const result = await executeAutoProgression('trade-in-1', 'tenant-1', 'user-1')

      expect(result.progressed).toBe(true)
      expect(result.newStatus).toBe('APPROVED')
      expect(mockPrisma.tradeIn.update).toHaveBeenCalledWith({
        where: { id: 'trade-in-1' },
        data: expect.objectContaining({
          status: 'APPROVED',
          appraisedAt: expect.any(Date),
          appraisedBy: 'user-1',
          internalNotes: expect.stringContaining('Auto-progressed'),
        }),
      })
    })

    it('sets appraisedAt and appraisedBy when progressing to PENDING_APPROVAL', async () => {
      const tradeIn = createTradeIn({ offeredValue: 200000 })
      mockPrisma.tradeIn.findFirst.mockResolvedValue(tradeIn as any)
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)
      mockPrisma.tradeIn.update.mockResolvedValue({
        ...tradeIn,
        status: 'PENDING_APPROVAL',
      } as any)

      await executeAutoProgression('trade-in-1', 'tenant-1', 'user-1')

      expect(mockPrisma.tradeIn.update).toHaveBeenCalledWith({
        where: { id: 'trade-in-1' },
        data: expect.objectContaining({
          status: 'PENDING_APPROVAL',
          appraisedAt: expect.any(Date),
          appraisedBy: 'user-1',
        }),
      })
    })

    it('appends to existing internal notes', async () => {
      const tradeIn = createTradeIn({
        offeredValue: 100000,
        internalNotes: 'Existing note',
      })
      mockPrisma.tradeIn.findFirst.mockResolvedValue(tradeIn as any)
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)
      mockPrisma.tradeIn.update.mockResolvedValue(tradeIn as any)

      await executeAutoProgression('trade-in-1', 'tenant-1', 'user-1')

      expect(mockPrisma.tradeIn.update).toHaveBeenCalledWith({
        where: { id: 'trade-in-1' },
        data: expect.objectContaining({
          internalNotes: expect.stringContaining('Existing note'),
        }),
      })
    })

    it('creates new internal notes when none exist', async () => {
      const tradeIn = createTradeIn({
        offeredValue: 100000,
        internalNotes: null,
      })
      mockPrisma.tradeIn.findFirst.mockResolvedValue(tradeIn as any)
      mockPrisma.tradeInContact.count.mockResolvedValue(1)
      mockPrisma.tradeInMediaItem.count.mockResolvedValue(6)
      mockPrisma.tradeIn.update.mockResolvedValue(tradeIn as any)

      await executeAutoProgression('trade-in-1', 'tenant-1', 'user-1')

      expect(mockPrisma.tradeIn.update).toHaveBeenCalledWith({
        where: { id: 'trade-in-1' },
        data: expect.objectContaining({
          internalNotes: expect.stringContaining('Auto-progressed'),
        }),
      })
    })

    it('isolates by tenant', async () => {
      mockPrisma.tradeIn.findFirst.mockResolvedValue(null)

      await executeAutoProgression('trade-in-1', 'tenant-1', 'user-1')

      expect(mockPrisma.tradeIn.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'trade-in-1',
          tenantId: 'tenant-1',
          deletedAt: null,
        },
      })
    })
  })
})
